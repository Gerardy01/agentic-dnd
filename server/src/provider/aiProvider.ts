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

export interface AIToolDefinition {
  name: string;
  description: string;
  /** JSON Schema of the arguments object */
  parameters: Record<string, unknown>;
}

export interface AIToolCall {
  id: string;
  name: string;
  /** Raw JSON string, as the model wrote it */
  arguments: string;
}

export type AIAgentMessage =
  | AIChatMessage
  | { role: 'assistant'; content: string | null; toolCalls: AIToolCall[]; providerItems?: unknown[] }
  | { role: 'tool'; toolCallId: string; content: string };

export interface AIToolChatOptions extends AIChatOptions {
  /** 'required' forces a tool call, 'none' forces a text answer */
  toolChoice?: 'auto' | 'required' | 'none';
}

export interface AIToolChatResponse {
  content: string | null;
  toolCalls: AIToolCall[];
  /** The raw output; put it on the assistant message that answers these tool calls */
  providerItems?: unknown[];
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

  /**
   * One step of an agent loop: the model answers with text, tool calls, or both.
   * Uses OPENAI_AGENT_MODEL when set.
   */
  chatWithTools(
    messages: AIAgentMessage[],
    tools: AIToolDefinition[],
    options?: AIToolChatOptions
  ): Promise<AIToolChatResponse>;

  /**
   * One vector per text, in the same order, EMBEDDING_DIMENSIONS long (the size of the pgvector columns).
   * Uses OPENAI_EMBEDDING_MODEL when set.
   */
  embed(texts: string[]): Promise<number[][]>;
}

/** Matches the vector(1536) columns of chapters and lore */
export const EMBEDDING_DIMENSIONS = 1536;
const DEFAULT_EMBEDDING_MODEL = 'text-embedding-3-small';
// Far below the model's input limit, and plenty for a chapter summary or a piece of lore
const MAX_EMBEDDING_INPUT_CHARACTERS = 16000;
const MAX_EMBEDDING_BATCH = 100;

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

  async chatWithTools(
    messages: AIAgentMessage[],
    tools: AIToolDefinition[],
    options?: AIToolChatOptions
  ): Promise<AIToolChatResponse> {
    // The Responses API: reasoning models refuse function tools on /v1/chat/completions
    const response = await this.limiter.run(() =>
      this.client.responses.create({
        model: options?.model ?? (process.env.OPENAI_AGENT_MODEL || this.defaultModel),
        // Left to the model's default unless asked: some models reject the parameter
        ...(options?.temperature !== undefined ? { temperature: options.temperature } : {}),
        max_output_tokens: options?.maxTokens,
        input: messages.flatMap((message) => this.toResponseInput(message)),
        tools: tools.map((tool) => ({
          type: 'function' as const,
          name: tool.name,
          description: tool.description,
          parameters: tool.parameters,
          // Strict mode would reject the optional arguments in our schemas
          strict: false,
        })),
        tool_choice: options?.toolChoice ?? 'auto',
        // Nothing is kept on OpenAI's side; the reasoning travels with us, encrypted
        store: false,
        include: ['reasoning.encrypted_content'],
      })
    );

    const toolCalls = response.output.flatMap((item) =>
      item.type === 'function_call' ? [{ id: item.call_id, name: item.name, arguments: item.arguments }] : []
    );

    return { content: response.output_text || null, toolCalls, providerItems: response.output };
  }

  async embed(texts: string[]): Promise<number[][]> {
    const vectors: number[][] = [];

    for (let start = 0; start < texts.length; start += MAX_EMBEDDING_BATCH) {
      const batch = texts.slice(start, start + MAX_EMBEDDING_BATCH).map((text) =>
        // The API rejects empty input
        text.trim().slice(0, MAX_EMBEDDING_INPUT_CHARACTERS) || '-'
      );
      const response = await this.limiter.run(() =>
        this.client.embeddings.create({
          model: process.env.OPENAI_EMBEDDING_MODEL || DEFAULT_EMBEDDING_MODEL,
          input: batch,
          dimensions: EMBEDDING_DIMENSIONS,
        })
      );

      vectors.push(...[...response.data].sort((left, right) => left.index - right.index).map((entry) => entry.embedding));
    }

    return vectors;
  }

  private toResponseInput(message: AIAgentMessage): OpenAI.Responses.ResponseInputItem[] {
    if (message.role === 'tool') {
      return [{ type: 'function_call_output', call_id: message.toolCallId, output: message.content }];
    }

    if ('toolCalls' in message) {
      // The model's own output goes back untouched, so its reasoning carries into the next round
      if (message.providerItems) return message.providerItems as OpenAI.Responses.ResponseInputItem[];

      return message.toolCalls.map((call) => ({
        type: 'function_call' as const,
        call_id: call.id,
        name: call.name,
        arguments: call.arguments,
      }));
    }

    return [{ role: message.role, content: message.content }];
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
