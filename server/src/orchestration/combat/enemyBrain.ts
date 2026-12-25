import { z } from 'zod';

// providers
import { IAIProvider } from '@/provider/aiProvider';

// interfaces
import { CreatureAction } from '@/interfaces/ICommon';

// utils
import { CreatureActionCostEnum, CreatureActionKindEnum } from '@/utils/enums';
import { averageDice, parseDice } from '@/utils/dice';

export enum EnemyIntentEnum {
  ACT = 'act',
  DASH = 'dash',
  DODGE = 'dodge',
  FLEE = 'flee',
}

export type EnemyDecision = {
  intent: EnemyIntentEnum;
  /** Name of the action it takes when acting */
  action: string | null;
  bonusAction: string | null;
  targetKey: string | null;
  /** One short line of flavour for the combat log */
  line: string | null;
};

export type BattleSnapshot = {
  self: { key: string; name: string; hp: number; maxHp: number; description: string | null };
  actions: CreatureAction[];
  others: { key: string; name: string; side: 'foe' | 'ally'; hpPercent: number; distanceFeet: number }[];
  round: number;
  language: string;
};

const EnemyDecisionAISchema = z.object({
  intent: z.preprocess((value) => (typeof value === 'string' ? value.trim().toLowerCase() : value), z.nativeEnum(EnemyIntentEnum)),
  action: z.string().nullable().optional().default(null),
  bonusAction: z.string().nullable().optional().default(null),
  targetKey: z.string().nullable().optional().default(null),
  line: z.string().max(200).nullable().optional().default(null),
});

const SYSTEM_PROMPT = [
  'You decide what one creature does on its turn in a D&D 5e fight. The game engine moves it and rolls every die.',
  'Pick its intent: "act" (use one of its actions, the engine moves it into range first), "dash", "dodge" or "flee".',
  'Stay in character: animals and cowards flee when badly hurt, fanatics fight to the end, clever foes focus the weakest target.',
  'Use only action names from its list. "bonusAction" may name one of its bonus actions, or be null.',
  'targetKey is the key of the creature it aims at (a foe for attacks, itself or an ally for healing).',
  'line is one short sentence of what it does or shouts, in the campaign language, no numbers.',
  'Reply with JSON only: {"intent": "...", "action": "...", "bonusAction": null, "targetKey": "...", "line": "..."}',
].join('\n');

/** Asks the model; falls back to a plain rule when the call fails. */
export async function decideEnemyTurn(aiProvider: IAIProvider, snapshot: BattleSnapshot): Promise<EnemyDecision> {
  try {
    const decision = await aiProvider.chatJSON(
      [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: `Campaign language: ${snapshot.language}\n\n${JSON.stringify(compact(snapshot), null, 1)}` },
      ],
      { temperature: 0.7, validate: (raw) => EnemyDecisionAISchema.parse(raw) }
    );

    return decision;
  } catch {
    return fallbackDecision(snapshot);
  }
}

/** Attack the closest foe with the hardest-hitting action. */
export function fallbackDecision(snapshot: BattleSnapshot): EnemyDecision {
  const foes = snapshot.others.filter((other) => other.side === 'foe').sort((first, second) => first.distanceFeet - second.distanceFeet);
  const best = bestAction(snapshot.actions);

  if (!foes.length || !best) return { intent: EnemyIntentEnum.DODGE, action: null, bonusAction: null, targetKey: null, line: null };
  return { intent: EnemyIntentEnum.ACT, action: best.name, bonusAction: null, targetKey: foes[0].key, line: null };
}

function bestAction(actions: CreatureAction[]): CreatureAction | null {
  const usable = actions.filter(
    (action) =>
      action.cost === CreatureActionCostEnum.ACTION &&
      (action.kind === CreatureActionKindEnum.ATTACK ||
        action.kind === CreatureActionKindEnum.MULTIATTACK ||
        action.kind === CreatureActionKindEnum.SAVE)
  );
  const score = (action: CreatureAction): number => {
    if (action.kind === CreatureActionKindEnum.MULTIATTACK) return 100;
    const dice = parseDice(action.damage);
    return dice ? averageDice(dice) : 0;
  };

  return usable.sort((first, second) => score(second) - score(first))[0] ?? null;
}

function compact(snapshot: BattleSnapshot): unknown {
  return {
    round: snapshot.round,
    you: snapshot.self,
    yourActions: snapshot.actions
      .filter((action) => action.cost !== CreatureActionCostEnum.PASSIVE && action.cost !== CreatureActionCostEnum.REACTION)
      .map((action) => ({
        name: action.name,
        cost: action.cost,
        kind: action.kind,
        reachOrRangeFeet: action.reachFeet ?? action.rangeFeet ?? null,
        damage: action.damage ?? null,
        healing: action.healing ?? null,
      })),
    others: snapshot.others,
  };
}
