#!/usr/bin/env python3
"""
fetch_data.py
Dual-mode Muse 2 EEG data provider:
  1) Live LSL stream (via muselsl / Lab Streaming Layer) when hardware is available.
  2) Hardware-free Real-EEG Replay Engine streaming recorded Muse 2 .npz sessions
     (calm, focus, stress, lecture_arc, or custom uploaded EEG) at 256 Hz.
"""
from __future__ import annotations

import io
import os
import threading
import time
from datetime import datetime
from typing import Optional

import numpy as np

try:
    from pylsl import StreamInlet, resolve_byprop

    HAS_PYLSL = True
except Exception:
    HAS_PYLSL = False

_EEG_SR_DEFAULT = 256
_EEG_CHAN_DEFAULT = 4
_MAX_BUFFER_SECONDS = 60

BACKEND_DIR = os.path.dirname(os.path.abspath(__file__))
ROOT_DIR = os.path.dirname(BACKEND_DIR)
_BUNDLED_DATA_DIR = os.path.join(BACKEND_DIR, "data")
DATA_DIR = _BUNDLED_DATA_DIR if os.path.isdir(_BUNDLED_DATA_DIR) else os.path.join(ROOT_DIR, "data")

DEFAULT_RECORDINGS = {
    "calm": os.path.join(DATA_DIR, "calm", "session_calm.npz"),
    "focus": os.path.join(DATA_DIR, "focus", "session_focused.npz"),
    "stress": os.path.join(DATA_DIR, "stress", "session_stressed.npz"),
}

LECTURE_ARC_TIMELINE = [
    ("calm", 15.0, "Warm-up & Introduction"),
    ("focus", 20.0, "Guided Problem Solving"),
    ("stress", 15.0, "High-Load Complex Theory"),
    ("calm", 12.0, "Break & Recovery"),
]


class MuseBuffer:
    def __init__(self, max_seconds: int = _MAX_BUFFER_SECONDS):
        self.lock = threading.Lock()
        self.max_seconds = max_seconds
        self.eeg = np.zeros((_EEG_CHAN_DEFAULT, 0), dtype=np.float32)
        self.ppg = np.zeros((1, 0), dtype=np.float32)
        self.gyro = np.zeros((3, 0), dtype=np.float32)
        self.accel = np.zeros((3, 0), dtype=np.float32)
        self.last_update_time: Optional[float] = None
        self.sampling_rate = _EEG_SR_DEFAULT
        self.channel_names = ["TP9", "AF7", "AF8", "TP10"]
        self.source_mode = "initializing"  # "replay" | "live_lsl" | "initializing"
        self.scenario = "lecture_arc"
        self.ground_truth_label: Optional[str] = None
        self.phase_label: Optional[str] = None
        self.paused = False

    def clear(self) -> None:
        with self.lock:
            self.eeg = np.zeros((_EEG_CHAN_DEFAULT, 0), dtype=np.float32)
            self.last_update_time = None

    def append(self, samples: np.ndarray, timestamp: float) -> None:
        """Append samples shaped (channels, n_samples) or (n_samples, channels)."""
        with self.lock:
            arr = np.atleast_2d(samples).astype(np.float32)
            if arr.shape[0] != _EEG_CHAN_DEFAULT and arr.shape[1] == _EEG_CHAN_DEFAULT:
                arr = arr.T
            if arr.shape[0] > _EEG_CHAN_DEFAULT:
                arr = arr[:_EEG_CHAN_DEFAULT, :]

            if self.eeg.shape[1] == 0:
                self.eeg = arr
            else:
                self.eeg = np.concatenate([self.eeg, arr], axis=1)

            max_samples = int(self.sampling_rate * self.max_seconds)
            if self.eeg.shape[1] > max_samples:
                self.eeg = self.eeg[:, -max_samples:]

            self.last_update_time = timestamp

    def get_last_seconds(self, seconds: float) -> np.ndarray:
        with self.lock:
            sr = int(self.sampling_rate)
            n = int(sr * seconds)
            if self.eeg.shape[1] == 0:
                return np.zeros((_EEG_CHAN_DEFAULT, 0), dtype=np.float32)
            n = min(n, self.eeg.shape[1])
            return self.eeg[:, -n:].copy()

    def get_buffer_seconds(self) -> float:
        with self.lock:
            if self.sampling_rate <= 0:
                return 0.0
            return round(self.eeg.shape[1] / float(self.sampling_rate), 2)


muse_buffer = MuseBuffer()
_stream_thread: Optional[threading.Thread] = None
_stream_stop = threading.Event()
_config_lock = threading.Lock()
_recordings_cache: dict[str, tuple[np.ndarray, float]] = {}
_custom_recording: Optional[tuple[np.ndarray, float, str]] = None
_desired_mode = os.getenv("NEUROSYNC_MODE", "replay" if os.getenv("VERCEL") else "auto").lower()  # "auto" | "replay" | "live"
_replay_cursor_sample = 0
_arc_elapsed_sec = 0.0
_last_wall_tick: float = 0.0


def _load_npz_eeg(path: str) -> tuple[np.ndarray, float]:
    data = np.load(path, allow_pickle=True)
    eeg = data["eeg"] if "eeg" in data else data["eeg.npy"]
    if eeg.shape[0] < eeg.shape[1]:
        eeg = eeg.T
    eeg = eeg[:, :_EEG_CHAN_DEFAULT].astype(np.float32)
    fs = float(_EEG_SR_DEFAULT)
    if "fs" in data:
        fs_arr = np.asarray(data["fs"]).flatten()
        if fs_arr.size > 0 and float(fs_arr[0]) > 0:
            fs = float(fs_arr[0])
    return eeg, fs


def _ensure_recordings_loaded() -> dict[str, tuple[np.ndarray, float]]:
    global _recordings_cache
    if _recordings_cache:
        return _recordings_cache
    for label, path in DEFAULT_RECORDINGS.items():
        if os.path.exists(path):
            _recordings_cache[label] = _load_npz_eeg(path)
    return _recordings_cache


def _get_arc_state(elapsed_sec: float) -> tuple[str, str]:
    total = sum(seg[1] for seg in LECTURE_ARC_TIMELINE)
    pos = elapsed_sec % total
    acc = 0.0
    for state, dur, title in LECTURE_ARC_TIMELINE:
        acc += dur
        if pos < acc:
            return state, title
    return LECTURE_ARC_TIMELINE[0][0], LECTURE_ARC_TIMELINE[0][2]


def _seed_replay_window(seconds: float = 10.0) -> None:
    """Pre-fill the buffer with 10s of the active scenario so UI renders immediately."""
    global _replay_cursor_sample
    recs = _ensure_recordings_loaded()
    with _config_lock:
        scenario = muse_buffer.scenario
        custom = _custom_recording

    if scenario == "custom" and custom is not None:
        eeg, fs, label = custom
        phase = f"Custom Upload ({label})"
    else:
        if scenario == "lecture_arc":
            state, phase = _get_arc_state(_arc_elapsed_sec)
        else:
            state = scenario if scenario in recs else "focus"
            phase = f"Pinned {state.capitalize()} Recording"
        if state not in recs:
            return
        eeg, fs = recs[state]
        label = state

    muse_buffer.clear()
    muse_buffer.sampling_rate = int(fs)
    n_seed = min(int(seconds * fs), eeg.shape[0])
    seed_chunk = eeg[:n_seed, :].T
    muse_buffer.append(seed_chunk, time.time())
    muse_buffer.ground_truth_label = label
    muse_buffer.phase_label = phase
    _replay_cursor_sample = n_seed % eeg.shape[0]


def _try_resolve_lsl(timeout: float = 1.5):
    if not HAS_PYLSL:
        return None
    try:
        streams = resolve_byprop("type", "EEG", timeout=timeout)
        if streams:
            return streams[0]
        streams = resolve_byprop("name", "MockStream", timeout=0.5)
        if streams:
            return streams[0]
    except Exception:
        return None
    return None


def _run_live_lsl(info) -> None:
    inlet = StreamInlet(info, max_chunklen=12)
    sr = info.nominal_srate()
    if sr and sr > 0:
        muse_buffer.sampling_rate = int(sr)
    muse_buffer.source_mode = "live_lsl"
    muse_buffer.ground_truth_label = None
    muse_buffer.phase_label = "Live Muse 2 LSL Stream"

    try:
        while not _stream_stop.is_set() and _desired_mode in ("auto", "live"):
            if muse_buffer.paused:
                time.sleep(0.1)
                continue
            sample, timestamp = inlet.pull_sample(timeout=1.0)
            if sample is None:
                continue
            arr = np.array(sample[:_EEG_CHAN_DEFAULT], dtype=np.float32)
            muse_buffer.append(arr[:, None], timestamp or time.time())
    finally:
        try:
            inlet.close_stream()
        except Exception:
            pass


def _run_replay_loop() -> None:
    global _replay_cursor_sample, _arc_elapsed_sec
    recs = _ensure_recordings_loaded()
    if not recs:
        muse_buffer.source_mode = "error_no_data"
        return

    muse_buffer.source_mode = "replay"
    _seed_replay_window(10.0)

    chunk_sec = 0.125  # 32 samples @ 256 Hz -> smooth 8 Hz updates
    while not _stream_stop.is_set():
        # If user switched explicitly to live mode, break out so supervisor can switch
        if _desired_mode == "live":
            info = _try_resolve_lsl(timeout=1.0)
            if info is not None:
                _run_live_lsl(info)
                if _stream_stop.is_set():
                    break
                muse_buffer.source_mode = "replay"

        if muse_buffer.paused:
            time.sleep(0.1)
            continue

        with _config_lock:
            scenario = muse_buffer.scenario
            custom = _custom_recording

        if scenario == "custom" and custom is not None:
            eeg, fs, gt_label = custom
            phase = f"Custom Upload ({gt_label})"
        else:
            if scenario == "lecture_arc":
                gt_label, phase = _get_arc_state(_arc_elapsed_sec)
            else:
                gt_label = scenario if scenario in recs else "focus"
                phase = f"Pinned {gt_label.capitalize()} Recording"
            eeg, fs = recs[gt_label]

        muse_buffer.sampling_rate = int(fs)
        muse_buffer.ground_truth_label = gt_label
        muse_buffer.phase_label = phase

        step = max(1, int(fs * chunk_sec))
        idx = _replay_cursor_sample % eeg.shape[0]
        end = idx + step
        if end <= eeg.shape[0]:
            chunk = eeg[idx:end, :]
        else:
            wrap = end - eeg.shape[0]
            chunk = np.vstack([eeg[idx:, :], eeg[:wrap, :]])
        _replay_cursor_sample = (idx + step) % eeg.shape[0]
        _arc_elapsed_sec += chunk_sec

        muse_buffer.append(chunk.T, time.time())
        time.sleep(chunk_sec)


def _stream_supervisor_loop() -> None:
    if _desired_mode == "live":
        muse_buffer.source_mode = "waiting_for_lsl"
        while not _stream_stop.is_set() and _desired_mode == "live":
            info = _try_resolve_lsl(timeout=1.5)
            if info is not None:
                _run_live_lsl(info)
                break
            time.sleep(0.5)
        if _stream_stop.is_set():
            return

    _run_replay_loop()


def start_streaming() -> None:
    """Start background data provider (idempotent)."""
    global _stream_thread
    if _stream_thread and _stream_thread.is_alive():
        return
    _stream_stop.clear()
    _ensure_recordings_loaded()
    if _desired_mode != "live":
        muse_buffer.source_mode = "replay"
        _seed_replay_window(10.0)
    _stream_thread = threading.Thread(
        target=_stream_supervisor_loop, name="neurosync-data-stream", daemon=True
    )
    _stream_thread.start()
    time.sleep(0.1)


def stop_streaming() -> None:
    """Stop background data provider."""
    global _stream_thread
    _stream_stop.set()
    if _stream_thread:
        _stream_thread.join(timeout=2.0)
    _stream_thread = None


def configure_stream(
    mode: Optional[str] = None,
    scenario: Optional[str] = None,
    paused: Optional[bool] = None,
) -> dict:
    """Dynamically reconfigure data source mode, replay scenario, or pause state."""
    global _desired_mode, _arc_elapsed_sec
    with _config_lock:
        if mode in ("auto", "replay", "live"):
            _desired_mode = mode
        if scenario in ("lecture_arc", "calm", "focus", "stress", "custom"):
            muse_buffer.scenario = scenario
            if scenario == "lecture_arc":
                _arc_elapsed_sec = 0.0
        if paused is not None:
            muse_buffer.paused = paused

    if scenario is not None and muse_buffer.source_mode != "live_lsl":
        _seed_replay_window(10.0)

    return get_stream_status()


def load_custom_eeg_bytes(filename: str, raw_bytes: bytes) -> dict:
    """
    Parse an uploaded .npz or .csv EEG recording and switch replay to 'custom'.
    Expects 4 channels (TP9, AF7, AF8, TP10) or >=4 numeric columns.
    """
    global _custom_recording
    lower = filename.lower()
    if lower.endswith(".npz"):
        bio = io.BytesIO(raw_bytes)
        data = np.load(bio, allow_pickle=True)
        eeg = data["eeg"] if "eeg" in data else data[data.files[0]]
        if eeg.shape[0] < eeg.shape[1]:
            eeg = eeg.T
        eeg = eeg[:, :_EEG_CHAN_DEFAULT].astype(np.float32)
        fs = float(_EEG_SR_DEFAULT)
        if "fs" in data:
            fs_arr = np.asarray(data["fs"]).flatten()
            if fs_arr.size > 0 and float(fs_arr[0]) > 0:
                fs = float(fs_arr[0])
    elif lower.endswith(".csv"):
        text = raw_bytes.decode("utf-8", errors="ignore")
        lines = [ln.strip() for ln in text.splitlines() if ln.strip()]
        # Skip header row if non-numeric
        start_idx = 0
        try:
            [float(x) for x in lines[0].split(",")[:4]]
        except Exception:
            start_idx = 1
        arr = np.loadtxt(lines[start_idx:], delimiter=",", dtype=np.float32)
        if arr.ndim == 1:
            arr = arr[None, :]
        if arr.shape[1] < _EEG_CHAN_DEFAULT:
            raise ValueError("CSV must contain at least 4 EEG channel columns (TP9, AF7, AF8, TP10).")
        eeg = arr[:, :_EEG_CHAN_DEFAULT]
        fs = float(_EEG_SR_DEFAULT)
    else:
        raise ValueError("Unsupported file format. Please upload a .npz or .csv file.")

    if eeg.shape[0] < int(fs * 2):
        raise ValueError(f"Recording too short ({eeg.shape[0]} samples). Need at least 2 seconds.")

    with _config_lock:
        _custom_recording = (eeg, fs, os.path.basename(filename))
        muse_buffer.scenario = "custom"

    _seed_replay_window(min(10.0, eeg.shape[0] / fs))
    return {
        "filename": os.path.basename(filename),
        "samples": int(eeg.shape[0]),
        "channels": int(eeg.shape[1]),
        "sampling_rate": fs,
        "duration_sec": round(eeg.shape[0] / fs, 2),
        "status": get_stream_status(),
    }


def _advance_replay_if_stale() -> None:
    """Ensure replay data is initialized and advances smoothly even in serverless environments."""
    global _replay_cursor_sample, _arc_elapsed_sec, _last_wall_tick
    if muse_buffer.source_mode == "live_lsl":
        return
    recs = _ensure_recordings_loaded()
    if not recs:
        muse_buffer.source_mode = "error_no_data"
        return

    now = time.time()
    if muse_buffer.source_mode == "initializing" or muse_buffer.get_buffer_seconds() < 4.0:
        muse_buffer.source_mode = "replay"
        _seed_replay_window(10.0)
        _last_wall_tick = now
        return

    if muse_buffer.paused:
        _last_wall_tick = now
        return

    last_ts = muse_buffer.last_update_time or _last_wall_tick or now
    dt = now - last_ts
    # Locally the daemon thread ticks every 0.125s; only step manually if stale (>0.45s).
    if dt < 0.45:
        return

    with _config_lock:
        scenario = muse_buffer.scenario
        custom = _custom_recording

    _arc_elapsed_sec += min(dt, 15.0)
    if scenario == "custom" and custom is not None:
        eeg, fs, gt_label = custom
        phase = f"Custom Upload ({gt_label})"
    else:
        if scenario == "lecture_arc":
            gt_label, phase = _get_arc_state(_arc_elapsed_sec)
        else:
            gt_label = scenario if scenario in recs else "focus"
            phase = f"Pinned {gt_label.capitalize()} Recording"
        eeg, fs = recs[gt_label]

    step = max(1, int(fs * min(dt, 10.0)))
    idx = _replay_cursor_sample % eeg.shape[0]
    end = idx + step
    if end <= eeg.shape[0]:
        chunk = eeg[idx:end, :]
    else:
        wrap = end - eeg.shape[0]
        chunk = np.vstack([eeg[idx:, :], eeg[:wrap, :]])
    _replay_cursor_sample = (idx + step) % eeg.shape[0]
    _last_wall_tick = now

    muse_buffer.sampling_rate = int(fs)
    muse_buffer.ground_truth_label = gt_label
    muse_buffer.phase_label = phase
    muse_buffer.append(chunk.T, now)


def get_stream_status() -> dict:
    _advance_replay_if_stale()
    return {
        "mode": muse_buffer.source_mode,
        "desired_mode": _desired_mode,
        "scenario": muse_buffer.scenario,
        "paused": muse_buffer.paused,
        "sampling_rate": muse_buffer.sampling_rate,
        "buffer_seconds": muse_buffer.get_buffer_seconds(),
        "ground_truth_label": muse_buffer.ground_truth_label,
        "phase_label": muse_buffer.phase_label,
        "pylsl_available": HAS_PYLSL,
    }


def get_latest_eeg_data(window_seconds: int = 10) -> np.ndarray:
    """Return EEG data for the last window_seconds shaped (channels, samples)."""
    _advance_replay_if_stale()
    return muse_buffer.get_last_seconds(window_seconds)


def get_recording_slice(label: str, offset_sec: float, duration_sec: float = 10.0) -> np.ndarray:
    """Helper used by the simulated classroom cohort to sample real EEG slices."""
    recs = _ensure_recordings_loaded()
    if label not in recs:
        return np.zeros((0, _EEG_CHAN_DEFAULT), dtype=np.float32)
    eeg, fs = recs[label]
    n_samples = int(duration_sec * fs)
    start = int((offset_sec * fs) % eeg.shape[0])
    end = start + n_samples
    if end <= eeg.shape[0]:
        return eeg[start:end, :]
    return np.vstack([eeg[start:, :], eeg[: end - eeg.shape[0], :]])


def save_data(duration_seconds: int = 10, delay_seconds: int = 0, filename: Optional[str] = None) -> str:
    """Save a snapshot of the rolling EEG buffer to a compressed .npz file."""
    if filename is None:
        ts = datetime.now().strftime("%Y%m%d_%H%M%S")
        filename = f"muse_data_{ts}.npz"
    start_streaming()
    if delay_seconds:
        time.sleep(delay_seconds)
    eeg = get_latest_eeg_data(duration_seconds)
    out_path = os.path.abspath(filename)
    np.savez_compressed(
        out_path,
        eeg=eeg.T,
        fs=np.array([muse_buffer.sampling_rate], dtype=np.float32),
        ch_names=np.array(muse_buffer.channel_names),
    )
    return out_path
