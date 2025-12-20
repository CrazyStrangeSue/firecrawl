@echo off
REM Genesis Multi-Model Expert Team Platform
REM Windows Server Startup Script

echo 🚀 Starting Genesis Multi-Model Expert Team Platform
echo.

REM Check if virtual environment exists
if not exist "venv" (
    echo ❌ Virtual environment not found
    echo Please run setup_windows.bat first
    pause
    exit /b 1
)

REM Activate virtual environment
echo ⚡ Activating virtual environment...
call venv\Scripts\activate.bat
if errorlevel 1 (
    echo ❌ Failed to activate virtual environment
    pause
    exit /b 1
)

echo ✅ Virtual environment activated
echo.

REM Check if .env file exists and has API keys
echo 🔑 Checking environment configuration...
if not exist .env (
    echo ⚠️  Warning: .env file not found
    echo Using default configuration
) else (
    echo ✅ Environment file found
)

echo.
echo 🌐 Starting FastAPI server...
echo.
echo Server will be available at:
echo - API: http://localhost:8000
echo - Docs: http://localhost:8000/docs  
echo - Health: http://localhost:8000/health
echo - Frontend: http://localhost:8000/frontend/
echo.
echo Press Ctrl+C to stop the server
echo.

REM Start the server
cd backend
python main.py