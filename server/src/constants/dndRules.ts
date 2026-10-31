import { AbilityScores } from '@/interfaces/ICommon';
import { SpellcastingType } from '@/interfaces/IClass';

// ==========================================
// D&D 5e character creation rules
// ==========================================

export type AbilityKey = keyof AbilityScores;

export const ABILITY_KEYS: AbilityKey[] = ['str', 'dex', 'con', 'int', 'wis', 'cha'];

/** New characters always start at level 1. */
export const STARTING_CHARACTER_LEVEL = 1;

/** Proficiency bonus for levels 1-4. */
export const STARTING_PROFICIENCY_BONUS = 2;

// ------------------------------------------
// Ability scores: 27-point buy
// ------------------------------------------

export const POINT_BUY_BUDGET = 27;
export const POINT_BUY_MIN_SCORE = 8;
export const POINT_BUY_MAX_SCORE = 15;

/** Point cost of each base score (PHB point-buy table). */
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

/**
 * Base scores handed out by priority when a character is generated at random.
 * Costs 9 + 7 + 5 + 4 + 2 + 0 = 27 points, exactly the budget.
 */
export const RANDOM_CHARACTER_BASE_SCORES = [15, 14, 13, 12, 10, 8];

/**
 * Ability score increase at creation: +2 to one ability and +1 to a different one.
 * The generated races carry no fixed bonuses, so the player assigns them (PHB 2024 / Tasha's rule).
 */
export const ABILITY_BONUS_MAJOR = 2;
export const ABILITY_BONUS_MINOR = 1;

// ------------------------------------------
// Alignment
// ------------------------------------------

export const ALIGNMENTS = [
  'Lawful Good',
  'Neutral Good',
  'Chaotic Good',
  'Lawful Neutral',
  'True Neutral',
  'Chaotic Neutral',
  'Lawful Evil',
  'Neutral Evil',
  'Chaotic Evil',
] as const;

// ------------------------------------------
// Skills
// ------------------------------------------

export const SKILL_ABILITIES: Record<string, AbilityKey> = {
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
};

export const SKILL_NAMES: string[] = Object.keys(SKILL_ABILITIES);

/** 2 skills from the class plus 2 from the background. */
export const STARTING_SKILL_PROFICIENCY_COUNT = 4;

// ------------------------------------------
// Spellcasting
// ------------------------------------------

/**
 * Level 1 spell slots by caster type (PHB multiclass spellcaster table).
 * Half and third casters gain their first slots at levels 2 and 3, so they start with cantrips only.
 * Pact magic gets a single 1st-level slot.
 */
export const STARTING_SPELL_SLOTS: Record<SpellcastingType, number> = {
  full: 2,
  half: 0,
  third: 0,
  pact_magic: 1,
};

/** The highest spell level a level 1 character can cast when they have any slot. */
export const STARTING_MAX_SPELL_LEVEL = 1;

// ------------------------------------------
// Armor class
// ------------------------------------------

/** Unarmored AC is 10 + DEX modifier; equipment is applied later through stat modifiers. */
export const UNARMORED_BASE_AC = 10;
