import express from "express";
import multer from "multer";
import path from "path";
import { 
  discussController, 
  uploadController, 
  knowledgeBaseController, 
  healthController 
} from "../controllers/genesis";
import { 
  authMiddleware, 
  wrap 
} from "./shared";
import { RateLimiterMode } from "../types";

// Configure multer for file uploads
const upload = multer({
  dest: path.join(process.cwd(), 'uploads'),
  limits: {
    fileSize: 50 * 1024 * 1024, // 50MB limit
  },
  fileFilter: (req, file, cb) => {
    const allowedTypes = [
      'image/jpeg', 'image/jpg', 'image/png',
      'text/plain', 'text/markdown',
      'application/vnd.ms-powerpoint',
      'application/vnd.openxmlformats-officedocument.presentationml.presentation'
    ];
    
    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Invalid file type. Only images, text, markdown, and PowerPoint files are allowed.'));
    }
  }
});

export const genesisRouter = express.Router();

// Middleware to parse JSON with larger limit for file uploads
genesisRouter.use(express.json({ limit: '10mb' }));

// POST /api/discuss - Server-Sent Events stream of discussion progress
genesisRouter.post(
  "/discuss",
  authMiddleware(RateLimiterMode.Extract), // Using Extract mode as it's similar LLM usage
  upload.fields([
    { name: 'files', maxCount: 10 }
  ]),
  wrap(discussController)
);

// POST /api/upload - Handle file uploads
genesisRouter.post(
  "/upload",
  authMiddleware(RateLimiterMode.Scrape),
  upload.single('file'),
  wrap(uploadController)
);

// GET /api/knowledge-base - Query stored discussions
genesisRouter.get(
  "/knowledge-base",
  authMiddleware(RateLimiterMode.Search),
  wrap(knowledgeBaseController)
);

// GET /api/health - Basic status check (no auth required)
genesisRouter.get(
  "/health",
  healthController
);