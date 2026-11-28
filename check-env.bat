@echo off
cd /d "%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -File "check-env.ps1"
echo.
pause
