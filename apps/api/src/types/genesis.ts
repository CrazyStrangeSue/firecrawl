import { z } from "zod";

// Schemas for validation
export const discussRequestSchema = z.object({
  query: z.string().min(1, "Query is required").max(10000, "Query too long"),
  files: z.array(z.any()).optional(),
  max_iterations: z.number().int().min(1).max(20).default(3)
});

export const uploadResponseSchema = z.object({
  file_id: z.string(),
  file_type: z.enum(["image", "text", "markdown", "powerpoint", "unknown"]),
  status: z.enum(["ready", "processing", "error"]),
  content: z.string().optional()
});

export const knowledgeBaseQuerySchema = z.object({
  page: z.number().int().min(1).default(1),
  limit: z.number().int().min(1).max(100).default(10),
  date_from: z.string().datetime().optional(),
  date_to: z.string().datetime().optional(),
  model: z.string().optional(),
  status: z.string().optional()
});

// Event types for Server-Sent Events
export const discussEventSchema = z.object({
  type: z.enum([
    "user_query",
    "expert_thinking", 
    "expert_response",
    "validation_round",
    "summary"
  ]),
  content: z.string(),
  model: z.string(),
  timestamp: z.coerce.date()
});

export type DiscussRequest = z.infer<typeof discussRequestSchema>;
export type UploadResponse = z.infer<typeof uploadResponseSchema>;
export type KnowledgeBaseQuery = z.infer<typeof knowledgeBaseQuerySchema>;
export type discussEvent = z.infer<typeof discussEventSchema>;

// Rate limiting headers
export interface rateLimitHeaders {
  "X-RateLimit-Limit": string;
  "X-RateLimit-Remaining": string;
  "X-RateLimit-Reset": string;
  "X-RateLimit-Type": string;
}

// API Response types
export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  error?: string;
}

export interface PaginatedResponse<T = any> {
  items: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}