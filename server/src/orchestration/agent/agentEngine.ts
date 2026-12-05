// providers
import { AIAgentMessage, AIToolChatResponse, AIToolCall, AIToolDefinition, IAIProvider } from '@/provider/aiProvider';

// agent
import { AgentTool, AgentToolContext, toJsonSchema } from '@/orchestration/agent/agentTool';

// utils
import { LoggerService } from '@/services/loggerService';
import { Conflict, DataNotFound, ExistData, NotValid } from '@/utils/exceptions';

const MAX_TOOL_RESULT_CHARACTERS = 12000;

export type AgentRunOptions = {
  messages: AIAgentMessage[];
  tools: AgentTool[];
  context: AgentToolContext;
  maxRounds: number;
  onToolCall?: (toolName: string) => void;
};

export interface IAgentEngine {
  /** The tools the model is offered in this context, as it receives them. */
  describeTools(tools: AgentTool[], context: AgentToolContext): AIToolDefinition[];
  /** Lets the model use tools until it answers with narration. */
  runUntilAnswer(options: AgentRunOptions): Promise<string>;
  /** Forces tool calls until `isDone` is true. */
  runUntilDone(options: AgentRunOptions, isDone: () => boolean): Promise<void>;
}

export class AgentEngine implements IAgentEngine {
  private logger = new LoggerService('AgentEngine');

  constructor(private aiProvider: IAIProvider) {}

  async runUntilAnswer(options: AgentRunOptions): Promise<string> {
    const { messages, context, maxRounds } = options;
    const tools = this.toolsInScope(options.tools, context);
    const definitions = this.toDefinitions(tools);

    for (let round = 1; round <= maxRounds; round++) {
      const response = await this.aiProvider.chatWithTools(messages, definitions);

      if (response.toolCalls.length === 0) {
        if (response.content?.trim()) return response.content.trim();
        break;
      }

      await this.runToolCalls(response, tools, options);
    }

    // Out of rounds (or an empty reply): ask for the story with tools switched off
    const closing = await this.aiProvider.chatWithTools(messages, definitions, { toolChoice: 'none' });
    if (!closing.content?.trim()) {
      throw new Error('The model returned no narration');
    }

    return closing.content.trim();
  }

  async runUntilDone(options: AgentRunOptions, isDone: () => boolean): Promise<void> {
    const { messages, context, maxRounds } = options;
    const tools = this.toolsInScope(options.tools, context);
    const definitions = this.toDefinitions(tools);

    for (let round = 1; round <= maxRounds; round++) {
      const response = await this.aiProvider.chatWithTools(messages, definitions, { toolChoice: 'required' });
      await this.runToolCalls(response, tools, options);

      if (isDone()) return;
    }

    throw new Error(`The agent did not finish within ${maxRounds} rounds`);
  }

  describeTools(tools: AgentTool[], context: AgentToolContext): AIToolDefinition[] {
    return this.toDefinitions(this.toolsInScope(tools, context));
  }

  private toolsInScope(tools: AgentTool[], context: AgentToolContext): AgentTool[] {
    return tools.filter((tool) => tool.scopes.includes(context.scope));
  }

  private toDefinitions(tools: AgentTool[]): AIToolDefinition[] {
    return tools.map((tool) => ({
      name: tool.name,
      description: tool.description,
      parameters: toJsonSchema(tool.parameters),
    }));
  }

  /** Runs the calls one after another, so each sees what the previous one changed. */
  private async runToolCalls(
    response: AIToolChatResponse,
    tools: AgentTool[],
    options: AgentRunOptions
  ): Promise<void> {
    const { content, toolCalls, providerItems } = response;
    if (toolCalls.length === 0) return;

    options.messages.push({ role: 'assistant', content, toolCalls, providerItems });

    for (const call of toolCalls) {
      options.onToolCall?.(call.name);
      const result = await this.runTool(call, tools, options.context);
      options.messages.push({
        role: 'tool',
        toolCallId: call.id,
        content: JSON.stringify(result).slice(0, MAX_TOOL_RESULT_CHARACTERS),
      });
    }
  }

  /** Failures go back to the model as text so it can correct itself; they never end the run. */
  private async runTool(
    call: AIToolCall,
    tools: AgentTool[],
    context: AgentToolContext
  ): Promise<{ ok: boolean; data?: unknown; error?: string }> {
    const tool = tools.find((candidate) => candidate.name === call.name);
    if (!tool) return { ok: false, error: `Unknown tool: ${call.name}` };

    let rawArguments: unknown;
    try {
      rawArguments = JSON.parse(call.arguments || '{}');
    } catch {
      return { ok: false, error: 'The arguments are not valid JSON' };
    }

    const parsed = tool.parameters.safeParse(this.withoutNulls(rawArguments));
    if (!parsed.success) {
      const issues = parsed.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`).join('; ');
      return { ok: false, error: `Invalid arguments. ${issues}` };
    }

    try {
      const data = await tool.execute(parsed.data, context);
      this.logger.info(`[campaign ${context.campaignId}] ${call.name} ok`);
      return { ok: true, data };
    } catch (error) {
      const isRuleError =
        error instanceof NotValid || error instanceof DataNotFound || error instanceof ExistData || error instanceof Conflict;

      if (isRuleError) {
        this.logger.warn(`[campaign ${context.campaignId}] ${call.name} refused: ${error.message}`);
        return { ok: false, error: error.message };
      }

      this.logger.error(`[campaign ${context.campaignId}] ${call.name} failed:`, error);
      return { ok: false, error: 'The tool failed. Continue without it.' };
    }
  }

  // Models send null for optional arguments they leave out
  private withoutNulls(value: unknown): unknown {
    if (Array.isArray(value)) return value.map((entry) => this.withoutNulls(entry));
    if (typeof value !== 'object' || value === null) return value;

    return Object.fromEntries(
      Object.entries(value)
        .filter(([, entry]) => entry !== null)
        .map(([key, entry]) => [key, this.withoutNulls(entry)])
    );
  }
}
