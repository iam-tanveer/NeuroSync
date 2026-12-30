# One-command launcher for NeuroSync Backend (Replay Mode) + Frontend
$ErrorActionPreference = "Stop"

$RootDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$PythonExe = Join-Path $RootDir ".venv\Scripts\python.exe"

if (-not (Test-Path $PythonExe)) {
    Write-Host "Root .venv not found, falling back to system python..." -ForegroundColor Yellow
    $PythonExe = "python"
}

Write-Host "Starting NeuroSync FastAPI Backend on http://127.0.0.1:8000 ..." -ForegroundColor Cyan
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$RootDir'; & '$PythonExe' -m uvicorn api_connected:app --app-dir mock-backend --host 127.0.0.1 --port 8000"

Write-Host "Starting NeuroSync React UI on http://localhost:3000 ..." -ForegroundColor Green
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$RootDir\wellbeing-ui'; npm run dev"
