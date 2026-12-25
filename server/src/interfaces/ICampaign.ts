import { CampaignKindEnum, CampaignModeEnum, GenerationTypeEnum } from '@/utils/enums';

// ==========================================
// Types
// ==========================================

export type GameStatePositionItem = {
  object: 'player' | 'companion' | string;
  object_id: string | number;
  position: {
    x: number;
    y: number;
  };
};

// ==========================================
// DTOs
// ==========================================

export interface CreateCampaignDTO {
  name: string;
  themePrompt: string;
  language: string;
  kind?: CampaignKindEnum;
  sourceBlueprintId?: number | null;
}

export interface CreateCampaignGameStateDTO {
  campaignId: number;
  mode?: CampaignModeEnum | string;
  partyLevel?: number;
  shortRestCount?: number;
  inGameTime?: string | null;
  inGameWeather?: string | null;
  currentPoiId?: number | null;
  chapterSummary?: string | null;
  position?: GameStatePositionItem[] | null;
}

export interface StartGenerationRecord {
  processId: string;
  type: GenerationTypeEnum;
  /** Null while a create generation has not committed its campaign yet */
  campaignId: number | null;
}

// ==========================================
// Return Types
// ==========================================

export type ActiveGenerationReturn = StartGenerationRecord & {
  startedAt: Date;
};

export type CampaignSuccessParameter = {
  world: boolean;
  factions: boolean;
  areas: boolean;
  pois: boolean;
  classes: boolean;
  races: boolean;
  npcs: boolean;
  items: boolean;
  spells: boolean;
};

export type CampaignDataReturn = {
  id: number;
  accountId: string;
  name: string;
  themePrompt: string | null;
  language: string;
  /** Set when the campaign was copied from a Workshop blueprint */
  sourceBlueprintId: number | null;
  createdAt: Date;
  successParameter?: CampaignSuccessParameter;
};

export type CampaignGameStateDataReturn = {
  id: number;
  campaignId: number;
  mode: string;
  partyLevel: number;
  shortRestCount: number;
  inGameTime: string | null;
  inGameWeather: string | null;
  currentPoiId: number | null;
  chapterSummary: string | null;
  position: GameStatePositionItem[] | null;
  updatedAt: Date;
};

export type CampaignCountsReturn = {
  areas: number;
  pois: number;
  factions: number;
  classes: number;
  races: number;
  npcs: number;
  items: number;
  spells: number;
};

export type CampaignListReturn = {
  id: number;
  accountId: string;
  name: string;
  themePrompt: string | null;
  language: string;
  worldDescription: string | null;
  isActive: boolean;
  createdAt: Date;
  successParameter?: CampaignSuccessParameter;
};


// ==========================================
// Records (snake_case, used by persistence)
// ==========================================

export type CreateCampaignRecord = {
  account_id: string;
  name: string;
  theme_prompt: string;
  language: string;
  kind?: string;
  source_blueprint_id?: number | null;
};

export type UpdateCampaignRecord = {
  name?: string;
  theme_prompt?: string;
  language?: string;
};

export type CreateCampaignGameStateRecord = {
  campaign_id: number;
  mode: string;
  party_level: number;
  short_rest_count: number;
  in_game_time: string | null;
  in_game_weather: string | null;
  current_poi_id: number | null;
  chapter_summary: string | null;
  position: GameStatePositionItem[] | null;
};

export type UpdateCampaignGameStateRecord = {
  mode?: string;
  in_game_time?: string | null;
  in_game_weather?: string | null;
  current_poi_id?: number | null;
  chapter_summary?: string | null;
  position?: GameStatePositionItem[] | null;
  status?: string;
  start_process_id?: string | null;
  turn_started_at?: Date | null;
  current_chapter_id?: number | null;
};
