@echo off
echo ================================================
echo   Claude-Codex 多智能体协作系统 - Web服务器
echo ================================================
echo.

cd /d "%~dp0"
echo 当前目录: %CD%
echo.

echo 检查依赖...
if not exist "node_modules\axios" (
    echo 正在安装依赖...
    call npm install
    echo.
)

echo 正在启动Web服务器...
echo.

node_modules\.bin\ts-node --transpile-only web-server.ts

pause
