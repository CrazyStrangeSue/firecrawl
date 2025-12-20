// JavaScript version of Genesis types for basic testing
// This file provides the same interface as genesis.ts but without TypeScript dependencies

// Basic schema validation using simple JavaScript
const discussRequestSchema = {
  parse: (data) => {
    if (!data.query || typeof data.query !== 'string') {
      throw new Error('Query is required and must be a string');
    }
    if (data.query.length > 10000) {
      throw new Error('Query too long');
    }
    if (data.max_iterations && (data.max_iterations < 1 || data.max_iterations > 20)) {
      throw new Error('max_iterations must be between 1 and 20');
    }
    return {
      query: data.query,
      files: data.files || [],
      max_iterations: data.max_iterations || 3
    };
  }
};

const uploadResponseSchema = {
  parse: (data) => data
};

const knowledgeBaseQuerySchema = {
  parse: (params) => {
    return {
      page: Math.max(1, parseInt(params.page) || 1),
      limit: Math.min(100, Math.max(1, parseInt(params.limit) || 10)),
      date_from: params.date_from,
      date_to: params.date_to,
      model: params.model,
      status: params.status
    };
  }
};

// Event types for Server-Sent Events
const discussEventSchema = {
  parse: (data) => data
};

const discussRequest = {
  schema: discussRequestSchema
};

const uploadResponse = {
  schema: uploadResponseSchema  
};

const knowledgeBaseQuery = {
  schema: knowledgeBaseQuerySchema
};

const discussEvent = {
  schema: discussEventSchema
};

// Rate limiting headers
const rateLimitHeaders = {
  "X-RateLimit-Limit": "100",
  "X-RateLimit-Remaining": "95", 
  "X-RateLimit-Reset": new Date(Date.now() + 3600000).toISOString(),
  "X-RateLimit-Type": "genesis"
};

// API Response types
const ApiResponse = {
  success: true,
  data: null,
  error: null
};

module.exports = {
  discussRequestSchema,
  uploadResponseSchema,
  knowledgeBaseQuerySchema,
  discussEventSchema,
  discussRequest,
  uploadResponse,
  knowledgeBaseQuery,
  discussEvent,
  rateLimitHeaders,
  ApiResponse
};