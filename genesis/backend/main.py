"""
Genesis Multi-Model Expert Team Platform - FastAPI Backend
Main application entry point with async architecture
"""

import os
import logging
from contextlib import asynccontextmanager
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from dotenv import load_dotenv

# Load environment variables
load_dotenv()

# Configure logging
logging.basicConfig(
    level=getattr(logging, os.getenv('LOG_LEVEL', 'INFO')),
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

# Application settings
APP_NAME = os.getenv('APP_NAME', 'Genesis Multi-Model Expert Team Platform')
APP_VERSION = os.getenv('APP_VERSION', '1.0.0')
ENVIRONMENT = os.getenv('ENVIRONMENT', 'development')


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Application lifespan management"""
    logger.info(f"Starting {APP_NAME} v{APP_VERSION}")
    logger.info(f"Environment: {ENVIRONMENT}")
    
    # Initialize components here
    logger.info("Initializing async components...")
    
    yield
    
    # Cleanup
    logger.info("Shutting down application...")


# Create FastAPI application
app = FastAPI(
    title=APP_NAME,
    version=APP_VERSION,
    description="Multi-model expert team platform with async architecture",
    lifespan=lifespan,
    docs_url="/docs" if ENVIRONMENT == "development" else None,
    redoc_url="/redoc" if ENVIRONMENT == "development" else None
)

# Add CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"] if ENVIRONMENT == "development" else ["http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Mount static files for frontend
frontend_path = os.path.join(os.path.dirname(os.path.dirname(__file__)), "frontend")
if os.path.exists(frontend_path):
    app.mount("/static", StaticFiles(directory=frontend_path), name="static")


@app.get("/frontend/")
async def serve_frontend():
    """Serve the frontend interface"""
    frontend_file = os.path.join(frontend_path, "index.html")
    if os.path.exists(frontend_file):
        return FileResponse(frontend_file)
    raise HTTPException(status_code=404, detail="Frontend not found")


@app.get("/frontend/{file_path:path}")
async def serve_frontend_files(file_path: str):
    """Serve frontend files"""
    frontend_file = os.path.join(frontend_path, file_path)
    if os.path.exists(frontend_file):
        return FileResponse(frontend_file)
    raise HTTPException(status_code=404, detail="File not found")


@app.get("/")
async def root():
    """Root endpoint with basic application info"""
    return {
        "app": APP_NAME,
        "version": APP_VERSION,
        "status": "running",
        "environment": ENVIRONMENT,
        "message": "Welcome to Genesis Multi-Model Expert Team Platform"
    }


@app.get("/health")
async def health_check():
    """Basic health check endpoint"""
    try:
        # Basic health check - can be extended with more comprehensive checks
        health_status = {
            "status": "healthy",
            "timestamp": "2024-01-01T00:00:00Z",  # Could use datetime.utcnow().isoformat()
            "version": APP_VERSION,
            "environment": ENVIRONMENT,
            "services": {
                "api": "operational",
                "database": "pending"  # Will be implemented in Phase 7
            }
        }
        
        logger.info("Health check performed")
        return JSONResponse(content=health_status)
        
    except Exception as e:
        logger.error(f"Health check failed: {e}")
        raise HTTPException(status_code=503, detail="Service Unavailable")


# Import routers (to be implemented in future phases)
# from app.routers import models, chat, team


if __name__ == "__main__":
    import uvicorn
    
    host = os.getenv('HOST', '0.0.0.0')
    port = int(os.getenv('PORT', 8000))
    debug = os.getenv('DEBUG', 'False').lower() == 'true'
    
    logger.info(f"Starting server on {host}:{port}")
    uvicorn.run(
        "main:app",
        host=host,
        port=port,
        reload=debug,
        log_level=os.getenv('LOG_LEVEL', 'info').lower()
    )