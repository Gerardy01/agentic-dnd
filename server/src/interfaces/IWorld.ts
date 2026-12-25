import { PoiFloorPatternEnum, PoiTileKindEnum, PoiWallPatternEnum } from '@/utils/enums';

// ==========================================
// DTOs
// ==========================================

export interface CreateWorldDTO {
  name: string;
  description?: string | null;
  currencyName?: string;
}

export interface CreateMapDTO {
  descriptiveOverview?: string | null;
}

export interface AreaFactionItem {
  id: number;
  name: string;
  description?: string | null;
  reputation?: string;
  influence?: number;
}

export interface CreateAreaDTO {
  parentAreaId?: number | null;
  depth: number;
  path?: string | null;
  levelType: string;
  name: string;
  description?: string | null;
  descriptiveOverview?: string | null;
  descriptiveLocation?: string | null;
  factions?: AreaFactionItem[];
}

export interface CreatePOIDTO {
  areaId: number;
  name: string;
  type?: string | null;
  description?: string | null;
  descriptiveOverview?: string | null;
  descriptiveLocation?: string | null;
  map?: string | null;
  tileDisplay?: PoiTileDisplay | null;
}

// ==========================================
// POI tile display (how each map symbol is drawn on the canvas)
// ==========================================

export type PoiTileLight = {
  /** Hex colour, e.g. "#ffd27a" */
  color: string;
  /** Glow radius in tiles */
  radius: number;
};

export type PoiTileDisplayEntry = {
  kind: PoiTileKindEnum;
  color: string;
  pattern: PoiFloorPatternEnum | PoiWallPatternEnum | null;
  under: string | null;
  svg: string | null;
  light: PoiTileLight | null;
};

export type PoiTileDisplay = Record<string, PoiTileDisplayEntry>;

// ==========================================
// AI Generation Input DTOs
// ==========================================

export interface GenerateWorldDTO {
  campaignName: string;
  themePrompt: string;
  language: string;
}

export interface GenerateMapDTO {
  themePrompt: string;
  language: string;
  world: {
    name: string;
    description: string | null;
    currencyName: string;
  };
}

export interface GenerateAreasDTO {
  themePrompt: string;
  language: string;
  world: {
    name: string;
    description: string | null;
    currencyName: string;
  };
  map: {
    descriptiveOverview: string | null;
  };
  factions: Array<{
    id: number;
    name: string;
    description: string | null;
    reputation: string;
    influence: number;
  }>;
}

export interface GenerateSubAreasDTO {
  themePrompt: string;
  language: string;
  world: {
    name: string;
    description: string | null;
    currencyName: string;
  };
  map: {
    descriptiveOverview: string | null;
  };
  fullAreaTreeContext: string;
}

export interface GeneratePOIsDTO {
  themePrompt: string;
  language: string;
  world: {
    name: string;
    description: string | null;
    currencyName: string;
  };
  map: {
    descriptiveOverview: string | null;
  };
}

// ==========================================
// AI Response Types (validated with Zod)
// ==========================================

export interface WorldAIResponse {
  name: string;
  description: string;
  currencyName: string;
}

export interface MapAIResponse {
  descriptiveOverview: string;
}

// Recursive stub tree for the Area Brief pass
export interface AreaStubAIResponse {
  levelType: string;
  name: string;
  description: string;
  children?: AreaStubAIResponse[];
}

export interface AreaBriefListAIResponse {
  areas: AreaStubAIResponse[];
}

// Full expanded area from the Area Detail pass
export interface AreaDetailAIResponse {
  name: string;
  description: string;
  descriptiveOverview: string;
  descriptiveLocation: string;
  factionNames: string[];
  lore: { title: string; content: string } | null;
}

// Sub-area brief: AI returns 0–2 children for a given leaf area
export interface SubAreaChildAIResponse {
  levelType: string;
  name: string;
  description: string;
}

export interface SubAreaBriefAIResponse {
  children: SubAreaChildAIResponse[];
}

// POI brief stub
export interface POIStubAIResponse {
  name: string;
  type: string;
  description: string;
}

export interface POIBriefListAIResponse {
  pois: POIStubAIResponse[];
}

// Full expanded POI from the POI Detail pass
export interface POIDetailAIResponse {
  name: string;
  description: string;
  descriptiveOverview: string;
  descriptiveLocation: string;
}

// ==========================================
// Return Types
// ==========================================

export type WorldDataReturn = {
  id: number;
  campaignId: number;
  name: string;
  description: string | null;
  currencyName: string;
  createdAt: Date;
};

/** The campaign's world map: one plane 1000 units across (x east, y south), widthKm wide */
export type WorldChartReturn = {
  widthKm: number;
  areas: { id: number; parentId: number | null; depth: number; name: string; x: number; y: number; radius: number }[];
  pois: { id: number; areaId: number; name: string; x: number; y: number }[];
};

export type MapDataReturn = {
  id: number;
  worldId: number;
  descriptiveOverview: string | null;
  /** Real width of the world map; null until the cartographer has charted it (and for campaigns made before) */
  widthKm: number | null;
  createdAt: Date;
};

export type AreaDataReturn = {
  id: number;
  mapId: number;
  parentAreaId: number | null;
  depth: number;
  path: string | null;
  levelType: string;
  name: string;
  description: string | null;
  descriptiveOverview: string | null;
  descriptiveLocation: string | null;
  factions: AreaFactionItem[];
  createdAt: Date;
};

export type POIDataReturn = {
  id: number;
  areaId: number;
  name: string;
  /** Null for places made before the Workshop */
  type: string | null;
  description: string | null;
  descriptiveOverview: string | null;
  descriptiveLocation: string | null;
  map: string | null;
  tileDisplay: PoiTileDisplay | null;
  createdAt: Date;
};

export type LoreDataReturn = {
  id: number;
  campaignId: number;
  sourceId: number;
  sourceType: string;
  title: string;
  content: string | null;
  createdAt: Date;
};

export type POIWithLoreReturn = POIDataReturn & { lore: LoreDataReturn | null };

export type AreaWithDetailsReturn = AreaDataReturn & {
  pois: POIWithLoreReturn[];
  lore: LoreDataReturn | null;
};

export type AreaWithPOIReturn = AreaWithDetailsReturn;


// ==========================================
// Records (snake_case, used by persistence)
// ==========================================

export type CreateWorldRecord = {
  campaign_id: number;
  name: string;
  description: string | null;
  currency_name: string;
};

export type CreateMapRecord = {
  world_id: number;
  descriptive_overview: string | null;
};

export type CreateAreaRecord = {
  map_id: number;
  parent_area_id: number | null;
  depth: number;
  path: string | null;
  level_type: string;
  name: string;
  description: string | null;
  descriptive_overview: string | null;
  descriptive_location: string | null;
  factions: AreaFactionItem[];
};

export type CreatePOIRecord = {
  area_id: number;
  name: string;
  type?: string | null;
  description: string | null;
  descriptive_overview: string | null;
  descriptive_location: string | null;
  map: string | null;
  tile_display: PoiTileDisplay | null;
};

export type CreateLoreRecord = {
  campaign_id: number;
  source_id: number;
  source_type: string;
  title: string;
  content: string;
};

export type CreatePOINPCRecord = {
  npc_id: number;
  poi_id: number;
  position: string | null;
};

export type CreatePOIItemRecord = {
  poi_id: number;
  item_id: number;
  count: number;
  is_hidden: boolean;
  container: string | null;
  position: string | null;
};

export type CreatePOIMonsterRecord = {
  poi_id: number;
  monster_instance_id: number;
  position: string | null;
};
