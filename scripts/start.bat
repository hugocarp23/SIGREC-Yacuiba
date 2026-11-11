@echo off
echo ==========================================================
echo   INICIANDO SISTEMA INTEGRAL SIGREC (WINDOWS HOST)
echo   Yacuiba, Tarija - TEL-420 Sistemas Paralelos UAJMS
echo ==========================================================

set PYTHON_CMD="C:\Users\PC-Solution 23-8-22\AppData\Local\Programs\Python\Python312\python.exe"

echo [1/2] Iniciando Backend FastAPI en http://localhost:8000 ...
start "SIGREC Backend" %PYTHON_CMD% -m uvicorn backend.app.main:app --host 127.0.0.1 --port 8000 --reload

echo [2/2] Iniciando Frontend React/Vite en http://localhost:5173 ...
cd /d d:\proyecto\frontend
start "SIGREC Frontend" npm.cmd run dev

echo ==========================================================
echo   SIGREC ejecutandose correctamente:
echo   - Frontend: http://localhost:5173
echo   - Backend Swagger API: http://localhost:8000/docs
echo ==========================================================
pause
