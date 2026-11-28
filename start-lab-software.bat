@echo off
echo Starting Medical Laboratory Management Software...
start "Lab Backend (FastAPI)" cmd /k "cd /d "%~dp0backend" && .venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000"
start "Lab Frontend (Vite)" cmd /k "set PATH=%~dp0..\node;%PATH% && cd /d "%~dp0frontend" && node_modules\.bin\vite.cmd --host 127.0.0.1 --port 5173"
timeout /t 3 >nul
start http://127.0.0.1:5173
