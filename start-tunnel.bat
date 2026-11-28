@echo off
cd /d "%~dp0"
title Cloudflare Tunnel - DO NOT CLOSE THIS WINDOW

if not exist "cloudflared.exe" (
  echo ==========================================
  echo   [X] cloudflared.exe not found
  echo.
  echo   Download it first:
  echo   https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-windows-amd64.exe
  echo.
  echo   Save it into this folder and rename to cloudflared.exe
  echo ==========================================
  pause
  exit /b 1
)

echo ==========================================
echo   Cloudflare Tunnel
echo   Make sure the dev server is already running!
echo   (the other window must show [api] ready and VITE ready)
echo ==========================================
echo.
echo Starting tunnel, wait for the https://xxxx.trycloudflare.com link...
echo.

rem 必须用 127.0.0.1，不能用 localhost。
rem Windows 上 localhost 优先解析成 IPv6 的 ::1，而 Vite 的 host:true 只监听 IPv4 的 0.0.0.0，
rem 两边对不上，cloudflared 会拿到 502 Bad Gateway（Host Error）。
cloudflared.exe tunnel --url http://127.0.0.1:5173

echo.
echo Tunnel stopped.
pause
