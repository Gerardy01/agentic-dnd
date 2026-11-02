import OpenAI from 'openai';

// ==========================================
// DTOs
// ==========================================

export interface AIChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface AIChatOptions {
  model?: string;
  temperature?: number;
  maxTokens?: number;
}

export interface AIChatJSONOptions<T> extends AIChatOptions {
  /**
   * Validates the parsed JSON and returns it typed (e.g. a Zod schema's parse).
   * A throw counts as a bad response: the request is sent again, up to JSON_RESPONSE_ATTEMPTS times.
   */
  validate?: (raw: unknown) => T;
}

// ==========================================
// Interface
// ==========================================

export interface IAIProvider {
  /**
   * Send a chat completion request and get back the raw text response.
   */
  chat(messages: AIChatMessage[], options?: AIChatOptions): Promise<string>;

  /**
   * Send a chat completion request and get back a parsed JSON object.
   * Uses OpenAI's JSON mode — the prompt MUST instruct the model to respond with JSON.
   * Invalid JSON, or JSON rejected by `options.validate`, is retried with a fresh request.
   */
  chatJSON<T = unknown>(messages: AIChatMessage[], options?: AIChatJSONOptions<T>): Promise<T>;
}

// ==========================================
// Implementation
// ==========================================

// Requests sent to OpenAI at the same time, shared by every running generation of this server
const DEFAULT_MAX_CONCURRENT_REQUESTS = 8;
// Network errors, 408/409/429 and 5xx responses are retried by the OpenAI SDK itself
const SDK_MAX_RETRIES = 3;
// Total attempts when the response is not valid JSON or fails validation
const JSON_RESPONSE_ATTEMPTS = 3;
const JSON_RETRY_BASE_DELAY_MS = 1000;

const wait = (milliseconds: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, milliseconds));

/**
 * Lets at most `maxActive` tasks run at once; the others wait in arrival order.
 */
class ConcurrencyLimiter {
  private activeCount = 0;
  private waitingTasks: Array<() => void> = [];

  constructor(private readonly maxActive: number) { }

  async run<T>(task: () => Promise<T>): Promise<T> {
    await this.acquire();
    try {
      return await task();
    } finally {
      this.release();
    }
  }

  private acquire(): Promise<void> {
    if (this.activeCount < this.maxActive) {
      this.activeCount++;
      return Promise.resolve();
    }

    return new Promise((resolve) => this.waitingTasks.push(resolve));
  }

  private release(): void {
    const nextTask = this.waitingTasks.shift();
    if (nextTask) {
      // The slot goes straight to the next waiting task, so the active count stays the same
      nextTask();
      return;
    }

    this.activeCount--;
  }
}

export class OpenAIProvider implements IAIProvider {
  private client: OpenAI;
  private defaultModel: string;
  private limiter: ConcurrencyLimiter;

  constructor() {
    this.client = new OpenAI({
      apiKey: process.env.OPENAI_API_KEY || '',
      maxRetries: SDK_MAX_RETRIES,
    });
    this.defaultModel = process.env.OPENAI_MODEL || 'gpt-4o-mini';

    const configuredConcurrency = Number(process.env.OPENAI_MAX_CONCURRENT_REQUESTS);
    this.limiter = new ConcurrencyLimiter(
      Number.isInteger(configuredConcurrency) && configuredConcurrency > 0
        ? configuredConcurrency
        : DEFAULT_MAX_CONCURRENT_REQUESTS
    );
  }

  async chat(messages: AIChatMessage[], options?: AIChatOptions): Promise<string> {
    const response = await this.limiter.run(() =>
      this.client.chat.completions.create({
        model: options?.model ?? this.defaultModel,
        temperature: options?.temperature ?? 0.8,
        max_tokens: options?.maxTokens,
        messages,
      })
    );

    return response.choices[0]?.message?.content ?? '';
  }

  async chatJSON<T = unknown>(messages: AIChatMessage[], options?: AIChatJSONOptions<T>): Promise<T> {
    for (let attempt = 1; ; attempt++) {
      const raw = await this.requestJSONContent(messages, options);

      try {
        const parsed: unknown = JSON.parse(raw);
        return options?.validate ? options.validate(parsed) : (parsed as T);
      } catch (error) {
        if (attempt >= JSON_RESPONSE_ATTEMPTS) throw error;

        await wait(JSON_RETRY_BASE_DELAY_MS * attempt);
      }
    }
  }

  private async requestJSONContent(messages: AIChatMessage[], options?: AIChatOptions): Promise<string> {
    const response = await this.limiter.run(() =>
      this.client.chat.completions.create({
        model: options?.model ?? this.defaultModel,
        temperature: options?.temperature ?? 1,
        max_tokens: options?.maxTokens,
        response_format: { type: 'json_object' },
        messages,
      })
    );

    return response.choices[0]?.message?.content ?? '{}';
  }
}
