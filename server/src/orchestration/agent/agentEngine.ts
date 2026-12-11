// providers
import { AIAgentMessage, AIToolChatResponse, AIToolCall, AIToolDefinition, IAIProvider } from '@/provider/aiProvider';

// agent
import { AgentTool, AgentToolContext, toJsonSchema } from '@/orchestration/agent/agentTool';
import {
  DEFAULT_SEARCH_RESULTS,
  MAX_SEARCH_RESULTS,
  TOOL_SEARCH_NAME,
  searchTools,
} from '@/orchestration/agent/toolSearch';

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
  /**
   * Offer only the alwaysLoad tools in full, list the others by name, and let the model load them
   * with tool_search. Keeps the prompt small; the opening leaves it off and gets every tool.
   */
  deferTools?: boolean;
};

const TOOL_SEARCH_DEFINITION: AIToolDefinition = {
  name: TOOL_SEARCH_NAME,
  description:
    'Load a tool you do not have yet: one named under "Not loaded yet". Never use it for a tool you can already call. Search by what you want to do ("heal damage", "give money", "npc dies") or load exact names with "select:name_one,name_two". The tools found can be called from your next step on.',
  parameters: {
    type: 'object',
    properties: {
      query: {
        type: 'string',
        description: 'Words describing what you need, or "select:" followed by comma-separated tool names. "+word" means the word must match.',
      },
      max_results: { type: 'integer', description: `How many tools to load, ${DEFAULT_SEARCH_RESULTS} by default, at most ${MAX_SEARCH_RESULTS}` },
    },
    required: ['query'],
    additionalProperties: false,
  },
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
    this.prepareDeferral(options, tools);

    for (let round = 1; round <= maxRounds; round++) {
      // Rebuilt every round: tool_search may have loaded more tools
      const response = await this.aiProvider.chatWithTools(messages, this.offeredDefinitions(tools, context));

      if (response.toolCalls.length === 0) {
        if (response.content?.trim()) return response.content.trim();
        break;
      }

      await this.runToolCalls(response, tools, options);
    }

    // Out of rounds (or an empty reply): ask for the story with tools switched off
    const closing = await this.aiProvider.chatWithTools(messages, this.offeredDefinitions(tools, context), {
      toolChoice: 'none',
    });
    if (!closing.content?.trim()) {
      throw new Error('The model returned no narration');
    }

    return closing.content.trim();
  }

  async runUntilDone(options: AgentRunOptions, isDone: () => boolean): Promise<void> {
    const { messages, context, maxRounds } = options;
    const tools = this.toolsInScope(options.tools, context);
    this.prepareDeferral(options, tools);

    for (let round = 1; round <= maxRounds; round++) {
      const response = await this.aiProvider.chatWithTools(messages, this.offeredDefinitions(tools, context), {
        toolChoice: 'required',
      });
      await this.runToolCalls(response, tools, options);

      if (isDone()) return;
    }

    throw new Error(`The agent did not finish within ${maxRounds} rounds`);
  }

  describeTools(tools: AgentTool[], context: AgentToolContext): AIToolDefinition[] {
    return this.offeredDefinitions(this.toolsInScope(tools, context), context);
  }

  /** Starts the run with the alwaysLoad tools, and tells the model which others exist. */
  private prepareDeferral(options: AgentRunOptions, tools: AgentTool[]): void {
    const { context, messages } = options;
    if (!options.deferTools) {
      context.loadedToolNames = null;
      return;
    }

    const ready = tools.filter((tool) => tool.alwaysLoad).map((tool) => tool.name);
    context.loadedToolNames = new Set(ready);
    const deferred = tools.filter((tool) => !tool.alwaysLoad).map((tool) => tool.name);
    if (deferred.length === 0) return;

    // After the other instructions, before the conversation
    const firstConversationIndex = messages.findIndex((message) => message.role !== 'system');
    messages.splice(firstConversationIndex === -1 ? messages.length : firstConversationIndex, 0, {
      role: 'system',
      content: [
        '## Your tools',
        `Already loaded, call them directly and never search for them: ${ready.sort().join(', ')}`,
        `Not loaded yet, load the ones you need with ${TOOL_SEARCH_NAME} before calling them: ${deferred.sort().join(', ')}`,
      ].join('\n'),
    });
  }

  /** What the model is offered this round: everything, or the loaded tools plus tool_search */
  private offeredDefinitions(tools: AgentTool[], context: AgentToolContext): AIToolDefinition[] {
    const loaded = context.loadedToolNames;
    if (!loaded) return this.toDefinitions(tools);

    return [...this.toDefinitions(tools.filter((tool) => loaded.has(tool.name))), TOOL_SEARCH_DEFINITION];
  }

  /** Loads the tools a search finds, so their definitions are offered from the next round on. */
  private runToolSearch(call: AIToolCall, tools: AgentTool[], context: AgentToolContext): { ok: boolean; data?: unknown; error?: string } {
    let args: { query?: unknown; max_results?: unknown };
    try {
      args = JSON.parse(call.arguments || '{}');
    } catch {
      return { ok: false, error: 'The arguments are not valid JSON' };
    }
    if (typeof args.query !== 'string' || !args.query.trim()) return { ok: false, error: 'Give a query' };

    const maxResults = typeof args.max_results === 'number' ? args.max_results : DEFAULT_SEARCH_RESULTS;
    const found = searchTools(tools, args.query, maxResults);
    const alreadyLoaded = found.filter((name) => context.loadedToolNames?.has(name));
    const added = found.filter((name) => !alreadyLoaded.includes(name));
    added.forEach((name) => context.loadedToolNames?.add(name));
    this.logger.info(
      `[campaign ${context.campaignId}] ${TOOL_SEARCH_NAME} "${args.query}" → loaded: ${added.join(', ') || 'nothing'}; already loaded: ${alreadyLoaded.join(', ') || 'none'}`
    );

    if (found.length === 0) {
      return { ok: true, data: { loaded: [], note: 'No tool matches. Try other words, or pick a name from the list.' } };
    }

    return {
      ok: true,
      data: {
        // Only the new ones are described: the model already has the definitions of the others
        loaded: added.map((name) => ({ name, description: tools.find((tool) => tool.name === name)?.description })),
        alreadyLoaded,
        note:
          added.length > 0
            ? 'These tools are now available. Call them in your next step.'
            : 'You already had these tools. Call them directly, and do not search for them again.',
      },
    };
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
      const result =
        call.name === TOOL_SEARCH_NAME && options.context.loadedToolNames
          ? this.runToolSearch(call, tools, options.context)
          : await this.runTool(call, tools, options.context);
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
    // Called by name without searching first: it runs all the same (arguments are still validated),
    // and its definition is offered from now on so a retry has the schema
    context.loadedToolNames?.add(tool.name);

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
