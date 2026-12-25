import { FeatureActivationEnum } from '@/utils/enums';
import { AbilityKey } from '@/constants/dndRules';
// ==========================================
// Sub-Interfaces & Supporting Types
// ==========================================

export type SpellcastingAbilityType = 'str' | 'dex' | 'con' | 'int' | 'wis' | 'cha';
export type SpellcastingType = 'full' | 'half' | 'third' | 'pact_magic';

export interface LevelValueProgression {
  level: number;
  value: number;
}

/**
 * Spellcasting properties for a "prepared" caster:
 * - The player prepares spells from a full list each day.
 * - maxSpellKnown is null because prepared casters don't have a fixed "known" count.
 * - preparedLevelBonus (0 | 50 | 100) adds a % of spellcasting modifier to prepared count.
 */
export interface PreparedSpellcastingProperties {
  spellcastingAbility: SpellcastingAbilityType;
  preparationType: 'prepared';
  spellcastingType: SpellcastingType;
  maxCantripKnown: LevelValueProgression[];
  maxSpellKnown: null;
  preparedLevelBonus: 0 | 50 | 100;
}

/**
 * Spellcasting properties for a "known" or "pact_magic" caster:
 * - The player permanently learns a fixed number of spells.
 * - preparedLevelBonus is null (not applicable).
 */
export interface KnownSpellcastingProperties {
  spellcastingAbility: SpellcastingAbilityType;
  preparationType: 'known' | 'pact_magic';
  spellcastingType: SpellcastingType;
  maxCantripKnown: LevelValueProgression[];
  maxSpellKnown: LevelValueProgression[];
  preparedLevelBonus: null;
}

export type SpellcastingProperties = PreparedSpellcastingProperties | KnownSpellcastingProperties;

export interface ClassFeature {
  name: string;
  description: string;
  level: number;
  type: 'passive' | 'active';
  /** How it is used in combat; missing on classes made before combat mode (2026-12-23) */
  activation?: FeatureActivationEnum;
  /** For a reaction: what sets it off */
  trigger?: string | null;
}

/** Which features spend a class resource, and how many uses each time */
export interface ClassResourceUsage {
  usedBy: string[];
  costPerUse: number;
}

export interface ResourceRecoveryDetail {
  value: number;
  type: 'percentage' | 'flat';
}

export interface ResourceRecovery {
  short: ResourceRecoveryDetail;
  long: ResourceRecoveryDetail;
}

export interface ResourceMaxPerLevel {
  level: number;
  value: number;
}

// ==========================================
// Sub-DTOs
// ==========================================

export interface CreateClassResourceDTO {
  name: string;
  description?: string | null;
  maxPerLevel: ResourceMaxPerLevel[];
  resourceRecovery?: ResourceRecovery | null;
  usage?: ClassResourceUsage | null;
}

export type CreateClassResourceRecord = {
  class_id: number;
  name: string;
  description: string | null;
  max_per_level: ResourceMaxPerLevel[];
  resource_recovery: ResourceRecovery | null;
  usage: ClassResourceUsage | null;
};

export type CreateClassRecord = {
  campaign_id: number;
  name: string;
  description: string | null;
  hit_die: number;
  features: ClassFeature[];
  spellcasting_properties: SpellcastingProperties | null;
  saving_throws: AbilityKey[] | null;
};

export interface ClassSpellLinkDTO {
  classId: number;
  spellId: number;
}

export type CreateClassSpellRecord = {
  class_id: number;
  spell_id: number;
};

// ==========================================
// DTOs
// ==========================================

export interface CreateClassDTO {
  name: string;
  description?: string | null;
  hitDie: number;
  features?: ClassFeature[];
  spellcastingProperties?: SpellcastingProperties | null;
  savingThrows?: AbilityKey[] | null;
  resources?: CreateClassResourceDTO[];
}

export interface GenerateClassesDTO {
  themePrompt: string;
  language: string;
  world: {
    name: string;
    description: string | null;
    currencyName: string;
  };
}

// ==========================================
// Return Types
// ==========================================

export type ClassResourceDataReturn = {
  id: number;
  classId: number;
  name: string;
  description: string | null;
  maxPerLevel: ResourceMaxPerLevel[];
  resourceRecovery: ResourceRecovery | null;
  usage: ClassResourceUsage | null;
  createdAt: Date;
};

export type ClassDataReturn = {
  id: number;
  campaignId: number;
  name: string;
  description: string | null;
  hitDie: number;
  features: ClassFeature[];
  spellcastingProperties: SpellcastingProperties | null;
  /** Saving throw proficiencies; empty for classes made before saving throws existed */
  savingThrows: AbilityKey[];
  resources: ClassResourceDataReturn[];
  createdAt: Date;
};

// ==========================================
// AI Response Types
// ==========================================

export type ClassStubAIResponse = {
  name: string;
  description: string;
};

export type ClassBriefListAIResponse = {
  classes: ClassStubAIResponse[];
};

export type ClassDetailAIResponse = {
  name: string;
  description: string;
  hitDie: number;
  spellcastingProperties: SpellcastingProperties | null;
  savingThrows: AbilityKey[];
};

export type ClassFeaturesAIResponse = {
  features: ClassFeature[];
};

export type ClassResourcesAIResponse = {
  resources: CreateClassResourceDTO[];
};
