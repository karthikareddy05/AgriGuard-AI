import os
import pickle
import base64
from io import BytesIO

import cv2
import numpy as np
import tensorflow as tf
from PIL import Image
from fastapi import FastAPI, File, UploadFile, HTTPException
from fastapi.middleware.cors import CORSMiddleware

app = FastAPI(
    title="AgriGuard AI",
    description="AI-powered Plant Disease Detection with Grad-CAM explanations",
    version="1.2",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "https://agriguard-ai-deploy-el4ys8eke-karthikareddy05s-projects.vercel.app"
],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
MODEL_PATH = os.path.join(BASE_DIR, "agriguard_model.keras")
ENCODER_PATH = os.path.join(BASE_DIR, "label_encoder.pkl")

print("Loading AgriGuard AI model...")
model = tf.keras.models.load_model(MODEL_PATH)

with open(ENCODER_PATH, "rb") as file:
    label_encoder = pickle.load(file)

classes = label_encoder.classes_
print("AI model loaded. Classes:", len(classes))
print("Model layers:", [(i, layer.name, type(layer).__name__) for i, layer in enumerate(model.layers)])


def prepare_image(image: Image.Image):
    """Use the same 224x224 MobileNetV2 preprocessing as /predict."""
    image = image.convert("RGB").resize((224, 224))
    array = np.asarray(image, dtype=np.float32)
    processed = tf.keras.applications.mobilenet_v2.preprocess_input(array.copy())
    return np.expand_dims(processed, axis=0), array.astype(np.uint8)


def calculate_severity(image_rgb: np.ndarray):
    """Existing colour-mask estimate; this is not a trained severity model."""
    hsv = cv2.cvtColor(image_rgb, cv2.COLOR_RGB2HSV)
    lower = np.array([0, 40, 40])
    upper = np.array([25, 255, 255])
    mask = cv2.inRange(hsv, lower, upper)
    affected_pixels = int(np.sum(mask > 0))
    total_pixels = image_rgb.shape[0] * image_rgb.shape[1]
    severity = (affected_pixels / total_pixels) * 100 if total_pixels else 0

    if severity < 10:
        level = "Mild"
    elif severity < 30:
        level = "Moderate"
    else:
        level = "Severe"
    return round(float(severity), 2), level


def build_gradcam_model():
    """Build a Grad-CAM model from the nested MobileNetV2 feature extractor.

    The uploaded model architecture is Sequential:
      InputLayer -> MobileNetV2 Functional backbone -> GAP -> Dropout -> Dense.
    Find the backbone by its type/name rather than relying on a fixed layer index.
    """
    backbone = None
    backbone_index = None

    for index, layer in enumerate(model.layers):
        if isinstance(layer, tf.keras.Model):
            try:
                layer.get_layer("out_relu")
                backbone = layer
                backbone_index = index
                break
            except (ValueError, AttributeError):
                continue

    if backbone is None:
        available = [(i, layer.name, type(layer).__name__) for i, layer in enumerate(model.layers)]
        raise RuntimeError(
            "Could not find the nested MobileNetV2 backbone containing 'out_relu'. "
            f"Top-level model layers: {available}"
        )

    conv_layer = backbone.get_layer("out_relu")

    # Re-apply the original trained classification head after the backbone.
    # This avoids assuming that a particular layer index is the backbone.
    x = backbone.output
    for head_layer in model.layers[backbone_index + 1:]:
        if isinstance(head_layer, tf.keras.layers.InputLayer):
            continue
        x = head_layer(x)

    grad_model = tf.keras.Model(
        inputs=backbone.input,
        outputs=[conv_layer.output, x],
        name="agriguard_gradcam_model",
    )
    return grad_model


gradcam_model = None


def make_gradcam_heatmap(processed_image: np.ndarray, class_index: int):
    global gradcam_model
    if gradcam_model is None:
        gradcam_model = build_gradcam_model()

    input_tensor = tf.convert_to_tensor(processed_image)
    with tf.GradientTape() as tape:
        conv_outputs, predictions = gradcam_model(input_tensor, training=False)
        class_score = predictions[:, class_index]

    grads = tape.gradient(class_score, conv_outputs)
    if grads is None:
        raise RuntimeError("Could not calculate Grad-CAM gradients for this model.")

    pooled_grads = tf.reduce_mean(grads, axis=(0, 1, 2))
    conv_outputs = conv_outputs[0]
    heatmap = tf.reduce_sum(conv_outputs * pooled_grads, axis=-1)
    heatmap = tf.maximum(heatmap, 0)
    maximum = tf.reduce_max(heatmap)
    heatmap = heatmap / (maximum + tf.keras.backend.epsilon())
    return heatmap.numpy()


def encode_overlay(original_rgb: np.ndarray, heatmap: np.ndarray):
    heatmap = cv2.resize(heatmap, (original_rgb.shape[1], original_rgb.shape[0]))
    heatmap_uint8 = np.uint8(255 * np.clip(heatmap, 0, 1))
    coloured_bgr = cv2.applyColorMap(heatmap_uint8, cv2.COLORMAP_JET)
    coloured_rgb = cv2.cvtColor(coloured_bgr, cv2.COLOR_BGR2RGB)
    overlay = cv2.addWeighted(original_rgb, 0.58, coloured_rgb, 0.42, 0)

    output = BytesIO()
    Image.fromarray(overlay).save(output, format="PNG")
    return base64.b64encode(output.getvalue()).decode("utf-8")


@app.get("/")
def home():
    return {
        "message": "Welcome to AgriGuard AI!",
        "status": "Backend running successfully",
        "features": ["disease prediction", "Grad-CAM visualization"],
    }


@app.get("/model-info")
def model_info():
    return {
        "model": "MobileNetV2",
        "total_classes": len(classes),
        "classes": classes.tolist(),
    }


@app.post("/predict")
async def predict(file: UploadFile = File(...)):
    try:
        contents = await file.read()
        image = Image.open(BytesIO(contents)).convert("RGB")
        original = np.asarray(image)
        severity_percentage, severity_level = calculate_severity(original)

        processed, _ = prepare_image(image)
        predictions = model.predict(processed, verbose=0)[0]
        predicted_index = int(np.argmax(predictions))
        disease = str(classes[predicted_index])
        confidence = float(predictions[predicted_index]) * 100

        top_indices = np.argsort(predictions)[::-1][:3]
        top_predictions = [
            {
                "disease": str(classes[int(index)]),
                "confidence": round(float(predictions[index]) * 100, 2),
            }
            for index in top_indices
        ]

        return {
            "predicted_disease": disease,
            "confidence": round(confidence, 2),
            "top_predictions": top_predictions,
            "severity_percentage": severity_percentage,
            "severity_level": severity_level,
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/gradcam")
async def gradcam(file: UploadFile = File(...)):
    """Return Grad-CAM overlay for the model's predicted class."""
    try:
        contents = await file.read()
        image = Image.open(BytesIO(contents)).convert("RGB")
        processed, resized_original = prepare_image(image)

        predictions = model.predict(processed, verbose=0)[0]
        predicted_index = int(np.argmax(predictions))
        heatmap = make_gradcam_heatmap(processed, predicted_index)
        overlay_base64 = encode_overlay(resized_original, heatmap)

        return {
            "predicted_disease": str(classes[predicted_index]),
            "confidence": round(float(predictions[predicted_index]) * 100, 2),
            "gradcam_overlay": overlay_base64,
            "gradcam_format": "data:image/png;base64",
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Grad-CAM failed: {str(e)}")
