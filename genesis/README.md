# Genesis Multi-Model Expert Team Platform

A standalone Windows-compatible platform for managing multi-AI expert teams, featuring support for Gemini, GPT-4o, Grok, DeepSeek, and Claude models.

## 🚀 Project Overview

Genesis is designed as a multi-model expert team platform with async-ready architecture for future Phase 4-5 extensions. This initial setup provides the foundation for Windows-based local testing and development.

## 📁 Project Structure

```
genesis/
├── backend/           # FastAPI application
│   ├── __init__.py
│   └── main.py       # Main FastAPI application
├── frontend/          # HTML/CSS interface
│   └── index.html    # Dashboard interface
├── config/           # Model configurations
│   └── model_prompts.py
├── data/             # Knowledge base
│   └── knowledge_base_structure.md
├── .env              # Environment configuration
├── .env.example      # Environment template
├── requirements.txt  # Python dependencies
├── setup_windows.bat # Windows setup script
├── start_server.bat  # Windows server startup
└── README.md         # This file
```

## 🛠️ Installation & Setup

### Prerequisites
- Python 3.11.11
- Windows operating system

### Quick Start
1. **Run the setup script:**
   ```cmd
   cd genesis
   setup_windows.bat
   ```

2. **Configure API keys:**
   - Edit the `.env` file with your API keys:
     - `GEMINI_API_KEY`
     - `OPENAI_API_KEY`
     - `GROK_API_KEY`
     - `DEEPSEEK_API_KEY`
     - `CLAUDE_API_KEY`

3. **Start the server:**
   ```cmd
   start_server.bat
   ```

### Manual Setup
```cmd
# Create virtual environment
python -m venv venv

# Activate virtual environment
venv\Scripts\activate.bat

# Install dependencies
pip install -r requirements.txt

# Start server
cd backend
python main.py
```

## 🌐 Access Points

Once the server is running, access these URLs:

- **Main Application**: http://localhost:8000
- **API Documentation**: http://localhost:8000/docs
- **Health Check**: http://localhost:8000/health
- **Frontend Interface**: http://localhost:8000/frontend/index.html

## ✅ Features

### ✅ Completed (Phase 1)
- [x] Standalone Windows operation
- [x] Python 3.11.11 venv setup
- [x] FastAPI initialization with basic routing
- [x] Environment variable management
- [x] Project structure (/backend, /frontend, /config, /data)
- [x] Basic health check endpoint
- [x] Async-ready architecture

### 🔄 Future Phases (Planned)
- **Phase 2-3**: Multi-model integration and team coordination
- **Phase 4-5**: Advanced async extensions and collaboration features
- **Phase 6**: Enhanced frontend interface
- **Phase 7**: Ubuntu Redis integration with interface stubs

## 🔧 Configuration

### Environment Variables
```bash
# API Keys
GEMINI_API_KEY=your_gemini_api_key_here
OPENAI_API_KEY=your_openai_api_key_here
GROK_API_KEY=your_grok_api_key_here
DEEPSEEK_API_KEY=your_deepseek_api_key_here
CLAUDE_API_KEY=your_claude_api_key_here

# Server Configuration
HOST=0.0.0.0
PORT=8000
DEBUG=True
LOG_LEVEL=INFO
```

### Model Configuration
Each AI model is configured with specialized prompts in `config/model_prompts.py`:
- **Gemini**: Technical reasoning and analysis
- **GPT-4o**: Natural language and creativity
- **Grok**: Unconventional thinking and wit
- **DeepSeek**: Deep research and investigation
- **Claude**: Ethical reasoning and structure

## 🧪 Testing

### Health Check
Use the frontend interface at `/frontend/index.html` to test:
- API health status
- Environment configuration
- Service availability

### Manual Testing
```cmd
# Test health endpoint
curl http://localhost:8000/health

# Test root endpoint  
curl http://localhost:8000/
```

## 📚 Knowledge Base

The platform includes a structured knowledge base with:
- Domain expertise areas
- Team collaboration guidelines
- Role definitions and decision-making processes
- Data management procedures

See `data/knowledge_base_structure.md` for detailed information.

## 🚨 Important Notes

- This is a Windows-focused setup for local testing
- Redis integration will be added as interface stubs in Phase 7
- API keys are required for full functionality
- The platform is designed for async architecture from the ground up

## 📝 Development

### Project Structure Details
- **Backend**: FastAPI with async support, CORS, structured logging
- **Frontend**: Modern HTML/CSS with responsive design and API integration
- **Config**: Model-specific prompts and collaboration templates
- **Data**: Knowledge base structure and management guidelines

### Adding New Features
1. Follow the async-first approach
2. Update environment variables as needed
3. Add comprehensive error handling
4. Include health check integration
5. Update the frontend interface

## 🤝 Team Collaboration

The platform is designed for multi-model expert teams with:
- Specialized role definitions
- Collaborative decision-making processes
- Conflict resolution mechanisms
- Consensus building frameworks

## 📄 License

This project is part of the Genesis multi-model expert team platform development.