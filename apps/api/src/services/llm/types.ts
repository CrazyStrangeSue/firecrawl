import { z } from 'zod';

export const contentSchema = z.union([
  z.object({
    type: z.literal('text'),
    text: z.string(),
  }),
  z.object({
    type: z.literal('image'),
    image: z.union([z.string(), z.instanceof(Uint8Array)]),
  }),
  z.object({
    type: z.literal('file'),
    file: z.union([z.string(), z.instanceof(Uint8Array)]),
  }),
]);

export type Content = z.infer<typeof contentSchema>;

export interface LLMRequest {
  model: string;
  messages: Array<{
    role: 'system' | 'user' | 'assistant';
    content: Content | Content[];
  }>;
  stream?: boolean;
  temperature?: number;
  max_tokens?: number;
  top_p?: number;
  frequency_penalty?: number;
  presence_penalty?: number;
  stop?: string | string[];
}

export interface TokenUsage {
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
}

export interface LLMResponse {
  model_name: string;
  content: string;
  timestamp: string;
  tokens_used: TokenUsage;
  usage?: {
    input_tokens: number;
    output_tokens: number;
    total_tokens: number;
  };
  metadata?: Record<string, any>;
}

export interface StreamingChunk {
  type: 'text' | 'tool_calls' | 'tool_call' | 'stop' | 'error';
  content?: string;
  model_name?: string;
  timestamp?: string;
  tokenUsage?: TokenUsage;
  tool_calls?: any[];
  error?: string;
}

export interface RateLimitInfo {
  requests: number;
  tokens: number;
  resetTime: Date;
}

export interface LLMProvider {
  name: string;
  supportsVision: boolean;
  supportsStreaming: boolean;
  maxTokens?: number;
  rateLimits?: {
    requests: { perMinute: number; perDay: number };
    tokens: { perMinute: number; perDay: number };
  };
}