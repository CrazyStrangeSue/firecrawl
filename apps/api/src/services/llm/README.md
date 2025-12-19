# LLM API Wrapper Layer

This document describes the unified LLM API wrapper layer for all 5 models with vision support.

## Overview

The LLM wrapper layer provides a unified interface for accessing multiple Large Language Model providers:

- **OpenAI GPT-4o** (with vision support)
- **Google Gemini 2.0** (with vision support) 
- **Grok 4.1** (with vision support)
- **DeepSeek** (with vision support)
- **Claude 3.5** (with vision support)

## Features

✅ **Unified Interface**: Single API for all providers  
✅ **Vision Support**: Handle images and files in requests  
✅ **Streaming**: Real-time streaming responses  
✅ **Error Handling**: Robust error handling with fallback  
✅ **Rate Limiting**: Built-in rate limit tracking  
✅ **Standardized Response**: Consistent response format  

## Response Format

All responses follow this standardized format:

```typescript
{
  model_name: string;           // The actual model used
  content: string;              // The generated text content
  timestamp: string;            // ISO timestamp of response
  tokens_used: {                // Token usage statistics
    promptTokens: number;       // Input tokens
    completionTokens: number;   // Output tokens
    totalTokens: number;        // Total tokens
  };
  usage?: {                     // Additional usage info (provider-specific)
    input_tokens: number;
    output_tokens: number;
    total_tokens: number;
  };
  metadata?: Record<string, any>; // Additional provider-specific metadata
}
```

## Usage

### Basic Text Completion

```typescript
import { llmManager } from './services/llm';

const response = await llmManager.complete({
  model: 'gpt-4o',
  messages: [
    {
      role: 'user',
      content: {
        type: 'text',
        text: 'Hello, how are you?'
      }
    }
  ]
});

console.log(response.content);
console.log(`Used ${response.tokens_used.totalTokens} tokens`);
```

### Vision Request

```typescript
const visionResponse = await llmManager.complete({
  model: 'gpt-4o',
  messages: [
    {
      role: 'user',
      content: [
        {
          type: 'text',
          text: 'What do you see in this image?'
        },
        {
          type: 'image',
          image: 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD...'
        }
      ]
    }
  ]
});
```

### Streaming Response

```typescript
for await (const chunk of llmManager.stream({
  model: 'gpt-4o',
  messages: [
    {
      role: 'user',
      content: { type: 'text', text: 'Tell me a story' }
    }
  ],
  stream: true
})) {
  if (chunk.type === 'text' && chunk.content) {
    process.stdout.write(chunk.content);
  }
}
```

### Provider-Specific Usage

```typescript
// Use specific provider
const response = await llmManager.complete({
  model: 'gemini-2.0-pro',
  messages: [{ role: 'user', content: { type: 'text', text: 'Hello' } }]
}, {
  preferredProvider: 'gemini'
});
```

### Error Handling with Fallback

```typescript
try {
  const response = await llmManager.complete(request, {
    preferredProvider: 'openai',
    fallbackOnError: true,  // Try other providers if primary fails
    maxRetries: 2
  });
} catch (error) {
  console.error('All providers failed:', error);
}
```

## API Endpoints

### Complete Request
```
POST /v2/llm/complete
```

**Request Body:**
```typescript
{
  model: string;                    // Model name (gpt-4o, gemini-2.0, etc.)
  messages: Message[];              // Conversation messages
  stream?: boolean;                 // Enable streaming
  temperature?: number;             // Sampling temperature (0-2)
  max_tokens?: number;              // Maximum output tokens
  top_p?: number;                   // Nucleus sampling
  frequency_penalty?: number;       // Frequency penalty (-2 to 2)
  presence_penalty?: number;        // Presence penalty (-2 to 2)
  stop?: string | string[];         // Stop sequences
  preferredProvider?: string;       // Preferred provider
}
```

**Response:**
```typescript
{
  success: true,
  data: LLMResponse
}
```

### Stream Response
```
POST /v2/llm/stream
```

Returns Server-Sent Events (SSE) with streaming chunks.

### Provider Information
```
GET /v2/llm/providers
```

Returns information about all available providers.

### Health Check
```
GET /v2/llm/health
```

Returns health status of all providers.

### Rate Limits
```
GET /v2/llm/rate-limits
```

Returns rate limit information for all providers.

### Vision Test
```
POST /v2/llm/test-vision
```

Test endpoint for vision capabilities.

### Provider Comparison
```
POST /v2/llm/compare
```

Compare responses from multiple providers.

## Environment Variables

Required API keys (set the ones you want to use):

```bash
# OpenAI
OPENAI_API_KEY=your_openai_api_key

# Google/Gemini
GOOGLE_GENERATIVE_AI_API_KEY=your_google_api_key

# Grok/Groq
GROQ_API_KEY=your_groq_api_key

# DeepSeek
DEEPSEEK_API_KEY=your_deepseek_api_key

# Anthropic/Claude
ANTHROPIC_API_KEY=your_anthropic_api_key
```

Optional configuration:

```bash
# Default model
MODEL_NAME=gpt-4o

# Provider selection (if multiple providers available)
DEFAULT_LLM_PROVIDER=openai
```

## Architecture

### Base Provider (`BaseLLMProvider`)

Abstract base class that provides common functionality:

- Request validation
- Rate limiting
- Error handling
- Response formatting
- Streaming support

### Provider Implementations

Each provider implements the base interface:

- `OpenAIProvider`: OpenAI GPT-4o and variants
- `GeminiProvider`: Google Gemini models
- `GrokProvider`: Grok models via Groq
- `DeepSeekProvider`: DeepSeek models
- `ClaudeProvider`: Anthropic Claude models

### LLM Manager (`LLMManager`)

Central manager that:

- Registers all providers
- Handles provider selection
- Implements fallback logic
- Provides unified interface
- Tracks rate limits

## Rate Limiting

Each provider has built-in rate limiting:

```typescript
interface RateLimits {
  requests: { perMinute: number; perDay: number };
  tokens: { perMinute: number; perDay: number };
}
```

Rate limits are tracked per provider and reset automatically.

## Error Handling

The wrapper provides comprehensive error handling:

1. **Validation Errors**: Invalid request format
2. **Authentication Errors**: Missing/invalid API keys
3. **Rate Limit Errors**: Provider rate limits exceeded
4. **Provider Errors**: Provider-specific errors
5. **Network Errors**: Connection/network issues

All errors are standardized and include helpful error messages.

## Testing

Run the tests:

```bash
cd /home/engine/project/apps/api
pnpm test src/__tests__/snips/v2/llm-wrapper.test.ts
```

The tests cover:
- Provider registration
- Vision support
- Streaming functionality
- Error handling
- Rate limiting
- Provider fallback

## Future Enhancements

- **Knowledge Base Logging**: Store responses for knowledge base
- **Advanced Caching**: Response caching for repeated requests
- **Provider Routing**: Intelligent provider selection based on content
- **A/B Testing**: Route traffic between providers for comparison
- **Cost Optimization**: Select providers based on cost-effectiveness
- **Analytics**: Detailed usage analytics and monitoring