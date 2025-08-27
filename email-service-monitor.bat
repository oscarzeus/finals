@echo off
REM Email Service Health Monitor
REM Checks if the email service is running and restarts if needed

:monitor_loop
cls
echo =====================================
echo   Email Service Health Monitor
echo =====================================
echo Current Time: %date% %time%
echo.

REM Check if service is running
echo 🔍 Checking email service status...
curl -s http://localhost:3001/health >nul 2>&1

if %errorlevel% equ 0 (
    echo ✅ Email service is running and healthy
    echo 🌐 Service URL: http://localhost:3001
    echo 📊 Last check: %time%
) else (
    echo ❌ Email service is not responding
    echo 🔄 Attempting to restart service...
    
    REM Change to email service directory
    cd /d "c:\Users\Dreamex Lab\dreamexdatalab\email-service"
    
    REM Start service in background
    start /min cmd /c "node email-server.js"
    
    echo ⏳ Waiting for service to start...
    timeout /t 5 /nobreak >nul
    
    REM Check again
    curl -s http://localhost:3001/health >nul 2>&1
    if %errorlevel% equ 0 (
        echo ✅ Service restarted successfully
    ) else (
        echo ❌ Failed to restart service
        echo 🔧 Manual intervention required
    )
)

echo.
echo 🔄 Next check in 30 seconds...
echo 🛑 Press Ctrl+C to stop monitoring
echo.

REM Wait 30 seconds before next check
timeout /t 30 /nobreak >nul

goto monitor_loop
