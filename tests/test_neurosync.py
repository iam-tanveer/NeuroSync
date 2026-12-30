"""
End-to-end automated verification tests for NeuroSync DSP, ML model,
replay engine, session persistence, and FastAPI endpoints.
Run with:
    .venv/Scripts/python.exe -m unittest discover -s tests -v
"""
from __future__ import annotations

import base64
import io
import os
import sys
import tempfile
import time
import unittest

import numpy as np

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BACKEND_DIR = os.path.join(ROOT_DIR, "mock-backend")
if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)

import api_connected  # noqa: E402
from fetch_data import (  # noqa: E402
    configure_stream,
    load_custom_eeg_bytes,
    start_streaming,
    stop_streaming,
)
from ml_pipeline import (  # noqa: E402
    CHANNEL_NAMES,
    extract_basic_eeg_features,
    flatten_features,
    summarize_eeg_window,
)
import sessions_db  # noqa: E402


class TestNeuroSyncPipelineAndAPI(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls._orig_db_path = sessions_db.DB_PATH
        cls._tmp_dir = tempfile.TemporaryDirectory()
        sessions_db.DB_PATH = os.path.join(cls._tmp_dir.name, "test_sessions.db")
        sessions_db.init_db()
        start_streaming()
        time.sleep(0.2)

    @classmethod
    def tearDownClass(cls) -> None:
        stop_streaming()
        sessions_db.DB_PATH = cls._orig_db_path
        cls._tmp_dir.cleanup()

    def test_feature_pipeline_no_tp_duplication(self) -> None:
        calm_path = os.path.join(ROOT_DIR, "data", "calm", "session_calm.npz")
        eeg = np.load(calm_path)["eeg"][:2560, :]
        epochs, filt = extract_basic_eeg_features(eeg, 256.0, CHANNEL_NAMES)
        self.assertGreater(len(epochs), 0)
        X, names = flatten_features(epochs, None, CHANNEL_NAMES)
        # 3 non-redundant channels * (5 log + 5 rel) + 5 neuro ratios = 35
        self.assertEqual(X.shape[1], 35)
        self.assertEqual(len(names), 35)
        self.assertNotIn("TP10_alpha_log", names)

        summary = summarize_eeg_window(epochs, filt, 256.0, CHANNEL_NAMES)
        self.assertAlmostEqual(
            sum(summary["relative_band_powers"].values()), 100.0, delta=0.5
        )
        self.assertGreater(len(summary["waveform_preview"]), 0)

    def test_replay_scenarios_classify_real_eeg(self) -> None:
        for expected in ("calm", "focus", "stress"):
            configure_stream(scenario=expected, paused=False)
            res = api_connected.ml_detect_state(window_seconds=10)
            self.assertEqual(res["primary_state"], expected)
            self.assertGreater(res["probabilities"][expected], 0.5)
            self.assertEqual(res["stream_status"]["ground_truth_label"], expected)

    def test_custom_csv_upload_and_inference(self) -> None:
        t = np.linspace(0, 4.0, 256 * 4)
        # 4 channels synthetic 10 Hz alpha wave
        sig = 30.0 * np.sin(2 * np.pi * 10.0 * t)[:, None] * np.array([[1.0, 0.8, 0.9, -1.0]])
        buf = io.StringIO()
        buf.write("TP9,AF7,AF8,TP10\n")
        np.savetxt(buf, sig, delimiter=",", fmt="%.4f")
        b64 = base64.b64encode(buf.getvalue().encode("utf-8")).decode("ascii")

        upload_res = api_connected.upload_custom_eeg(
            api_connected.UploadEEGRequest(filename="alpha_test.csv", content_base64=b64)
        )
        self.assertEqual(upload_res["samples"], 1024)
        self.assertEqual(upload_res["status"]["scenario"], "custom")
        ins = api_connected.ml_detect_state(window_seconds=10)
        self.assertIn(ins["primary_state"], ("calm", "focus", "stress", "neutral"))

        # Restore lecture_arc
        configure_stream(scenario="lecture_arc", paused=False)

    def test_classroom_and_session_persistence(self) -> None:
        cls_snap = api_connected.instructor_classroom()
        self.assertEqual(cls_snap["students_total"], 24)
        self.assertEqual(len(cls_snap["state_distribution"]), 5)
        tl = api_connected.instructor_timeline()
        self.assertGreaterEqual(len(tl["points"]), 1)

        before = len(api_connected.get_sessions_history(limit=50)["sessions"])
        api_connected.create_session_record(
            api_connected.SessionRecordRequest(
                duration_seconds=120,
                avg_focus=81.5,
                avg_stress=22.0,
                avg_calm=60.0,
                dominant_state="focus",
                scenario="focus",
                completed=True,
            )
        )
        after = len(api_connected.get_sessions_history(limit=50)["sessions"])
        self.assertEqual(after, before + 1)


if __name__ == "__main__":
    unittest.main()
