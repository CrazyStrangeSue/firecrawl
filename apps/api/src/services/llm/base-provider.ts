import { generateObject, generateText, streamObject, streamText, createDataContentGenerator } from 'ai';
import { getModel, getEmbeddingModel } from '../../lib/generic-ai';
import { createError } from '../../lib/error';
import { logger } from '../../lib/logger';
import { LLMRequest, LLMResponse, StreamingChunk, RateLimitInfo, LLMProvider } from './types';
import { v4 as uuidv4 } from 'uuid';

export abstract class BaseLLMProvider implements LLMProvider {
  abstract name: string;
  abstract supportsVision: boolean;
  abstract supportsStreaming: boolean;
  abstract maxTokens?: number;
  abstract rateLimits?: {
    requests: { perMinute: number; perDay: number };
    tokens: { perMinute: number; perDay: number };
  };

  protected rateLimitTracker = new Map<string, { requests: number; tokens: number; resetTime: Date; windowStart: number }>();

  /**
   * Standardized request method for all LLM providers
   */
  async complete(request: LLMRequest): Promise<LLMResponse> {
    const startTime = Date.now();
    
    try {
      this.validateRequest(request);
      await this.checkRateLimit(request.model);
      
      const response = await this.handleRequest(request);
      
      const result = await this.processResponse(response, request.model, startTime);
      
      this.updateRateLimit(request.model, this.estimateTokens(request));
      
      return result;
    } catch (error) {
      const processedError = this.handleError(error);
      logger.error(`${this.name} request failed`, { 
        error: processedError.message, 
        model: request.model,
        requestId: uuidv4()
      });
      throw processedError;
    }
  }

  /**
   * Streaming request method for real-time responses
   */
  async *stream(request: LLMRequest): AsyncGenerator<StreamingChunk, void, unknown> {
    const startTime = Date.now();
    
    try {
      this.validateRequest(request);
      await this.checkRateLimit(request.model);
      
      const stream = await this.handleStreamingRequest(request);
      
      for await (const chunk of stream) {
        yield this.processStreamingChunk(chunk, request.model);
      }
      
      this.updateRateLimit(request.model, this.estimateTokens(request));
    } catch (error) {
      const processedError = this.handleError(error);
      yield {
        type: 'error',
        error: processedError.message,
        model_name: this.name,
        timestamp: new Date().toISOString(),
      };
    }
  }

  /**
   * Abstract methods to be implemented by each provider
   */
  protected abstract handleRequest(request: LLMRequest): Promise<any>;
  protected abstract handleStreamingRequest(request: LLMRequest): AsyncIterableIterator<any>;
  protected abstract processResponse(response: any, model: string, startTime: number): Promise<LLMResponse>;
  protected abstract processStreamingChunk(chunk: any, model: string): StreamingChunk;

  /**
   * Validate incoming request
   */
  protected validateRequest(request: LLMRequest): void {
    if (!request.model) {
      throw createError('INVALID_REQUEST', 'Model name is required');
    }
    
    if (!request.messages || request.messages.length === 0) {
      throw createError('INVALID_REQUEST', 'Messages are required');
    }

    if (request.temperature !== undefined && (request.temperature < 0 || request.temperature > 2)) {
      throw createError('INVALID_REQUEST', 'Temperature must be between 0 and 2');
    }

    if (request.max_tokens !== undefined && request.max_tokens <= 0) {
      throw createError('INVALID_REQUEST', 'Max tokens must be positive');
    }
  }

  /**
   * Rate limiting check
   */
  protected async checkRateLimit(model: string): Promise<void> {
    if (!this.rateLimits) return;

    const now = new Date();
    const key = `${this.name}-${model}`;
    const current = this.rateLimitTracker.get(key);

    // Reset if we're in a new window
    if (!current || now.getTime() >= current.windowStart + 60000) {
      this.rateLimitTracker.set(key, {
        requests: 0,
        tokens: 0,
        resetTime: new Date(now.getTime() + 60000), // Reset every minute
        windowStart: now.getTime(),
      });
    }

    const usage = this.rateLimitTracker.get(key)!;
    
    if (usage.requests >= this.rateLimits.requests.perMinute) {
      throw createError('RATE_LIMITED', `Rate limit exceeded for ${this.name}`);
    }
  }

  /**
   * Update rate limit tracking
   */
  protected updateRateLimit(model: string, tokensUsed: number): void {
    if (!this.rateLimits) return;

    const now = new Date();
    const key = `${this.name}-${model}`;
    const current = this.rateLimitTracker.get(key);

    if (current) {
      current.requests += 1;
      current.tokens += tokensUsed;
    }
  }

  /**
   * Estimate token count for rate limiting
   */
  protected estimateTokens(request: LLMRequest): number {
    // Rough estimation - in production, you might want to use actual tokenizers
    const textContent = request.messages
      .map(msg => 
        Array.isArray(msg.content) 
          ? msg.content.filter(c => c.type === 'text').map(c => (c as any).text).join('')
          : msg.content.type === 'text' ? msg.content.text : ''
      )
      .join(' ');
    
    return Math.ceil(textContent.length / 4); // Rough approximation
  }

  /**
   * Standardized error handling
   */
  protected handleError(error: any): Error {
    if (error.code) {
      // Already a Firecrawl error
      return error;
    }

    const errorMessage = error.message || 'Unknown error occurred';
    
    if (error.status === 429 || errorMessage.includes('rate limit')) {
      return createError('RATE_LIMITED', `Rate limit exceeded for ${this.name}: ${errorMessage}`);
    }
    
    if (error.status === 401 || errorMessage.includes('unauthorized')) {
      return createError('AUTHENTICATION', `Authentication failed for ${this.name}: ${errorMessage}`);
    }
    
    if (error.status === 402 || errorMessage.includes('quota')) {
      return createError('QUOTA_EXCEEDED', `Quota exceeded for ${this.name}: ${errorMessage}`);
    }

    return createError('PROVIDER_ERROR', `${this.name} error: ${errorMessage}`);
  }

  /**
   * Create standardized response format
   */
  protected createResponse(
    model: string, 
    content: string, 
    tokens: { prompt: number; completion: number; total: number },
    metadata?: Record<string, any>
  ): LLMResponse {
    return {
      model_name: model,
      content,
      timestamp: new Date().toISOString(),
      tokens_used: {
        promptTokens: tokens.prompt,
        completionTokens: tokens.completion,
        totalTokens: tokens.total,
      },
      usage: {
        input_tokens: tokens.prompt,
        output_tokens: tokens.completion,
        total_tokens: tokens.total,
      },
      metadata,
    };
  }
}