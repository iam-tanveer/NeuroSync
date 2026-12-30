"""
sessions_db.py
Lightweight SQLite persistence for completed student EEG sessions.
Stores only real sessions recorded from the Live EEG Studio (no fake seed data).
"""
from __future__ import annotations

import os
import sqlite3
import tempfile
import threading
from datetime import datetime, timezone
from typing import Optional

_LOCAL_DB_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), "neurosync_sessions.db")
DB_PATH = os.getenv("NEUROSYNC_DB_PATH") or (
    os.path.join(tempfile.gettempdir(), "neurosync_sessions.db")
    if os.getenv("VERCEL")
    else _LOCAL_DB_PATH
)
_db_lock = threading.Lock()


def _get_conn() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    return conn


def init_db() -> None:
    with _db_lock:
        conn = _get_conn()
        try:
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS sessions (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    created_at TEXT NOT NULL,
                    date_label TEXT NOT NULL,
                    duration_minutes INTEGER NOT NULL,
                    duration_seconds INTEGER NOT NULL DEFAULT 60,
                    avg_focus REAL NOT NULL,
                    avg_stress REAL NOT NULL,
                    avg_calm REAL NOT NULL,
                    dominant_state TEXT NOT NULL,
                    scenario TEXT NOT NULL,
                    completed INTEGER NOT NULL DEFAULT 1
                )
                """
            )
            cols = {r[1] for r in conn.execute("PRAGMA table_info(sessions)").fetchall()}
            if "duration_seconds" not in cols:
                conn.execute("ALTER TABLE sessions ADD COLUMN duration_seconds INTEGER NOT NULL DEFAULT 60")
            conn.commit()
        finally:
            conn.close()


def list_sessions(limit: int = 30) -> list[dict]:
    init_db()
    with _db_lock:
        conn = _get_conn()
        try:
            rows = conn.execute(
                "SELECT * FROM sessions ORDER BY id DESC LIMIT ?", (limit,)
            ).fetchall()
            result = []
            for r in reversed(rows):
                result.append(
                    {
                        "id": r["id"],
                        "created_at": r["created_at"],
                        "date": r["date_label"],
                        "duration": r["duration_minutes"],
                        "durationSeconds": r["duration_seconds"],
                        "avgFocus": round(float(r["avg_focus"]), 1),
                        "avgStress": round(float(r["avg_stress"]), 1),
                        "avgCalm": round(float(r["avg_calm"]), 1),
                        "dominantState": r["dominant_state"],
                        "scenario": r["scenario"],
                        "completed": bool(r["completed"]),
                    }
                )
            return result
        finally:
            conn.close()


def record_session(
    duration_seconds: int,
    avg_focus: float,
    avg_stress: float,
    avg_calm: float,
    dominant_state: str,
    scenario: str = "replay",
    completed: bool = True,
    date_label: Optional[str] = None,
) -> dict:
    init_db()
    now = datetime.now(timezone.utc)
    if date_label is None:
        date_label = now.strftime("%b %d %H:%M")
    duration_minutes = max(1, round(duration_seconds / 60))
    with _db_lock:
        conn = _get_conn()
        try:
            cur = conn.execute(
                """
                INSERT INTO sessions (
                    created_at, date_label, duration_minutes, duration_seconds,
                    avg_focus, avg_stress, avg_calm,
                    dominant_state, scenario, completed
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    now.isoformat(),
                    date_label,
                    duration_minutes,
                    int(duration_seconds),
                    float(avg_focus),
                    float(avg_stress),
                    float(avg_calm),
                    dominant_state,
                    scenario,
                    1 if completed else 0,
                ),
            )
            conn.commit()
            row_id = cur.lastrowid
            return {
                "id": row_id,
                "created_at": now.isoformat(),
                "date": date_label,
                "duration": duration_minutes,
                "durationSeconds": int(duration_seconds),
                "avgFocus": round(float(avg_focus), 1),
                "avgStress": round(float(avg_stress), 1),
                "avgCalm": round(float(avg_calm), 1),
                "dominantState": dominant_state,
                "scenario": scenario,
                "completed": completed,
            }
        finally:
            conn.close()


def clear_sessions() -> int:
    init_db()
    with _db_lock:
        conn = _get_conn()
        try:
            cur = conn.execute("DELETE FROM sessions")
            conn.commit()
            return cur.rowcount
        finally:
            conn.close()
