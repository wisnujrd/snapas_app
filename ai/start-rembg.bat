@echo off
cd /d "%~dp0"
set REMBG_MODEL=birefnet-general-lite
set REMBG_POST_PROCESS=0
.venv\Scripts\python.exe rembg_server.py
pause 