@echo off
echo ========================================
echo  启动 Claude-Codex 多智能体系统 CLI
echo ========================================
echo.

REM 切换到脚本所在目录
cd /d "%~dp0"

REM 检查 node_modules 是否存在
if not exist "node_modules\" (
    echo [1/2] 首次运行，正在安装依赖...
    echo.
    call npm install
    if errorlevel 1 (
        echo.
        echo ❌ 依赖安装失败！
        pause
        exit /b 1
    )
    echo.
    echo ✅ 依赖安装完成！
    echo.
)

echo [2/2] 启动 CLI 工具...
echo.
call npm run cli

if errorlevel 1 (
    echo.
    echo ❌ 程序运行出错！
    pause
    exit /b 1
)

pause
