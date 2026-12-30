# NeuroSync — Real-Time EEG Cognitive Workload & Focus Monitor

> Originally built for **NatHacks**, NeuroSync is an end-to-end Brain-Computer Interface (BCI) web application that classifies cognitive states (**Calm**, **Focus**, **Stress**) from 4-channel **Muse 2** EEG streams (`TP9`, `AF7`, `AF8`, `TP10` @ 256 Hz) and surfaces real-time telemetry for both **Students** and **Instructors**.

---

## Hardware-Free Demo Mode (No Headset Required)

Don't have a Muse 2 on hand? NeuroSync automatically runs in **Hardware-Free Replay Mode** using real 60-second Muse 2 `.npz` recordings stored in `data/{calm,focus,stress}/`:

- **Live Replay Scenarios:** Switch seamlessly between `Lecture Arc` (Calm → Focus → Stress → Recovery), `Calm`, `Focus`, and `Stress`, or **upload your own `.npz` / `.csv` EEG file** directly from the UI.
- **Ground Truth vs. Prediction:** In Replay Mode, the UI displays the recording's ground-truth label alongside the live ML classifier output.
- **24-Student Cohort Simulation:** The Instructor Dashboard evaluates staggered real-EEG windows across a 24-student cohort to drive live class averages, state distributions, and rule-based teaching interventions.
- **Live Muse 2 LSL Support:** When a real `muselsl` / LSL EEG stream is present (`NEUROSYNC_MODE=live` or `auto`), the backend switches seamlessly to live hardware ingestion.

---

## Architecture

```mermaid
flowchart LR
  A["Muse 2 LSL Stream (256 Hz)"] --> B["fetch_data.py (Rolling 60s Ring Buffer)"]
  C["Real Muse 2 .npz Replay / Custom Upload"] --> B
  B --> D["ml_pipeline.py (CAR/Mastoid Re-ref, 1-45Hz BP, 50/60Hz Notch, Welch PSD)"]
  D --> E["Trained Classifier (LogReg / RF + StandardScaler)"]
  E --> F["FastAPI + SSE Stream (/stream/insights, /instructor/classroom)"]
  D --> F
  F --> G["SQLite Session Store (sessions_db.py)"]
  F --> H["React + Vite + Recharts UI (Student & Instructor Dashboards)"]
```

---

## Signal Processing & ML Pipeline

1. **Preprocessing (`mock-backend/ml_pipeline.py`):**
   - Per-channel DC offset removal + **linked-mastoid re-referencing** (`(TP9 + TP10) / 2`) to isolate brain signal from common-mode drift without letting high-amplitude frontal artifacts (`AF7`/`AF8`) pollute temporal channels.
   - 4th-order Butterworth **1–45 Hz bandpass** + **50/60 Hz notch filters** (`scipy.signal.filtfilt`).
   - Epoch-level **signal quality assessment** (flatline and ADC saturation detection).
2. **Feature Engineering (35 EEG features per 4s epoch, 1s step):**
   - `log10` and relative Welch PSD band powers across **Delta (1–4 Hz)**, **Theta (4–8 Hz)**, **Alpha (8–12 Hz)**, **Beta (12–30 Hz)**, and **Gamma (30–45 Hz)** on non-redundant channels (`TP9`, `AF7`, `AF8`).
   - Neuroscience ratios: **Engagement Index** $\beta / (\alpha + \theta)$, **Alpha/Theta Ratio**, **Stress Ratio** $\beta / \alpha$, **Frontal Alpha Asymmetry** $\log_{10}(\text{AF8}_\alpha) - \log_{10}(\text{AF7}_\alpha)$, and **Frontal Beta/Theta Ratio**.
3. **Leakage-Free Validation (`train_model.py`):**
   - Uses **4-fold purged blocked temporal cross-validation** (purging overlapping 4s window boundaries between train/test blocks) rather than naive shuffled splits on overlapping epochs.
   - Current benchmark on the 3 × 60s single-subject Muse 2 recordings: **81.9% (±3.1%)** blocked-CV accuracy with `LogisticRegression` (outperforming `RandomForestClassifier` at 75.0% and `GradientBoostingClassifier` at 75.7%). Full metrics and feature importances are saved in `mock-backend/model_metrics.json` and viewable in the UI's **ML & DSP Card**.

---

## Quickstart

### Option 1: One-Command Launch (Windows)
Double-click `start_demo.bat` or run from terminal:
```powershell
.\start_demo.bat
```
*(Or in PowerShell: `.\start_demo.ps1`)*

### Option 2: Manual Setup
**1. Start the FastAPI Backend**
```powershell
.\.venv\Scripts\python.exe -m uvicorn api_connected:app --app-dir mock-backend --host 127.0.0.1 --port 8000
```
API docs: http://127.0.0.1:8000/docs

**2. Start the React Frontend**
```powershell
cd wellbeing-ui
npm install
npm run dev
```
Open http://localhost:3000

**3. Re-train & Benchmark the ML Model**
```powershell
.\.venv\Scripts\python.exe train_model.py
```

**4. Run Automated Tests**
```powershell
.\.venv\Scripts\python.exe -m unittest discover -s tests -v
```

---

## Project Structure

- `data/{calm,focus,stress}/` — Recorded 60s 4-channel Muse 2 EEG `.npz` sessions
- `train_model.py` — Purged blocked-CV training & benchmarking pipeline
- `mock-backend/ml_pipeline.py` — EEG filtering, artifact detection, Welch PSD, and neuro-index extraction
- `mock-backend/fetch_data.py` — Dual-mode LSL + real-EEG replay streamer & custom `.npz`/`.csv` loader
- `mock-backend/classroom_sim.py` — 24-student real-EEG cohort aggregator & dynamic instructor insights
- `mock-backend/sessions_db.py` — SQLite session persistence
- `mock-backend/api_connected.py` — FastAPI server + SSE real-time stream
- `wellbeing-ui/` — React + TypeScript + Tailwind + Recharts Student & Instructor dashboards
- `tests/test_neurosync.py` — Unit and integration tests for DSP, replay, upload, and persistence
