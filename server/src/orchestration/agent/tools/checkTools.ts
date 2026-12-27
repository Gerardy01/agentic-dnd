import { z } from 'zod';

// agent
import { AgentTool, TURN_ONLY, defineTool } from '@/orchestration/agent/agentTool';
import { textParam } from '@/orchestration/agent/tools/shared';

// constants
import { ABILITY_KEYS, AbilityKey, SKILL_NAMES } from '@/constants/dndRules';

// utils
import { abilityOfSkill } from '@/utils/checkRules';
import { CheckKindEnum, RollModeEnum, TurnEventTypeEnum } from '@/utils/enums';
import { NotValid } from '@/utils/exceptions';

export function createCheckTools(): AgentTool[] {
  return [
    defineTool({
      name: 'request_check',
      description:
        'Ask the player to roll a d20: a check when what they attempt is uncertain and failing would matter, or a saving throw when something threatens them (a trap, poison, a spell, a fall). The player rolls after your reply, so narrate only the attempt or the threat and stop. At most once per reply.',
      scopes: TURN_ONLY,
      parameters: z.object({
        kind: z
          .nativeEnum(CheckKindEnum)
          .describe('"skill" for a skill check, "ability" for a plain ability check, "save" for a saving throw'),
        skill: z.enum(SKILL_NAMES as [string, ...string[]]).optional().describe('Required for a skill check'),
        ability: z
          .enum(ABILITY_KEYS as [AbilityKey, ...AbilityKey[]])
          .optional()
          .describe('Required for an ability check and a saving throw; a skill check uses the skill\'s own ability'),
        dc: z.coerce.number().int().min(1).max(30).describe('Difficulty: 5 very easy, 10 easy, 15 medium, 20 hard, 25 very hard'),
        mode: z
          .nativeEnum(RollModeEnum)
          .optional()
          .describe('Advantage or disadvantage from the circumstances. Conditions and armor are added for you.'),
        reason: textParam('What the roll is for, a few words in the campaign language that give nothing away').max(120),
      }),
      execute: async ({ kind, skill, ability, dc, mode, reason }, context) => {
        if (context.requestedCheck) throw new NotValid('You already asked for a check. Narrate the attempt and stop.');
        if (context.requestedCombat) throw new NotValid('A fight is starting. The game rolls everything in it.');
        if (context.chapterEnd) throw new NotValid('You are ending the chapter. Ask for the roll in the next one.');

        const isSkill = kind === CheckKindEnum.SKILL;
        const usedAbility = isSkill ? abilityOfSkill(skill ?? '') : (ability ?? null);
        if (!usedAbility) throw new NotValid(isSkill ? 'Name the skill' : 'Name the ability');

        const isSave = kind === CheckKindEnum.SAVE;

        context.requestedCheck = {
          kind,
          skill: isSkill ? (skill ?? null) : null,
          ability: usedAbility,
          dc,
          mode: mode ?? RollModeEnum.NORMAL,
          reason,
        };
        // No target number here: events reach the player
        context.addEvent(TurnEventTypeEnum.CHECK_REQUESTED, { kind, name: isSkill ? skill : usedAbility });

        const narrate = isSave ? 'the threat, without whether they escape it' : 'the attempt, without its outcome';
        return { requested: true, next: `Narrate only ${narrate}, and end your reply.` };
      },
    }),
  ];
}
