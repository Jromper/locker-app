@echo off
title LockeR - Gestor de Eventos Aleatorios
color F0
echo ========================================
echo   LockeR - Gestor de Eventos Aleatorios
echo ========================================
echo.

REM Buscar Node.js
set NODE_CMD=node.exe
where node.exe >nul 2>&1
if %ERRORLEVEL% NEQ 0 (
    if exist "C:\nodejs\node-v20.18.3-win-x64\node.exe" (
        set NODE_CMD=C:\nodejs\node-v20.18.3-win-x64\node.exe
    ) else (
        echo [ERROR] Node.js no encontrado. Instalalo desde https://nodejs.org
        pause
        exit /b
    )
)

REM Verificar MySQL en XAMPP
tasklist /FI "IMAGENAME eq mysqld.exe" 2>NUL | find /I "mysqld.exe" >NUL
if %ERRORLEVEL% NEQ 0 (
    if exist "C:\xampp\mysql\bin\mysqld.exe" (
        echo [OK] Iniciando MySQL...
        start /B C:\xampp\mysql\bin\mysqld.exe --console
        timeout /T 5 /NOBREAK >NUL
    ) else (
        echo [WARN] MySQL no encontrado en XAMPP. Asegurate de que MySQL este corriendo.
    )
) else (
    echo [OK] MySQL corriendo.
)

REM Iniciar Lavalink (servidor de audio)
echo [OK] Iniciando Lavalink...
set JAVA_CMD="C:\Program Files\Eclipse Adoptium\jdk-17.0.19.10-hotspot\bin\java.exe"
start "Lavalink" cmd /c %JAVA_CMD% -jar "%~dp0bot\lavalink\Lavalink.jar"
timeout /T 10 /NOBREAK >NUL
echo [OK] Lavalink listo.

REM Iniciar servidor Node.js
echo [OK] Iniciando servidor web...
cd /d "%~dp0backend"
start /B cmd /c ""%NODE_CMD%" server.js"
timeout /T 3 /NOBREAK >NUL

REM Iniciar bot de Discord
echo [OK] Iniciando bot de Discord...
cd /d "%~dp0bot"
start "Bot LockeR" cmd /c "%NODE_CMD% bot.js"

echo.
echo ========================================
echo   Todo iniciado:
echo   - Servidor web: http://localhost:3000
echo   - Lavalink:     puerto 2333
echo   - Bot Discord:  LockeR#2259
echo ========================================
echo.
echo Presiona Ctrl+C en esta ventana para cerrar todo.
echo.
pause >nul
