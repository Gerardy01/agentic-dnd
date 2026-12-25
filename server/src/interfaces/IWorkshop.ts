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
import { ClassDataReturn } from '@/interfaces/IClass';
import { PoiTileDisplay, WorldDataReturn } from '@/interfaces/IWorld';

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
