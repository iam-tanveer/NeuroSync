"""
api_connected.py
Main FastAPI backend for NeuroSync:
- Real-time Muse 2 EEG DSP + ML state classification (Replay & Live LSL modes)
- Server-Sent Events (SSE) live stream endpoint
- Custom .npz/.csv EEG upload & scenario switching
- SQLite session persistence
- 24-student real-EEG classroom cohort simulation
"""
from __future__ import annotations

import asyncio
import base64
import json
import logging
import math
import os
import sys
import time
from contextlib import asynccontextmanager
from typing import Any, Optional

import joblib
import numpy as np
import uvicorn
from fastapi import APIRouter, FastAPI, HTTPException, Query, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel

BACKEND_DIR = os.path.dirname(os.path.abspath(__file__))
if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)

from classroom_sim import compute_classroom_snapshot, get_cohort_timeline  # noqa: E402
from fetch_data import (  # noqa: E402
    configure_stream,
    get_latest_eeg_data,
    get_stream_status,
    load_custom_eeg_bytes,
    muse_buffer,
    start_streaming,
    stop_streaming,
)
from ml_pipeline import (  # noqa: E402
    CHANNEL_NAMES,
    extract_basic_eeg_features,
    extract_basic_ppg_features,
    flatten_features,
    summarize_eeg_window,
)
from sessions_db import clear_sessions, init_db, list_sessions, record_session  # noqa: E402

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("neurosync.api")

MODEL_PATH = os.path.join(BACKEND_DIR, "mental_state_model.pkl")
SCALER_PATH = os.path.join(BACKEND_DIR, "data_scaler.pkl")
METRICS_PATH = os.path.join(BACKEND_DIR, "model_metrics.json")

model = None
scaler = None
model_metrics: dict[str, Any] = {}

try:
    model = joblib.load(MODEL_PATH)
    scaler = joblib.load(SCALER_PATH)
    if os.path.exists(METRICS_PATH):
        with open(METRICS_PATH, "r", encoding="utf-8") as f:
            model_metrics = json.load(f)
    logger.info("Loaded ML model (%s) and scaler successfully.", type(model).__name__)
except FileNotFoundError:
    logger.warning("Model/scaler artifacts not found in %s; falling back to heuristic mode.", BACKEND_DIR)


# --- Pydantic Schemas ---
class StreamConfigRequest(BaseModel):
    mode: Optional[str] = None
    scenario: Optional[str] = None
    paused: Optional[bool] = None


class UploadEEGRequest(BaseModel):
    filename: str
    content_base64: str


class SessionRecordRequest(BaseModel):
    duration_seconds: int
    avg_focus: float
    avg_stress: float
    avg_calm: float = 0.0
    dominant_state: str = "focus"
    scenario: str = "lecture_arc"
    completed: bool = True


# --- Core Inference ---
def process_dummy_model(eeg_data: np.ndarray) -> dict[str, Any]:
    if eeg_data.size == 0:
        return {
            "primary_state": "neutral",
            "probabilities": {"focus": 0.33, "calm": 0.33, "stress": 0.0, "neutral": 0.34},
            "ppg_metrics": {"bpm": None, "rmssd": None},
            "band_powers": {"delta": 0.0, "theta": 0.0, "alpha": 0.0, "beta": 0.0, "gamma": 0.0},
            "relative_band_powers": {"delta": 20.0, "theta": 20.0, "alpha": 20.0, "beta": 20.0, "gamma": 20.0},
            "cognitive_indices": {
                "engagement_index": 0.0,
                "alpha_theta_ratio": 0.0,
                "stress_ratio": 0.0,
                "frontal_alpha_asymmetry": 0.0,
            },
            "signal_quality": "poor",
            "clean_epoch_ratio": 0.0,
            "waveform_preview": [],
            "stream_status": get_stream_status(),
        }

    eeg_4ch = eeg_data[0:4, :]
    power = float(np.mean(np.square(eeg_4ch)))
    score = math.tanh((power - 50.0) / 50.0)
    focus = max(0.0, 0.5 + 0.5 * score)
    calm = max(0.0, 0.5 - 0.5 * score)
    neutral = max(0.0, 1.0 - (focus + calm))
    total = focus + calm + neutral or 1.0
    probs = {
        "focus": round(focus / total, 4),
        "calm": round(calm / total, 4),
        "stress": 0.0,
        "neutral": round(neutral / total, 4),
    }
    return {
        "primary_state": max(probs, key=probs.get),
        "probabilities": probs,
        "ppg_metrics": {"bpm": None, "rmssd": None},
        "band_powers": {"delta": 0.0, "theta": 0.0, "alpha": 0.0, "beta": 0.0, "gamma": 0.0},
        "relative_band_powers": {"delta": 20.0, "theta": 20.0, "alpha": 20.0, "beta": 20.0, "gamma": 20.0},
        "cognitive_indices": {
            "engagement_index": 0.0,
            "alpha_theta_ratio": 0.0,
            "stress_ratio": 0.0,
            "frontal_alpha_asymmetry": 0.0,
        },
        "signal_quality": "fair",
        "clean_epoch_ratio": 1.0,
        "waveform_preview": [],
        "stream_status": get_stream_status(),
    }


def process_ml_state_detection(eeg_data_samples_x_ch: np.ndarray) -> dict[str, Any]:
    """
    Run full DSP + ML classification on (n_samples, 4) EEG array.
    """
    eeg_sfreq = float(muse_buffer.sampling_rate or 256.0)
    eeg_epochs, filtered_eeg = extract_basic_eeg_features(
        eeg_data_samples_x_ch,
        eeg_sfreq,
        CHANNEL_NAMES,
        epoch_sec=4.0,
        overlap_sec=3.0,
    )
    ppg_features = extract_basic_ppg_features(None, 64.0)
    signal_summary = summarize_eeg_window(
        eeg_epochs,
        filtered_eeg,
        eeg_sfreq,
        CHANNEL_NAMES,
        preview_seconds=3.0,
        preview_points=96,
    )

    if not eeg_epochs or model is None or scaler is None:
        fallback = process_dummy_model(eeg_data_samples_x_ch.T)
        fallback.update(signal_summary)
        return fallback

    X, _ = flatten_features(eeg_epochs, ppg_features, CHANNEL_NAMES, include_ppg=False)
    if X.shape[0] == 0:
        return process_dummy_model(eeg_data_samples_x_ch.T)

    # Validate feature dimension alignment against loaded scaler
    if getattr(scaler, "n_features_in_", X.shape[1]) != X.shape[1]:
        logger.error(
            "Feature count mismatch: pipeline produced %d, model expects %d.",
            X.shape[1],
            scaler.n_features_in_,
        )
        return process_dummy_model(eeg_data_samples_x_ch.T)

    X_scaled = scaler.transform(X)
    epoch_probabilities = model.predict_proba(X_scaled)
    avg_vec = np.mean(epoch_probabilities, axis=0)
    classes = [str(c) for c in model.classes_]

    prob_dict = {classes[i]: round(float(avg_vec[i]), 4) for i in range(len(classes))}
    primary_state = classes[int(np.argmax(avg_vec))]

    for state in ("focus", "calm", "stress", "neutral"):
        prob_dict.setdefault(state, 0.0)

    return {
        "primary_state": primary_state,
        "probabilities": prob_dict,
        "ppg_metrics": ppg_features,
        **signal_summary,
        "stream_status": get_stream_status(),
    }


def _compute_current_insights(window_seconds: int = 10) -> dict[str, Any]:
    raw_eeg = get_latest_eeg_data(window_seconds=window_seconds)
    eeg_4ch = raw_eeg[0:4, :]
    sr = muse_buffer.sampling_rate or 256
    if eeg_4ch.shape[1] < sr * 4:
        return process_dummy_model(eeg_4ch)
    return process_ml_state_detection(eeg_4ch.T)


# --- Lifespan & App ---
@asynccontextmanager
async def lifespan(_app: FastAPI):
    init_db()
    start_streaming()
    logger.info("NeuroSync API started (mode=%s)", get_stream_status()["mode"])
    try:
        yield
    finally:
        stop_streaming()
        logger.info("NeuroSync API stopped.")


app = FastAPI(
    title="NeuroSync BCI API",
    description="Real-time EEG cognitive state monitoring & hardware-free replay API",
    version="3.0.0",
    lifespan=lifespan,
)

extra_origins = [
    o.strip()
    for o in os.getenv("NEUROSYNC_CORS_ORIGINS", "").split(",")
    if o.strip()
]
allowed_origins = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:3000",
    "http://127.0.0.1:3000",
    *extra_origins,
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_methods=["*"],
    allow_headers=["*"],
    allow_credentials=True,
)

router = APIRouter()


@router.get("/health")
def health():
    status = get_stream_status()
    return {
        "status": "ok",
        "muse_streaming": muse_buffer.last_update_time is not None,
        "model_loaded": model is not None and scaler is not None,
        "model_type": type(model).__name__ if model is not None else None,
        **status,
    }


@router.get("/student/insights")
def ml_detect_state(window_seconds: int = Query(10, ge=4, le=60)):
    try:
        return _compute_current_insights(window_seconds=window_seconds)
    except Exception as e:
        logger.exception("Error in /student/insights: %s", e)
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/stream/insights")
async def stream_insights_sse(
    request: Request,
    window_seconds: int = Query(10, ge=4, le=60),
):
    """Server-Sent Events stream pushing student insights + classroom snapshot every 1.2s."""

    async def event_generator():
        started = time.monotonic()
        max_stream_sec = 240.0 if os.getenv("VERCEL") else float("inf")
        while True:
            if await request.is_disconnected():
                break
            try:
                student = _compute_current_insights(window_seconds=window_seconds)
                classroom = compute_classroom_snapshot(model, scaler, student)
                payload = json.dumps({"student": student, "classroom": classroom})
                yield f"data: {payload}\n\n"
            except Exception as exc:
                yield f"event: error\ndata: {json.dumps({'error': str(exc)})}\n\n"
            if (time.monotonic() - started) >= max_stream_sec:
                break
            await asyncio.sleep(1.2)

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )


@router.get("/stream/status")
def stream_status():
    return get_stream_status()


@router.post("/stream/config")
def update_stream_config(req: StreamConfigRequest):
    return configure_stream(mode=req.mode, scenario=req.scenario, paused=req.paused)


@router.post("/stream/upload")
def upload_custom_eeg(req: UploadEEGRequest):
    try:
        raw_bytes = base64.b64decode(req.content_base64)
        return load_custom_eeg_bytes(req.filename, raw_bytes)
    except ValueError as ve:
        raise HTTPException(status_code=400, detail=str(ve))
    except Exception as exc:
        logger.exception("Failed to load uploaded EEG: %s", exc)
        raise HTTPException(status_code=400, detail=f"Invalid EEG file: {exc}")


@router.get("/instructor/summary")
def instructor_summary():
    student = _compute_current_insights(window_seconds=10)
    return compute_classroom_snapshot(model, scaler, student)


@router.get("/instructor/classroom")
def instructor_classroom():
    student = _compute_current_insights(window_seconds=10)
    return compute_classroom_snapshot(model, scaler, student)


@router.get("/instructor/timeline")
def instructor_timeline():
    # Ensure at least one snapshot exists if queried before SSE starts
    if not get_cohort_timeline():
        student = _compute_current_insights(window_seconds=10)
        compute_classroom_snapshot(model, scaler, student)
    return {"points": get_cohort_timeline()}


@router.get("/sessions/history")
def get_sessions_history(limit: int = Query(20, ge=1, le=100)):
    return {"sessions": list_sessions(limit=limit)}


@router.post("/sessions/record")
def create_session_record(req: SessionRecordRequest):
    saved = record_session(
        duration_seconds=req.duration_seconds,
        avg_focus=req.avg_focus,
        avg_stress=req.avg_stress,
        avg_calm=req.avg_calm,
        dominant_state=req.dominant_state,
        scenario=req.scenario,
        completed=req.completed,
    )
    return {"saved": saved}


@router.delete("/sessions/history")
def delete_sessions_history():
    removed = clear_sessions()
    return {"cleared": removed}


@router.get("/model/info")
def get_model_info():
    if model_metrics:
        return model_metrics
    return {
        "chosen_model": type(model).__name__ if model is not None else "HeuristicFallback",
        "classes": [str(c) for c in model.classes_] if model is not None else ["calm", "focus", "stress"],
        "n_features": int(getattr(scaler, "n_features_in_", 0)) if scaler is not None else 0,
    }


app.include_router(router)
app.include_router(router, prefix="/api")


if __name__ == "__main__":
    uvicorn.run(
        "api_connected:app",
        host="127.0.0.1",
        port=8000,
        log_level="info",
        reload=False,
    )
