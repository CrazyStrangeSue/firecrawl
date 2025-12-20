import { Request, Response } from "express";
import { v4 as uuidv4 } from "uuid";
import fs from "fs/promises";
import path from "path";
import { logger } from "../lib/logger";
import { 
  discussRequestSchema,
  uploadResponseSchema,
  knowledgeBaseQuerySchema,
  discussEvent,
  rateLimitHeaders 
} from "../types/genesis";

// Types
interface DiscussRequest {
  query: string;
  files?: Express.Multer.File[];
  max_iterations: number;
}

interface UploadedFile {
  file_id: string;
  file_type: string;
  status: string;
  content?: string; // For text files and markdown
}

interface KnowledgeBaseItem {
  id: string;
  query: string;
  timestamp: Date;
  model: string;
  status: string;
  events: discussEvent[];
  files?: UploadedFile[];
}

// Simple in-memory storage (replace with database in production)
const knowledgeBase: KnowledgeBaseItem[] = [];

// Helper function to add rate limiting headers
function addRateLimitHeaders(res: Response): rateLimitHeaders {
  const headers = {
    "X-RateLimit-Limit": "100", // Example limit
    "X-RateLimit-Remaining": "95",
    "X-RateLimit-Reset": new Date(Date.now() + 3600000).toISOString(),
    "X-RateLimit-Type": "genesis"
  };

  Object.entries(headers).forEach(([key, value]) => {
    res.setHeader(key, value);
  });

  return headers;
}

// Helper function to extract text from PowerPoint files
async function extractTextFromPPT(filePath: string): Promise<string> {
  // For a full implementation, you would use a library like:
  // - pptx-parser (for Node.js)
  // - python-pptx (if using Python backend)
  // - Office 365 APIs (for cloud-based processing)
  
  // For now, return a placeholder message
  // In production, you would implement actual PPT text extraction
  return "[PowerPoint file content would be extracted here]";
}

// Helper function to process different file types
async function processFile(file: Express.Multer.File): Promise<UploadedFile> {
  const fileId = uuidv4();
  const fileExtension = path.extname(file.originalname).toLowerCase();
  const mimeType = file.mimetype;

  try {
    // Handle images - pass directly to LLM APIs
    if (mimeType.startsWith('image/')) {
      return {
        file_id: fileId,
        file_type: 'image',
        status: 'ready'
      };
    }

    // Handle text files
    if (mimeType === 'text/plain') {
      const content = await fs.readFile(file.path, 'utf-8');
      return {
        file_id: fileId,
        file_type: 'text',
        status: 'ready',
        content
      };
    }

    // Handle markdown files
    if (mimeType === 'text/markdown') {
      const content = await fs.readFile(file.path, 'utf-8');
      return {
        file_id: fileId,
        file_type: 'markdown',
        status: 'ready',
        content
      };
    }

    // Handle PowerPoint files
    if (mimeType.includes('powerpoint') || mimeType.includes('presentation')) {
      try {
        const content = await extractTextFromPPT(file.path);
        return {
          file_id: fileId,
          file_type: 'powerpoint',
          status: 'ready',
          content
        };
      } catch (pptError) {
        logger.warn('PowerPoint extraction failed, storing file reference', { fileId, pptError });
        return {
          file_id: fileId,
          file_type: 'powerpoint',
          status: 'processing'
        };
      }
    }

    // Unknown file type
    return {
      file_id: fileId,
      file_type: 'unknown',
      status: 'error'
    };
  } catch (error) {
    logger.error('Error processing file', { fileId, error });
    return {
      file_id: fileId,
      file_type: 'unknown',
      status: 'error'
    };
  } finally {
    // Clean up uploaded file
    try {
      await fs.unlink(file.path);
    } catch (cleanupError) {
      logger.warn('Failed to cleanup uploaded file', { fileId, cleanupError });
    }
  }
}

// Helper function to simulate LLM processing
async function simulateLLMProcessing(
  query: string, 
  files: UploadedFile[], 
  maxIterations: number,
  res: Response
): Promise<void> {
  const discussionId = uuidv4();
  const model = "fire-1"; // Example model name
  let currentIteration = 0;

  // Send initial event
  const initialEvent: discussEvent = {
    type: "user_query",
    content: query,
    model,
    timestamp: new Date()
  };
  res.write(`data: ${JSON.stringify(initialEvent)}\n\n`);

  // Simulate processing iterations
  while (currentIteration < maxIterations) {
    currentIteration++;

    // Expert thinking
    const thinkingEvent: discussEvent = {
      type: "expert_thinking",
      content: `Analyzing iteration ${currentIteration} of ${maxIterations}...`,
      model,
      timestamp: new Date()
    };
    res.write(`data: ${JSON.stringify(thinkingEvent)}\n\n`);
    
    // Simulate processing delay
    await new Promise(resolve => setTimeout(resolve, 1000));

    // Expert response
    const responseEvent: discussEvent = {
      type: "expert_response",
      content: `Expert response for iteration ${currentIteration}: ${query}`,
      model,
      timestamp: new Date()
    };
    res.write(`data: ${JSON.stringify(responseEvent)}\n\n`);

    // Validation round
    const validationEvent: discussEvent = {
      type: "validation_round",
      content: `Validation completed for iteration ${currentIteration}`,
      model,
      timestamp: new Date()
    };
    res.write(`data: ${JSON.stringify(validationEvent)}\n\n`);
  }

  // Summary event
  const summaryEvent: discussEvent = {
    type: "summary",
    content: `Discussion completed with ${maxIterations} iterations`,
    model,
    timestamp: new Date()
  };
  res.write(`data: ${JSON.stringify(summaryEvent)}\n\n`);

  // Store in knowledge base
  const kbItem: KnowledgeBaseItem = {
    id: discussionId,
    query,
    timestamp: new Date(),
    model,
    status: "completed",
    events: []
  };
  knowledgeBase.push(kbItem);

  // Signal end of stream
  res.write(`data: [DONE]\n\n`);
}

// Controller for POST /api/discuss
export async function discussController(
  req: Request<{}, {}, DiscussRequest>,
  res: Response
): Promise<void> {
  try {
    // Add rate limiting headers
    addRateLimitHeaders(res);

    // Set up SSE headers
    res.writeHead(200, {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      "Connection": "keep-alive",
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Headers": "Cache-Control",
    });

    // Validate request
    const validatedRequest = discussRequestSchema.parse(req.body);

    // Process uploaded files
    const uploadedFiles: UploadedFile[] = [];
    if (req.files && Array.isArray(req.files)) {
      for (const file of req.files as Express.Multer.File[]) {
        const processedFile = await processFile(file);
        uploadedFiles.push(processedFile);
      }
    }

    // Add CORS headers for SSE
    res.write(":\n\n"); // SSE comment to establish connection

    // Start LLM processing
    await simulateLLMProcessing(
      validatedRequest.query,
      uploadedFiles,
      validatedRequest.max_iterations,
      res
    );

    res.end();

  } catch (error) {
    logger.error('Error in discussController', { error });
    
    const errorEvent: discussEvent = {
      type: "expert_response",
      content: `Error processing request: ${error instanceof Error ? error.message : 'Unknown error'}`,
      model: "fire-1",
      timestamp: new Date()
    };
    
    res.write(`data: ${JSON.stringify(errorEvent)}\n\n`);
    res.end();
  }
}

// Controller for POST /api/upload
export async function uploadController(
  req: Request<{}, {}, any>,
  res: Response
): Promise<void> {
  try {
    // Add rate limiting headers
    addRateLimitHeaders(res);

    if (!req.file) {
      res.status(400).json({
        success: false,
        error: "No file uploaded"
      });
      return;
    }

    const processedFile = await processFile(req.file);

    res.status(200).json({
      success: true,
      data: processedFile
    });

  } catch (error) {
    logger.error('Error in uploadController', { error });
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
}

// Controller for GET /api/knowledge-base
export async function knowledgeBaseController(
  req: Request<{}, {}, {}>,
  res: Response
): Promise<void> {
  try {
    // Add rate limiting headers
    addRateLimitHeaders(res);

    // Parse and validate query parameters
    const queryParams = {
      page: parseInt(req.query.page as string) || 1,
      limit: parseInt(req.query.limit as string) || 10,
      date_from: req.query.date_from as string,
      date_to: req.query.date_to as string,
      model: req.query.model as string,
      status: req.query.status as string
    };

    // Validate query parameters
    const validatedParams = knowledgeBaseQuerySchema.parse(queryParams);

    // Filter knowledge base items
    let filteredItems = knowledgeBase;

    if (validatedParams.date_from) {
      const fromDate = new Date(validatedParams.date_from);
      filteredItems = filteredItems.filter(item => item.timestamp >= fromDate);
    }

    if (validatedParams.date_to) {
      const toDate = new Date(validatedParams.date_to);
      filteredItems = filteredItems.filter(item => item.timestamp <= toDate);
    }

    if (validatedParams.model) {
      filteredItems = filteredItems.filter(item => item.model === validatedParams.model);
    }

    if (validatedParams.status) {
      filteredItems = filteredItems.filter(item => item.status === validatedParams.status);
    }

    // Sort by timestamp (most recent first)
    filteredItems.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());

    // Paginate results
    const startIndex = (validatedParams.page - 1) * validatedParams.limit;
    const endIndex = startIndex + validatedParams.limit;
    const paginatedItems = filteredItems.slice(startIndex, endIndex);

    const totalItems = filteredItems.length;
    const totalPages = Math.ceil(totalItems / validatedParams.limit);

    res.status(200).json({
      success: true,
      data: {
        items: paginatedItems,
        pagination: {
          page: validatedParams.page,
          limit: validatedParams.limit,
          total: totalItems,
          totalPages
        }
      }
    });

  } catch (error) {
    logger.error('Error in knowledgeBaseController', { error });
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
}

// Controller for GET /api/health
export async function healthController(
  req: Request,
  res: Response
): Promise<void> {
  try {
    const healthData = {
      status: "healthy",
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      version: "1.0.0",
      service: "genesis"
    };

    res.status(200).json({
      success: true,
      data: healthData
    });

  } catch (error) {
    logger.error('Error in healthController', { error });
    res.status(500).json({
      success: false,
      error: "Health check failed"
    });
  }
}