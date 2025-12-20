@echo off
REM Genesis Multi-Model Expert Team Platform
REM Windows Virtual Environment Setup Script

echo 🚀 Setting up Genesis Multi-Model Expert Team Platform
echo.

REM Check if Python 3.11.11 is installed
python --version
if errorlevel 1 (
    echo ❌ Python 3.11.11 is not installed or not in PATH
    echo Please install Python 3.11.11 from https://www.python.org/downloads/
    pause
    exit /b 1
)

echo ✅ Python found
echo.

REM Create virtual environment
echo 📦 Creating virtual environment...
python -m venv venv
if errorlevel 1 (
    echo ❌ Failed to create virtual environment
    pause
    exit /b 1
)

echo ✅ Virtual environment created
echo.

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

REM Upgrade pip
echo 🔄 Upgrading pip...
python -m pip install --upgrade pip
echo.

REM Install requirements
echo 📚 Installing requirements...
pip install -r requirements.txt
if errorlevel 1 (
    echo ❌ Failed to install requirements
    pause
    exit /b 1
)

echo ✅ Requirements installed
echo.

REM Copy environment file if it doesn't exist
if not exist .env (
    echo 📄 Copying environment template...
    copy .env.example .env
    echo ✅ Environment file created (.env)
    echo.
    echo ⚠️  IMPORTANT: Please edit .env file and add your API keys
    echo    - GEMINI_API_KEY
    echo    - OPENAI_API_KEY  
    echo    - GROK_API_KEY
    echo    - DEEPSEEK_API_KEY
    echo    - CLAUDE_API_KEY
    echo.
)

echo 🎉 Genesis setup complete!
echo.
echo Next steps:
echo 1. Edit .env file with your API keys
echo 2. Run start_server.bat to start the API
echo 3. Open http://localhost:8000 in your browser
echo 4. Visit http://localhost:8000/frontend/index.html for the UI
echo.
pause