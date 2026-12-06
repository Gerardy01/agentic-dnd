import { AgentTool } from '@/orchestration/agent/agentTool';
import { AgentToolDependencies } from '@/orchestration/agent/tools/shared';
import { createCharacterTools } from '@/orchestration/agent/tools/characterTools';
import { createCheckTools } from '@/orchestration/agent/tools/checkTools';
import { createItemTools } from '@/orchestration/agent/tools/itemTools';
import { createMonsterTools } from '@/orchestration/agent/tools/monsterTools';
import { createNpcTools } from '@/orchestration/agent/tools/npcTools';
import { createStoryTools } from '@/orchestration/agent/tools/storyTools';
import { createWorldTools } from '@/orchestration/agent/tools/worldTools';

export function createAgentTools(dependencies: AgentToolDependencies): AgentTool[] {
  return [
    ...createWorldTools(dependencies),
    ...createNpcTools(dependencies),
    ...createMonsterTools(dependencies),
    ...createItemTools(dependencies),
    ...createCharacterTools(dependencies),
    ...createStoryTools(dependencies),
    ...createCheckTools(),
  ];
}
