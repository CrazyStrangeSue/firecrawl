import { Request, Response } from 'express';
import { z } from 'zod';
import { llmManager, LLMRequest } from '../../services/llm';
import { createError } from '../../lib/error';
import { logger } from '../../lib/logger';

const contentSchema = z.union([
  z.object({
    type: z.literal('text'),
    text: z.string(),
  }),
  z.object({
    type: z.literal('image'),
    image: z.union([z.string(), z.string()]), // base64 or URL
  }),
  z.object({
    type: z.literal('file'),
    file: z.union([z.string(), z.string()]), // base64 or URL
  }),
]);

const messageSchema = z.object({
  role: z.enum(['system', 'user', 'assistant']),
  content: z.union([contentSchema, z.array(contentSchema)]),
});

const llmRequestSchema = z.object({
  model: z.string().default('gpt-4o'),
  messages: z.array(messageSchema).min(1),
  stream: z.boolean().default(false),
  temperature: z.number().min(0).max(2).optional(),
  max_tokens: z.number().positive().optional(),
  top_p: z.number().min(0).max(1).optional(),
  frequency_penalty: z.number().min(-2).max(2).optional(),
  presence_penalty: z.number().min(-2).max(2).optional(),
  stop: z.union([z.string(), z.array(z.string())]).optional(),
  preferredProvider: z.string().optional(),
});

export const llmController = {
  /**
   * Complete a text/multimodal request with the best available LLM
   */
  async complete(req: Request, res: Response) {
    try {
      const parsedRequest = llmRequestSchema.parse(req.body);
      
      const llmRequest: LLMRequest = {
        model: parsedRequest.model,
        messages: parsedRequest.messages,
        stream: parsedRequest.stream,
        temperature: parsedRequest.temperature,
        max_tokens: parsedRequest.max_tokens,
        top_p: parsedRequest.top_p,
        frequency_penalty: parsedRequest.frequency_penalty,
        presence_penalty: parsedRequest.presence_penalty,
        stop: parsedRequest.stop,
      };

      const response = await llmManager.complete(llmRequest, {
        preferredProvider: parsedRequest.preferredProvider,
        fallbackOnError: true,
        maxRetries: 2,
      });

      logger.info('LLM completion request completed', {
        model: response.model_name,
        tokensUsed: response.tokens_used.totalTokens,
        provider: response.metadata?.provider,
      });

      res.json({
        success: true,
        data: response,
      });

    } catch (error) {
      logger.error('LLM completion request failed', { error });
      
      if (error instanceof z.ZodError) {
        res.status(400).json({
          success: false,
          error: 'Invalid request format',
          details: error.errors,
        });
        return;
      }

      const processedError = error instanceof Error ? error : new Error('Unknown error');
      
      res.status(500).json({
        success: false,
        error: processedError.message || 'LLM request failed',
      });
    }
  },

  /**
   * Stream a text/multimodal request in real-time
   */
  async stream(req: Request, res: Response) {
    try {
      const parsedRequest = llmRequestSchema.parse(req.body);
      
      const llmRequest: LLMRequest = {
        model: parsedRequest.model,
        messages: parsedRequest.messages,
        stream: true,
        temperature: parsedRequest.temperature,
        max_tokens: parsedRequest.max_tokens,
        top_p: parsedRequest.top_p,
        frequency_penalty: parsedRequest.frequency_penalty,
        presence_penalty: parsedRequest.presence_penalty,
        stop: parsedRequest.stop,
      };

      res.writeHead(200, {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        Connection: 'keep-alive',
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'Cache-Control',
      });

      let chunkCount = 0;
      const startTime = Date.now();

      for await (const chunk of llmManager.stream(llmRequest, {
        preferredProvider: parsedRequest.preferredProvider,
        fallbackOnError: false,
      })) {
        chunkCount++;
        
        const data = `data: ${JSON.stringify(chunk)}\n\n`;
        res.write(data);

        if (chunk.type === 'stop') {
          const duration = Date.now() - startTime;
          logger.info('LLM streaming request completed', {
            chunkCount,
            duration,
            model: chunk.model_name,
          });
        }

        if (chunk.type === 'error') {
          logger.error('LLM streaming error', { error: chunk.error });
          break;
        }
      }

      res.write('event: done\ndata: [DONE]\n\n');
      res.end();

    } catch (error) {
      logger.error('LLM streaming request failed', { error });
      
      if (error instanceof z.ZodError) {
        res.write(`data: ${JSON.stringify({
          type: 'error',
          error: 'Invalid request format',
          details: error.errors,
        })}\n\n`);
      } else {
        res.write(`data: ${JSON.stringify({
          type: 'error',
          error: error instanceof Error ? error.message : 'Unknown error',
        })}\n\n`);
      }
      
      res.end();
    }
  },

  /**
   * Get information about available providers
   */
  async providers(req: Request, res: Response) {
    try {
      const { provider } = req.query;
      
      const providers = provider 
        ? [llmManager.getProviderInfo(String(provider))]
        : llmManager.getProviderInfo();

      res.json({
        success: true,
        data: providers,
      });

    } catch (error) {
      logger.error('Failed to get provider info', { error });
      res.status(500).json({
        success: false,
        error: error instanceof Error ? error.message : 'Failed to get provider info',
      });
    }
  },

  /**
   * Check provider health status
   */
  async health(req: Request, res: Response) {
    try {
      const health = await llmManager.healthCheck();

      res.json({
        success: true,
        data: health,
      });

    } catch (error) {
      logger.error('Health check failed', { error });
      res.status(500).json({
        success: false,
        error: error instanceof Error ? error.message : 'Health check failed',
      });
    }
  },

  /**
   * Get rate limit information
   */
  async rateLimits(req: Request, res: Response) {
    try {
      const { provider } = req.query;
      
      const rateLimits = provider
        ? llmManager.getRateLimitInfo(String(provider))
        : llmManager.getRateLimitInfo();

      res.json({
        success: true,
        data: rateLimits,
      });

    } catch (error) {
      logger.error('Failed to get rate limit info', { error });
      res.status(500).json({
        success: false,
        error: error instanceof Error ? error.message : 'Failed to get rate limit info',
      });
    }
  },

  /**
   * Test endpoint for vision capabilities
   */
  async testVision(req: Request, res: Response) {
    try {
      const { image, text = 'Describe what you see in this image' } = req.body;

      if (!image) {
        res.status(400).json({
          success: false,
          error: 'Image is required for vision test',
        });
        return;
      }

      const testRequest: LLMRequest = {
        model: 'gpt-4o',
        messages: [
          {
            role: 'user',
            content: [
              { type: 'text', text },
              { type: 'image', image },
            ],
          },
        ],
      };

      const response = await llmManager.complete(testRequest, {
        preferredProvider: 'openai',
      });

      res.json({
        success: true,
        data: {
          response,
          capabilities: {
            supportsVision: llmManager.supportsVision('gpt-4o'),
            supportsStreaming: llmManager.supportsStreaming('gpt-4o'),
            maxTokens: llmManager.getMaxTokens('gpt-4o'),
          },
        },
      });

    } catch (error) {
      logger.error('Vision test failed', { error });
      res.status(500).json({
        success: false,
        error: error instanceof Error ? error.message : 'Vision test failed',
      });
    }
  },

  /**
   * Compare responses from multiple providers
   */
  async compare(req: Request, res: Response) {
    try {
      const { prompt, providers: providersList } = req.body;

      if (!prompt) {
        res.status(400).json({
          success: false,
          error: 'Prompt is required for comparison',
        });
        return;
      }

      const providers = providersList || ['openai', 'gemini', 'claude'];
      const results = [];

      for (const providerName of providers) {
        try {
          const testRequest: LLMRequest = {
            model: 'default',
            messages: [
              {
                role: 'user',
                content: { type: 'text', text: prompt },
              },
            ],
          };

          const response = await llmManager.complete(testRequest, {
            preferredProvider: providerName,
            fallbackOnError: false,
          });

          results.push({
            provider: providerName,
            success: true,
            response,
          });

        } catch (error) {
          results.push({
            provider: providerName,
            success: false,
            error: error instanceof Error ? error.message : 'Unknown error',
          });
        }
      }

      res.json({
        success: true,
        data: {
          prompt,
          results,
        },
      });

    } catch (error) {
      logger.error('Provider comparison failed', { error });
      res.status(500).json({
        success: false,
        error: error instanceof Error ? error.message : 'Provider comparison failed',
      });
    }
  },
};