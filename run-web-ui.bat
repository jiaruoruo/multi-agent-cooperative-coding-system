@echo off
cd /d "%~dp0"
chcp 65001 >nul
echo ========================================
echo   多智能体协作系统 - Web UI 启动器
echo ========================================
echo.

REM 检查 node_modules 是否存在
if not exist "node_modules" (
    echo 首次运行，正在安装依赖...
    echo.
    call npm install
    echo.
)

echo 正在启动 Web UI 服务器...
echo.
echo 服务器启动后，请访问: http://localhost:3000
echo.
echo 按 Ctrl+C 可以停止服务器
echo.
echo ========================================
echo.

npm run web

pause
