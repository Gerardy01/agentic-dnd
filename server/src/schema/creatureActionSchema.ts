import { z } from 'zod';

// constants
import { ABILITY_KEYS, AbilityKey } from '@/constants/dndRules';

// utils
import { CreatureActionCostEnum, CreatureActionKindEnum } from '@/utils/enums';

const lowerCase = (value: unknown): unknown => (typeof value === 'string' ? value.trim().toLowerCase() : value);
const optionalNumber = z.coerce.number().nullable().optional().default(null);

/**
 * One action in a monster's or NPC's stat block, as the AI writes it (generation and the DM's create_monster tool).
 * The combat fields let the engine resolve it; the description is what players read.
 */
export const CreatureActionAISchema = z.object({
  name: z.string().min(1).max(100),
  description: z.string().min(1).max(1000),
  cost: z.preprocess(lowerCase, z.nativeEnum(CreatureActionCostEnum)),
  kind: z.preprocess(lowerCase, z.nativeEnum(CreatureActionKindEnum)),
  attackBonus: optionalNumber.describe('Attack roll bonus, kind attack'),
  damage: z.string().min(1).max(60).nullable().optional().default(null).describe('e.g. "1d6+2 piercing"'),
  reachFeet: optionalNumber.describe('Melee reach in feet; null for ranged'),
  rangeFeet: optionalNumber.describe('Normal range in feet for ranged; null for melee'),
  saveAbility: z
    .preprocess(lowerCase, z.enum(ABILITY_KEYS as [AbilityKey, ...AbilityKey[]]))
    .nullable()
    .optional()
    .default(null),
  saveDc: optionalNumber,
  saveSuccessPercent: optionalNumber.describe('Share of damage on a successful save: 0 or 50'),
  healing: z.string().min(1).max(30).nullable().optional().default(null).describe('e.g. "2d4+2"'),
  attacks: z.array(z.string().min(1)).nullable().optional().default(null).describe('Multiattack: names of the attacks'),
});
