const express = require('express');
const multer = require('multer');
const path = require('path');

const {
  discussControllerSimple,
  uploadControllerSimple,
  knowledgeBaseControllerSimple,
  healthControllerSimple
} = require('../controllers/genesis-simple');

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

const genesisRouter = express.Router();

// Middleware to parse JSON with larger limit for file uploads
genesisRouter.use(express.json({ limit: '10mb' }));

// POST /api/discuss - Server-Sent Events stream of discussion progress
genesisRouter.post(
  "/discuss",
  upload.fields([
    { name: 'files', maxCount: 10 }
  ]),
  discussControllerSimple
);

// POST /api/upload - Handle file uploads
genesisRouter.post(
  "/upload",
  upload.single('file'),
  uploadControllerSimple
);

// GET /api/knowledge-base - Query stored discussions
genesisRouter.get(
  "/knowledge-base",
  knowledgeBaseControllerSimple
);

// GET /api/health - Basic status check (no auth required)
genesisRouter.get(
  "/health",
  healthControllerSimple
);

module.exports = {
  genesisRouter
};