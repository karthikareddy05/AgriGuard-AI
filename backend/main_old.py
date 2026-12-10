import cv2
import numpy as np
from PIL import Image
from io import BytesIO
from fastapi import UploadFile, File, HTTPException
import os
import pickle
import tensorflow as tf
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

# Create FastAPI application
app = FastAPI(
    title="AgriGuard AI",
    description="AI-powered Plant Disease Detection",
    version="1.0"
)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Get backend folder path
BASE_DIR = os.path.dirname(os.path.abspath(__file__))

# Load trained model
MODEL_PATH = os.path.join(BASE_DIR, "agriguard_model.keras")

print("Loading AgriGuard AI model...")

model = tf.keras.models.load_model(MODEL_PATH)

print("AI Model loaded successfully!")

# Load label encoder
ENCODER_PATH = os.path.join(BASE_DIR, "label_encoder.pkl")

with open(ENCODER_PATH, "rb") as file:
    label_encoder = pickle.load(file)

classes = label_encoder.classes_

print("Label encoder loaded successfully!")
print("Total disease classes:", len(classes))


@app.get("/")
def home():
    return {
        "message": "Welcome to AgriGuard AI!",
        "status": "Backend running successfully"
    }


@app.get("/model-info")
def model_info():
    return {
        "model": "MobileNetV2",
        "total_classes": len(classes),
        "classes": classes.tolist()
    }
def calculate_severity(image):
    hsv = cv2.cvtColor(image, cv2.COLOR_RGB2HSV)

    lower = np.array([0, 40, 40])
    upper = np.array([25, 255, 255])

    mask = cv2.inRange(hsv, lower, upper)

    affected_pixels = np.sum(mask > 0)
    total_pixels = image.shape[0] * image.shape[1]

    severity = (affected_pixels / total_pixels) * 100

    if severity < 10:
        level = "Mild"
    elif severity < 30:
        level = "Moderate"
    else:
        level = "Severe"

    return round(severity, 2), level
@app.post("/predict")
async def predict(file: UploadFile = File(...)):

    try:
        # Read uploaded image
        contents = await file.read()

        # Convert image
        image = Image.open(BytesIO(contents)).convert("RGB")
        original_image = np.array(image)
        severity_percentage, severity_level = calculate_severity(original_image)
        # Resize image
        image = image.resize((224, 224))

        # Convert to numpy array
        image = np.array(image)

        # Normalize for MobileNetV2
        image = tf.keras.applications.mobilenet_v2.preprocess_input(image)

        # Add batch dimension
        image = np.expand_dims(image, axis=0)

        # Predict disease
        predictions = model.predict(image)

        # Get predicted class
        predicted_index = np.argmax(predictions[0])

        disease = classes[predicted_index]

        confidence = float(predictions[0][predicted_index]) * 100

        return {
            "predicted_disease": str(disease),
            "confidence": round(confidence, 2),
            "severity_percentage": severity_percentage,
            "severity_level": severity_level
        }

    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
