@echo off
setlocal
set "ROOT=%~dp0"
set "PY=%ROOT%.venv\Scripts\python.exe"

if not exist "%PY%" (
    echo [ERROR] Could not find %PY%
    echo Make sure the virtual environment at .venv exists.
    pause
    exit /b 1
)

echo Starting NeuroSync FastAPI Backend on http://127.0.0.1:8000 ...
start "NeuroSync Backend (Port 8000)" /D "%ROOT%" cmd /k ".venv\Scripts\python.exe -m uvicorn api_connected:app --app-dir mock-backend --host 127.0.0.1 --port 8000"

echo Starting NeuroSync React Frontend on http://localhost:3000 ...
start "NeuroSync Frontend (Port 3000)" /D "%ROOT%wellbeing-ui" cmd /k "npm run dev"

echo.
echo Both servers are launching in separate windows!
echo Open http://localhost:3000 in your browser.
