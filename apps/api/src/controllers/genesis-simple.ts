import { Request, Response } from "express";
import { v4 as uuidv4 } from "uuid";
import fs from "fs/promises";
import path from "path";

// Simple in-memory storage (replace with database in production)
const knowledgeBase: any[] = [];

// Helper function to add rate limiting headers
function addRateLimitHeaders(res: Response): void {
  res.setHeader("X-RateLimit-Limit", "100");
  res.setHeader("X-RateLimit-Remaining", "95");
  res.setHeader("X-RateLimit-Reset", new Date(Date.now() + 3600000).toISOString());
  res.setHeader("X-RateLimit-Type", "genesis");
}

// Helper function to process different file types
async function processFile(file: Express.Multer.File): Promise<any> {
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

    // Handle PowerPoint files (placeholder implementation)
    if (mimeType.includes('powerpoint') || mimeType.includes('presentation')) {
      return {
        file_id: fileId,
        file_type: 'powerpoint',
        status: 'processing'
      };
    }

    // Unknown file type
    return {
      file_id: fileId,
      file_type: 'unknown',
      status: 'error'
    };
  } catch (error) {
    console.error('Error processing file', { fileId, error });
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
      console.warn('Failed to cleanup uploaded file', { fileId, cleanupError });
    }
  }
}

// Helper function to simulate LLM processing
async function simulateLLMProcessing(
  query: string, 
  files: any[], 
  maxIterations: number,
  res: Response
): Promise<void> {
  const discussionId = uuidv4();
  const model = "fire-1"; // Example model name
  let currentIteration = 0;

  // Send initial event
  const initialEvent = {
    type: "user_query",
    content: query,
    model,
    timestamp: new Date().toISOString()
  };
  res.write(`data: ${JSON.stringify(initialEvent)}\n\n`);

  // Simulate processing iterations
  while (currentIteration < maxIterations) {
    currentIteration++;

    // Expert thinking
    const thinkingEvent = {
      type: "expert_thinking",
      content: `Analyzing iteration ${currentIteration} of ${maxIterations}...`,
      model,
      timestamp: new Date().toISOString()
    };
    res.write(`data: ${JSON.stringify(thinkingEvent)}\n\n`);
    
    // Simulate processing delay
    await new Promise(resolve => setTimeout(resolve, 1000));

    // Expert response
    const responseEvent = {
      type: "expert_response",
      content: `Expert response for iteration ${currentIteration}: ${query}`,
      model,
      timestamp: new Date().toISOString()
    };
    res.write(`data: ${JSON.stringify(responseEvent)}\n\n`);

    // Validation round
    const validationEvent = {
      type: "validation_round",
      content: `Validation completed for iteration ${currentIteration}`,
      model,
      timestamp: new Date().toISOString()
    };
    res.write(`data: ${JSON.stringify(validationEvent)}\n\n`);
  }

  // Summary event
  const summaryEvent = {
    type: "summary",
    content: `Discussion completed with ${maxIterations} iterations`,
    model,
    timestamp: new Date().toISOString()
  };
  res.write(`data: ${JSON.stringify(summaryEvent)}\n\n`);

  // Store in knowledge base
  const kbItem = {
    id: discussionId,
    query,
    timestamp: new Date().toISOString(),
    model,
    status: "completed",
    events: [],
    files
  };
  knowledgeBase.push(kbItem);

  // Signal end of stream
  res.write(`data: [DONE]\n\n`);
}

// Controller for POST /api/discuss
export async function discussControllerSimple(
  req: Request<{}, {}, any>,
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
    if (!req.body.query || typeof req.body.query !== 'string') {
      throw new Error('Query is required and must be a string');
    }

    const query = req.body.query;
    const maxIterations = Math.min(Math.max(req.body.max_iterations || 3, 1), 20);

    // Process uploaded files
    const uploadedFiles: any[] = [];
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
      query,
      uploadedFiles,
      maxIterations,
      res
    );

    res.end();

  } catch (error) {
    console.error('Error in discussController', { error });
    
    const errorEvent = {
      type: "expert_response",
      content: `Error processing request: ${error instanceof Error ? error.message : 'Unknown error'}`,
      model: "fire-1",
      timestamp: new Date().toISOString()
    };
    
    res.write(`data: ${JSON.stringify(errorEvent)}\n\n`);
    res.end();
  }
}

// Controller for POST /api/upload
export async function uploadControllerSimple(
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
    console.error('Error in uploadController', { error });
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
}

// Controller for GET /api/knowledge-base
export async function knowledgeBaseControllerSimple(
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

    // Filter knowledge base items
    let filteredItems = knowledgeBase;

    if (queryParams.date_from) {
      const fromDate = new Date(queryParams.date_from);
      filteredItems = filteredItems.filter(item => new Date(item.timestamp) >= fromDate);
    }

    if (queryParams.date_to) {
      const toDate = new Date(queryParams.date_to);
      filteredItems = filteredItems.filter(item => new Date(item.timestamp) <= toDate);
    }

    if (queryParams.model) {
      filteredItems = filteredItems.filter(item => item.model === queryParams.model);
    }

    if (queryParams.status) {
      filteredItems = filteredItems.filter(item => item.status === queryParams.status);
    }

    // Sort by timestamp (most recent first)
    filteredItems.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

    // Paginate results
    const startIndex = (queryParams.page - 1) * queryParams.limit;
    const endIndex = startIndex + queryParams.limit;
    const paginatedItems = filteredItems.slice(startIndex, endIndex);

    const totalItems = filteredItems.length;
    const totalPages = Math.ceil(totalItems / queryParams.limit);

    res.status(200).json({
      success: true,
      data: {
        items: paginatedItems,
        pagination: {
          page: queryParams.page,
          limit: queryParams.limit,
          total: totalItems,
          totalPages
        }
      }
    });

  } catch (error) {
    console.error('Error in knowledgeBaseController', { error });
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
}

// Controller for GET /api/health
export async function healthControllerSimple(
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
    console.error('Error in healthController', { error });
    res.status(500).json({
      success: false,
      error: "Health check failed"
    });
  }
}