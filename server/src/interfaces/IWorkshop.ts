import { z } from 'zod';

// schema
import {
  AreaSchema,
  BlueprintSchema,
  ClassSchema,
  FactionSchema,
  ItemSchema,
  MonsterSchema,
  NpcSchema,
  PoiSchema,
  RaceSchema,
  SpellSchema,
  WorldSchema,
} from '@/schema/workshopSchema';

// interfaces
import { CampaignCountsReturn } from '@/interfaces/ICampaign';
import { ClassDataReturn, CreateClassRecord, CreateClassResourceRecord, CreateClassSpellRecord } from '@/interfaces/IClass';
import { CreateFactionRecord } from '@/interfaces/IFaction';
import { CreateItemRecord } from '@/interfaces/IItem';
import { CreateMonsterRecord, MonsterDataReturn } from '@/interfaces/IMonster';
import { CreateRaceRecord } from '@/interfaces/IRace';
import { CreateSpellRecord } from '@/interfaces/ISpell';
import { CreateNpcCombatProfileRecord } from '@/interfaces/INpc';
import {
  AreaDataReturn,
  CreateAreaRecord,
  CreatePOINPCRecord,
  CreatePOIRecord,
  CreateWorldRecord,
  LoreDataReturn,
  POIDataReturn,
  PoiTileDisplay,
  WorldDataReturn,
} from '@/interfaces/IWorld';

// utils
import { MapDrawStepEnum, ReadinessCodeEnum, WorkshopModuleEnum } from '@/utils/enums';

// ==========================================
// DTOs: request bodies after validation
// ==========================================

export type BlueprintDTO = z.output<typeof BlueprintSchema>;
export type WorldDTO = z.output<typeof WorldSchema>;
export type AreaDTO = z.output<typeof AreaSchema>;
export type PoiDTO = z.output<typeof PoiSchema>;
export type FactionDTO = z.output<typeof FactionSchema>;
export type RaceDTO = z.output<typeof RaceSchema>;
export type ItemDTO = z.output<typeof ItemSchema>;
export type SpellDTO = z.output<typeof SpellSchema>;
export type ClassDTO = z.output<typeof ClassSchema>;
export type NpcDTO = z.output<typeof NpcSchema>;
export type MonsterDTO = z.output<typeof MonsterSchema>;

// ==========================================
// Return Types
// ==========================================

export type ReadinessIssue = {
  code: ReadinessCodeEnum;
  /** The editor tab to open */
  module: WorkshopModuleEnum;
  params: Record<string, string | number>;
};

export type Readiness = {
  blockers: ReadinessIssue[];
  warnings: ReadinessIssue[];
};

export type BlueprintCounts = CampaignCountsReturn & { monsters: number };

export type BlueprintWorldReturn = WorldDataReturn & { descriptiveOverview: string | null };

export type BlueprintSummary = {
  id: number;
  name: string;
  language: string;
  themePrompt: string | null;
  worldDescription: string | null;
  counts: BlueprintCounts;
  isReady: boolean;
  createdAt: Date;
};

export type BlueprintDetail = BlueprintSummary & {
  world: BlueprintWorldReturn | null;
  readiness: Readiness;
};

export type WorkshopClassReturn = ClassDataReturn & { spellIds: number[] };

export type BlueprintDataReturn = {
  id: number;
  name: string;
  language: string;
  themePrompt: string | null;
  createdAt: Date;
};

/** A campaign POI plus what only a blueprint keeps on it: its type, needed to draw it */
export type BlueprintPoiReturn = POIDataReturn & { type: string; lore: LoreDataReturn | null };

export type BlueprintAreaReturn = AreaDataReturn & { pois: BlueprintPoiReturn[]; lore: LoreDataReturn | null };

export type BlueprintMonsterReturn = MonsterDataReturn & { alignment: string | null };

/** An NPC as it is saved: its place has already been checked */
export type BlueprintNpcData = Omit<NpcDTO, 'location'> & { poiId: number | null; position: string | null };

export type DeletedAreaReturn = {
  deletedAreas: number;
  deletedPois: number;
};

export type DrawnMapReturn = {
  poiId: number;
  map: string;
  tileDisplay: PoiTileDisplay;
  movedNpcIds: number[];
};

export type MapDrawProgress = {
  step: MapDrawStepEnum;
  current: number;
  total: number;
  percent: number;
};

// ==========================================
// Records: the columns of the blueprint tables
// ==========================================

export type CreateBlueprintRecord = {
  account_id: string;
  name: string;
  theme_prompt: string;
  language: string;
};

export type UpdateBlueprintRecord = Omit<CreateBlueprintRecord, 'account_id'>;

export type BlueprintWorldRecord = {
  name: string;
  description: string | null;
  currency_name: string;
  descriptive_overview: string | null;
  width_km?: number;
};

export type BlueprintAreaRecord = {
  parent_area_id: number | null;
  depth: number;
  path: string;
  level_type: string;
  name: string;
  description: string;
  descriptive_overview: string | null;
  descriptive_location: string | null;
  world_x?: number;
  world_y?: number;
  world_radius?: number;
  lore_title: string | null;
  lore_content: string | null;
};

export type UpdateBlueprintPoiRecord = {
  area_id?: number;
  name?: string;
  type?: string;
  description?: string;
  descriptive_overview?: string | null;
  descriptive_location?: string | null;
  map?: string;
  tile_display?: PoiTileDisplay;
  world_x?: number;
  world_y?: number;
  lore_title?: string | null;
  lore_content?: string | null;
};

export type CreateBlueprintPoiRecord = UpdateBlueprintPoiRecord & { area_id: number; name: string; type: string };

export type BlueprintAreaFactionRecord = { area_id: number; faction_id: number };

/** The same columns as the campaign tables, without the campaign */
export type BlueprintFactionRecord = Omit<CreateFactionRecord, 'campaign_id'>;
export type BlueprintRaceRecord = Omit<CreateRaceRecord, 'campaign_id'>;
export type BlueprintSpellRecord = Omit<CreateSpellRecord, 'campaign_id'>;
export type BlueprintItemRecord = Omit<CreateItemRecord, 'campaign_id' | 'slug'>;
export type BlueprintMonsterRecord = Omit<CreateMonsterRecord, 'campaign_id' | 'languages' | 'senses' | 'additional_properties'>;
export type BlueprintClassRecord = Omit<CreateClassRecord, 'campaign_id'>;
export type BlueprintClassResourceRecord = CreateClassResourceRecord;
export type BlueprintClassSpellRecord = CreateClassSpellRecord;

export type BlueprintCombatProfile = NonNullable<NpcDTO['combatProfile']>;

export type BlueprintNpcRecord = {
  race_id: number;
  name: string;
  alignment: string;
  appearance: string | null;
  personality: string | null;
  backstory: string | null;
  mannerism: string | null;
  poi_id: number | null;
  position: string | null;
  combat_profile: BlueprintCombatProfile | null;
};

// ==========================================
// Records: the campaign tables, where they differ from the blueprint ones
// ==========================================

export type CampaignWorldRecord = Omit<CreateWorldRecord, 'campaign_id'>;

export type CampaignMapRecord = { descriptive_overview: string | null; width_km?: number };

export type CampaignAreaRecord = Omit<CreateAreaRecord, 'map_id'> & {
  world_x?: number;
  world_y?: number;
  world_radius?: number;
};

/** `area_id` is written too: a place can move to another area */
export type CampaignPoiRecord = Partial<CreatePOIRecord> & { world_x?: number; world_y?: number };

export type CampaignItemRecord = Omit<CreateItemRecord, 'campaign_id'>;

/** What has happened to an NPC (memory, relationships, status) is never written by the editor */
export type CampaignNpcRecord = Omit<BlueprintNpcRecord, 'poi_id' | 'position' | 'combat_profile'>;

export type CampaignNpcProfileRecord = Omit<CreateNpcCombatProfileRecord, 'npc_id'>;

export type CampaignNpcPlaceRecord = Omit<CreatePOINPCRecord, 'npc_id'>;
