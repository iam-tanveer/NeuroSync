"""
train_model.py

Trains and evaluates mental-state classifiers (calm, focus, stress) on Muse 2
EEG recordings stored under data/{category}/*.npz.

Key improvements over the original hackathon script:
1. Works directly from repo root by resolving mock-backend/ml_pipeline.py.
2. Reads actual `fs` / `sampling_rates` metadata from .npz files.
3. Eliminates temporal overlap leakage using contiguous purged train/test splits
   and 4-fold blocked temporal cross-validation.
4. Logs honest evaluation metrics, confusion matrix, and top feature importances
   to mock-backend/model_metrics.json.
"""
from __future__ import annotations

import json
import os
import sys
from datetime import datetime, timezone

import joblib
import numpy as np
from sklearn.ensemble import GradientBoostingClassifier, RandomForestClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, classification_report, confusion_matrix
from sklearn.preprocessing import StandardScaler
from sklearn.svm import SVC

ROOT_DIR = os.path.dirname(os.path.abspath(__file__))
BACKEND_DIR = os.path.join(ROOT_DIR, "mock-backend")
if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)

from ml_pipeline import (  # noqa: E402
    CHANNEL_NAMES,
    extract_basic_eeg_features,
    flatten_features,
)

DATA_DIR = os.path.join(ROOT_DIR, "data")
CATEGORIES = ["calm", "focus", "stress"]
MODEL_PATH = os.path.join(BACKEND_DIR, "mental_state_model.pkl")
SCALER_PATH = os.path.join(BACKEND_DIR, "data_scaler.pkl")
METRICS_PATH = os.path.join(BACKEND_DIR, "model_metrics.json")


def _extract_sfreq(data: np.lib.npyio.NpzFile) -> float:
    if "fs" in data:
        fs_arr = np.asarray(data["fs"]).flatten()
        if fs_arr.size > 0 and float(fs_arr[0]) > 0:
            return float(fs_arr[0])
    if "sampling_rates" in data:
        return float(data["sampling_rates"].item().get("eeg", 256.0))
    if "sampling_rates.npy" in data:
        return float(data["sampling_rates.npy"].item().get("eeg", 256.0))
    return 256.0


def _load_recording(file_path: str) -> tuple[np.ndarray, float]:
    data = np.load(file_path, allow_pickle=True)
    if "eeg" in data:
        eeg = data["eeg"]
    elif "eeg.npy" in data:
        eeg = data["eeg.npy"]
    else:
        raise KeyError(f"No 'eeg' array found in {file_path}")

    if eeg.shape[0] < eeg.shape[1]:
        eeg = eeg.T
    eeg = eeg[:, :4]
    sfreq = _extract_sfreq(data)
    return eeg, sfreq


def load_sessions() -> tuple[list[dict], list[str]]:
    """Load each recording and keep per-file temporal structure intact."""
    sessions: list[dict] = []
    feature_names: list[str] = []

    for category in CATEGORIES:
        category_dir = os.path.join(DATA_DIR, category)
        if not os.path.isdir(category_dir):
            continue
        for fname in sorted(os.listdir(category_dir)):
            if not fname.endswith(".npz"):
                continue
            fpath = os.path.join(category_dir, fname)
            eeg, sfreq = _load_recording(fpath)
            epochs, _ = extract_basic_eeg_features(
                eeg, sfreq, CHANNEL_NAMES, epoch_sec=4.0, overlap_sec=3.0
            )
            X, fnames = flatten_features(epochs, None, CHANNEL_NAMES, include_ppg=False)
            if X.shape[0] == 0:
                continue
            if not feature_names:
                feature_names = fnames
            times = np.array([ep["start_time_sec"] for ep in epochs], dtype=np.float64)
            clean_mask = np.array([ep.get("is_clean", True) for ep in epochs], dtype=bool)
            sessions.append(
                {
                    "category": category,
                    "filename": fname,
                    "duration_sec": round(eeg.shape[0] / sfreq, 2),
                    "sfreq": sfreq,
                    "X": X,
                    "y": np.array([category] * X.shape[0]),
                    "times": times,
                    "clean_mask": clean_mask,
                }
            )
            print(
                f"Loaded {category}/{fname}: {eeg.shape[0]} samples @ {sfreq:.0f}Hz -> "
                f"{X.shape[0]} epochs ({int(clean_mask.sum())} clean)"
            )

    return sessions, feature_names


def evaluate_blocked_cv(sessions: list[dict], model_factory, n_blocks: int = 4) -> dict:
    """
    Evaluate using contiguous temporal blocks per session with a 2-second purge
    around test block boundaries so overlapping epochs never leak across folds.
    """
    all_y_true: list[str] = []
    all_y_pred: list[str] = []
    fold_accs: list[float] = []

    epoch_len_sec = 4.0
    for fold in range(n_blocks):
        X_tr_list, y_tr_list, X_te_list, y_te_list = [], [], [], []
        for s in sessions:
            dur = float(s["times"][-1]) + epoch_len_sec
            block_len = dur / n_blocks
            te_start = fold * block_len
            te_end = (fold + 1) * block_len

            t = s["times"]
            test_mask = (t >= te_start) & (t + epoch_len_sec <= te_end + 1e-6)
            # Purge any training epoch that overlaps [te_start, te_end]
            train_mask = ((t + epoch_len_sec <= te_start) | (t >= te_end)) & (~test_mask)

            if np.any(train_mask) and np.any(test_mask):
                X_tr_list.append(s["X"][train_mask])
                y_tr_list.append(s["y"][train_mask])
                X_te_list.append(s["X"][test_mask])
                y_te_list.append(s["y"][test_mask])

        if not X_tr_list or not X_te_list:
            continue

        X_tr = np.vstack(X_tr_list)
        y_tr = np.concatenate(y_tr_list)
        X_te = np.vstack(X_te_list)
        y_te = np.concatenate(y_te_list)

        scaler = StandardScaler()
        X_tr_s = scaler.fit_transform(X_tr)
        X_te_s = scaler.transform(X_te)

        clf = model_factory()
        clf.fit(X_tr_s, y_tr)
        preds = clf.predict(X_te_s)

        fold_accs.append(float(accuracy_score(y_te, preds)))
        all_y_true.extend(y_te.tolist())
        all_y_pred.extend(preds.tolist())

    cm = confusion_matrix(all_y_true, all_y_pred, labels=CATEGORIES)
    report = classification_report(
        all_y_true, all_y_pred, labels=CATEGORIES, output_dict=True, zero_division=0
    )
    return {
        "cv_accuracy_mean": round(float(np.mean(fold_accs)), 4),
        "cv_accuracy_std": round(float(np.std(fold_accs)), 4),
        "fold_accuracies": [round(a, 4) for a in fold_accs],
        "confusion_matrix": cm.tolist(),
        "classification_report": report,
        "n_evaluated_epochs": len(all_y_true),
    }


def main() -> None:
    print("=" * 60)
    print("NeuroSync EEG Mental-State Training & Blocked-CV Benchmark")
    print("=" * 60)

    sessions, feature_names = load_sessions()
    if not sessions:
        print("FATAL ERROR: No .npz sessions found under data/{calm,focus,stress}.")
        sys.exit(1)

    candidates = {
        "RandomForestClassifier": lambda: RandomForestClassifier(
            n_estimators=200, max_depth=8, random_state=42, n_jobs=-1
        ),
        "LogisticRegression": lambda: LogisticRegression(max_iter=1000, random_state=42),
        "SVC_RBF": lambda: SVC(kernel="rbf", probability=True, random_state=42),
        "GradientBoostingClassifier": lambda: GradientBoostingClassifier(random_state=42),
    }

    benchmarks: dict[str, dict] = {}
    print("\n--- Purged 4-Fold Blocked Temporal Cross-Validation ---")
    for name, factory in candidates.items():
        res = evaluate_blocked_cv(sessions, factory, n_blocks=4)
        benchmarks[name] = res
        print(
            f"  {name:<26} | CV Acc: {res['cv_accuracy_mean']*100:5.1f}% "
            f"(±{res['cv_accuracy_std']*100:4.1f}%) | Folds: {res['fold_accuracies']}"
        )

    # Also compute a clean purged temporal holdout (first 70% train, 4s purge, last ~23% test)
    X_tr_h, y_tr_h, X_te_h, y_te_h = [], [], [], []
    for s in sessions:
        n = len(s["times"])
        split_idx = int(n * 0.70)
        purge_end_time = s["times"][split_idx] + 4.0
        train_idx = np.arange(0, split_idx)
        test_idx = np.where(s["times"] >= purge_end_time)[0]
        X_tr_h.append(s["X"][train_idx])
        y_tr_h.append(s["y"][train_idx])
        X_te_h.append(s["X"][test_idx])
        y_te_h.append(s["y"][test_idx])

    X_train_h = np.vstack(X_tr_h)
    y_train_h = np.concatenate(y_tr_h)
    X_test_h = np.vstack(X_te_h)
    y_test_h = np.concatenate(y_te_h)

    scaler_h = StandardScaler()
    X_train_hs = scaler_h.fit_transform(X_train_h)
    X_test_hs = scaler_h.transform(X_test_h)

    rf_holdout = candidates["RandomForestClassifier"]()
    rf_holdout.fit(X_train_hs, y_train_h)
    holdout_preds = rf_holdout.predict(X_test_hs)
    holdout_acc = float(accuracy_score(y_test_h, holdout_preds))
    print(f"\nPurged Temporal Holdout Accuracy (RF, last ~27%): {holdout_acc*100:.2f}%")
    print(classification_report(y_test_h, holdout_preds, labels=CATEGORIES, zero_division=0))

    # Fit production artifact on all clean epochs (or all epochs) for live/replay inference
    X_all = np.vstack([s["X"] for s in sessions])
    y_all = np.concatenate([s["y"] for s in sessions])
    final_scaler = StandardScaler()
    X_all_scaled = final_scaler.fit_transform(X_all)

    best_name = max(benchmarks, key=lambda k: benchmarks[k]["cv_accuracy_mean"])
    # Prefer RandomForest if tied or close for interpretability + calibrated probabilities
    rf_acc = benchmarks["RandomForestClassifier"]["cv_accuracy_mean"]
    chosen_name = (
        "RandomForestClassifier"
        if benchmarks[best_name]["cv_accuracy_mean"] - rf_acc <= 0.03
        else best_name
    )

    final_model = candidates[chosen_name]()
    final_model.fit(X_all_scaled, y_all)

    joblib.dump(final_model, MODEL_PATH)
    joblib.dump(final_scaler, SCALER_PATH)

    # Feature importances (use RF directly if chosen, else holdout RF)
    rf_for_imp = final_model if hasattr(final_model, "feature_importances_") else rf_holdout
    importances = [
        {"feature": fname, "importance": round(float(imp), 4)}
        for fname, imp in sorted(
            zip(feature_names, rf_for_imp.feature_importances_),
            key=lambda x: x[1],
            reverse=True,
        )
    ]

    metrics_payload = {
        "trained_at_utc": datetime.now(timezone.utc).isoformat(),
        "chosen_model": chosen_name,
        "classes": CATEGORIES,
        "n_features": len(feature_names),
        "feature_names": feature_names,
        "total_epochs": int(X_all.shape[0]),
        "sessions": [
            {
                "category": s["category"],
                "filename": s["filename"],
                "duration_sec": s["duration_sec"],
                "epochs": int(s["X"].shape[0]),
                "clean_epochs": int(s["clean_mask"].sum()),
            }
            for s in sessions
        ],
        "evaluation": {
            "method": "4-fold purged blocked temporal CV (2s boundary purge to prevent window overlap leakage)",
            "chosen_model_cv_accuracy": benchmarks[chosen_name]["cv_accuracy_mean"],
            "chosen_model_cv_std": benchmarks[chosen_name]["cv_accuracy_std"],
            "holdout_temporal_accuracy": round(holdout_acc, 4),
            "confusion_matrix": benchmarks[chosen_name]["confusion_matrix"],
            "benchmarks": {
                k: {
                    "cv_accuracy_mean": v["cv_accuracy_mean"],
                    "cv_accuracy_std": v["cv_accuracy_std"],
                    "fold_accuracies": v["fold_accuracies"],
                }
                for k, v in benchmarks.items()
            },
            "dataset_note": (
                "Evaluated on 3 single-subject 60s Muse 2 recordings (180s total). "
                "Cross-subject generalization requires multi-participant training data."
            ),
        },
        "top_features": importances[:10],
    }

    with open(METRICS_PATH, "w", encoding="utf-8") as f:
        json.dump(metrics_payload, f, indent=2)

    print(f"Saved model   -> {MODEL_PATH}")
    print(f"Saved scaler  -> {SCALER_PATH}")
    print(f"Saved metrics -> {METRICS_PATH}")


if __name__ == "__main__":
    main()
