@echo off
cd /d "%~dp0"
title Create .env

if exist ".env" (
  echo .env already exists. Opening it for editing...
) else (
  copy /y "env.example" ".env" >nul
  echo Created .env from env.example
)

echo.
echo Notepad will open. Fill in your real keys, save, close.
echo.
notepad ".env"
pause
