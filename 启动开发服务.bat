@echo off
chcp 65001 >nul
title 【发送前】开发服务 —— 这个窗口别关！

cd /d "%~dp0"

echo ================================================
echo   发送前 · 本地开发服务
echo   这个窗口一关，网页就打不开了。
echo   用完想停：在这个窗口按 Ctrl+C
echo ================================================
echo.

if not exist node_modules (
  echo 第一次运行，正在安装依赖，可能要几分钟，别关窗口...
  echo.
  call npm install
  if errorlevel 1 (
    echo.
    echo [失败] 依赖安装出错，把上面的红字截图发给 lead。
    pause
    exit /b 1
  )
  echo.
)

echo 正在启动服务，稍等...
echo 启动后浏览器打开：http://localhost:5173/
echo.

call npm run dev

echo.
echo 服务已停止。
pause
