@echo off
echo ========================================
echo  运行嵌入式开发完整演示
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

echo [2/2] 运行嵌入式开发演示...
echo 将自动生成 6 个嵌入式代码文件到 generated_code 目录
echo.
call npm run example:embedded

if errorlevel 1 (
    echo.
    echo ❌ 程序运行出错！
    pause
    exit /b 1
)

echo.
echo ========================================
echo  演示运行完成！
echo ========================================
pause
