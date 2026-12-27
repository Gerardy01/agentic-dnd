import { AbilityScores } from '@/interfaces/ICommon';
import { AbilityKey } from '@/constants/dndRules';
import { CharacterSourceEnum } from '@/utils/enums';

// ==========================================
// Sub-types
// ==========================================

export interface CharacterSkill {
  name: string;
  proficient: boolean;
}

export interface SpellSlot {
  level: number;
  available: number;
  used: number;
}

export interface AbilityBonusAssignment {
  /** Ability that gets +2 */
  major: AbilityKey;
  /** A different ability that gets +1 */
  minor: AbilityKey;
}

// ==========================================
// DTOs
// ==========================================

/** Body of POST /character/campaign/:campaignId/random */
export interface GenerateRandomCharacterDTO {
  /** The player's idea of the character; the roll follows it */
  description?: string;
}

export interface CreateCharacterDTO {
  name: string;
  raceId: number;
  classId: number;
  alignment: string;
  /** Point-buy base scores, before the ability bonus is applied */
  baseStats: AbilityScores;
  abilityBonus: AbilityBonusAssignment;
  skillProficiencies: string[];
  /** Chosen cantrips and leveled spells (known spells, or prepared spells for prepared casters) */
  spellIds: number[];
  appearance?: string | null;
  personality?: string | null;
  backstory?: string | null;
  mannerism?: string | null;
}

// ==========================================
// AI Response Types
// ==========================================

export type GenerateCharacterAIResponse = {
  name: string;
  raceId: number;
  classId: number;
  alignment: string;
  abilityPriority: string[];
  skillProficiencies: string[];
  appearance: string;
  personality: string;
  backstory: string;
  mannerism: string;
};

// ==========================================
// Records (snake_case, used by persistence)
// ==========================================

export type CreateCharacterRecord = {
  campaign_id: number;
  name: string;
  level: number;
  race_id: number;
  class_id: number;
  alignment: string | null;
  max_hp: number;
  hp: number;
  ac: number;
  speed: number;
  stat: AbilityScores;
  skills: CharacterSkill[];
  languages: string[];
  appearance: string | null;
  personality: string | null;
  backstory: string | null;
  mannerism: string | null;
};

export type CreateCharacterFeatTraitRecord = {
  character_id: number;
  name: string;
  description: string | null;
  source: CharacterSourceEnum;
  source_name: string | null;
  level: number | null;
};

export type CreateCharacterResourceRecord = {
  character_id: number;
  name: string;
  source: CharacterSourceEnum;
  max: number;
  current_value: number;
};

export type CreateCharacterSpellcastingRecord = {
  character_id: number;
  max_cantrip: number;
  max_spell: number;
  spell_slots: SpellSlot[];
};

export type CreateCharacterSpellRecord = {
  character_id: number;
  spell_id: number;
  is_prepared: boolean;
};

// ==========================================
// Return Types
// ==========================================

export type CharacterDataReturn = {
  id: number;
  campaignId: number;
  name: string;
  level: number;
  raceId: number | null;
  classId: number | null;
  alignment: string | null;
  maxHp: number;
  hp: number;
  ac: number;
  speed: number;
  stat: AbilityScores;
  skills: CharacterSkill[];
  balance: number;
  languages: string[];
  appearance: string | null;
  personality: string | null;
  backstory: string | null;
  mannerism: string | null;
  createdAt: Date;
};
