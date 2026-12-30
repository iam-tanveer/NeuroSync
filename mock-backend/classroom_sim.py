"""
classroom_sim.py
Simulates a 24-student classroom cohort using staggered 10s windows from
the real Muse 2 EEG recordings and runs the ML model on cohort samples
to compute dynamic instructor metrics, state distributions, and advice.
"""
from __future__ import annotations

from collections import deque
from datetime import datetime
import time
import numpy as np

from fetch_data import get_recording_slice, get_stream_status
from ml_pipeline import (
    CHANNEL_NAMES,
    extract_basic_eeg_features,
    flatten_features,
    summarize_eeg_window,
)

COHORT_SIZE = 24
_timeline_history: deque[dict] = deque(maxlen=40)
_last_timeline_push: float = 0.0

# Cohort mix profiles per scenario
SCENARIO_MIX = {
    "lecture_arc": {
        "calm": [("calm", 14), ("focus", 8), ("stress", 2)],
        "focus": [("focus", 16), ("calm", 5), ("stress", 3)],
        "stress": [("stress", 14), ("focus", 6), ("calm", 4)],
    },
    "calm": [("calm", 19), ("focus", 4), ("stress", 1)],
    "focus": [("focus", 18), ("calm", 4), ("stress", 2)],
    "stress": [("stress", 16), ("focus", 5), ("calm", 3)],
}


def compute_classroom_snapshot(model, scaler, primary_student_result: dict) -> dict:
    """
    Aggregate a 24-student classroom cohort where Student #1 is the live/replayed
    primary stream and Students #2..24 sample staggered 10s slices of real EEG data.
    """
    status = get_stream_status()
    scenario = status.get("scenario", "lecture_arc")
    gt = status.get("ground_truth_label") or primary_student_result.get("primary_state", "focus")

    if scenario == "lecture_arc":
        arc_map = SCENARIO_MIX["lecture_arc"]
        mix = arc_map.get(gt, arc_map["focus"])
    elif scenario in SCENARIO_MIX:
        mix = SCENARIO_MIX[scenario]
    else:
        mix = [(gt if gt in ("calm", "focus", "stress") else "focus", 16), ("calm", 5), ("stress", 3)]

    t_now = time.time()
    student_probs = [primary_student_result["probabilities"]]
    engagement_vals = [
        primary_student_result.get("cognitive_indices", {}).get("engagement_index", 0.5)
    ]
    student_nodes = [
        {
            "id": 1,
            "label": "S-01",
            "state": primary_student_result.get("primary_state", "focus"),
            "focus": round(primary_student_result["probabilities"].get("focus", 0.0) * 100, 1),
            "stress": round(primary_student_result["probabilities"].get("stress", 0.0) * 100, 1),
            "calm": round(primary_student_result["probabilities"].get("calm", 0.0) * 100, 1),
        }
    ]

    # Sample staggered real EEG slices for the remaining 23 cohort students
    slot_labels: list[str] = []
    for lbl, count in mix:
        slot_labels.extend([lbl] * count)
    slot_labels = slot_labels[: COHORT_SIZE - 1]

    for idx, lbl in enumerate(slot_labels):
        offset = (t_now * 0.7 + idx * 3.7) % 50.0
        eeg_slice = get_recording_slice(lbl, offset_sec=offset, duration_sec=8.0)
        if eeg_slice.shape[0] < 256 * 4 or model is None or scaler is None:
            continue
        epochs, filt = extract_basic_eeg_features(
            eeg_slice, 256.0, CHANNEL_NAMES, epoch_sec=4.0, overlap_sec=3.0
        )
        X, _ = flatten_features(epochs, None, CHANNEL_NAMES, include_ppg=False)
        if X.shape[0] == 0:
            continue
        probs = np.mean(model.predict_proba(scaler.transform(X)), axis=0)
        p_dict = {str(c): float(probs[i]) for i, c in enumerate(model.classes_)}
        pred_state = str(model.classes_[int(np.argmax(probs))])
        student_probs.append(p_dict)
        student_nodes.append(
            {
                "id": idx + 2,
                "label": f"S-{idx + 2:02d}",
                "state": pred_state,
                "focus": round(p_dict.get("focus", 0.0) * 100, 1),
                "stress": round(p_dict.get("stress", 0.0) * 100, 1),
                "calm": round(p_dict.get("calm", 0.0) * 100, 1),
            }
        )
        summ = summarize_eeg_window(epochs, filt, 256.0, CHANNEL_NAMES, preview_seconds=1.0, preview_points=10)
        engagement_vals.append(summ["cognitive_indices"]["engagement_index"])

    n_students = max(len(student_probs), 1)
    avg_focus = float(np.mean([p.get("focus", 0.0) for p in student_probs])) * 100.0
    avg_stress = float(np.mean([p.get("stress", 0.0) for p in student_probs])) * 100.0
    avg_calm = float(np.mean([p.get("calm", 0.0) for p in student_probs])) * 100.0
    mean_eng = float(np.mean(engagement_vals))
    # Map engagement index (typically 0.1 - 2.0) smoothly onto 0-100%
    avg_engagement = float(np.clip((mean_eng / (mean_eng + 0.65)) * 100.0, 20.0, 96.0))

    high_stress_count = sum(1 for p in student_probs if p.get("stress", 0.0) >= 0.45)
    high_focus_count = sum(1 for p in student_probs if p.get("focus", 0.0) >= 0.55)
    moderate_focus_count = sum(
        1 for p in student_probs if 0.35 <= p.get("focus", 0.0) < 0.55 and p.get("stress", 0.0) < 0.45
    )
    calm_count = sum(1 for p in student_probs if p.get("calm", 0.0) >= 0.45 and p.get("stress", 0.0) < 0.45)
    wandering_count = max(0, n_students - (high_stress_count + high_focus_count + moderate_focus_count + calm_count))

    def pct(cnt: int) -> int:
        return round((cnt / n_students) * 100)

    state_distribution = [
        {"name": "Highly Focused", "value": pct(high_focus_count), "count": high_focus_count, "color": "#3b82f6"},
        {"name": "Engaged", "value": pct(moderate_focus_count), "count": moderate_focus_count, "color": "#06b6d4"},
        {"name": "Calm / Relaxed", "value": pct(calm_count), "count": calm_count, "color": "#8b5cf6"},
        {"name": "Mind Wandering", "value": pct(wandering_count), "count": wandering_count, "color": "#f59e0b"},
        {"name": "Stressed", "value": pct(high_stress_count), "count": high_stress_count, "color": "#ef4444"},
    ]

    # Dynamic rule-based teaching recommendations derived from live cohort metrics
    if avg_stress >= 42.0 or high_stress_count >= int(n_students * 0.35):
        critical_alert = {
            "title": f"{round((high_stress_count / n_students) * 100)}% of cohort showing elevated cognitive stress",
            "severity": "high",
            "recommendation": "Pause new theory, run a 2-minute guided breathing reset or worked example.",
        }
    elif avg_focus < 38.0:
        critical_alert = {
            "title": f"Class focus dipped to {avg_focus:.0f}%",
            "severity": "medium",
            "recommendation": "Switch to an interactive poll, live coding demo, or peer discussion.",
        }
    else:
        critical_alert = {
            "title": f"Cohort cognitive load is balanced ({avg_focus:.0f}% focus, {avg_stress:.0f}% stress)",
            "severity": "low",
            "recommendation": "Maintain current pacing; ideal window for core problem-solving.",
        }

    snapshot = {
        "module": status.get("phase_label") or "Live Cohort",
        "scenario": scenario,
        "source_mode": status.get("mode", "replay"),
        "students_total": n_students,
        "students_high_stress": high_stress_count,
        "avg_focus": round(avg_focus, 1),
        "avg_stress": round(avg_stress, 1),
        "avg_calm": round(avg_calm, 1),
        "avg_engagement": round(avg_engagement, 1),
        "state_distribution": state_distribution,
        "student_nodes": student_nodes,
        "critical_alert": critical_alert,
        "timestamp": t_now,
    }
    _record_timeline_point(snapshot)
    return snapshot


def _record_timeline_point(snapshot: dict) -> None:
    global _last_timeline_push
    now = snapshot["timestamp"]
    if now - _last_timeline_push < 4.0 and len(_timeline_history) > 0:
        return
    _last_timeline_push = now
    _timeline_history.append(
        {
            "time": datetime.fromtimestamp(now).strftime("%H:%M:%S"),
            "focus": snapshot["avg_focus"],
            "stress": snapshot["avg_stress"],
            "engagement": snapshot["avg_engagement"],
            "calm": snapshot["avg_calm"],
            "topic": snapshot["module"],
        }
    )


def get_cohort_timeline() -> list[dict]:
    return list(_timeline_history)
