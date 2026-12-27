import { z } from 'zod';

// agent
import { AgentTool, TURN_ONLY, defineTool } from '@/orchestration/agent/agentTool';
import { AgentToolDependencies, loadStage } from '@/orchestration/agent/tools/shared';

// utils
import {
  CombatantKindEnum,
  CombatSideEnum,
  CombatStarterEnum,
  MonsterStatusEnum,
  NpcStatusEnum,
  TurnEventTypeEnum,
} from '@/utils/enums';
import { NotValid } from '@/utils/exceptions';

export function createCombatTools(dependencies: AgentToolDependencies): AgentTool[] {
  return [
    defineTool({
      name: 'start_combat',
      description:
        'Start a fight when violence breaks out: someone attacks, or the player is ambushed. The game then runs the fight turn by turn on the map and rolls everything, and you narrate the aftermath when it ends. Narrate only up to the moment the fight begins, then stop. The enemies must be NPCs or monsters in the current place (see the scene).',
      scopes: TURN_ONLY,
      parameters: z.object({
        enemies: z
          .array(
            z.object({
              kind: z.enum([CombatantKindEnum.NPC, CombatantKindEnum.MONSTER]),
              id: z.coerce.number().int().describe('NPC id, or monster instance id'),
            })
          )
          .min(1),
        surprised: z
          .enum([CombatSideEnum.PLAYER, CombatSideEnum.ENEMY])
          .optional()
          .describe('The side caught unaware, if any: it loses its first turn'),
      }),
      execute: async ({ enemies, surprised }, context) => {
        if (context.requestedCheck) throw new NotValid('You asked for a check this turn. Start the fight next turn.');
        if (context.chapterEnd) throw new NotValid('You are ending the chapter. Start the fight in the next one.');
        if (context.requestedCombat) throw new NotValid('The fight is already starting.');

        const state = await dependencies.gameStateService.get(context.campaignId);
        if (!state.currentPoiId) throw new NotValid('The player is not in a place; move them first.');

        const { layout } = await loadStage(dependencies, context.campaignId, state.currentPoiId);
        for (const enemy of enemies) {
          const isHere =
            enemy.kind === CombatantKindEnum.NPC
              ? layout.npcs.some((npc) => npc.npcId === enemy.id && npc.status === NpcStatusEnum.ALIVE)
              : layout.monsters.some((monster) => monster.instanceId === enemy.id && monster.status === MonsterStatusEnum.ALIVE);
          if (!isHere) {
            throw new NotValid(`${enemy.kind} ${enemy.id} is not standing in this place. Place or spawn it first.`);
          }
        }

        context.requestedCombat = {
          startedBy: CombatStarterEnum.DM,
          enemies: enemies.map((enemy) => ({ kind: enemy.kind, refId: enemy.id })),
          surprised: surprised ?? null,
        };
        context.addEvent(TurnEventTypeEnum.COMBAT_STARTED, { count: enemies.length });

        return { started: true, next: 'Describe the moment the fight breaks out, and end your reply. Do not describe any blows.' };
      },
    }),
  ];
}
