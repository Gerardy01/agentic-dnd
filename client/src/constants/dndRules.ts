import type { AbilityKey } from '@/models/characterInterfaces';

// Mirrors the server's D&D 5e character creation rules (server/src/constants/dndRules.ts)

export const ABILITY_KEYS: AbilityKey[] = ['str', 'dex', 'con', 'int', 'wis', 'cha'];

export const STARTING_CHARACTER_LEVEL = 1;
export const STARTING_PROFICIENCY_BONUS = 2;

export const POINT_BUY_BUDGET = 27;
export const POINT_BUY_MIN_SCORE = 8;
export const POINT_BUY_MAX_SCORE = 15;

export const POINT_BUY_COSTS: Record<number, number> = {
  8: 0,
  9: 1,
  10: 2,
  11: 3,
  12: 4,
  13: 5,
  14: 7,
  15: 9,
};

export const ABILITY_BONUS_MAJOR = 2;
export const ABILITY_BONUS_MINOR = 1;

export const SKILL_ABILITIES = {
  Acrobatics: 'dex',
  'Animal Handling': 'wis',
  Arcana: 'int',
  Athletics: 'str',
  Deception: 'cha',
  History: 'int',
  Insight: 'wis',
  Intimidation: 'cha',
  Investigation: 'int',
  Medicine: 'wis',
  Nature: 'int',
  Perception: 'wis',
  Performance: 'cha',
  Persuasion: 'cha',
  Religion: 'int',
  'Sleight of Hand': 'dex',
  Stealth: 'dex',
  Survival: 'wis',
} as const satisfies Record<string, AbilityKey>;

export type SkillName = keyof typeof SKILL_ABILITIES;

export const SKILL_NAMES = Object.keys(SKILL_ABILITIES) as SkillName[];

export const STARTING_SKILL_PROFICIENCY_COUNT = 4;

/** Level 1 spell slots per caster type: every caster casts from level 1. Keep in step with the server. */
export const STARTING_SPELL_SLOTS: Record<string, number> = {
  full: 2,
  half: 2,
  third: 2,
  pact_magic: 1,
};

export const STARTING_MAX_SPELL_LEVEL = 1;

export const UNARMORED_BASE_AC = 10;

/** `value` is what gets saved; `key` is the translation key under createCharacter.alignments. */
export const ALIGNMENTS = [
  { key: 'lawfulGood', value: 'Lawful Good' },
  { key: 'neutralGood', value: 'Neutral Good' },
  { key: 'chaoticGood', value: 'Chaotic Good' },
  { key: 'lawfulNeutral', value: 'Lawful Neutral' },
  { key: 'trueNeutral', value: 'True Neutral' },
  { key: 'chaoticNeutral', value: 'Chaotic Neutral' },
  { key: 'lawfulEvil', value: 'Lawful Evil' },
  { key: 'neutralEvil', value: 'Neutral Evil' },
  { key: 'chaoticEvil', value: 'Chaotic Evil' },
] as const;

export type AlignmentKey = (typeof ALIGNMENTS)[number]['key'];
