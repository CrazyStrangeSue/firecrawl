import { BaseLLMProvider } from './base-provider';
import { LLMRequest, StreamingChunk } from './types';
import { getModel } from '../../lib/generic-ai';

export class OpenAIProvider extends BaseLLMProvider {
  name = 'openai';
  supportsVision = true;
  supportsStreaming = true;
  maxTokens = 128000;

  rateLimits = {
    requests: { perMinute: 1000, perDay: 100000 },
    tokens: { perMinute: 1000000, perDay: 10000000 },
  };

  protected async handleRequest(request: LLMRequest): Promise<any> {
    const model = getModel(request.model, 'openai');
    
    const messages = this.convertMessages(request.messages);
    
    const options: any = {
      model: request.model,
      messages,
      temperature: request.temperature,
      max_tokens: request.max_tokens,
      top_p: request.top_p,
      frequency_penalty: request.frequency_penalty,
      presence_penalty: request.presence_penalty,
      stop: request.stop,
    };

    if (request.stream) {
      return await model.streamText(options);
    } else {
      return await model.generateText(options);
    }
  }

  protected async *handleStreamingRequest(request: LLMRequest): AsyncIterableIterator<any> {
    const model = getModel(request.model, 'openai');
    
    const messages = this.convertMessages(request.messages);
    
    const options: any = {
      model: request.model,
      messages,
      temperature: request.temperature,
      max_tokens: request.max_tokens,
      top_p: request.top_p,
      frequency_penalty: request.frequency_penalty,
      presence_penalty: request.presence_penalty,
      stop: request.stop,
    };

    const stream = await model.streamText(options);
    
    for await (const chunk of stream) {
      yield chunk;
    }
  }

  protected async processResponse(response: any, model: string, startTime: number) {
    const content = response.text || response.content || '';
    const usage = response.usage || { totalTokens: 0, completionTokens: 0, promptTokens: 0 };

    return this.createResponse(
      model,
      content,
      {
        prompt: usage.promptTokens || 0,
        completion: usage.completionTokens || 0,
        total: usage.totalTokens || 0,
      },
      {
        provider: this.name,
        startTime,
        finishReason: response.finishReason,
      }
    );
  }

  protected processStreamingChunk(chunk: any, model: string): StreamingChunk {
    return {
      type: chunk.type || 'text',
      content: chunk.text || chunk.delta || '',
      model_name: model,
      timestamp: new Date().toISOString(),
    };
  }

  private convertMessages(messages: LLMRequest['messages']) {
    return messages.map(msg => ({
      role: msg.role,
      content: Array.isArray(msg.content) 
        ? msg.content.map(c => {
            if (c.type === 'text') {
              return { type: 'text', text: c.text };
            } else if (c.type === 'image') {
              return { 
                type: 'image_url', 
                image_url: typeof c.image === 'string' ? c.image : `data:image;base64,${Buffer.from(c.image).toString('base64')}`
              };
            } else if (c.type === 'file') {
              // For files, we'll treat them as images for now
              return { 
                type: 'image_url', 
                image_url: typeof c.file === 'string' ? c.file : `data:file;base64,${Buffer.from(c.file).toString('base64')}`
              };
            }
            return c;
          })
        : msg.content.type === 'text' 
        ? msg.content.text 
        : [
            { type: 'text', text: '' },
            { 
              type: 'image_url', 
              image_url: typeof msg.content.image === 'string' ? msg.content.image : `data:image;base64,${Buffer.from(msg.content.image).toString('base64')}`
            }
          ]
    }));
  }
}