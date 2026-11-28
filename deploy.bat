@echo off
cd /d "%~dp0"
title Deploy to Cloudflare Pages

echo ==========================================
echo   Step 1: build
echo ==========================================
echo.
call npm run build
if errorlevel 1 goto FAIL

echo.
echo ==========================================
echo   Step 2: deploy
echo ==========================================
echo.
call npx wrangler pages deploy dist --project-name=before-send
if errorlevel 1 goto FAIL

echo.
echo ==========================================
echo   DONE. Look for the https://xxxx.pages.dev link above.
echo ==========================================
pause
exit /b 0

:FAIL
echo.
echo [ERROR] stopped. Send the red text above to lead.
pause
exit /b 1
