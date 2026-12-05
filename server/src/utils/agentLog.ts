import fs from 'fs/promises';
import path from 'path';

// providers
import { AIAgentMessage, AIToolDefinition } from '@/provider/aiProvider';

// utils
import { LoggerService } from '@/services/loggerService';

const LOG_DIRECTORY = 'logs/agent';

const logger = new LoggerService('AgentLog');

const describeMessage = (message: AIAgentMessage): string => {
  if (message.role === 'tool') return `=== TOOL RESULT (${message.toolCallId}) ===\n${message.content}`;

  if ('toolCalls' in message) {
    const calls = message.toolCalls.map((call) => `${call.name}(${call.arguments}) [${call.id}]`);
    return ['=== ASSISTANT TOOL CALLS ===', message.content, ...calls].filter(Boolean).join('\n');
  }

  return `=== ${message.role.toUpperCase()} ===\n${message.content}`;
};

/**
 * With AGENT_LOG=true, writes what one agent run sent to the model to logs/agent/{name}.md.
 * A debugging aid: a failure here is only logged.
 */
export async function writeAgentLog(
  name: string,
  messages: AIAgentMessage[],
  tools: AIToolDefinition[],
  answer: string | null
): Promise<void> {
  if (process.env.AGENT_LOG !== 'true') return;

  const content = [
    ...messages.map(describeMessage),
    `=== FINAL ANSWER ===\n${answer ?? '(none)'}`,
    `=== TOOLS OFFERED (${tools.length}) ===\n${JSON.stringify(tools, null, 2)}`,
  ].join('\n\n');

  try {
    await fs.mkdir(LOG_DIRECTORY, { recursive: true });
    const file = path.join(LOG_DIRECTORY, `${name}.md`);
    await fs.writeFile(file, content, 'utf-8');
    logger.info(`Wrote ${file}`);
  } catch (error) {
    logger.warn(`Could not write the agent log ${name}: ${String(error)}`);
  }
}
