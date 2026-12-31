# One-command launcher for NeuroSync Backend (Replay Mode) + Frontend
$ErrorActionPreference = "Stop"

$RootDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$PythonExe = Join-Path $RootDir ".venv\Scripts\python.exe"

if (Test-Path $PythonExe) {
    $PythonCmd = ".venv\Scripts\python.exe"
} else {
    Write-Host "Root .venv not found, falling back to system python..." -ForegroundColor Yellow
    $PythonCmd = "python"
}

Write-Host "Starting NeuroSync FastAPI Backend on http://127.0.0.1:8000 ..." -ForegroundColor Cyan
Start-Process powershell -WorkingDirectory $RootDir -ArgumentList "-NoExit", "-Command", "& '$PythonCmd' -m uvicorn api_connected:app --app-dir mock-backend --host 127.0.0.1 --port 8000"

Write-Host "Starting NeuroSync React UI on http://localhost:3000 ..." -ForegroundColor Green
Start-Process powershell -WorkingDirectory (Join-Path $RootDir "wellbeing-ui") -ArgumentList "-NoExit", "-Command", "npm run dev"
