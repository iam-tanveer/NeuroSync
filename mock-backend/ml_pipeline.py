"""
ml_pipeline.py
Signal processing and feature extraction pipeline for NeuroSync (Muse 2 EEG + optional PPG).
"""
from __future__ import annotations

import numpy as np
try:
    import heartpy as hp
except ImportError:
    hp = None
from scipy.signal import butter, filtfilt, iirnotch, welch
from scipy.integrate import trapezoid

CHANNEL_NAMES = np.array(["TP9", "AF7", "AF8", "TP10"])

BANDS = {
    "delta": (1.0, 4.0),
    "theta": (4.0, 8.0),
    "alpha": (8.0, 12.0),
    "beta": (12.0, 30.0),
    "gamma": (30.0, 45.0),
}

EPS = 1e-6


def preprocess_eeg_signal(
    eeg_data: np.ndarray,
    eeg_sfreq: float,
    channel_names: np.ndarray | list[str] = CHANNEL_NAMES,
) -> np.ndarray:
    """
    Apply DC offset removal, linked-mastoid re-referencing (average of TP9 & TP10),
    1-45 Hz 4th-order Butterworth bandpass filtering, and 50/60 Hz notch filtering
    to (n_samples, n_channels) EEG data.
    """
    eeg = np.asarray(eeg_data, dtype=np.float64)
    if eeg.ndim != 2 or eeg.shape[0] < 16:
        return eeg

    ch_list = [str(c) for c in channel_names]
    eeg = eeg - np.mean(eeg, axis=0, keepdims=True)

    # Linked-mastoid re-referencing: preserves clean temporal sensors from being
    # polluted by higher-amplitude frontal eye/EMG noise in AF7/AF8.
    if "TP9" in ch_list and "TP10" in ch_list:
        tp9_idx = ch_list.index("TP9")
        tp10_idx = ch_list.index("TP10")
        if tp9_idx < eeg.shape[1] and tp10_idx < eeg.shape[1]:
            tp_avg = np.mean(eeg[:, [tp9_idx, tp10_idx]], axis=1, keepdims=True)
            eeg = eeg - tp_avg

    nyquist = 0.5 * eeg_sfreq
    bp_low = 1.0
    bp_high = min(45.0, nyquist - 1.0)
    if bp_high > bp_low and eeg.shape[0] > 27:
        b, a = butter(N=4, Wn=[bp_low / nyquist, bp_high / nyquist], btype="bandpass")
        eeg = filtfilt(b, a, eeg, axis=0)

    for notch_freq in (50.0, 60.0):
        if notch_freq < nyquist - 1.0 and eeg.shape[0] > 18:
            b_n, a_n = iirnotch(notch_freq, Q=30.0, fs=eeg_sfreq)
            eeg = filtfilt(b_n, a_n, eeg, axis=0)

    return eeg


def assess_epoch_quality(epoch_data: np.ndarray) -> tuple[bool, str]:
    """
    Check a filtered EEG epoch (samples, channels) for ADC saturation or flatline.
    Returns (is_clean, reason).
    """
    if epoch_data.size == 0:
        return False, "empty"
    if not np.all(np.isfinite(epoch_data)):
        return False, "non_finite"
    max_abs = float(np.max(np.abs(epoch_data)))
    min_std = float(np.min(np.std(epoch_data, axis=0)))
    if min_std < 0.15:
        return False, "flatline"
    if max_abs > 750.0:
        return False, "saturation_artifact"
    return True, "ok"


def extract_basic_eeg_features(
    eeg_data: np.ndarray,
    eeg_sfreq: float,
    channel_names: np.ndarray | list[str] = CHANNEL_NAMES,
    epoch_sec: float = 4.0,
    overlap_sec: float = 3.0,
) -> tuple[list[dict], np.ndarray]:
    """
    Filter EEG and extract per-epoch Welch PSD band powers + quality flags.
    Default 4.0s window with 3.0s overlap yields 0.25 Hz frequency resolution
    at a 1 Hz prediction cadence.
    """
    channel_names = np.asarray(channel_names)
    filtered_eeg = preprocess_eeg_signal(eeg_data, eeg_sfreq, channel_names)

    epoch_samples = max(int(epoch_sec * eeg_sfreq), 32)
    overlap_samples = int(overlap_sec * eeg_sfreq)
    step_samples = max(epoch_samples - overlap_samples, 1)

    all_epochs_features: list[dict] = []
    if filtered_eeg.shape[0] < epoch_samples:
        return all_epochs_features, filtered_eeg

    n_channels = min(filtered_eeg.shape[1], len(channel_names))

    for start in range(0, filtered_eeg.shape[0] - epoch_samples + 1, step_samples):
        end = start + epoch_samples
        epoch_data = filtered_eeg[start:end, :n_channels]
        is_clean, reason = assess_epoch_quality(epoch_data)

        epoch_features: dict = {
            "start_time_sec": round(start / eeg_sfreq, 3),
            "is_clean": is_clean,
            "quality_reason": reason,
        }

        for ch_idx in range(n_channels):
            ch_name = str(channel_names[ch_idx])
            freqs, psd = welch(
                epoch_data[:, ch_idx],
                fs=eeg_sfreq,
                nperseg=min(epoch_samples, max(256, int(eeg_sfreq * 2))),
            )

            ch_features = {}
            for band, (low, high) in BANDS.items():
                band_mask = (freqs >= low) & (freqs <= high)
                if not np.any(band_mask):
                    band_power = 0.0
                else:
                    band_power = float(trapezoid(psd[band_mask], freqs[band_mask]))
                ch_features[band] = max(band_power, 0.0)

            epoch_features[ch_name] = ch_features

        all_epochs_features.append(epoch_features)

    return all_epochs_features, filtered_eeg


def extract_basic_ppg_features(ppg_data: np.ndarray | None, sfreq: float) -> dict:
    """Extract basic time-domain HRV features if PPG is provided."""
    basic_measures = {"bpm": None, "rmssd": None}
    if hp is None or ppg_data is None or getattr(ppg_data, "size", 0) == 0:
        return basic_measures

    try:
        _, measures = hp.process(ppg_data, sample_rate=sfreq)
        basic_measures["bpm"] = measures.get("bpm")
        basic_measures["rmssd"] = measures.get("rmssd")
    except Exception:
        pass

    return basic_measures


def _compute_epoch_neuro_indices(epoch: dict, channel_names: np.ndarray | list[str]) -> dict[str, float]:
    """Compute interpretable cognitive neuroscience ratios for a single epoch."""
    ch_list = [str(c) for c in channel_names if str(c) in epoch]
    if not ch_list:
        return {
            "engagement_index": 0.0,
            "alpha_theta_ratio": 0.0,
            "stress_ratio": 0.0,
            "frontal_alpha_asymmetry": 0.0,
            "frontal_beta_theta_ratio": 0.0,
        }

    mean_bands = {
        band: float(np.mean([epoch[c].get(band, 0.0) for c in ch_list]))
        for band in BANDS
    }
    engagement = mean_bands["beta"] / (mean_bands["alpha"] + mean_bands["theta"] + EPS)
    alpha_theta = mean_bands["alpha"] / (mean_bands["theta"] + EPS)
    stress_ratio = mean_bands["beta"] / (mean_bands["alpha"] + EPS)

    af7 = epoch.get("AF7", {})
    af8 = epoch.get("AF8", {})
    faa = float(
        np.log10(af8.get("alpha", 0.0) + EPS) - np.log10(af7.get("alpha", 0.0) + EPS)
    )
    frontal_beta_theta = (af7.get("beta", 0.0) + af8.get("beta", 0.0)) / (
        af7.get("theta", 0.0) + af8.get("theta", 0.0) + EPS
    )

    return {
        "engagement_index": float(engagement),
        "alpha_theta_ratio": float(alpha_theta),
        "stress_ratio": float(stress_ratio),
        "frontal_alpha_asymmetry": float(faa),
        "frontal_beta_theta_ratio": float(frontal_beta_theta),
    }


def flatten_features(
    eeg_features: list[dict],
    ppg_features: dict | None = None,
    channel_names: np.ndarray | list[str] = CHANNEL_NAMES,
    include_ppg: bool = False,
) -> tuple[np.ndarray, list[str]]:
    """
    Build ML feature matrix X (n_epochs, n_features) using log10 + relative band powers
    for non-redundant channels (TP9, AF7, AF8 — since TP10 is symmetric under linked-mastoid
    referencing) plus cognitive neuroscience ratios.
    """
    if not eeg_features:
        return np.empty((0, 0), dtype=np.float64), []

    # Under linked-mastoid referencing, TP9' = -TP10', so TP10 PSD is identical to TP9.
    # Excluding duplicate TP10 from the ML vector removes collinearity.
    model_channels = [str(c) for c in channel_names if str(c) != "TP10"]
    first_epoch = eeg_features[0]
    active_channels = [c for c in model_channels if c in first_epoch]

    feature_names: list[str] = []
    for ch_name in active_channels:
        for band_name in BANDS:
            feature_names.append(f"{ch_name}_{band_name}_log")
        for band_name in BANDS:
            feature_names.append(f"{ch_name}_{band_name}_rel")

    ratio_keys = [
        "engagement_index",
        "alpha_theta_ratio",
        "stress_ratio",
        "frontal_alpha_asymmetry",
        "frontal_beta_theta_ratio",
    ]
    feature_names.extend(ratio_keys)

    if include_ppg and ppg_features and ppg_features.get("bpm") is not None:
        for k in ppg_features:
            feature_names.append(f"ppg_{k}")

    rows: list[list[float]] = []
    for epoch in eeg_features:
        vec: list[float] = []
        for ch_name in active_channels:
            ch_dict = epoch.get(ch_name, {})
            powers = [max(float(ch_dict.get(b, 0.0)), 0.0) for b in BANDS]
            total = sum(powers) + EPS
            for p in powers:
                vec.append(float(np.log10(p + EPS)))
            for p in powers:
                vec.append(float(p / total))

        indices = _compute_epoch_neuro_indices(epoch, channel_names)
        for rk in ratio_keys:
            vec.append(indices[rk])

        if include_ppg and ppg_features and ppg_features.get("bpm") is not None:
            for k in ppg_features:
                val = ppg_features.get(k)
                vec.append(float(val) if val is not None else 0.0)

        rows.append(vec)

    return np.asarray(rows, dtype=np.float64), feature_names


def summarize_eeg_window(
    eeg_epochs: list[dict],
    filtered_eeg: np.ndarray,
    eeg_sfreq: float,
    channel_names: np.ndarray | list[str] = CHANNEL_NAMES,
    preview_seconds: float = 3.0,
    preview_points: int = 96,
) -> dict:
    """
    Produce band power percentages, cognitive indices, signal quality,
    and a downsampled waveform preview for real-time frontend charts.
    """
    ch_list = [str(c) for c in channel_names]
    if not eeg_epochs:
        return {
            "band_powers": {b: 0.0 for b in BANDS},
            "relative_band_powers": {b: 20.0 for b in BANDS},
            "cognitive_indices": {
                "engagement_index": 0.0,
                "alpha_theta_ratio": 0.0,
                "stress_ratio": 0.0,
                "frontal_alpha_asymmetry": 0.0,
            },
            "signal_quality": "poor",
            "clean_epoch_ratio": 0.0,
            "waveform_preview": [],
        }

    clean_epochs = [e for e in eeg_epochs if e.get("is_clean", True)]
    clean_ratio = len(clean_epochs) / len(eeg_epochs)
    epochs_for_stats = clean_epochs if clean_epochs else eeg_epochs

    abs_powers = {}
    for band in BANDS:
        vals = [
            epoch[c][band]
            for epoch in epochs_for_stats
            for c in ch_list
            if c in epoch and band in epoch[c]
        ]
        abs_powers[band] = round(float(np.mean(vals)) if vals else 0.0, 2)

    total_power = sum(abs_powers.values()) or 1.0
    rel_powers = {
        band: round((val / total_power) * 100.0, 1)
        for band, val in abs_powers.items()
    }

    idx_list = [_compute_epoch_neuro_indices(ep, ch_list) for ep in epochs_for_stats]
    cog_indices = {
        key: round(float(np.mean([d[key] for d in idx_list])), 3)
        for key in (
            "engagement_index",
            "alpha_theta_ratio",
            "stress_ratio",
            "frontal_alpha_asymmetry",
        )
    }

    if clean_ratio >= 0.75:
        quality = "good"
    elif clean_ratio >= 0.4:
        quality = "fair"
    else:
        quality = "poor"

    waveform: list[dict] = []
    if filtered_eeg.ndim == 2 and filtered_eeg.shape[0] > 0:
        n_preview_samples = min(int(preview_seconds * eeg_sfreq), filtered_eeg.shape[0])
        tail = filtered_eeg[-n_preview_samples:, : len(ch_list)]
        step = max(1, n_preview_samples // preview_points)
        sampled = tail[::step]
        for i, row in enumerate(sampled):
            t_sec = round((i * step) / eeg_sfreq, 2)
            point = {"t": f"{t_sec:.1f}s"}
            for ci, cname in enumerate(ch_list[: row.shape[0]]):
                point[cname] = round(float(row[ci]), 2)
            waveform.append(point)

    return {
        "band_powers": abs_powers,
        "relative_band_powers": rel_powers,
        "cognitive_indices": cog_indices,
        "signal_quality": quality,
        "clean_epoch_ratio": round(clean_ratio, 2),
        "waveform_preview": waveform,
    }
