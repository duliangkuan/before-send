@echo off
cd /d "%~dp0"
title Tunnel - DO NOT CLOSE

if not exist "cloudflared.exe" (
  echo [X] cloudflared.exe not found in this folder.
  echo     Put it next to this bat file.
  pause
  exit /b 1
)

echo Starting tunnel to 127.0.0.1:5173 ...
echo Wait for the line:  https://xxxx.trycloudflare.com
echo.

cloudflared.exe tunnel --url http://127.0.0.1:5173

echo.
echo Tunnel stopped.
pause
