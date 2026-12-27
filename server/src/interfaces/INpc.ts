import { AbilityScores, CreatureAction } from '@/interfaces/ICommon';

// ==========================================
// Sub-types
// ==========================================

export interface NpcRelationshipItem {
  npcId: number;
  relationshipLevel: string;
}

export interface PlayerRelationshipItem {
  characterId: number;
  relationshipLevel: string;
  firstMetChapterId?: number | null;
  tags: string[];
}

// ==========================================
// DTOs
// ==========================================

export interface CreateNpcDTO {
  name: string;
  raceId?: number | null;
  alignment?: string | null;
  appearance?: string | null;
  personality?: string | null;
  backstory?: string | null;
  mannerism?: string | null;
  memory?: string[];
  npcRelationship?: NpcRelationshipItem[];
  playerRelationship?: PlayerRelationshipItem[];
  isCompanion?: boolean;
}

export interface NpcPosition {
  x: number;
  y: number;
}

export type NpcStat = AbilityScores;

export type NpcAction = CreatureAction;

export interface CreateNpcCombatProfileDTO {
  npcId: number;
  ac: number;
  maxHp: number;
  hp: number;
  stat: NpcStat;
  speed: number;
  actions: NpcAction[];
  crEquivalent: number | null;
}

export interface GenerateNpcsDTO {
  themePrompt: string;
  language: string;
  world: {
    name: string;
    description: string | null;
    currencyName: string;
  };
  races: {
    id: number;
    name: string;
    description: string | null;
  }[];
  pois: {
    id: number;
    name: string;
    description: string | null;
    map?: string | null;
  }[];
}

// ==========================================
// Return Types
// ==========================================

export type NpcDataReturn = {
  id: number;
  campaignId: number;
  raceId: number | null;
  name: string;
  alignment: string | null;
  appearance: string | null;
  personality: string | null;
  backstory: string | null;
  mannerism: string | null;
  memory: string[];
  npcRelationship: NpcRelationshipItem[];
  playerRelationship: PlayerRelationshipItem[];
  isCompanion: boolean;
  status: string;
  createdAt: Date;
};

export interface GeneratedNpcWithPoiReturn {
  npc: NpcDataReturn;
  poiId: number;
  position: NpcPosition;
}

export type NpcWithDetailsReturn = NpcDataReturn & {
  race?: { id: number; name: string } | null;
  combatProfile?: NpcCombatProfileDataReturn | null;
  location?: {
    poiId: number;
    poiName: string;
    position: string | null;
  } | null;
};

export type NpcCombatProfileDataReturn = {
  id: number;
  npcId: number;
  ac: number;
  maxHp: number;
  hp: number;
  stat: NpcStat;
  speed: number;
  actions: NpcAction[];
  crEquivalent: number | null;
  createdAt: Date;
};

// ==========================================
// AI Response Shapes
// ==========================================

export interface NpcBriefAIResponse {
  name: string;
  raceId: number;
  poiId: number;
  alignment: string;
  personality: string;
  position: NpcPosition;
  isCombatNpc: boolean;
}

export interface NpcBriefListAIResponse {
  npcs: NpcBriefAIResponse[];
}

export interface NpcDetailAIResponse {
  name: string;
  alignment: string;
  appearance: string;
  personality: string;
  backstory: string;
  mannerism: string;
}

export interface NpcCombatProfileAIResponse {
  ac: number;
  maxHp: number;
  hp: number;
  stat: NpcStat;
  speed: number;
  actions: NpcAction[];
  crEquivalent: number | null;
}

// ==========================================
// Records (snake_case, used by persistence)
// ==========================================

export type CreateNpcRecord = {
  campaign_id: number;
  race_id: number | null;
  name: string;
  alignment: string | null;
  appearance: string | null;
  personality: string | null;
  backstory: string | null;
  mannerism: string | null;
  memory: string[];
  npc_relationship: NpcRelationshipItem[];
  player_relationship: PlayerRelationshipItem[];
  is_companion: boolean;
};

export type CreateNpcCombatProfileRecord = {
  npc_id: number;
  ac: number;
  max_hp: number;
  hp: number;
  stat: NpcStat;
  speed: number;
  actions: NpcAction[];
  cr_equivalent: number | null;
};

export type UpdateNpcRecord = {
  memory?: string[];
  player_relationship?: PlayerRelationshipItem[];
  status?: string;
};
