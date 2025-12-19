import { BaseLLMProvider } from '../base-provider';
import { LLMRequest, StreamingChunk } from '../types';
import { getModel } from '../../../lib/generic-ai';

export class GeminiProvider extends BaseLLMProvider {
  name = 'gemini';
  supportsVision = true;
  supportsStreaming = true;
  maxTokens = 2097152; // ~2M tokens for Gemini 2.0

  rateLimits = {
    requests: { perMinute: 1000, perDay: 100000 },
    tokens: { perMinute: 1000000, perDay: 10000000 },
  };

  protected async handleRequest(request: LLMRequest): Promise<any> {
    const model = getModel(request.model, 'google');
    
    const messages = this.convertMessages(request.messages);
    
    const options: any = {
      temperature: request.temperature,
      maxOutputTokens: request.max_tokens,
      topP: request.top_p,
      stopSequences: typeof request.stop === 'string' ? [request.stop] : request.stop,
    };

    if (request.stream) {
      return await model.streamText({
        ...options,
        messages,
      });
    } else {
      return await model.generateText({
        ...options,
        messages,
      });
    }
  }

  protected async *handleStreamingRequest(request: LLMRequest): AsyncIterableIterator<any> {
    const model = getModel(request.model, 'google');
    
    const messages = this.convertMessages(request.messages);
    
    const options: any = {
      temperature: request.temperature,
      maxOutputTokens: request.max_tokens,
      topP: request.top_p,
      stopSequences: typeof request.stop === 'string' ? [request.stop] : request.stop,
    };

    const stream = await model.streamText({
      ...options,
      messages,
    });
    
    for await (const chunk of stream) {
      yield chunk;
    }
  }

  protected async processResponse(response: any, model: string, startTime: number) {
    const content = response.text || response.content || '';
    const usage = response.usage || { total: 0, completion: 0, prompt: 0 };

    return this.createResponse(
      model,
      content,
      {
        prompt: usage.prompt || 0,
        completion: usage.completion || usage.total || 0,
        total: usage.total || (usage.prompt + usage.completion) || 0,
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
      parts: Array.isArray(msg.content) 
        ? msg.content.map(c => {
            if (c.type === 'text') {
              return { text: c.text };
            } else if (c.type === 'image') {
              const mimeType = typeof c.image === 'string' && c.image.startsWith('data:') 
                ? c.image.split(';')[0].split(':')[1] 
                : 'image/jpeg';
              
              return {
                inlineData: {
                  mimeType,
                  data: typeof c.image === 'string' 
                    ? c.image.includes('base64,') ? c.image.split('base64,')[1] : c.image
                    : Buffer.from(c.image).toString('base64')
                }
              };
            } else if (c.type === 'file') {
              // For files, determine mime type
              let mimeType = 'application/octet-stream';
              if (typeof c.file === 'string' && c.file.startsWith('data:')) {
                mimeType = c.file.split(';')[0].split(':')[1];
              }
              
              return {
                inlineData: {
                  mimeType,
                  data: typeof c.file === 'string' 
                    ? c.file.includes('base64,') ? c.file.split('base64,')[1] : c.file
                    : Buffer.from(c.file).toString('base64')
                }
              };
            }
            return c;
          })
        : msg.content.type === 'text' 
        ? [{ text: msg.content.text }]
        : [
            { text: '' },
            {
              inlineData: {
                mimeType: 'image/jpeg',
                data: typeof msg.content.image === 'string' 
                  ? msg.content.image.includes('base64,') ? msg.content.image.split('base64,')[1] : msg.content.image
                  : Buffer.from(msg.content.image).toString('base64')
              }
            }
          ]
    }));
  }
}