import { useRef, useState } from "react";
import "./App.css";
import ScrollReveal from "./components/ScrollReveal.jsx";

const storySections = [
  { number: "01", lines: ["Scan a leaf.", "Know instantly."], subcopy: "Upload a photo and get an instant diagnosis — no lab required." },
  { number: "02", lines: ["Just your phone", "camera."], subcopy: "No special equipment. Point, shoot, done." },
  { number: "03", lines: ["Detect diseases.", "Protect crops."], subcopy: "Identify plant diseases before they spread." },
  { number: "04", lines: ["Smarter farming.", "Powered by AI."], subcopy: "Advanced intelligence for healthier crops." },
  { number: "05", lines: ["Catch disease early.", "Seed to harvest."], subcopy: "Protect yield at every growth stage." },
];

function App() {
  const inputRef = useRef(null);
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [result, setResult] = useState(null);
  const [gradcamImage, setGradcamImage] = useState("");
  const [gradcamError, setGradcamError] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Select image
  const handleImage = (selectedFile) => {
    if (!selectedFile) return;

    if (!selectedFile.type.startsWith("image/")) {
      setError("Please select a valid image.");
      return;
    }

    if (preview) URL.revokeObjectURL(preview);

    setFile(selectedFile);
    setPreview(URL.createObjectURL(selectedFile));
    setResult(null);
    setGradcamImage("");
    setGradcamError("");
    setError("");
  };

  // Run prediction and Grad-CAM against the working FastAPI server on port 8001.
  const analyzeLeaf = async () => {
    if (!file) {
      setError("Please upload a leaf image first.");
      return;
    }

    setLoading(true);
    setError("");
    setGradcamError("");
    setGradcamImage("");
    setResult(null);

    const formData = new FormData();
    formData.append("file", file);

    try {
      // First request: disease prediction and severity estimate.
      const predictionResponse = await fetch(
        "https://plant-disease-8806.onrender.com/predict",
        {
          method: "POST",
          body: formData
        }
      );

      if (!predictionResponse.ok) {
        const message = await predictionResponse.text();
        throw new Error(`Prediction failed (${predictionResponse.status}): ${message}`);
      }

      const predictionData = await predictionResponse.json();
      setResult(predictionData);

      // Second request: Grad-CAM visual explanation.
      // Use a fresh FormData object for the second upload.
      const gradcamFormData = new FormData();
      gradcamFormData.append("file", file);

      try {
        const gradcamResponse = await fetch(
          "http://127.0.0.1:8001/gradcam",
          {
            method: "POST",
            body: gradcamFormData
          }
        );

        if (!gradcamResponse.ok) {
          const message = await gradcamResponse.text();
          throw new Error(`Grad-CAM failed (${gradcamResponse.status}): ${message}`);
        }

        const gradcamData = await gradcamResponse.json();

        if (!gradcamData.gradcam_overlay) {
          throw new Error("The backend response did not contain a Grad-CAM image.");
        }

        const imagePrefix = gradcamData.gradcam_format || "data:image/png;base64";
        setGradcamImage(`${imagePrefix},${gradcamData.gradcam_overlay}`);
      } catch (gradcamErr) {
        setGradcamError(gradcamErr.message || "Unable to generate the Grad-CAM heatmap.");
      }
    } catch (err) {
      setError(err.message || "Unable to connect to backend.");
    } finally {
      setLoading(false);
    }
  };

  const resetScanner = () => {
    if (preview) URL.revokeObjectURL(preview);

    setFile(null);
    setPreview(null);
    setResult(null);
    setGradcamImage("");
    setGradcamError("");
    setError("");

    if (inputRef.current) {
      inputRef.current.value = "";
    }
  };

  return (
    <div className="app">
      <ScrollReveal sections={storySections} videoSrc="/assets/video/hero-bg.mp4" />

      {/* INTRO */}
      <section className="intro-strip" id="intro">
        <p>THE NEXT GENERATION OF CROP PROTECTION</p>
        <h2>
          Early detection. Smarter decisions.
          <span> Healthier crops.</span>
        </h2>
      </section>

      {/* SCANNER */}
      <section className="scanner-section" id="scanner">
        <div className="section-heading">
          <span className="pill-label">
            AI DIAGNOSTICS ENGINE · LIVE TERMINAL
          </span>
          <h2>Instant Crop Disease Analysis</h2>
          <p>
            Upload a leaf image to analyze its health using our trained AI model.
          </p>
        </div>

        <div className="scanner-layout">
          <div className="scanner-panel">
            <div className="panel-title">
              <span className="number">01</span>
              <div>
                <h3>Input Leaf Image</h3>
                <p>Upload an image for AI examination</p>
              </div>
            </div>

            <div
              className="upload-box"
              onClick={() => inputRef.current?.click()}
              onDragOver={(event) => event.preventDefault()}
              onDrop={(event) => {
                event.preventDefault();
                handleImage(event.dataTransfer.files[0]);
              }}
            >
              {preview ? (
                <img
                  className="preview-image"
                  src={preview}
                  alt="Selected leaf"
                />
              ) : (
                <div className="upload-placeholder">
                  <div className="upload-icon">⇧</div>
                  <h4>Click or drag leaf image here</h4>
                  <p>Drop your plant leaf image to begin</p>
                  <small>JPG · PNG · JPEG</small>
                </div>
              )}
            </div>

            <input
              ref={inputRef}
              type="file"
              accept="image/png,image/jpeg,image/jpg"
              hidden
              onChange={(event) => handleImage(event.target.files[0])}
            />

            {file && (
              <div className="selected-file">
                <span>✓ {file.name}</span>
                <button onClick={resetScanner}>Remove</button>
              </div>
            )}

            <button
              className="analyze-button"
              onClick={analyzeLeaf}
              disabled={loading || !file}
            >
              {loading ? "Analyzing leaf and generating heatmap..." : "✦ Execute diagnosis"}
            </button>

            {error && <p className="error-message">{error}</p>}

            <p className="upload-hint">
              For best results, upload a clear image of one leaf.
            </p>
          </div>

          <div className="scanner-panel result-panel">
            <div className="panel-title">
              <span className="number">02</span>
              <div>
                <h3>Diagnostic Telemetry Output</h3>
                <p>AI-generated plant health report</p>
              </div>
            </div>

            {result ? (
              <div className="diagnostic-result">
                <div className="primary-result">
                  <span>PRIMARY DIAGNOSIS</span>
                  <h2>
                    {result.predicted_disease?.replaceAll("_", " ")}
                  </h2>
                  <small>ANALYSIS COMPLETE</small>
                </div>

                <div className="metrics-grid">
                  <div className="metric">
                    <span>CONFIDENCE</span>
                    <strong>{typeof result.confidence === "number" ? (result.confidence <= 1 ? (result.confidence * 100).toFixed(2) : result.confidence.toFixed(2)) : result.confidence}%</strong>
                  </div>

                  <div className="metric">
                    <span>SEVERITY INDEX</span>
                    <strong>
                      {result.severity_percentage != null
                        ? `${result.severity_percentage}%`
                        : "Not available"}
                    </strong>
                  </div>

                  <div className="metric">
                    <span>SEVERITY LEVEL</span>
                    <strong>
                      {result.severity_level || "Not available"}
                    </strong>
                  </div>
                </div>

                <div className="report-box">
                  <h4>DIAGNOSTIC REPORT</h4>
                  <p>
                    The AI model identified this condition from the uploaded
                    leaf image. Review the prediction and consult an
                    agricultural expert before taking treatment decisions.
                  </p>
                </div>

                <div className="gradcam-box">
                  <div className="gradcam-heading">
                    <h4>GRAD-CAM EXPLANATION</h4>
                    <span>VISUAL MODEL ATTENTION</span>
                  </div>

                  {gradcamImage ? (
                    <>
                      <div className="gradcam-comparison">
                        <figure className="comparison-card">
                          <figcaption>
                            <span className="comparison-number">01</span>
                            ORIGINAL LEAF
                          </figcaption>
                          <img
                            className="comparison-image"
                            src={preview}
                            alt="Original uploaded plant leaf"
                          />
                        </figure>

                        <figure className="comparison-card">
                          <figcaption>
                            <span className="comparison-number">02</span>
                            GRAD-CAM OVERLAY
                          </figcaption>
                          <img
                            className="comparison-image"
                            src={gradcamImage}
                            alt="Grad-CAM heatmap overlay showing image regions that influenced the plant disease prediction"
                          />
                        </figure>
                      </div>
                      <p className="gradcam-caption">
                        Compare the original leaf with the model's Grad-CAM
                        explanation. Warmer colours highlight regions that
                        contributed more strongly to this prediction. This
                        visualization is not a measurement of disease severity.
                      </p>
                    </>
                  ) : gradcamError ? (
                    <p className="gradcam-error">{gradcamError}</p>
                  ) : (
                    <p className="gradcam-pending">
                      Grad-CAM explanation is being prepared...
                    </p>
                  )}
                </div>

                <button className="reset-button" onClick={resetScanner}>
                  ↻ Scan another leaf
                </button>
              </div>
            ) : (
              <div className="waiting-box">
                <div className="waiting-icon">▥</div>
                <h4>Awaiting Inference Execution</h4>
                <p>
                  Upload a leaf image to display your diagnostic results.
                </p>
                <span className="system-ready">● SYSTEM READY</span>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* TECHNOLOGY */}
      <section className="technology-section" id="technology">
        <div className="technology-heading">
          <span>03 / OUR TECHNOLOGY</span>
          <h2>Intelligence behind <b>every scan.</b></h2>
          <p>
            A powerful AI pipeline designed for smarter plant health analysis.
          </p>
        </div>

        <div className="technology-grid">
          <div className="technology-card">
            <span>01</span>
            <div className="tech-icon">▦</div>
            <h3>AI Disease Detection</h3>
            <p>
              Deep learning-based plant disease classification using MobileNetV2.
            </p>
          </div>

          <div className="technology-card">
            <span>02</span>
            <div className="tech-icon">♧</div>
            <h3>Severity Estimation</h3>
            <p>
              A planned extension to estimate affected leaf area and severity.
            </p>
          </div>

          <div className="technology-card">
            <span>03</span>
            <div className="tech-icon">◎</div>
            <h3>Grad-CAM Explainability</h3>
            <p>
              Visualize the image regions that influence AI predictions.
            </p>
          </div>
        </div>
      </section>

      {/* DATASET */}
      <section className="dataset-section" id="dataset">
        <div className="dataset-heading">
          <span>04 / DATASET OVERVIEW</span>
          <h2>Built on plant image data.</h2>
        </div>

        <div className="dataset-grid">
          <div>
            <strong>38</strong>
            <p>Disease Classes</p>
          </div>
          <div>
            <strong>14</strong>
            <p>Crop Species</p>
          </div>
          <div>
            <strong>54,305</strong>
            <p>PlantVillage Images</p>
          </div>
          <div>
            <strong>MobileNetV2</strong>
            <p>AI Architecture</p>
          </div>
        </div>
      </section>

      {/* FOOTER */}
      <footer>
        <div className="footer-brand">
          AgriGuard <span>AI</span>
        </div>
        <p>
          Growing a healthier future through artificial intelligence.
        </p>
        <small>React · FastAPI · TensorFlow · MobileNetV2</small>
        <small>© 2026 AgriGuard AI</small>
      </footer>

    </div>
  );
}

export default App;