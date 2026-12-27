import { z } from 'zod';
import {
  ABILITY_KEYS,
  ALIGNMENTS,
  POINT_BUY_MAX_SCORE,
  POINT_BUY_MIN_SCORE,
  SKILL_NAMES,
  AbilityKey,
} from '@/constants/dndRules';

const abilityKeySchema = z.enum(ABILITY_KEYS as [AbilityKey, ...AbilityKey[]]);

const baseScoreSchema = z.number().int().min(POINT_BUY_MIN_SCORE).max(POINT_BUY_MAX_SCORE);

const optionalTextSchema = z.string().max(5000).nullable().optional();

export const CreateCharacterSchema = z.object({
  name: z.string().trim().min(1, 'Character name is required').max(255, 'Character name is too long'),
  raceId: z.number().int().positive(),
  classId: z.number().int().positive(),
  alignment: z.enum(ALIGNMENTS, { message: 'Alignment is required' }),
  baseStats: z.object({
    str: baseScoreSchema,
    dex: baseScoreSchema,
    con: baseScoreSchema,
    int: baseScoreSchema,
    wis: baseScoreSchema,
    cha: baseScoreSchema,
  }),
  abilityBonus: z
    .object({
      major: abilityKeySchema,
      minor: abilityKeySchema,
    })
    .refine((bonus) => bonus.major !== bonus.minor, {
      message: 'The +2 and +1 bonuses must go to different abilities',
    }),
  skillProficiencies: z
    .array(z.enum(SKILL_NAMES as [string, ...string[]]))
    .refine((skills) => new Set(skills).size === skills.length, { message: 'Skills must be unique' }),
  spellIds: z
    .array(z.number().int().positive())
    .default([])
    .refine((ids) => new Set(ids).size === ids.length, { message: 'Spells must be unique' }),
  appearance: optionalTextSchema,
  personality: optionalTextSchema,
  backstory: optionalTextSchema,
  mannerism: optionalTextSchema,
});

/** Max length of the player's own idea for a rolled character */
export const CHARACTER_DESCRIPTION_MAX_LENGTH = 1500;

export const GenerateRandomCharacterSchema = z
  .object({
    /** Optional: the player's idea of the character, used as the reference for the roll */
    description: z
      .string()
      .trim()
      .max(CHARACTER_DESCRIPTION_MAX_LENGTH, 'The description is too long')
      .optional()
      .transform((value) => value || undefined),
  })
  .default({});
