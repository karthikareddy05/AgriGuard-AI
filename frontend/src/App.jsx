import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.jsx';
import './index.css';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

const storySections = [
  { number: "01", lines: ["Scan a leaf.", "Know instantly."], subcopy: "Upload a photo and get an instant diagnosis — no lab required." },
  { number: "02", lines: ["Just your phone", "camera."], subcopy: "No special equipment. Point, shoot, done." },
  { number: "03", lines: ["Detect diseases.", "Protect crops."], subcopy: "Identify plant diseases before they spread." },
  { number: "04", lines: ["Smarter farming.", "Powered by AI."], subcopy: "Advanced intelligence for healthier crops." },
  { number: "05", lines: ["Catch disease early.", "Seed to harvest."], subcopy: "Protect yield at every growth stage." },
];


const treatmentGuides = [
  {
    match: ["black rot", "black_rot"],
    title: "Black Rot — sanitation and monitoring",
    summary: "Remove infected leaves and any mummified or rotting fruit. Black rot can spread from infected plant material.",
    steps: ["Prune and discard affected leaves and fruit; do not leave them near the plant.", "Keep the area clear of fallen leaves and fruit, and disinfect pruning tools between plants.", "Improve airflow by spacing and pruning appropriately; avoid keeping foliage wet for long periods."],
  },
  {
    match: ["bacterial spot", "bacterial_spot"],
    title: "Bacterial Spot — reduce leaf wetness",
    summary: "Bacterial diseases are not treated by ordinary fungicides. Focus first on sanitation and preventing splash spread.",
    steps: ["Remove badly affected leaves when the plant is dry and dispose of them away from the crop.", "Avoid overhead watering; water near the soil and avoid handling wet plants.", "Clean tools and containers, and seek local agricultural advice before using any copper-based product."],
  },
  {
    match: ["late blight", "late_blight"],
    title: "Late Blight — act quickly",
    summary: "Late blight can spread rapidly in cool, humid conditions. Confirm the diagnosis promptly with a local agriculture expert.",
    steps: ["Separate affected plants where practical and remove badly infected plant material.", "Avoid overhead irrigation and improve air movement around plants.", "Ask a local extension officer about currently registered products for your crop and area; follow the label exactly."],
  },
  {
    match: ["early blight", "early_blight", "leaf mold", "leaf_mold", "septoria"],
    title: "Leaf-spot disease — reduce moisture and remove infected foliage",
    summary: "Several fungal leaf-spot diseases become worse when leaves stay wet and infected debris remains around plants.",
    steps: ["Remove the most affected lower leaves and dispose of them away from the crop.", "Water at the base of the plant, preferably in the morning, and improve spacing and airflow.", "Rotate crops where possible and clear plant debris after harvest."],
  },
  {
    match: ["powdery mildew", "powdery_mildew", "downy mildew", "downy_mildew"],
    title: "Mildew — improve growing conditions",
    summary: "Mildew management depends on the crop and the type of mildew. Avoid dense, poorly ventilated growth.",
    steps: ["Remove heavily affected leaves and dispose of them away from the crop.", "Increase spacing and airflow, and avoid excessive nitrogen fertilization.", "Confirm the mildew type and crop before choosing a treatment with a local expert."],
  },
  {
    match: ["spider mites", "spider_mites", "two-spotted spider mite"],
    title: "Spider Mites — inspect leaf undersides",
    summary: "Spider mites are pests rather than a fungal disease. Check the undersides of leaves for mites, webbing, and stippling.",
    steps: ["Inspect nearby plants and isolate heavily affected potted plants if possible.", "Wash leaf undersides with a gentle stream of water where suitable for the crop.", "Protect beneficial insects and ask a local expert before selecting a miticide."],
  },
  {
    match: ["mosaic virus", "mosaic_virus", "yellow leaf curl", "yellow_leaf_curl", "leaf curl virus"],
    title: "Viral disease — prevent spread",
    summary: "Plant viral diseases generally have no curative spray. Management focuses on preventing spread and controlling insect vectors safely.",
    steps: ["Remove and dispose of confirmed infected plants according to local crop guidance.", "Inspect for insect vectors such as whiteflies or aphids and use locally recommended integrated pest management.", "Clean tools and avoid moving sap from infected plants to healthy plants."],
  },
  {
    match: ["rust"],
    title: "Rust — remove infected foliage and monitor",
    summary: "Rust diseases produce spores on leaves. Sanitation and reducing prolonged leaf wetness can help limit spread.",
    steps: ["Remove badly infected leaves and dispose of them away from the crop.", "Avoid overhead watering and improve spacing and airflow.", "Confirm the crop and rust type with a local expert before choosing a registered treatment."],
  },
];

function getTreatmentGuide(diseaseName) {
  const normalized = String(diseaseName || "").toLowerCase().replaceAll("_", " ");
  return treatmentGuides.find((guide) =>
    guide.match.some((term) => normalized.includes(term.replaceAll("_", " ").toLowerCase()))
  ) || {
    title: "General plant-care steps",
    summary: "The detected label does not have a specific guide in this version. Use careful sanitation and confirm the diagnosis before treatment.",
    steps: ["Keep the plant separate from healthy plants when practical and inspect nearby leaves.", "Remove clearly damaged plant material with clean tools and dispose of it away from the crop.", "Water near the soil, avoid excess leaf wetness, and consult a local agricultural extension officer for crop-specific treatment."],
  };
}

function App() {
  const inputRef = useRef(null);
  const videoRef = useRef(null);
  const cameraStreamRef = useRef(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraError, setCameraError] = useState("");
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [result, setResult] = useState(null);
  const [gradcamImage, setGradcamImage] = useState("");
  const [gradcamError, setGradcamError] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [scanHistory, setScanHistory] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("agriguard_scan_history") || "[]");
    } catch {
      return [];
    }
  });

  // Dashboard summaries are calculated from the same browser scan history.
  const dashboardScans = scanHistory.length;
  const healthyScans = scanHistory.filter((item) =>
    String(item.disease || "").toLowerCase().includes("healthy")
  ).length;
  const diseasedScans = dashboardScans - healthyScans;
  const diseaseCounts = scanHistory.reduce((counts, item) => {
    const disease = String(item.disease || "Unknown").replaceAll("_", " ");
    counts[disease] = (counts[disease] || 0) + 1;
    return counts;
  }, {});
  const diseaseDistribution = Object.entries(diseaseCounts)
    .sort((first, second) => second[1] - first[1])
    .slice(0, 6);
  const mostDetectedDisease = diseaseDistribution[0];
  const recentDashboardScans = scanHistory.slice(0, 5);

  const stopCamera = () => {
    if (cameraStreamRef.current) {
      cameraStreamRef.current.getTracks().forEach((track) => track.stop());
      cameraStreamRef.current = null;
    }
    if (videoRef.current) videoRef.current.srcObject = null;
    setCameraOpen(false);
  };

  const startCamera = async () => {
    setCameraError("");
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError("Camera access is unavailable. Open this site on localhost or HTTPS and try a supported browser.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" } },
        audio: false,
      });
      cameraStreamRef.current = stream;
      setCameraOpen(true);
      // Attach the stream after the camera preview element has rendered.
      window.setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      }, 0);
    } catch (cameraErr) {
      setCameraError(cameraErr.name === "NotAllowedError"
        ? "Camera permission was blocked. Allow camera access in your browser settings and try again."
        : "Could not start the camera. Check that it is connected and not being used by another app.");
    }
  };

  const capturePhoto = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth) {
      setCameraError("Camera is still starting. Please wait a moment and try again.");
      return;
    }
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext("2d").drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob((blob) => {
      if (!blob) {
        setCameraError("Could not capture the photo. Please try again.");
        return;
      }
      handleImage(new File([blob], `agriguard-camera-${Date.now()}.jpg`, { type: "image/jpeg" }));
      stopCamera();
    }, "image/jpeg", 0.92);
  };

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
        "http://127.0.0.1:8001/predict",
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

      // Save a lightweight scan record in this browser (no uploaded image is stored).
      const confidenceValue = Number(predictionData.confidence);
      const historyItem = {
        id: Date.now(),
        date: new Date().toISOString(),
        disease: predictionData.predicted_disease || "Unknown",
        confidence: Number.isFinite(confidenceValue)
          ? (confidenceValue <= 1 ? confidenceValue * 100 : confidenceValue)
          : null,
        severityPercentage: predictionData.severity_percentage ?? null,
        severityLevel: predictionData.severity_level || "Not available",
      };
      setScanHistory((previous) => {
        const updated = [historyItem, ...previous].slice(0, 30);
        try {
          localStorage.setItem("agriguard_scan_history", JSON.stringify(updated));
        } catch (storageError) {
          console.warn("Could not save scan history in this browser.", storageError);
        }
        return updated;
      });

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

  const downloadReport = () => {
    // Opens the browser print dialog; choose "Save as PDF" as the destination.
    window.print();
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

            <div className="camera-actions">
              <button type="button" className="camera-button" onClick={startCamera} disabled={cameraOpen || loading}>
                📷 Open Camera
              </button>
              <span>or</span>
              <button
                type="button"
                className="camera-upload-button"
                onClick={() => inputRef.current?.click()}
                disabled={loading}
                style={{ background: "none", border: "none", padding: 0, color: "inherit", font: "inherit", textDecoration: "underline", cursor: loading ? "not-allowed" : "pointer" }}
              >
                upload an existing photo
              </button>
            </div>

            {cameraOpen && (
              <div className="camera-preview-panel">
                <video ref={videoRef} className="camera-video" autoPlay playsInline muted />
                <div className="camera-controls">
                  <button type="button" className="camera-capture-button" onClick={capturePhoto}>Capture Photo</button>
                  <button type="button" className="camera-cancel-button" onClick={stopCamera}>Close Camera</button>
                </div>
              </div>
            )}
            {cameraError && <p className="camera-error">{cameraError}</p>}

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
                <style>{`
                  @media print {
                    @page { size: A4; margin: 14mm; }
                    body * { visibility: hidden !important; }
                    #agriguard-print-report,
                    #agriguard-print-report * { visibility: visible !important; }
                    #agriguard-print-report {
                      display: block !important;
                      position: absolute !important;
                      left: 0 !important;
                      top: 0 !important;
                      width: 100% !important;
                      color: #17251b !important;
                      background: #ffffff !important;
                      font-family: Arial, sans-serif !important;
                      font-size: 11pt !important;
                      line-height: 1.5 !important;
                    }
                    #agriguard-print-report h1,
                    #agriguard-print-report h2,
                    #agriguard-print-report h3 { color: #173d25 !important; }
                    #agriguard-print-report .print-muted { color: #526457 !important; }
                    #agriguard-print-report .print-section {
                      border: 1px solid #cbd8ce !important;
                      border-radius: 8px !important;
                      padding: 12px !important;
                      margin: 12px 0 !important;
                      break-inside: avoid;
                    }
                    #agriguard-print-report img {
                      max-width: 100% !important;
                      max-height: 260px !important;
                      object-fit: contain !important;
                    }
                    #agriguard-print-report .print-images {
                      display: flex !important;
                      gap: 12px !important;
                    }
                    #agriguard-print-report .print-images figure {
                      flex: 1 !important;
                      margin: 0 !important;
                    }
                    .no-print { display: none !important; }
                  }
                `}</style>
                <div id="agriguard-print-report" style={{ display: "none" }}>
                  <div style={{ borderBottom: "3px solid #78a83b", paddingBottom: 10 }}>
                    <h1 style={{ margin: 0 }}>AgriGuard AI</h1>
                    <p className="print-muted" style={{ margin: "4px 0" }}>Plant Disease Diagnostic Report</p>
                    <small className="print-muted">Generated: {new Date().toLocaleString()}</small>
                  </div>
                  <section className="print-section">
                    <h2 style={{ marginTop: 0 }}>Primary Diagnosis</h2>
                    <h3>{String(result.predicted_disease || "Unknown").replaceAll("_", " ")}</h3>
                    <p><b>Confidence:</b> {typeof result.confidence === "number" ? (result.confidence <= 1 ? (result.confidence * 100).toFixed(2) : result.confidence.toFixed(2)) : result.confidence}%</p>
                    <p><b>Severity index:</b> {result.severity_percentage != null ? `${result.severity_percentage}%` : "Not available"}</p>
                    <p><b>Severity level:</b> {result.severity_level || "Not available"}</p>
                  </section>
                  <section className="print-section">
                    <h2 style={{ marginTop: 0 }}>Top 3 AI Predictions</h2>
                    {Array.isArray(result.top_predictions) && result.top_predictions.length ? (
                      <ol>{result.top_predictions.slice(0, 3).map((item, index) => (
                        <li key={`print-${index}`}>{String(item.disease || "Unknown").replaceAll("_", " ")} — {Number(item.confidence || 0).toFixed(2)}%</li>
                      ))}</ol>
                    ) : <p>Not provided by the model.</p>}
                  </section>
                  <section className="print-section">
                    <h2 style={{ marginTop: 0 }}>Recommended Next Steps</h2>
                    <h3>{getTreatmentGuide(result.predicted_disease).title}</h3>
                    <p>{getTreatmentGuide(result.predicted_disease).summary}</p>
                    <ol>{getTreatmentGuide(result.predicted_disease).steps.map((step, index) => <li key={`print-step-${index}`}>{step}</li>)}</ol>
                    <p><b>Safety:</b> Confirm the disease before applying chemicals. Follow local agricultural guidance and product labels. Do not mix or dose pesticides based on this website.</p>
                  </section>
                  <section className="print-section">
                    <h2 style={{ marginTop: 0 }}>Image Explanation</h2>
                    <div className="print-images">
                      {preview && <figure><figcaption>Original leaf</figcaption><img src={preview} alt="Original uploaded leaf" /></figure>}
                      {gradcamImage && <figure><figcaption>Grad-CAM overlay</figcaption><img src={gradcamImage} alt="Grad-CAM overlay" /></figure>}
                    </div>
                    <p className="print-muted">Grad-CAM highlights image regions that influenced the model prediction. It is not a measurement of disease severity.</p>
                  </section>
                  <p className="print-muted"><b>Disclaimer:</b> AI predictions can be wrong and this report is general information, not a confirmed diagnosis or pesticide prescription. Consult a qualified local agricultural expert.</p>
                </div>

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
                <div className="top-predictions">
                  <style>{`
                    .top-predictions {
                      margin: 20px 0;
                      padding: 22px 24px;
                      background: rgba(17, 43, 29, 0.82);
                      border: 1px solid rgba(177, 255, 49, 0.2);
                      border-radius: 10px;
                    }
                    .top-predictions h4 {
                      margin: 0 0 8px;
                      color: #b1ff31;
                      font-size: 13px;
                      letter-spacing: 2px;
                    }
                    .prediction-subtitle {
                      margin: 0 0 20px;
                      color: #a8b9aa;
                      font-size: 13px;
                      line-height: 1.6;
                    }
                    .prediction-row { margin: 16px 0; }
                    .prediction-info {
                      display: flex;
                      justify-content: space-between;
                      align-items: center;
                      gap: 12px;
                      margin-bottom: 8px;
                      color: #dce9dc;
                      font-size: 13px;
                    }
                    .prediction-info strong {
                      color: #b1ff31;
                      white-space: nowrap;
                    }
                    .prediction-track {
                      height: 7px;
                      overflow: hidden;
                      background: rgba(255,255,255,0.1);
                      border-radius: 20px;
                    }
                    .prediction-fill {
                      height: 100%;
                      background: linear-gradient(90deg, #75bd20, #b1ff31);
                      border-radius: 20px;
                      transition: width 0.5s ease;
                    }
                  `}</style>
                  <h4>TOP 3 AI PREDICTIONS</h4>
                  <p className="prediction-subtitle">
                    The three most likely classifications returned by the AI model.
                  </p>

                  {Array.isArray(result.top_predictions) && result.top_predictions.length > 0 ? (
                    result.top_predictions.slice(0, 3).map((item, index) => {
                      const score = Number(item.confidence) || 0;
                      return (
                        <div className="prediction-row" key={`${item.disease}-${index}`}>
                          <div className="prediction-info">
                            <span>
                              {String(index + 1).padStart(2, "0")} · {String(item.disease || "Unknown").replaceAll("_", " ")}
                            </span>
                            <strong>{score.toFixed(2)}%</strong>
                          </div>
                          <div className="prediction-track">
                            <div
                              className="prediction-fill"
                              style={{ width: `${Math.max(0, Math.min(score, 100))}%` }}
                            />
                          </div>
                        </div>
                      );
                    })
                  ) : (
                    <p className="prediction-subtitle">Top predictions were not included in the backend response.</p>
                  )}
                </div>

                <div className="treatment-box">
                  <style>{`
                    .treatment-box { margin: 20px 0; padding: 24px; background: rgba(17, 43, 29, 0.82); border: 1px solid rgba(177, 255, 49, 0.2); border-radius: 10px; }
                    .treatment-heading { display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; margin-bottom: 16px; }
                    .treatment-heading h4 { margin: 0; color: #b1ff31; font-size: 13px; letter-spacing: 2px; }
                    .treatment-heading span { color: #91a397; font-size: 10px; letter-spacing: 1px; }
                    .treatment-box h3 { margin: 0 0 10px; color: #e4f1e5; font-size: 17px; }
                    .treatment-box p { color: #a8b9aa; font-size: 13px; line-height: 1.7; }
                    .treatment-box ol { padding-left: 22px; margin: 16px 0; color: #dce9dc; }
                    .treatment-box li { padding-left: 5px; margin: 10px 0; font-size: 13px; line-height: 1.65; }
                    .treatment-box li::marker { color: #b1ff31; font-weight: 700; }
                    .treatment-box .treatment-caution { margin: 18px 0 0; padding-top: 14px; border-top: 1px solid rgba(255,255,255,0.1); color: #c4b98c; font-size: 11px; }
                  `}</style>
                  <div className="treatment-heading">
                    <h4>RECOMMENDED NEXT STEPS</h4>
                    <span>GENERAL GUIDANCE</span>
                  </div>
                  <h3>{getTreatmentGuide(result.predicted_disease).title}</h3>
                  <p>{getTreatmentGuide(result.predicted_disease).summary}</p>
                  <ol>
                    {getTreatmentGuide(result.predicted_disease).steps.map((step, index) => (
                      <li key={index}>{step}</li>
                    ))}
                  </ol>
                  <p className="treatment-caution">
                    Important: AI predictions can be wrong. Confirm the disease before applying chemicals. Always follow local agricultural guidance and the product label; do not mix or dose pesticides based on this website.
                  </p>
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

                <button className="analyze-button no-print" onClick={downloadReport} style={{ marginTop: 12 }}>
                  ↓ Download PDF Report
                </button>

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

        {/* SCAN HISTORY */}
        <section className="history-panel" aria-labelledby="history-title">
          <div className="history-heading">
            <div>
              <span className="history-kicker">YOUR RECENT ACTIVITY</span>
              <h2 id="history-title">Disease History</h2>
              <p>Review up to 30 recent scans saved in this browser.</p>
            </div>
            {scanHistory.length > 0 && (
              <button
                className="history-clear"
                onClick={() => {
                  setScanHistory([]);
                  localStorage.removeItem("agriguard_scan_history");
                }}
              >
                Clear history
              </button>
            )}
          </div>

          {scanHistory.length > 0 ? (
            <div className="history-list">
              {scanHistory.map((item) => (
                <article className="history-item" key={item.id}>
                  <div className="history-disease">
                    <span className="history-leaf">✦</span>
                    <div>
                      <h3>{String(item.disease).replaceAll("_", " ")}</h3>
                      <p>{new Date(item.date).toLocaleString()}</p>
                    </div>
                  </div>
                  <div className="history-stat">
                    <span>CONFIDENCE</span>
                    <strong>{item.confidence == null ? "N/A" : `${item.confidence.toFixed(2)}%`}</strong>
                  </div>
                  <div className="history-stat">
                    <span>SEVERITY</span>
                    <strong>{item.severityLevel}</strong>
                    <small>{item.severityPercentage == null ? "" : `${item.severityPercentage}% index`}</small>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="history-empty">
              <span>▤</span>
              <h3>No scans yet</h3>
              <p>Your completed plant disease scans will appear here automatically.</p>
            </div>
          )}
          <p className="history-note">History is stored only in this browser on this device. Clearing browser site data may remove it.</p>
        </section>

        {/* FARMER DASHBOARD */}
        <section className="farmer-dashboard" id="dashboard" aria-labelledby="dashboard-title">
          <div className="dashboard-heading">
            <div>
              <span className="dashboard-kicker">01 / FARMER INSIGHTS</span>
              <h2 id="dashboard-title">Your Farm <span>Dashboard</span></h2>
              <p>A quick overview of the plant scans saved in this browser.</p>
            </div>
            <span className="dashboard-live"><i /> LIVE FROM SCAN HISTORY</span>
          </div>

          <div className="dashboard-metrics">
            <article className="dashboard-card dashboard-total">
              <span className="dashboard-card-label">TOTAL SCANS</span>
              <strong>{dashboardScans}</strong>
              <small>Saved scan records</small>
              <span className="dashboard-card-icon">⌕</span>
            </article>
            <article className="dashboard-card dashboard-healthy">
              <span className="dashboard-card-label">HEALTHY LEAVES</span>
              <strong>{healthyScans}</strong>
              <small>{dashboardScans ? `${Math.round((healthyScans / dashboardScans) * 100)}% of your scans` : "No scan data yet"}</small>
              <span className="dashboard-card-icon">✦</span>
            </article>
            <article className="dashboard-card dashboard-diseased">
              <span className="dashboard-card-label">DISEASED LEAVES</span>
              <strong>{diseasedScans}</strong>
              <small>{dashboardScans ? `${Math.round((diseasedScans / dashboardScans) * 100)}% of your scans` : "No scan data yet"}</small>
              <span className="dashboard-card-icon">⌁</span>
            </article>
            <article className="dashboard-card dashboard-most">
              <span className="dashboard-card-label">MOST DETECTED</span>
              <strong className="dashboard-most-name">
                {mostDetectedDisease ? mostDetectedDisease[0] : "—"}
              </strong>
              <small>{mostDetectedDisease ? `${mostDetectedDisease[1]} scan${mostDetectedDisease[1] === 1 ? "" : "s"}` : "Waiting for first scan"}</small>
              <span className="dashboard-card-icon">◎</span>
            </article>
          </div>

          <div className="dashboard-detail-grid">
            <article className="dashboard-detail-card">
              <div className="dashboard-detail-heading">
                <div>
                  <span>SCAN BREAKDOWN</span>
                  <h3>Disease distribution</h3>
                </div>
                <span className="dashboard-total-count">{dashboardScans} total</span>
              </div>
              {diseaseDistribution.length > 0 ? (
                <div className="dashboard-chart">
                  {diseaseDistribution.map(([disease, count]) => (
                    <div className="dashboard-chart-row" key={disease}>
                      <div className="dashboard-chart-label">
                        <span>{disease}</span>
                        <strong>{count}</strong>
                      </div>
                      <div className="dashboard-chart-track">
                        <div
                          className="dashboard-chart-fill"
                          style={{ width: `${(count / dashboardScans) * 100}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="dashboard-empty">
                  <span>▥</span>
                  <p>Your disease distribution chart will appear after your first scan.</p>
                </div>
              )}
              {diseaseDistribution.length > 0 && diseaseCounts && Object.keys(diseaseCounts).length > 6 && (
                <p className="dashboard-chart-note">Showing the 6 most frequently detected labels.</p>
              )}
            </article>

            <article className="dashboard-detail-card dashboard-activity-card">
              <div className="dashboard-detail-heading">
                <div>
                  <span>LATEST RECORDS</span>
                  <h3>Recent scan activity</h3>
                </div>
                <span className="dashboard-total-count">Last 5</span>
              </div>
              {recentDashboardScans.length > 0 ? (
                <div className="dashboard-activity-list">
                  {recentDashboardScans.map((item) => {
                    const isHealthy = String(item.disease || "").toLowerCase().includes("healthy");
                    return (
                      <div className="dashboard-activity-item" key={item.id}>
                        <span className={`dashboard-activity-dot ${isHealthy ? "is-healthy" : "is-diseased"}`} />
                        <div className="dashboard-activity-copy">
                          <strong>{String(item.disease || "Unknown").replaceAll("_", " ")}</strong>
                          <small>{item.date ? new Date(item.date).toLocaleString() : "Date unavailable"}</small>
                        </div>
                        <span className="dashboard-activity-confidence">
                          {item.confidence == null ? "N/A" : `${Number(item.confidence).toFixed(1)}%`}
                        </span>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="dashboard-empty">
                  <span>◷</span>
                  <p>Your latest scan activity will appear here.</p>
                </div>
              )}
            </article>
          </div>
          <p className="dashboard-footnote">Dashboard figures are based on up to 30 recent scans stored locally in this browser. “Healthy” is counted when the model label contains the word healthy.</p>
        </section>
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