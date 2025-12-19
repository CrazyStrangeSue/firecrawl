/**
 * Example usage of the LLM Wrapper Layer
 * This demonstrates how to use the unified interface for all 5 LLM providers
 */

import { llmManager, LLMRequest } from '../services/llm';

async function basicTextCompletion() {
  console.log('=== Basic Text Completion ===');
  
  const request: LLMRequest = {
    model: 'gpt-4o',
    messages: [
      {
        role: 'user',
        content: {
          type: 'text',
          text: 'What is the capital of France?'
        }
      }
    ],
    temperature: 0.7,
    max_tokens: 100
  };

  try {
    const response = await llmManager.complete(request);
    console.log('Response:', response.content);
    console.log('Tokens used:', response.tokens_used);
    console.log('Provider:', response.metadata?.provider);
  } catch (error) {
    console.error('Error:', error.message);
  }
}

async function visionRequest() {
  console.log('\n=== Vision Request ===');
  
  const request: LLMRequest = {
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
            image: 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD//gA7Q1JFQVRP...'
          }
        ]
      }
    ]
  };

  try {
    const response = await llmManager.complete(request);
    console.log('Vision response:', response.content);
  } catch (error) {
    console.error('Vision error:', error.message);
  }
}

async function streamingExample() {
  console.log('\n=== Streaming Example ===');
  
  const request: LLMRequest = {
    model: 'gpt-4o',
    messages: [
      {
        role: 'user',
        content: {
          type: 'text',
          text: 'Tell me a short story about a robot learning to paint.'
        }
      }
    ],
    stream: true
  };

  try {
    for await (const chunk of llmManager.stream(request)) {
      if (chunk.type === 'text' && chunk.content) {
        process.stdout.write(chunk.content);
      }
      if (chunk.type === 'stop') {
        console.log('\nStream completed');
        break;
      }
      if (chunk.type === 'error') {
        console.error('Stream error:', chunk.error);
        break;
      }
    }
  } catch (error) {
    console.error('Streaming error:', error.message);
  }
}

async function providerComparison() {
  console.log('\n=== Provider Comparison ===');
  
  const providers = ['openai', 'gemini', 'claude'];
  const prompt = 'Explain quantum computing in simple terms';

  for (const providerName of providers) {
    try {
      const request: LLMRequest = {
        model: 'default',
        messages: [
          {
            role: 'user',
            content: { type: 'text', text: prompt }
          }
        ]
      };

      const response = await llmManager.complete(request, {
        preferredProvider: providerName,
        fallbackOnError: false
      });

      console.log(`\n${providerName.toUpperCase()}: ${response.content.substring(0, 100)}...`);
    } catch (error) {
      console.log(`\n${providerName.toUpperCase()}: Error - ${error.message}`);
    }
  }
}

async function errorHandlingWithFallback() {
  console.log('\n=== Error Handling with Fallback ===');
  
  const request: LLMRequest = {
    model: 'gpt-4o',
    messages: [
      {
        role: 'user',
        content: { type: 'text', text: 'Hello from the LLM wrapper!' }
      }
    ]
  };

  try {
    // This will try primary provider, then fall back to alternatives
    const response = await llmManager.complete(request, {
      preferredProvider: 'openai',
      fallbackOnError: true,
      maxRetries: 2
    });

    console.log('Success with fallback:', response.content);
    console.log('Used provider:', response.model_name);
  } catch (error) {
    console.error('All providers failed:', error.message);
  }
}

async function rateLimitInfo() {
  console.log('\n=== Rate Limit Information ===');
  
  const rateLimits = llmManager.getRateLimitInfo();
  console.log('Rate limits by provider:', JSON.stringify(rateLimits, null, 2));
}

async function capabilitiesCheck() {
  console.log('\n=== Capabilities Check ===');
  
  console.log('GPT-4o vision support:', llmManager.supportsVision('gpt-4o'));
  console.log('GPT-4o streaming support:', llmManager.supportsStreaming('gpt-4o'));
  console.log('GPT-4o max tokens:', llmManager.getMaxTokens('gpt-4o'));
  
  const providers = llmManager.getProviderInfo();
  console.log('\nAll providers:');
  providers.forEach(p => {
    console.log(`- ${p.name}: vision=${p.supportsVision}, streaming=${p.supportsStreaming}`);
  });
}

// Main execution
async function main() {
  console.log('LLM Wrapper Layer - Example Usage\n');
  
  await basicTextCompletion();
  await visionRequest();
  await streamingExample();
  await providerComparison();
  await errorHandlingWithFallback();
  await rateLimitInfo();
  await capabilitiesCheck();
}

// Run examples if this file is executed directly
if (require.main === module) {
  main().catch(console.error);
}

export {
  basicTextCompletion,
  visionRequest,
  streamingExample,
  providerComparison,
  errorHandlingWithFallback,
  rateLimitInfo,
  capabilitiesCheck,
  main
};