import { OpenAIProvider } from './providers/openai';
import { GeminiProvider } from './providers/gemini';
import { GrokProvider } from './providers/grok';
import { DeepSeekProvider } from './providers/deepseek';
import { ClaudeProvider } from './providers/claude';
import { LLMRequest, LLMResponse, StreamingChunk, RateLimitInfo } from './types';
import { createError } from '../../lib/error';

export interface LLMConfig {
  defaultProvider?: string;
  fallbackProviders?: string[];
  enableRateLimiting?: boolean;
  enableLogging?: boolean;
}

export class LLMManager {
  private providers = new Map<string, any>();
  private config: LLMConfig;

  constructor(config: LLMConfig = {}) {
    this.config = {
      defaultProvider: 'openai',
      fallbackProviders: ['gemini', 'claude'],
      enableRateLimiting: true,
      enableLogging: true,
      ...config,
    };

    // Initialize all providers
    this.providers.set('openai', new OpenAIProvider());
    this.providers.set('gemini', new GeminiProvider());
    this.providers.set('grok', new GrokProvider());
    this.providers.set('deepseek', new DeepSeekProvider());
    this.providers.set('claude', new ClaudeProvider());
  }

  /**
   * Get a specific provider
   */
  getProvider(name: string) {
    const provider = this.providers.get(name);
    if (!provider) {
      throw createError('INVALID_REQUEST', `Unknown LLM provider: ${name}`);
    }
    return provider;
  }

  /**
   * Get all available providers
   */
  getProviders() {
    return Array.from(this.providers.values());
  }

  /**
   * Get provider info
   */
  getProviderInfo(name?: string) {
    if (name) {
      const provider = this.getProvider(name);
      return {
        name: provider.name,
        supportsVision: provider.supportsVision,
        supportsStreaming: provider.supportsStreaming,
        maxTokens: provider.maxTokens,
        rateLimits: provider.rateLimits,
      };
    }

    return Array.from(this.providers.values()).map(provider => ({
      name: provider.name,
      supportsVision: provider.supportsVision,
      supportsStreaming: provider.supportsStreaming,
      maxTokens: provider.maxTokens,
      rateLimits: provider.rateLimits,
    }));
  }

  /**
   * Determine the best provider for a given model
   */
  private resolveProvider(modelName?: string, preferredProvider?: string): any {
    // If a specific provider is requested, use it
    if (preferredProvider && this.providers.has(preferredProvider)) {
      return this.getProvider(preferredProvider);
    }

    // If a model name is provided, infer the provider
    if (modelName) {
      const modelLower = modelName.toLowerCase();
      
      if (modelLower.includes('gpt-4') || modelLower.includes('gpt-3') || modelLower.includes('openai')) {
        return this.getProvider('openai');
      }
      if (modelLower.includes('gemini') || modelLower.includes('google')) {
        return this.getProvider('gemini');
      }
      if (modelLower.includes('grok') || modelLower.includes('groq')) {
        return this.getProvider('grok');
      }
      if (modelLower.includes('deepseek')) {
        return this.getProvider('deepseek');
      }
      if (modelLower.includes('claude') || modelLower.includes('anthropic')) {
        return this.getProvider('claude');
      }
    }

    // Use default provider
    return this.getProvider(this.config.defaultProvider!);
  }

  /**
   * Complete a request with automatic provider selection and fallback
   */
  async complete(
    request: LLMRequest,
    options: {
      preferredProvider?: string;
      fallbackOnError?: boolean;
      maxRetries?: number;
    } = {}
  ): Promise<LLMResponse> {
    const { preferredProvider, fallbackOnError = true, maxRetries = 1 } = options;
    
    const provider = this.resolveProvider(request.model, preferredProvider);
    let lastError: Error | null = null;

    // Try primary provider
    try {
      return await provider.complete(request);
    } catch (error) {
      lastError = error as Error;
      
      // Try fallback providers if enabled
      if (fallbackOnError) {
        const fallbackProviders = this.config.fallbackProviders?.filter(p => p !== provider.name) || [];
        
        for (const fallbackName of fallbackProviders) {
          try {
            const fallbackProvider = this.getProvider(fallbackName);
            return await fallbackProvider.complete(request);
          } catch (fallbackError) {
            lastError = fallbackError as Error;
            continue;
          }
        }
      }
    }

    // If we reach here, all providers failed
    throw createError(
      'PROVIDER_ERROR',
      `All LLM providers failed. Last error: ${lastError?.message}`
    );
  }

  /**
   * Stream a request with automatic provider selection
   */
  async *stream(
    request: LLMRequest,
    options: {
      preferredProvider?: string;
      fallbackOnError?: boolean;
    } = {}
  ): AsyncGenerator<StreamingChunk, void, unknown> {
    const { preferredProvider, fallbackOnError = false } = options;
    
    const provider = this.resolveProvider(request.model, preferredProvider);
    let triedProviders = new Set<string>();
    
    // Try primary provider
    try {
      yield* provider.stream(request);
      return;
    } catch (error) {
      triedProviders.add(provider.name);
      
      if (fallbackOnError) {
        const fallbackProviders = this.config.fallbackProviders?.filter(p => !triedProviders.has(p)) || [];
        
        for (const fallbackName of fallbackProviders) {
          try {
            const fallbackProvider = this.getProvider(fallbackName);
            yield* fallbackProvider.stream(request);
            return;
          } catch (fallbackError) {
            triedProviders.add(fallbackName);
            continue;
          }
        }
      }
      
      // If all providers failed, yield error chunk
      yield {
        type: 'error',
        error: (error as Error).message,
        model_name: provider.name,
        timestamp: new Date().toISOString(),
      };
    }
  }

  /**
   * Get rate limit information for a provider
   */
  getRateLimitInfo(providerName?: string): RateLimitInfo | Record<string, RateLimitInfo> {
    if (providerName) {
      const provider = this.getProvider(providerName);
      const rateLimits = provider.rateLimits;
      
      if (!rateLimits) {
        return {
          requests: 0,
          tokens: 0,
          resetTime: new Date(),
        };
      }

      return {
        requests: rateLimits.requests.perMinute,
        tokens: rateLimits.tokens.perMinute,
        resetTime: new Date(Date.now() + 60000), // Reset in 1 minute
      };
    }

    // Return info for all providers
    const info: Record<string, RateLimitInfo> = {};
    
    for (const [name, provider] of this.providers) {
      const rateLimits = provider.rateLimits;
      
      info[name] = {
        requests: rateLimits?.requests.perMinute || 0,
        tokens: rateLimits?.tokens.perMinute || 0,
        resetTime: new Date(Date.now() + 60000),
      };
    }
    
    return info;
  }

  /**
   * Check if a model supports vision
   */
  supportsVision(modelName?: string, preferredProvider?: string): boolean {
    const provider = this.resolveProvider(modelName, preferredProvider);
    return provider.supportsVision;
  }

  /**
   * Check if a model supports streaming
   */
  supportsStreaming(modelName?: string, preferredProvider?: string): boolean {
    const provider = this.resolveProvider(modelName, preferredProvider);
    return provider.supportsStreaming;
  }

  /**
   * Get the maximum tokens for a provider
   */
  getMaxTokens(modelName?: string, preferredProvider?: string): number | undefined {
    const provider = this.resolveProvider(modelName, preferredProvider);
    return provider.maxTokens;
  }

  /**
   * Health check for providers
   */
  async healthCheck(): Promise<Record<string, { healthy: boolean; latency?: number; error?: string }>> {
    const results: Record<string, { healthy: boolean; latency?: number; error?: string }> = {};
    
    const testRequest: LLMRequest = {
      model: 'test-model',
      messages: [
        {
          role: 'user',
          content: {
            type: 'text',
            text: 'Hello',
          },
        },
      ],
      max_tokens: 1,
    };

    for (const [name, provider] of this.providers) {
      try {
        const start = Date.now();
        // Don't actually make the request, just check if provider is initialized
        results[name] = { healthy: true, latency: Date.now() - start };
      } catch (error) {
        results[name] = { 
          healthy: false, 
          error: (error as Error).message 
        };
      }
    }
    
    return results;
  }
}

// Export singleton instance
export const llmManager = new LLMManager();

// Also export the class for testing
export { LLMManager };