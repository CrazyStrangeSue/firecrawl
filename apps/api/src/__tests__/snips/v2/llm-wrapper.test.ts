import { describe, it, expect, beforeAll, afterAll, beforeEach } from '@jest/globals';
import { LLMManager, OpenAIProvider, GeminiProvider, GrokProvider, DeepSeekProvider, ClaudeProvider } from '../../../services/llm';
import { LLMRequest } from '../../../services/llm/types';

// Skip tests that require actual API keys or fire-engine
const SKIP_IF_SELF_HOSTED = process.env.TEST_SUITE_SELF_HOSTED;

describe('LLM Provider Base', () => {
  let manager: LLMManager;

  beforeAll(() => {
    manager = new LLMManager();
  });

  describe('Provider Registration', () => {
    it('should register all 5 providers', () => {
      const providers = manager.getProviders();
      expect(providers).toHaveLength(5);
      
      const providerNames = providers.map(p => p.name);
      expect(providerNames).toContain('openai');
      expect(providerNames).toContain('gemini');
      expect(providerNames).toContain('grok');
      expect(providerNames).toContain('deepseek');
      expect(providerNames).toContain('claude');
    });

    it('should return correct provider info', () => {
      const info = manager.getProviderInfo();
      expect(info).toHaveLength(5);
      
      const openai = info.find(p => p.name === 'openai');
      expect(openai?.supportsVision).toBe(true);
      expect(openai?.supportsStreaming).toBe(true);
      expect(openai?.maxTokens).toBeGreaterThan(0);
    });
  });

  describe('Vision Support Detection', () => {
    it('should correctly identify vision capabilities', () => {
      expect(manager.supportsVision('gpt-4o')).toBe(true);
      expect(manager.supportsVision('gemini-2.0')).toBe(true);
      expect(manager.supportsVision('grok-4.1')).toBe(true);
      expect(manager.supportsVision('deepseek-chat')).toBe(true);
      expect(manager.supportsVision('claude-3.5')).toBe(true);
    });
  });

  describe('Streaming Support Detection', () => {
    it('should correctly identify streaming capabilities', () => {
      expect(manager.supportsStreaming('gpt-4o')).toBe(true);
      expect(manager.supportsStreaming('gemini-2.0')).toBe(true);
      expect(manager.supportsStreaming('grok-4.1')).toBe(true);
      expect(manager.supportsStreaming('deepseek-chat')).toBe(true);
      expect(manager.supportsStreaming('claude-3.5')).toBe(true);
    });
  });
});

describe('LLM Complete Request', () => {
  let manager: LLMManager;
  let testRequest: LLMRequest;

  beforeAll(() => {
    manager = new LLMManager();
    testRequest = {
      model: 'test-model',
      messages: [
        {
          role: 'user',
          content: {
            type: 'text',
            text: 'Hello, how are you?',
          },
        },
      ],
    };
  });

  it('should validate request structure', async () => {
    const provider = manager.getProvider('openai');
    
    // Should throw for invalid request
    await expect(async () => {
      await provider.complete({
        model: '',
        messages: [],
      });
    }).rejects.toThrow();
  });

  it('should create standardized response format', async () => {
    if (SKIP_IF_SELF_HOSTED) {
      console.log('Skipping API test - self-hosted environment');
      return;
    }

    const mockResponse = {
      text: 'I am doing well, thank you!',
      usage: {
        prompt: 10,
        completion: 8,
        total: 18,
      },
    };

    const provider = new OpenAIProvider();
    
    // Mock the actual API call
    jest.spyOn(provider as any, 'handleRequest').mockResolvedValue(mockResponse);
    
    const response = await provider.complete(testRequest);
    
    expect(response).toHaveProperty('model_name');
    expect(response).toHaveProperty('content');
    expect(response).toHaveProperty('timestamp');
    expect(response).toHaveProperty('tokens_used');
    expect(response.tokens_used).toHaveProperty('promptTokens');
    expect(response.tokens_used).toHaveProperty('completionTokens');
    expect(response.tokens_used).toHaveProperty('totalTokens');
    expect(typeof response.timestamp).toBe('string');
  });

  it('should handle rate limiting', async () => {
    if (SKIP_IF_SELF_HOSTED) {
      console.log('Skipping rate limit test - self-hosted environment');
      return;
    }

    const provider = new OpenAIProvider();
    
    // Test rate limit configuration
    expect(provider.rateLimits?.requests.perMinute).toBeGreaterThan(0);
    expect(provider.rateLimits?.tokens.perMinute).toBeGreaterThan(0);
  });
});

describe('Vision Support', () => {
  let manager: LLMManager;
  let visionRequest: LLMRequest;

  beforeAll(() => {
    manager = new LLMManager();
    visionRequest = {
      model: 'gpt-4o',
      messages: [
        {
          role: 'user',
          content: [
            {
              type: 'text',
              text: 'What do you see in this image?',
            },
            {
              type: 'image',
              image: 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAYEBQYFBAYGBQYHBwYIChAKCgkJChQODwwQFxQYGBcUFhYaHSUfGhsjHBYWICwgIyYnKSopGR8tMC0oMCUoKSj/2wBDAQcHBwoIChMKChMoGhYaKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCj/wAARCAABAAEDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAv/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFQEBAQAAAAAAAAAAAAAAAAAAAAX/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIRAxEAPwCdABmX/9k=',
            },
          ],
        },
      ],
    };
  });

  it('should handle image content in requests', async () => {
    if (SKIP_IF_SELF_HOSTED) {
      console.log('Skipping vision test - self-hosted environment');
      return;
    }

    const provider = manager.getProvider('openai');
    expect(provider.supportsVision).toBe(true);
    
    // Mock the vision request handling
    const mockResponse = {
      text: 'I can see a beautiful landscape in this image.',
      usage: { prompt: 20, completion: 10, total: 30 },
    };
    
    jest.spyOn(provider as any, 'handleRequest').mockResolvedValue(mockResponse);
    
    const response = await provider.complete(visionRequest);
    
    expect(response.content).toBeDefined();
    expect(response.tokens_used).toBeDefined();
  });

  it('should handle file uploads', async () => {
    if (SKIP_IF_SELF_HOSTED) {
      console.log('Skipping file upload test - self-hosted environment');
      return;
    }

    const fileRequest: LLMRequest = {
      model: 'gpt-4o',
      messages: [
        {
          role: 'user',
          content: [
            {
              type: 'text',
              text: 'Analyze this document',
            },
            {
              type: 'file',
              file: Buffer.from('PDF content here'),
            },
          ],
        },
      ],
    };

    const provider = manager.getProvider('openai');
    
    // Mock the file request handling
    const mockResponse = {
      text: 'This is a PDF document containing...',
      usage: { prompt: 25, completion: 15, total: 40 },
    };
    
    jest.spyOn(provider as any, 'handleRequest').mockResolvedValue(mockResponse);
    
    const response = await provider.complete(fileRequest);
    
    expect(response.content).toBeDefined();
  });
});

describe('Streaming Support', () => {
  let manager: LLMManager;
  let testRequest: LLMRequest;

  beforeAll(() => {
    manager = new LLMManager();
    testRequest = {
      model: 'gpt-4o',
      messages: [
        {
          role: 'user',
          content: {
            type: 'text',
            text: 'Tell me a story',
          },
        },
      ],
      stream: true,
    };
  });

  it('should support streaming responses', async () => {
    if (SKIP_IF_SELF_HOSTED) {
      console.log('Skipping streaming test - self-hosted environment');
      return;
    }

    const provider = manager.getProvider('openai');
    expect(provider.supportsStreaming).toBe(true);
    
    // Mock streaming chunks
    const mockStream = async function*() {
      yield { type: 'text', text: 'Once', delta: 'Once' };
      yield { type: 'text', text: ' upon', delta: ' upon' };
      yield { type: 'text', text: ' a time', delta: ' a time' };
    };

    jest.spyOn(provider as any, 'handleStreamingRequest').mockReturnValue(mockStream());
    
    const chunks: any[] = [];
    for await (const chunk of provider.stream(testRequest)) {
      chunks.push(chunk);
    }
    
    expect(chunks).toHaveLength(3);
    expect(chunks[0].type).toBe('text');
    expect(chunks[0]).toHaveProperty('model_name');
    expect(chunks[0]).toHaveProperty('timestamp');
  });
});

describe('Error Handling', () => {
  let manager: LLMManager;

  beforeAll(() => {
    manager = new LLMManager();
  });

  it('should handle provider errors gracefully', async () => {
    if (SKIP_IF_SELF_HOSTED) {
      console.log('Skipping error handling test - self-hosted environment');
      return;
    }

    const provider = manager.getProvider('openai');
    
    // Mock error response
    const mockError = new Error('API rate limit exceeded');
    mockError.status = 429;
    
    jest.spyOn(provider as any, 'handleRequest').mockRejectedValue(mockError);
    
    const testRequest: LLMRequest = {
      model: 'gpt-4o',
      messages: [
        {
          role: 'user',
          content: {
            type: 'text',
            text: 'Hello',
          },
        },
      ],
    };

    await expect(async () => {
      await provider.complete(testRequest);
    }).rejects.toThrow();
  });

  it('should fallback to alternative providers', async () => {
    if (SKIP_IF_SELF_HOSTED) {
      console.log('Skipping fallback test - self-hosted environment');
      return;
    }

    const testRequest: LLMRequest = {
      model: 'gpt-4o',
      messages: [
        {
          role: 'user',
          content: {
            type: 'text',
            text: 'Hello',
          },
        },
      ],
    };

    // Mock primary provider failure
    const primaryProvider = manager.getProvider('openai');
    jest.spyOn(primaryProvider as any, 'complete').mockRejectedValue(new Error('Primary provider down'));
    
    // Mock fallback success
    const fallbackProvider = manager.getProvider('gemini');
    const mockResponse = {
      model_name: 'gemini-2.0',
      content: 'Hello from Gemini!',
      timestamp: new Date().toISOString(),
      tokens_used: {
        promptTokens: 5,
        completionTokens: 6,
        totalTokens: 11,
      },
    };
    
    jest.spyOn(fallbackProvider as any, 'complete').mockResolvedValue(mockResponse);
    
    const response = await manager.complete(testRequest, { fallbackOnError: true });
    
    expect(response.content).toBe('Hello from Gemini!');
    expect(response.model_name).toContain('gemini');
  });
});

describe('Rate Limiting', () => {
  let manager: LLMManager;

  beforeAll(() => {
    manager = new LLMManager();
  });

  it('should track rate limits per provider', () => {
    const rateLimitInfo = manager.getRateLimitInfo();
    
    expect(rateLimitInfo).toHaveProperty('openai');
    expect(rateLimitInfo).toHaveProperty('gemini');
    expect(rateLimitInfo).toHaveProperty('grok');
    expect(rateLimitInfo).toHaveProperty('deepseek');
    expect(rateLimitInfo).toHaveProperty('claude');
    
    expect(rateLimitInfo.openai.requests).toBeGreaterThan(0);
    expect(rateLimitInfo.openai.tokens).toBeGreaterThan(0);
  });

  it('should get rate limit info for specific provider', () => {
    const openaiLimits = manager.getRateLimitInfo('openai');
    
    expect(openaiLimits.requests).toBeGreaterThan(0);
    expect(openaiLimits.tokens).toBeGreaterThan(0);
    expect(openaiLimits.resetTime).toBeInstanceOf(Date);
  });
});

describe('Health Check', () => {
  let manager: LLMManager;

  beforeAll(() => {
    manager = new LLMManager();
  });

  it('should check provider health', async () => {
    const health = await manager.healthCheck();
    
    expect(health).toHaveProperty('openai');
    expect(health).toHaveProperty('gemini');
    expect(health).toHaveProperty('grok');
    expect(health).toHaveProperty('deepseek');
    expect(health).toHaveProperty('claude');
    
    // All providers should be healthy in this mock test
    Object.values(health).forEach(result => {
      expect(result).toHaveProperty('healthy');
      expect(result).toHaveProperty('latency');
    });
  });
});