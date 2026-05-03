"""
Vehicle Detection Server using YOLOv8 + Traffic Decision Engine
Loads the trained model from models/vehicle_detector_master.pt
Serves a Flask API on port 5000 for real-time vehicle detection
and network-wide traffic optimization decisions.
"""

import io
import json
import base64
import traceback
from pathlib import Path

import cv2
import numpy as np
from PIL import Image
from flask import Flask, request, jsonify
from flask_cors import CORS
from flask.json.provider import DefaultJSONProvider
from ultralytics import YOLO

from chatbot_routes import chatbot_bp



class NumpyJSONProvider(DefaultJSONProvider):
    """Custom JSON provider that handles numpy/pandas types."""

    def default(self, o):
        if isinstance(o, (np.integer,)):
            return int(o)
        if isinstance(o, (np.floating,)):
            return float(o)
        if isinstance(o, (np.bool_,)):
            return bool(o)
        if isinstance(o, np.ndarray):
            return o.tolist()
        return super().default(o)

from traffic_decision_engine import (
    build_traffic_graph,
    generate_network_decisions,
    analyze_network_congestion,
    build_od_matrix,
    optimize_phase_timing,
    estimate_upstream_flow,
    detect_congestion_waves,
    calculate_green_wave,
    identify_corridors,
    build_demand_matrix,
    predict_demand,
    vehicle_counts_to_pcu,
    run_network_simulation,
    run_advanced_analytics,
    run_traffic_predictions,
    VEHICLE_PCU,
)

app = Flask(__name__)
app.json_provider_class = NumpyJSONProvider
app.json = NumpyJSONProvider(app)
CORS(app)

# ── Register AI / NLP blueprints ──
from speech_routes import speech_bp
app.register_blueprint(speech_bp)    # /speech/correct, /speech/health
app.register_blueprint(chatbot_bp)   # /chat, /auth/login, /auth/register

MODEL_PATH = Path(__file__).parent / "models" / "vehicle_detector_master.pt"

LABEL_MAP = {
    # Direct vehicle classes
    "car": "car",
    "bus": "bus",
    "truck": "truck",
    "motorcycle": "motorcycle",
    "motorbike": "motorcycle",
    "motor": "motorcycle",
    "bicycle": "bicycle",
    "bike": "bicycle",
    "van": "van",
    # Three-wheeler variants
    "three-wheeler": "threeWheeler",
    "three_wheeler": "threeWheeler",
    "threewheeler": "threeWheeler",
    "tricycle": "threeWheeler",
    "awning-tricycle": "threeWheeler",
    "auto-rickshaw": "threeWheeler",
    "auto_rickshaw": "threeWheeler",
    "autorickshaw": "threeWheeler",
    "tuk-tuk": "threeWheeler",
    "tuktuk": "threeWheeler",
    # Non-vehicle classes to skip
    "person": None,
    "people": None,
    "pedestrian": None,
    "traffic light": None,
    "stop sign": None,
}

COCO_VEHICLE_IDS = {1: "bicycle", 2: "car", 3: "motorcycle", 5: "bus", 7: "truck"}

BOX_COLORS = {
    "car": (0, 255, 0),
    "bus": (0, 165, 255),
    "truck": (0, 0, 255),
    "motorcycle": (0, 255, 255),
    "bicycle": (255, 0, 255),
    "van": (255, 255, 0),
    "threeWheeler": (255, 0, 128),
    "other": (128, 128, 128),
}

model = None


def load_model():
    global model
    if MODEL_PATH.exists():
        print(f"[INFO] Loading custom model from {MODEL_PATH}")
        model = YOLO(str(MODEL_PATH))
    else:
        print(f"[WARNING] {MODEL_PATH} not found - using pretrained yolov8n.pt")
        model = YOLO("yolov8n.pt")
    print(f"[INFO] Model classes: {model.names}")


def map_label(raw_label, cls_id):
    low = raw_label.lower().strip()
    if low in LABEL_MAP:
        return LABEL_MAP[low]
    if cls_id in COCO_VEHICLE_IDS:
        return COCO_VEHICLE_IDS[cls_id]
    for vtype in ("car", "bus", "truck", "motorcycle", "bicycle", "van"):
        if vtype in low:
            return vtype
    return "other"


def decode_image(image_data):
    if "," in image_data:
        image_data = image_data.split(",", 1)[1]
    img_bytes = base64.b64decode(image_data)
    pil_img = Image.open(io.BytesIO(img_bytes)).convert("RGB")
    return cv2.cvtColor(np.array(pil_img), cv2.COLOR_RGB2BGR)


def encode_image(img):
    _, buf = cv2.imencode(".jpg", img, [cv2.IMWRITE_JPEG_QUALITY, 85])
    return "data:image/jpeg;base64," + base64.b64encode(buf).decode("utf-8")


def run_detection(img, confidence=0.25):
    counts = {k: 0 for k in BOX_COLORS}
    detections = []
    annotated = img.copy()

    results = model.predict(source=img, conf=confidence, iou=0.45, verbose=False, device="cpu")
    if not results or len(results) == 0:
        return counts, detections, annotated

    boxes = results[0].boxes
    if boxes is None:
        return counts, detections, annotated

    for box in boxes:
        cls_id = int(box.cls[0])
        conf = float(box.conf[0])
        x1, y1, x2, y2 = [int(v) for v in box.xyxy[0].tolist()]

        raw_label = model.names.get(cls_id, f"class_{cls_id}")
        vehicle_type = map_label(raw_label, cls_id)

        if vehicle_type is None:
            continue

        counts[vehicle_type] = counts.get(vehicle_type, 0) + 1
        detections.append({
            "class": vehicle_type,
            "rawClass": raw_label,
            "confidence": round(conf, 3),
            "bbox": [x1, y1, x2, y2],
        })

        color = BOX_COLORS.get(vehicle_type, (255, 255, 255))
        cv2.rectangle(annotated, (x1, y1), (x2, y2), color, 2)
        label = f"{vehicle_type} {conf:.2f}"
        (tw, th), _ = cv2.getTextSize(label, cv2.FONT_HERSHEY_SIMPLEX, 0.5, 1)
        cv2.rectangle(annotated, (x1, y1 - th - 8), (x1 + tw + 4, y1), color, -1)
        cv2.putText(annotated, label, (x1 + 2, y1 - 4),
                    cv2.FONT_HERSHEY_SIMPLEX, 0.5, (0, 0, 0), 1, cv2.LINE_AA)

    return counts, detections, annotated


@app.route("/health", methods=["GET"])
def health():
    return jsonify({
        "status": "ok", 
        "model_loaded": model is not None,
        "services": ["traffic", "yolo", "speech", "chatbot"]
    })


@app.route("/detect", methods=["POST"])
def detect():
    if model is None:
        return jsonify({"success": False, "error": "Model not loaded"}), 503

    data = request.get_json(silent=True)
    if not data or "image" not in data:
        return jsonify({"success": False, "error": "No image provided"}), 400

    try:
        conf = max(0.1, min(0.95, float(data.get("confidence", 0.25))))
        img = decode_image(data["image"])
        h, w = img.shape[:2]

        counts, detections, annotated = run_detection(img, conf)
        total = sum(counts.values())

        print(f"[DETECT] {total} vehicles | {counts}")

        return jsonify({
            "success": True,
            "counts": counts,
            "detections": detections,
            "totalCount": total,
            "processedImage": encode_image(annotated),
            "imageSize": {"width": w, "height": h},
        })
    except Exception as e:
        traceback.print_exc()
        return jsonify({"success": False, "error": str(e)}), 500


@app.route("/detect-file", methods=["POST"])
def detect_file():
    if model is None:
        return jsonify({"success": False, "error": "Model not loaded"}), 503
    if "image" not in request.files:
        return jsonify({"success": False, "error": "No 'image' file uploaded"}), 400

    file = request.files["image"]
    pil_img = Image.open(io.BytesIO(file.read())).convert("RGB")
    img = cv2.cvtColor(np.array(pil_img), cv2.COLOR_RGB2BGR)
    conf = max(0.1, min(0.95, float(request.form.get("confidence", 0.25))))

    counts, detections, annotated = run_detection(img, conf)
    total = sum(counts.values())

    print(f"[DETECT-FILE] {total} vehicles | {counts}")

    return jsonify({
        "success": True,
        "counts": counts,
        "detections": detections,
        "totalCount": total,
        "processedImage": encode_image(annotated),
    })


# ════════════════════════════════════════════════════════════════════════════════
# TRAFFIC DECISION ENGINE ENDPOINTS
# ════════════════════════════════════════════════════════════════════════════════

@app.route("/decisions", methods=["POST"])
def network_decisions():
    """
    Master decision endpoint.
    Expects JSON with:
      - junctions: list of junction documents
      - currentCounts: {junctionId: {direction: pcu}}
      - historicalCounts: list of vehicle_count documents (30d)
      - recentRecords: list of recent vehicle_count documents (trend)
    Returns comprehensive network decisions.
    """
    data = request.get_json(silent=True)
    if not data:
        return jsonify({"success": False, "error": "No data provided"}), 400

    try:
        junctions = data.get("junctions", [])
        current_counts = data.get("currentCounts", {})
        historical_counts = data.get("historicalCounts", [])
        recent_records = data.get("recentRecords", [])

        if not junctions:
            return jsonify({"success": False, "error": "No junctions provided"}), 400

        graph = build_traffic_graph(junctions)
        decisions = generate_network_decisions(
            graph, current_counts, historical_counts, recent_records
        )

        print(f"[DECISIONS] Generated for {len(junctions)} junctions, "
              f"avg congestion: {decisions['summary']['networkAvgCongestion']:.2%}")

        return jsonify({"success": True, **decisions})
    except Exception as e:
        traceback.print_exc()
        return jsonify({"success": False, "error": str(e)}), 500


@app.route("/congestion", methods=["POST"])
def congestion_analysis():
    """
    Quick congestion analysis endpoint.
    Expects: junctions + currentCounts
    """
    data = request.get_json(silent=True)
    if not data:
        return jsonify({"success": False, "error": "No data provided"}), 400

    try:
        junctions = data.get("junctions", [])
        current_counts = data.get("currentCounts", {})

        graph = build_traffic_graph(junctions)
        analysis = analyze_network_congestion(graph, current_counts)

        return jsonify({"success": True, **analysis})
    except Exception as e:
        traceback.print_exc()
        return jsonify({"success": False, "error": str(e)}), 500


@app.route("/od-matrix", methods=["POST"])
def od_matrix():
    """
    Origin-Destination flow matrix.
    Expects: junctions + currentCounts
    """
    data = request.get_json(silent=True)
    if not data:
        return jsonify({"success": False, "error": "No data provided"}), 400

    try:
        junctions = data.get("junctions", [])
        current_counts = data.get("currentCounts", {})

        graph = build_traffic_graph(junctions)
        matrix = build_od_matrix(graph, current_counts)

        return jsonify({"success": True, **matrix})
    except Exception as e:
        traceback.print_exc()
        return jsonify({"success": False, "error": str(e)}), 500


@app.route("/optimize-signals", methods=["POST"])
def optimize_signals():
    """
    Optimize signal timing for a specific junction.
    Expects: junction (single doc), currentCounts, upstreamCounts, historicalDemand
    """
    data = request.get_json(silent=True)
    if not data:
        return jsonify({"success": False, "error": "No data provided"}), 400

    try:
        junction = data.get("junction", {})
        current_counts = data.get("currentCounts", {})
        upstream_counts = data.get("upstreamCounts", {})
        historical_demand = data.get("historicalDemand", 50)

        phases = optimize_phase_timing(
            junction, current_counts, upstream_counts, historical_demand
        )

        return jsonify({"success": True, "optimizedPhases": phases})
    except Exception as e:
        traceback.print_exc()
        return jsonify({"success": False, "error": str(e)}), 500


@app.route("/green-wave", methods=["POST"])
def green_wave():
    """
    Calculate green wave offsets for a corridor.
    Expects: junctions + corridor (list of junction IDs) + targetSpeed (km/h)
    """
    data = request.get_json(silent=True)
    if not data:
        return jsonify({"success": False, "error": "No data provided"}), 400

    try:
        junctions = data.get("junctions", [])
        corridor = data.get("corridor", [])
        target_speed = data.get("targetSpeed", 40)

        if len(corridor) < 2:
            return jsonify({"success": False, "error": "Corridor must have at least 2 junctions"}), 400

        graph = build_traffic_graph(junctions)
        offsets = calculate_green_wave(graph, corridor, target_speed)
        corridors = identify_corridors(graph)

        return jsonify({
            "success": True,
            "offsets": offsets,
            "allCorridors": corridors,
        })
    except Exception as e:
        traceback.print_exc()
        return jsonify({"success": False, "error": str(e)}), 500


@app.route("/demand-forecast", methods=["POST"])
def demand_forecast():
    """
    Forecast traffic demand for junctions.
    Expects: junctions + historicalCounts + forecastHours (default 24)
    """
    data = request.get_json(silent=True)
    if not data:
        return jsonify({"success": False, "error": "No data provided"}), 400

    try:
        from datetime import datetime, timedelta

        junctions = data.get("junctions", [])
        historical_counts = data.get("historicalCounts", [])
        forecast_hours = min(72, data.get("forecastHours", 24))

        now = datetime.now()
        forecasts = {}

        for j in junctions:
            jid = j.get("junctionId", "")
            matrix = build_demand_matrix(historical_counts, jid)

            hourly = []
            for h in range(forecast_hours):
                t = now + timedelta(hours=h)
                demand = predict_demand(matrix, t)
                hourly.append({
                    "hour": t.strftime("%Y-%m-%d %H:00"),
                    "predictedPCU": round(demand, 1),
                    "dayOfWeek": t.strftime("%A"),
                })

            # Peak analysis
            demands = [h["predictedPCU"] for h in hourly]
            peak_idx = int(np.argmax(demands)) if demands else 0

            forecasts[jid] = {
                "name": j.get("name", jid),
                "hourly": hourly,
                "peakHour": hourly[peak_idx] if hourly else None,
                "avgDemand": round(float(np.mean(demands)), 1) if demands else 0,
                "maxDemand": round(float(np.max(demands)), 1) if demands else 0,
            }

        return jsonify({"success": True, "forecasts": forecasts})
    except Exception as e:
        traceback.print_exc()
        return jsonify({"success": False, "error": str(e)}), 500


@app.route("/simulate", methods=["POST"])
def simulate_network():
    """
    Run a multi-step network traffic simulation.
    Expects JSON with:
      - junctions: list of junction documents
      - initialCounts: {junctionId: {direction: pcu}} starting state
      - historicalCounts: list of vehicle_count docs (for demand prediction)
      - steps: number of time steps (default 12)
      - stepInterval: minutes per step (default 5)
    Returns step-by-step simulation with decisions, congestion, flow propagation.
    """
    data = request.get_json(silent=True)
    if not data:
        return jsonify({"success": False, "error": "No data provided"}), 400

    try:
        junctions = data.get("junctions", [])
        initial_counts = data.get("initialCounts", {})
        historical_counts = data.get("historicalCounts", [])
        steps = min(60, max(1, data.get("steps", 12)))
        step_interval = min(30, max(1, data.get("stepInterval", 5)))

        if not junctions:
            return jsonify({"success": False, "error": "No junctions provided"}), 400

        graph = build_traffic_graph(junctions)
        result = run_network_simulation(
            graph, initial_counts, historical_counts, steps, step_interval
        )

        print(f"[SIMULATE] {steps} steps × {step_interval}min = {steps * step_interval}min | "
              f"Peak congestion: {result['summary']['peakCongestion']:.2%}")

        return jsonify(result)
    except Exception as e:
        traceback.print_exc()
        return jsonify({"success": False, "error": str(e)}), 500


@app.route("/predictions-engine", methods=["POST"])
def predictions_engine():
    """
    Advanced multi-model traffic prediction engine.
    Expects: junctions, currentCounts, historicalCounts, forecastHours, selectedJunction
    Returns: per-junction predictions from 4 models (pattern, Holt-Winters, GBR, RF)
             with ensemble averaging, direction breakdown, vehicle disaggregation,
             confidence intervals, and model diagnostics.
    """
    data = request.get_json(silent=True)
    if not data:
        return jsonify({"success": False, "error": "No data provided"}), 400

    try:
        junctions = data.get("junctions", [])
        current_counts = data.get("currentCounts", {})
        historical_counts = data.get("historicalCounts", [])
        forecast_hours = min(72, max(1, data.get("forecastHours", 24)))
        selected_junction = data.get("selectedJunction", None)

        if not junctions:
            return jsonify({"success": False, "error": "No junctions provided"}), 400

        result = run_traffic_predictions(
            junctions, historical_counts, current_counts,
            forecast_hours, selected_junction
        )

        print(f"[PREDICTIONS] {len(junctions)} junctions | "
              f"forecast={forecast_hours}h | "
              f"data_points={result['totalDataPoints']} | "
              f"predicted={len(result['predictions'])} junctions")

        return jsonify(result)
    except Exception as e:
        traceback.print_exc()
        return jsonify({"success": False, "error": str(e)}), 500


@app.route("/analytics-engine", methods=["POST"])
def analytics_engine():
    """
    Advanced analytics endpoint combining historical patterns, real-time state,
    anomaly detection, capacity analysis, and AI recommendations.
    Expects: junctions, currentCounts, historicalCounts, daysBack
    """
    data = request.get_json(silent=True)
    if not data:
        return jsonify({"success": False, "error": "No data provided"}), 400

    try:
        junctions = data.get("junctions", [])
        current_counts = data.get("currentCounts", {})
        historical_counts = data.get("historicalCounts", [])
        days_back = min(90, max(1, data.get("daysBack", 30)))

        if not junctions:
            return jsonify({"success": False, "error": "No junctions provided"}), 400

        graph = build_traffic_graph(junctions)
        result = run_advanced_analytics(
            graph, historical_counts, current_counts, days_back
        )

        print(f"[ANALYTICS] {len(junctions)} junctions | "
              f"health={result['networkHealth']} | "
              f"utilization={result['networkUtilization']:.1%} | "
              f"recommendations={len(result['recommendations'])}")

        return jsonify(result)
    except Exception as e:
        traceback.print_exc()
        return jsonify({"success": False, "error": str(e)}), 500


if __name__ == "__main__":
    load_model()
    print("[INFO] ═══════════════════════════════════════════════════════")
    print("[INFO]  ATPMS Unified Server — http://0.0.0.0:5000")
    print("[INFO]  • Traffic / YOLO Detection   →  /detect, /decisions, ...")
    print("[INFO]  • Speech Enhancer             →  /speech/correct")
    print("[INFO]  • AI Chatbot                  →  /chat")
    print("[INFO] ═══════════════════════════════════════════════════════")
    app.run(host="0.0.0.0", port=5000, debug=False)
