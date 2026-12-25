import { AbilityScores, CreatureAction } from '@/interfaces/ICommon';

// ==========================================
// Sub-types
// ==========================================

export interface MonsterSpeed {
  walk: number;
  climb: number;
  swim: number;
  burrow: number;
  fly: number;
}

export interface MonsterSenses {
  blindsight: number;
  darkvision: number;
  tremorsense: number;
  truesight: number;
}

export interface MonsterAdditionalProperties {
  immunities: string[];
  resistances: string[];
  vulnerabilities: string[];
  conditionImmunities: string[];
}

// ==========================================
// DTOs
// ==========================================

export interface CreateMonsterDTO {
  name: string;
  description?: string | null;
  appearance?: string | null;
  alignment?: string | null;
  size?: string | null;
  type?: string | null;
  minHp: number;
  maxHp: number;
  ac: number;
  cr: number;
  stat: AbilityScores;
  speed?: MonsterSpeed | null;
  actions: CreatureAction[];
  additionalProperties?: MonsterAdditionalProperties | null;
}

// ==========================================
// Return Types
// ==========================================

export type MonsterDataReturn = {
  id: number;
  campaignId: number;
  name: string;
  description: string | null;
  appearance: string | null;
  alignment: string | null;
  size: string | null;
  type: string | null;
  minHp: number;
  maxHp: number;
  ac: number;
  cr: number;
  stat: AbilityScores;
  speed: MonsterSpeed | null;
  actions: CreatureAction[];
};

export type MonsterInstanceReturn = {
  id: number;
  monsterId: number;
  name: string;
  hp: number;
  maxHp: number;
  ac: number;
  status: string;
};

// ==========================================
// Records (snake_case, used by persistence)
// ==========================================

export type CreateMonsterRecord = {
  campaign_id: number;
  name: string;
  description: string | null;
  appearance: string | null;
  languages: string[];
  alignment: string | null;
  size: string | null;
  type: string | null;
  min_hp: number;
  max_hp: number;
  ac: number;
  cr: number;
  stat: AbilityScores;
  speed: MonsterSpeed | null;
  senses: MonsterSenses | null;
  additional_properties: MonsterAdditionalProperties | null;
  actions: CreatureAction[];
};

export type CreateMonsterInstanceRecord = {
  campaign_id: number;
  monster_id: number;
  max_hp: number;
  hp: number;
  status: string;
};
