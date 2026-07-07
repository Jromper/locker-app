@echo off
title LockeR - Bot de Discord
color F0
echo ========================================
echo   LockeR - Bot de Discord
echo ========================================
echo.

REM Buscar Node.js
set NODE_CMD=node.exe
where node.exe >nul 2>&1
if %ERRORLEVEL% NEQ 0 (
    if exist "C:\nodejs\node-v20.18.3-win-x64\node.exe" (
        set NODE_CMD=C:\nodejs\node-v20.18.3-win-x64\node.exe
    ) else (
        echo [ERROR] Node.js no encontrado.
        pause
        exit /b
    )
)

cd /d "%~dp0"
echo [OK] Iniciando bot...
"%NODE_CMD%" bot.js
pause
