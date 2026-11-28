@echo off
cd /d "%~dp0"
title Before-Send DEV SERVER - DO NOT CLOSE THIS WINDOW

echo ==========================================
echo   Before-Send dev server (web + api)
echo   Keep this window open.
echo   Stop: press Ctrl+C in this window
echo ==========================================
echo.

rem 关键依赖缺失就装。不能只看 node_modules 是否存在 ——
rem 新加了依赖时 node_modules 已经在了，但里面没有 fastify。
if not exist "node_modules\fastify" goto INSTALL
if not exist "node_modules\concurrently" goto INSTALL
if not exist "node_modules\tsx" goto INSTALL
goto READY

:INSTALL
echo Installing / updating dependencies, please wait...
echo.
call npm install
if errorlevel 1 goto FAIL
echo.

:READY
if not exist ".env" (
  echo [WARN] .env not found. Run init-env.bat first, then start again.
  echo.
  pause
  exit /b 1
)

echo Starting web (5173) and api (3001)...
echo Look for: [api] ready on http://127.0.0.1:3001
echo.
call npm run dev:all
goto END

:FAIL
echo.
echo [ERROR] npm install failed. Send the red text above to lead.
pause
exit /b 1

:END
echo.
echo Server stopped.
pause
