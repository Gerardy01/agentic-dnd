import { z } from 'zod';
import { DataNotFound } from '@/utils/exceptions';
import { Transaction } from 'sequelize';
import { Area, POI, type Lore } from '@/models';
import { IWorldRepository } from '@/repositories/world.repository';
import { IMapRepository } from '@/repositories/map.repository';
import { IAreaRepository } from '@/repositories/area.repository';
import { IPOIRepository } from '@/repositories/poi.repository';
import { ILoreRepository } from '@/repositories/lore.repository';
import { IPOINPCRepository } from '@/repositories/poiNpc.repository';
import { IAIProvider } from '@/provider/aiProvider';
import { loadPrompt } from '@/utils/promptLoader';
import { AreaPosition, Point2D, settleArea, settleChart, settlePoi } from '@/utils/worldChart';
import { sanitizeTileSvg } from '@/utils/svgSanitizer';
import { DEFAULT_TILE_COLORS, FALLBACK_TILE_KINDS } from '@/constants/poiTiles';
import { LoreSourceTypeEnum, MapDrawStepEnum, PoiFloorPatternEnum, PoiTileKindEnum, PoiWallPatternEnum } from '@/utils/enums';
import { LoggerService } from '@/services/loggerService';
import { GenerationProgressCallback } from '@/interfaces/IProgress';
import {
  CreateWorldDTO,
  CreateMapDTO,
  CreateAreaDTO,
  CreatePOIDTO,
  GenerateWorldDTO,
  GenerateMapDTO,
  GenerateAreasDTO,
  GenerateSubAreasDTO,
  GeneratePOIsDTO,
  AreaStubAIResponse,
  AreaDetailAIResponse,
  POIStubAIResponse,
  POIDetailAIResponse,
  WorldDataReturn,
  MapDataReturn,
  AreaDataReturn,
  POIDataReturn,
  PoiTileDisplay,
  PoiTileDisplayEntry,
  PoiTileLight,
  LoreDataReturn,
  AreaWithDetailsReturn,
  CreateLoreRecord,
  CreateAreaRecord,
  CreatePOIRecord,
  WorldChartReturn,
} from '@/interfaces/IWorld';

// ==========================================
// Zod schemas for AI response validation
// ==========================================

const WorldAISchema = z.object({
  name: z.string().min(1),
  description: z.string().min(1),
  currencyName: z.string().min(1),
});

const MapAISchema = z.object({
  descriptiveOverview: z.string().min(1),
});

// Recursive Zod schema for the area brief tree
const AreaBriefSchema: z.ZodType<AreaStubAIResponse> = z.lazy(() =>
  z.object({
    levelType: z.string().min(1),
    name: z.string().min(1),
    description: z.string().min(1),
    children: z.array(AreaBriefSchema).optional(),
  })
);

const AreaBriefListSchema = z.object({
  areas: z.array(AreaBriefSchema).min(1),
});

const AreaLoreSchema = z.object({
  title: z.string().min(1).max(150),
  content: z.string().min(1).max(2000),
});

const AreaDetailSchema = z.object({
  name: z.string().min(1),
  description: z.string().min(1),
  descriptiveOverview: z.string().default(''),
  descriptiveLocation: z.string().default(''),
  factionNames: z.array(z.string()).default([]),
  lore: AreaLoreSchema.nullable().default(null),
});

// Sub-area brief
const SubAreaChildSchema = z.object({
  levelType: z.string().min(1),
  name: z.string().min(1),
  description: z.string().min(1),
});

const SubAreaBriefSchema = z.object({
  children: z.array(SubAreaChildSchema).default([]),
});

// POI brief list
const POIStubSchema = z.object({
  name: z.string().min(1),
  type: z.string().min(1),
  description: z.string().min(1),
});

const POIBriefListSchema = z.object({
  pois: z.array(POIStubSchema).min(1),
});

// POI lore (same structure as area lore)
const POILoreSchema = z.object({
  title: z.string().min(1).max(150),
  content: z.string().min(1).max(2000),
});

// POI detail
const POIDetailSchema = z.object({
  name: z.string().min(1),
  description: z.string().min(1),
  descriptiveOverview: z.string().default(''),
  descriptiveLocation: z.string().default(''),
  lore: POILoreSchema.nullable().default(null),
});

// POI ASCII map (JSON-structured output from the AI)
// Rows may come back as plain strings ("##..##") or as string arrays (["#","#",...]).
// Both are accepted and normalised to string[][] after parsing.
const POIAsciiLegendEntrySchema = z.object({
  symbol: z.string().min(1),
  name: z.string().min(1),
});

const POIAsciiSchema = z.object({
  // Each row is either a plain string or an array of strings
  map: z.array(z.union([z.string(), z.array(z.string())])),
  legend: z.array(POIAsciiLegendEntrySchema).min(1),
});

type POIAsciiLegendEntry = z.infer<typeof POIAsciiLegendEntrySchema>;

type POIAsciiResult = {
  /** JSON string of { map, legend } stored in poi.map */
  serialized: string;
  map: string[][];
  legend: POIAsciiLegendEntry[];
};

// World map positions (cartographer). Numbers may come back as strings.
const ChartAISchema = z.object({
  widthKm: z.coerce.number(),
  areas: z
    .array(z.object({ id: z.coerce.number().int(), x: z.coerce.number(), y: z.coerce.number(), radius: z.coerce.number() }))
    .default([]),
  pois: z.array(z.object({ id: z.coerce.number().int(), x: z.coerce.number(), y: z.coerce.number() })).default([]),
});

const PlacementAISchema = z.object({
  x: z.coerce.number(),
  y: z.coerce.number(),
  radius: z.coerce.number().nullish(),
});

export type ChartWorldMapInput = {
  mapId: number;
  mapOverview: string | null;
};

export enum WorldPlaceKindEnum {
  AREA = 'area',
  POI = 'poi',
}

// POI tile display (second pass, after the ASCII map).
// Every field is optional and checked one by one, so a bad SVG or colour never drops the other tiles.
const POITileDisplayItemAISchema = z.object({
  symbol: z.string().min(1),
  kind: z.string().nullish(),
  color: z.string().nullish(),
  pattern: z.string().nullish(),
  under: z.string().nullish(),
  svg: z.string().nullish(),
  light: z.object({ color: z.string(), radius: z.number() }).nullish().catch(null),
});

const POITileDisplayAISchema = z.object({
  tiles: z.array(POITileDisplayItemAISchema).default([]),
});

type POITileDisplayItemAI = z.infer<typeof POITileDisplayItemAISchema>;

const HEX_COLOR_PATTERN = /^#[0-9a-f]{6}$/i;
const MIN_TILE_LIGHT_RADIUS = 1;
const MAX_TILE_LIGHT_RADIUS = 6;

const isEnumValue = <T extends string>(values: T[], value: string | null | undefined): value is T =>
  typeof value === 'string' && (values as string[]).includes(value);

// One node of the area brief tree, flattened in depth-first order; parentIndex points into the same list
type AreaDraft = {
  stub: AreaStubAIResponse;
  depth: number;
  path: string;
  parentIndex: number | null;
};

// Shared input of every area detail call
type AreaDetailContext = {
  data: GenerateAreasDTO;
  detailSystemPrompt: string;
  worldContext: string;
  mapContext: string;
  factionsContext: string;
  fullBriefTreeContext: string;
};

// How many areas are expanded concurrently
const AREA_DETAIL_BATCH_SIZE = 5;

// Context type for POI expansion loop
type POIExpansionResult = CreatePOIDTO & { lore?: { title: string; content: string } | null };

// Shared by the concurrently expanding POIs of one area, so every progress report sees the same counter
type POIAreaProgress = {
  areaIndex: number;
  totalAreas: number;
  completed: number;
  total: number;
};

// How many POIs of one area are expanded concurrently
const POI_EXPANSION_BATCH_SIZE = 5;

// What drawing one POI's map needs, during generation or when the DM adds a place in play
type POIDrawingContext = {
  themePrompt: string;
  language: string;
  worldContext: string;
  asciiSystemPrompt: string;
  tileDisplaySystemPrompt: string;
};

export type DrawPOIMapInput = {
  themePrompt: string;
  language: string;
  world: { name: string; description: string | null; currencyName: string };
  name: string;
  /** e.g. "tavern", "ruined watchtower" */
  type: string;
  description: string;
  descriptiveOverview: string;
  /** The player's wishes for the layout */
  layoutPrompt?: string | null;
  onProgress?: (step: MapDrawStepEnum) => void;
};

type POIExpansionContext = {
  data: GeneratePOIsDTO;
  campaignId: number;
  transaction: Transaction | undefined;
  detailSystemPrompt: string;
  asciiSystemPrompt: string;
  tileDisplaySystemPrompt: string;
  worldContext: string;
  mapContext: string;
  totalPOIs: number;
  poiIndex: number;
  savedPOIs: POIDataReturn[];
  poisToCreate: POIExpansionResult[];
  // Share (0-1) of each area's POIs already expanded; areas run concurrently, so progress sums them
  completedShareByArea: number[];
  onProgress?: GenerationProgressCallback;
};

// ==========================================
// Interface
// ==========================================

export interface IWorldService {
  getLanguageInstruction(): string;
  getCreateWorldPrompt(): string;
  getCreateMapPrompt(): string;
  getAreaBriefPrompt(): string;
  getAreaDetailPrompt(): string;
  getSubAreaBriefPrompt(): string;
  getPOIBriefPrompt(): string;
  getPOIDetailPrompt(): string;
  getPOIAsciiPrompt(): string;
  getPOITileDisplayPrompt(): string;
  generateWorld(data: GenerateWorldDTO, campaignId: number, transaction?: Transaction): Promise<WorldDataReturn>;
  generateMap(data: GenerateMapDTO, worldId: number, transaction?: Transaction): Promise<MapDataReturn>;
  generateAreas(data: GenerateAreasDTO, campaignId: number, mapId: number, onProgress?: GenerationProgressCallback, transaction?: Transaction): Promise<AreaDataReturn[]>;
  generateSubAreas(data: GenerateSubAreasDTO, campaignId: number, mapId: number, leafAreas: AreaDataReturn[], onProgress?: GenerationProgressCallback, transaction?: Transaction): Promise<AreaDataReturn[]>;
  generatePOIs(data: GeneratePOIsDTO, campaignId: number, leafAreas: AreaDataReturn[], onProgress?: GenerationProgressCallback, transaction?: Transaction): Promise<POIDataReturn[]>;
  createWorld(data: CreateWorldDTO, campaignId: number, transaction?: Transaction): Promise<WorldDataReturn>;
  createMap(data: CreateMapDTO, worldId: number, transaction?: Transaction): Promise<MapDataReturn>;
  createArea(data: CreateAreaDTO, mapId: number, transaction?: Transaction): Promise<AreaDataReturn>;
  createAreaBulk(data: CreateAreaDTO[], mapId: number, transaction?: Transaction): Promise<AreaDataReturn[]>;
  createPOI(data: CreatePOIDTO, transaction?: Transaction): Promise<POIDataReturn>;
  createPOIBulk(data: CreatePOIDTO[], transaction?: Transaction): Promise<POIDataReturn[]>;
  getWorldsByCampaignIds(campaignIds: number[]): Promise<WorldDataReturn[]>;
  getAreasByCampaignId(campaignId: number): Promise<AreaWithDetailsReturn[]>;
  linkNpcToPOI(npcId: number, poiId: number, position?: string | null, transaction?: Transaction): Promise<void>;
  linkNpcsToPOIs(links: { npcId: number; poiId: number; position?: string | null }[], transaction?: Transaction): Promise<void>;
  getWorldByCampaignId(campaignId: number): Promise<WorldDataReturn | null>;
  getMapByWorldId(worldId: number): Promise<MapDataReturn | null>;
  getAreasByMapId(mapId: number): Promise<AreaDataReturn[]>;
  getPOIsByAreaIds(areaIds: number[]): Promise<POIDataReturn[]>;
  countAreasAndPOIsByCampaignId(campaignId: number): Promise<{ areas: number; pois: number }>;
  getLore(campaignId: number): Promise<LoreDataReturn[]>;
  createLore(record: CreateLoreRecord, transaction?: Transaction): Promise<void>;
  /**
   * One cartographer call: places every area and POI of the map on the world plane and saves the positions.
   * Returns how many were placed, or null when there is nothing to chart.
   */
  chartWorldMap(input: ChartWorldMapInput, transaction?: Transaction): Promise<{ areas: number; pois: number } | null>;
  /**
   * Places one area or POI added after generation, inside its parent area. Does nothing for a map that was never
   * charted (campaigns made before world positions). Never throws: a failed call falls back to a spot by the parent.
   */
  placeOnWorldMap(mapId: number, kind: WorldPlaceKindEnum, id: number): Promise<void>;
  /** The charted places of the campaign's world map; null when the map was never charted */
  getChart(campaignId: number): Promise<WorldChartReturn | null>;
  /** Draws the grid map and tile display of one new POI (two model calls). Makes no DB writes. */
  drawPOIMap(input: DrawPOIMapInput): Promise<{ map: string; tileDisplay: PoiTileDisplay }>;

  // Editing by hand (Workshop)
  updateWorld(worldId: number, data: CreateWorldDTO, transaction?: Transaction): Promise<void>;
  updateMapOverview(mapId: number, descriptiveOverview: string | null, transaction?: Transaction): Promise<void>;
  updateArea(areaId: number, record: Partial<CreateAreaRecord>, transaction?: Transaction): Promise<void>;
  updatePOI(poiId: number, record: Partial<CreatePOIRecord>, transaction?: Transaction): Promise<void>;
  deleteAreas(areaIds: number[], transaction?: Transaction): Promise<void>;
  deletePOIs(poiIds: number[], transaction?: Transaction): Promise<void>;
  /** A POI of this map. @throws DataNotFound */
  getPOIInMap(poiId: number, mapId: number): Promise<POIDataReturn>;
  /** Makes `lore` the only lore of the area or POI; null removes it. Run it in a transaction. */
  saveLore(
    campaignId: number,
    sourceType: LoreSourceTypeEnum,
    sourceId: number,
    lore: { title: string; content: string } | null,
    transaction?: Transaction
  ): Promise<void>;
  deleteLore(campaignId: number, sourceType: LoreSourceTypeEnum, sourceIds: number[], transaction?: Transaction): Promise<void>;
  getNpcPlacements(poiId: number): Promise<{ linkId: number; npcId: number; position: string | null }[]>;
  updateNpcPlacement(linkId: number, position: string, transaction?: Transaction): Promise<void>;
  removeNpcPlacement(npcId: number, transaction?: Transaction): Promise<void>;
  /** Writes already known world positions, as when a charted map is copied */
  applyChart(mapId: number, chart: WorldChartReturn, transaction?: Transaction): Promise<void>;
}

// ==========================================
// Implementation
// ==========================================

export class WorldService implements IWorldService {
  private logger = new LoggerService('WorldService');

  constructor(
    private worldRepository: IWorldRepository,
    private mapRepository: IMapRepository,
    private areaRepository: IAreaRepository,
    private poiRepository: IPOIRepository,
    private loreRepository: ILoreRepository,
    private poiNpcRepository: IPOINPCRepository,
    private aiProvider: IAIProvider,
  ) { }

  // ------------------------------------------
  // Prompt methods
  // ------------------------------------------

  getLanguageInstruction(): string {
    return loadPrompt('SHARED_LANGUAGE_INSTRUCTION.md');
  }

  getCreateWorldPrompt(): string {
    return loadPrompt('GENERATE_WORLD.md');
  }

  getCreateMapPrompt(): string {
    return loadPrompt('GENERATE_MAP.md');
  }

  getAreaBriefPrompt(): string {
    return loadPrompt('GENERATE_AREA_BRIEF.md');
  }

  getAreaDetailPrompt(): string {
    return loadPrompt('GENERATE_AREA_DETAILED.md');
  }

  getSubAreaBriefPrompt(): string {
    return loadPrompt('GENERATE_SUBAREA_BRIEF.md');
  }

  getPOIBriefPrompt(): string {
    return loadPrompt('GENERATE_POI_BRIEF.md');
  }

  getPOIDetailPrompt(): string {
    return loadPrompt('GENERATE_POI_DETAILED.md');
  }

  getPOIAsciiPrompt(): string {
    return loadPrompt('GENERATE_POI_ASCII.md');
  }

  getPOITileDisplayPrompt(): string {
    return loadPrompt('GENERATE_POI_TILE_DISPLAY.md');
  }

  // ------------------------------------------
  // AI-powered generation methods
  // ------------------------------------------

  /**
   * Calls AI to generate world data from the campaign name + user theme prompt,
   * validates the response with Zod, then persists it to the DB.
   */
  async generateWorld(data: GenerateWorldDTO, campaignId: number, transaction?: Transaction): Promise<WorldDataReturn> {
    const systemPrompt = this.getCreateWorldPrompt();

    const userMessage = [
      this.getLanguageInstruction(),
      '',
      `Theme: ${data.themePrompt}`,
      `Campaign name: ${data.campaignName}`,
      `Campaign language: ${data.language}`,
    ].join('\n');

    this.logger.info('Requesting world generation from AI...');
    const parsed = await this.aiProvider.chatJSON(
      [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userMessage },
      ],
      { validate: (raw) => WorldAISchema.parse(raw) }
    );
    this.logger.success(`World generated: "${parsed.name}" (Currency: ${parsed.currencyName})`);

    return this.createWorld(
      {
        name: parsed.name,
        description: parsed.description,
        currencyName: parsed.currencyName,
      },
      campaignId,
      transaction
    );
  }

  /**
   * Calls AI to generate map data using the user theme prompt + world context (JSON),
   * validates the response with Zod, then persists it to the DB.
   */
  async generateMap(data: GenerateMapDTO, worldId: number, transaction?: Transaction): Promise<MapDataReturn> {
    const systemPrompt = this.getCreateMapPrompt();

    const worldContext = JSON.stringify({
      name: data.world.name,
      description: data.world.description,
      currencyName: data.world.currencyName,
    }, null, 2);

    const userMessage = [
      this.getLanguageInstruction(),
      '',
      `Theme: ${data.themePrompt}`,
      `Campaign language: ${data.language}`,
      '',
      'World context:',
      worldContext,
    ].join('\n');

    this.logger.info('Requesting map overview from AI...');
    const parsed = await this.aiProvider.chatJSON(
      [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userMessage },
      ],
      { validate: (raw) => MapAISchema.parse(raw) }
    );
    this.logger.success(`Map overview generated (${parsed.descriptiveOverview.length} chars)`);

    return this.createMap(
      { descriptiveOverview: parsed.descriptiveOverview },
      worldId,
      transaction
    );
  }

  /**
   * Generates areas in three phases:
   * 1. Brief pass — one AI call returns a nested area tree (arbitrary depth, decided by AI).
   * 2. Detail pass — every node is expanded, AREA_DETAIL_BATCH_SIZE at a time. The detail prompt only reads the
   *    brief tree (never DB ids), so the nodes do not have to wait for each other.
   * 3. Save pass — one bulk insert per tree depth, shallowest first, so every parent has its DB id before its
   *    children reference it as parentAreaId; then all area lore in one bulk insert.
   * Faction names returned by the AI are resolved to {id, name} objects from the provided list.
   * Areas are returned in depth-first order (each parent followed by its subtree).
   */
  async generateAreas(data: GenerateAreasDTO, campaignId: number, mapId: number, onProgress?: GenerationProgressCallback, transaction?: Transaction): Promise<AreaDataReturn[]> {
    // ---- Phase 1: Brief pass ----
    const worldContext = JSON.stringify({
      name: data.world.name,
      description: data.world.description,
      currencyName: data.world.currencyName,
    }, null, 2);

    const mapContext = JSON.stringify({
      descriptiveOverview: data.map.descriptiveOverview,
    }, null, 2);

    const factionsContext = JSON.stringify(
      data.factions.map(f => ({ name: f.name, description: f.description, reputation: f.reputation, influence: f.influence })),
      null,
      2
    );

    const briefUserMessage = [
      this.getLanguageInstruction(),
      '',
      `Theme: ${data.themePrompt}`,
      `Campaign language: ${data.language}`,
      '',
      'World context:',
      worldContext,
      '',
      'Map context:',
      mapContext,
      '',
      'Factions context:',
      factionsContext,
    ].join('\n');

    onProgress?.({ message: 'Drafting the area hierarchy...', current: 0, total: 1 });
    this.logger.info('Requesting area brief tree from AI...');
    const briefParsed = await this.aiProvider.chatJSON(
      [
        { role: 'system', content: this.getAreaBriefPrompt() },
        { role: 'user', content: briefUserMessage },
      ],
      { validate: (raw) => AreaBriefListSchema.parse(raw) }
    );

    const drafts = this._flattenAreaTree(briefParsed.areas);
    this.logger.info(`Area brief tree generated: ${briefParsed.areas.length} top-level areas, ${drafts.length} total nodes`);

    // ---- Phase 2: Detail pass (concurrent, no DB writes) ----
    const ctx: AreaDetailContext = {
      data,
      detailSystemPrompt: this.getAreaDetailPrompt(),
      worldContext,
      mapContext,
      factionsContext,
      fullBriefTreeContext: JSON.stringify(briefParsed.areas, null, 2),
    };

    // Promise.all keeps input order, so details[i] belongs to drafts[i]
    const details: AreaDetailAIResponse[] = [];
    let completedDetails = 0;
    onProgress?.({ message: `Detailing ${drafts.length} areas...`, current: 0, total: drafts.length });

    for (let batchStart = 0; batchStart < drafts.length; batchStart += AREA_DETAIL_BATCH_SIZE) {
      const batchDrafts = drafts.slice(batchStart, batchStart + AREA_DETAIL_BATCH_SIZE);
      this.logger.info(
        `[${batchStart + 1}-${batchStart + batchDrafts.length}/${drafts.length}] Expanding ${batchDrafts.length} area(s) concurrently...`
      );

      const batchDetails = await Promise.all(
        batchDrafts.map(async (draft) => {
          const detail = await this._generateAreaDetail(draft, ctx);
          completedDetails++;
          onProgress?.({
            message: `Detailed area ${completedDetails}/${drafts.length}: "${detail.name}"`,
            current: completedDetails,
            total: drafts.length,
          });
          return detail;
        })
      );
      details.push(...batchDetails);
    }

    // ---- Phase 3: Save pass (one bulk insert per depth) ----
    return this._saveAreaTree(drafts, details, data.factions, campaignId, mapId, transaction);
  }

  /**
   * For each existing leaf area, asks AI whether it needs 0–2 sub-areas (settlement-level).
   * - Leaf areas are those with no children in the saved areas list.
   * - If AI returns children → saves them and adds them to the result as the new leaf set.
   * - If AI returns empty → the original leaf area stays in the result as-is.
   * Returns the final flat list of leaf areas that will host POIs.
   */
  async generateSubAreas(
    data: GenerateSubAreasDTO,
    campaignId: number,
    mapId: number,
    leafAreas: AreaDataReturn[],
    onProgress?: GenerationProgressCallback,
    transaction?: Transaction
  ): Promise<AreaDataReturn[]> {
    const systemPrompt = this.getSubAreaBriefPrompt();

    const worldContext = JSON.stringify({
      name: data.world.name,
      description: data.world.description,
      currencyName: data.world.currencyName,
    }, null, 2);

    const mapContext = JSON.stringify({
      descriptiveOverview: data.map.descriptiveOverview,
    }, null, 2);

    const finalLeafAreas: AreaDataReturn[] = [];

    for (let i = 0; i < leafAreas.length; i++) {
      const leaf = leafAreas[i];
      onProgress?.({
        message: `Checking sub-areas ${i + 1}/${leafAreas.length}: "${leaf.name}"`,
        current: i,
        total: leafAreas.length,
      });
      this.logger.info(`[${i + 1}/${leafAreas.length}] Checking sub-areas for "${leaf.name}" (${leaf.levelType})...`);

      const parentAreaContext = JSON.stringify({
        id: leaf.id,
        levelType: leaf.levelType,
        name: leaf.name,
        description: leaf.description,
        descriptiveOverview: leaf.descriptiveOverview,
        descriptiveLocation: leaf.descriptiveLocation,
      }, null, 2);

      const userMessage = [
        this.getLanguageInstruction(),
        '',
        `Theme: ${data.themePrompt}`,
        `Campaign language: ${data.language}`,
        '',
        'World context:',
        worldContext,
        '',
        'Map context:',
        mapContext,
        '',
        'Full area tree (for geographic context):',
        data.fullAreaTreeContext,
        '',
        'Target parent leaf area (decide if this needs sub-areas):',
        parentAreaContext,
      ].join('\n');

      const parsed = await this.aiProvider.chatJSON(
        [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userMessage },
        ],
        { validate: (raw) => SubAreaBriefSchema.parse(raw) }
      );

      if (parsed.children.length === 0) {
        this.logger.info(`[${i + 1}/${leafAreas.length}] No sub-areas needed for "${leaf.name}" — keeping as leaf`);
        finalLeafAreas.push(leaf);
      } else {
        this.logger.info(`[${i + 1}/${leafAreas.length}] Generating ${parsed.children.length} sub-area(s) under "${leaf.name}"`);
        const savedChildren = await this.createAreaBulk(
          parsed.children.map((child) => ({
            parentAreaId: leaf.id,
            depth: leaf.depth + 1,
            path: leaf.path ? `${leaf.path}/${child.name}` : child.name,
            levelType: child.levelType,
            name: child.name,
            description: child.description,
            factions: leaf.factions,
          })),
          mapId,
          transaction
        );
        this.logger.success(
          `[${i + 1}/${leafAreas.length}] Saved sub-area(s) ${savedChildren.map((child) => `"${child.name}" (ID: ${child.id})`).join(', ')}`
        );
        finalLeafAreas.push(...savedChildren);
      }
    }

    this.logger.success(`Sub-area pass complete — ${finalLeafAreas.length} final leaf areas for POI generation`);
    return finalLeafAreas;
  }

  /**
   * Generates POIs for each leaf area:
   * 1. Brief call — gets 3–5 POI stubs for the area.
   * 2. Per POI, concurrently in batches: detail call → ASCII map call → tile display call.
   * All POIs and their lore are bulk-saved once every area is done.
   */
  async generatePOIs(
    data: GeneratePOIsDTO,
    campaignId: number,
    leafAreas: AreaDataReturn[],
    onProgress?: GenerationProgressCallback,
    transaction?: Transaction
  ): Promise<POIDataReturn[]> {
    const worldContext = JSON.stringify({
      name: data.world.name,
      description: data.world.description,
      currencyName: data.world.currencyName,
    }, null, 2);

    const mapContext = JSON.stringify({
      descriptiveOverview: data.map.descriptiveOverview,
    }, null, 2);

    const ctx: POIExpansionContext = {
      data,
      campaignId,
      transaction,
      detailSystemPrompt: this.getPOIDetailPrompt(),
      asciiSystemPrompt: this.getPOIAsciiPrompt(),
      tileDisplaySystemPrompt: this.getPOITileDisplayPrompt(),
      worldContext,
      mapContext,
      totalPOIs: 0,
      poiIndex: 0,
      savedPOIs: [],
      poisToCreate: [],
      completedShareByArea: leafAreas.map(() => 0),
      onProgress,
    };

    // Areas are independent, so they are expanded concurrently; Promise.all keeps the area order for the save
    const poisPerArea = await Promise.all(
      leafAreas.map((area, areaIndex) => this._expandPOIsForArea(area, areaIndex, leafAreas.length, ctx))
    );
    ctx.poisToCreate = poisPerArea.flat();

    // -- Bulk insert POIs --
    if (ctx.poisToCreate.length > 0) {
      const savedPOIs = await this.createPOIBulk(ctx.poisToCreate, transaction);
      ctx.savedPOIs = savedPOIs;

      // -- Bulk insert Lore for those POIs --
      const loresToCreate: CreateLoreRecord[] = [];
      for (let i = 0; i < savedPOIs.length; i++) {
        const lore = ctx.poisToCreate[i].lore;
        if (!lore) continue;

        loresToCreate.push({
          campaign_id: ctx.campaignId,
          source_id: savedPOIs[i].id,
          source_type: 'poi',
          title: lore.title,
          content: lore.content,
        });
      }

      if (loresToCreate.length > 0) {
        await this.loreRepository.bulkCreate(loresToCreate, transaction);
        this.logger.success(`Saved ${loresToCreate.length} lore entries for POIs in bulk`);
      }
    }

    this.logger.success(`POI generation complete — ${ctx.savedPOIs.length} POIs created across ${leafAreas.length} areas`);
    return ctx.savedPOIs;
  }

  // ------------------------------------------
  // Direct DB persistence methods

  // ------------------------------------------

  async createWorld(data: CreateWorldDTO, campaignId: number, transaction?: Transaction): Promise<WorldDataReturn> {
    const world = await this.worldRepository.create(
      {
        campaign_id: campaignId,
        name: data.name,
        description: data.description ?? null,
        currency_name: data.currencyName ?? 'Gold',
      },
      transaction
    );

    return {
      id: world.id,
      campaignId: world.campaign_id,
      name: world.name,
      description: world.description,
      currencyName: world.currency_name,
      createdAt: world.created_at,
    };
  }

  async createMap(data: CreateMapDTO, worldId: number, transaction?: Transaction): Promise<MapDataReturn> {
    const map = await this.mapRepository.create(
      {
        world_id: worldId,
        descriptive_overview: data.descriptiveOverview ?? null,
      },
      transaction
    );

    return {
      id: map.id,
      worldId: map.world_id,
      descriptiveOverview: map.descriptive_overview,
      widthKm: map.width_km,
      createdAt: map.created_at,
    };
  }

  async createArea(data: CreateAreaDTO, mapId: number, transaction?: Transaction): Promise<AreaDataReturn> {
    const area = await this.areaRepository.create(this.areaToRecord(data, mapId), transaction);

    return this.areaToReturn(area);
  }

  /** Inserts every area in one query; the result keeps the input order. */
  async createAreaBulk(data: CreateAreaDTO[], mapId: number, transaction?: Transaction): Promise<AreaDataReturn[]> {
    if (data.length === 0) return [];

    const areas = await this.areaRepository.bulkCreate(
      data.map((areaData) => this.areaToRecord(areaData, mapId)),
      transaction
    );

    return areas.map((area) => this.areaToReturn(area));
  }

  private areaToRecord(data: CreateAreaDTO, mapId: number): CreateAreaRecord {
    return {
      map_id: mapId,
      parent_area_id: data.parentAreaId ?? null,
      depth: data.depth,
      path: data.path ?? null,
      level_type: data.levelType,
      name: data.name,
      description: data.description ?? null,
      descriptive_overview: data.descriptiveOverview ?? null,
      descriptive_location: data.descriptiveLocation ?? null,
      factions: data.factions ?? [],
    };
  }

  async createPOI(data: CreatePOIDTO, transaction?: Transaction): Promise<POIDataReturn> {
    const poi = await this.poiRepository.create(
      {
        area_id: data.areaId,
        name: data.name,
        type: data.type?.slice(0, 50) ?? null,
        description: data.description ?? null,
        descriptive_overview: data.descriptiveOverview ?? null,
        descriptive_location: data.descriptiveLocation ?? null,
        map: data.map ?? null,
        tile_display: data.tileDisplay ?? null,
      },
      transaction
    );

    return this.poiToReturn(poi);
  }

  async createPOIBulk(data: CreatePOIDTO[], transaction?: Transaction): Promise<POIDataReturn[]> {
    if (data.length === 0) return [];

    const pois = await this.poiRepository.bulkCreate(
      data.map(d => ({
        area_id: d.areaId,
        name: d.name,
        type: d.type?.slice(0, 50) ?? null,
        description: d.description ?? null,
        descriptive_overview: d.descriptiveOverview ?? null,
        descriptive_location: d.descriptiveLocation ?? null,
        map: d.map ?? null,
        tile_display: d.tileDisplay ?? null,
      })),
      transaction
    );

    return pois.map(p => this.poiToReturn(p));
  }

  // ------------------------------------------
  // Private helpers
  // ------------------------------------------

  /**
   * Flattens the area brief tree in depth-first order (each parent followed by its subtree),
   * so a node's parent always comes before it.
   */
  private _flattenAreaTree(
    nodes: AreaStubAIResponse[],
    depth: number = 0,
    parentIndex: number | null = null,
    parentPath: string | null = null,
    drafts: AreaDraft[] = []
  ): AreaDraft[] {
    for (const stub of nodes) {
      const path = parentPath ? `${parentPath}/${stub.name}` : stub.name;
      drafts.push({ stub, depth, path, parentIndex });
      this._flattenAreaTree(stub.children ?? [], depth + 1, drafts.length - 1, path, drafts);
    }

    return drafts;
  }

  /** Expands one brief tree node with the detail prompt. Makes no DB writes, so it is safe to run concurrently. */
  private async _generateAreaDetail(draft: AreaDraft, ctx: AreaDetailContext): Promise<AreaDetailAIResponse> {
    const targetBriefContext = JSON.stringify({
      levelType: draft.stub.levelType,
      name: draft.stub.name,
      description: draft.stub.description,
      hasChildren: (draft.stub.children?.length ?? 0) > 0,
    }, null, 2);

    const detailUserMessage = [
      this.getLanguageInstruction(),
      '',
      `Theme: ${ctx.data.themePrompt}`,
      `Campaign language: ${ctx.data.language}`,
      '',
      'World context:',
      ctx.worldContext,
      '',
      'Map context:',
      ctx.mapContext,
      '',
      'Factions context:',
      ctx.factionsContext,
      '',
      'Full area brief tree (for geographic context):',
      ctx.fullBriefTreeContext,
      '',
      'Target area brief (expand THIS one):',
      targetBriefContext,
    ].join('\n');

    return await this.aiProvider.chatJSON(
      [
        { role: 'system', content: ctx.detailSystemPrompt },
        { role: 'user', content: detailUserMessage },
      ],
      { validate: (raw) => AreaDetailSchema.parse(raw) }
    );
  }

  /**
   * Saves the detailed area tree with one bulk insert per depth, shallowest first, so each level can point
   * at the DB ids of the level above it; then saves every area lore in one bulk insert.
   * Returns the areas in the same depth-first order as the drafts.
   */
  private async _saveAreaTree(
    drafts: AreaDraft[],
    details: AreaDetailAIResponse[],
    factions: GenerateAreasDTO['factions'],
    campaignId: number,
    mapId: number,
    transaction?: Transaction
  ): Promise<AreaDataReturn[]> {
    const savedAreas: AreaDataReturn[] = [];
    const maxDepth = Math.max(...drafts.map((draft) => draft.depth));

    for (let depth = 0; depth <= maxDepth; depth++) {
      const levelIndexes = drafts.flatMap((draft, index) => (draft.depth === depth ? [index] : []));

      const levelAreas = await this.createAreaBulk(
        levelIndexes.map((index) => {
          const draft = drafts[index];
          const detail = details[index];

          // Resolve factionNames → [{id, name}] using the provided factions list (real DB IDs)
          const resolvedFactions = detail.factionNames
            .map((factionName) => factions.find((faction) => faction.name === factionName))
            .filter((faction): faction is NonNullable<typeof faction> => faction !== undefined)
            .map((faction) => ({ id: faction.id, name: faction.name }));

          return {
            parentAreaId: draft.parentIndex === null ? null : savedAreas[draft.parentIndex].id,
            depth: draft.depth,
            path: draft.path,
            levelType: draft.stub.levelType,
            name: detail.name,
            description: detail.description,
            descriptiveOverview: detail.descriptiveOverview,
            descriptiveLocation: detail.descriptiveLocation,
            factions: resolvedFactions,
          };
        }),
        mapId,
        transaction
      );

      // createAreaBulk preserves input order, so levelAreas[i] belongs to levelIndexes[i]
      levelIndexes.forEach((draftIndex, levelIndex) => {
        savedAreas[draftIndex] = levelAreas[levelIndex];
      });
      this.logger.success(`Saved ${levelAreas.length} area(s) at depth ${depth} in bulk`);
    }

    const loresToCreate: CreateLoreRecord[] = details.flatMap((detail, index) =>
      detail.lore
        ? [{
          campaign_id: campaignId,
          source_id: savedAreas[index].id,
          source_type: 'area',
          title: detail.lore.title,
          content: detail.lore.content,
        }]
        : []
    );

    if (loresToCreate.length > 0) {
      await this.loreRepository.bulkCreate(loresToCreate, transaction);
      this.logger.success(`Saved ${loresToCreate.length} lore entries for areas in bulk`);
    }

    return savedAreas;
  }

  /**
   * Runs the brief list, then detail → ASCII → tile display for every POI of a single area.
   * Called once per leaf area from generatePOIs; returns the area's POIs in brief order.
   */
  private async _expandPOIsForArea(
    area: AreaDataReturn,
    areaIndex: number,
    totalAreas: number,
    ctx: POIExpansionContext
  ): Promise<POIExpansionResult[]> {
    ctx.onProgress?.({
      message: `Planning points of interest for area ${areaIndex + 1}/${totalAreas}: "${area.name}"`,
      current: ctx.completedShareByArea.reduce((sum, share) => sum + share, 0),
      total: totalAreas,
    });
    this.logger.info(`[Area ${areaIndex + 1}/${totalAreas}] Generating POI brief list for "${area.name}"...`);

    const areaContext = JSON.stringify({
      name: area.name,
      levelType: area.levelType,
      description: area.description,
      descriptiveOverview: area.descriptiveOverview,
      descriptiveLocation: area.descriptiveLocation,
    }, null, 2);

    // ---- Phase 1: Brief list ----
    const briefUserMessage = [
      this.getLanguageInstruction(),
      '',
      `Theme: ${ctx.data.themePrompt}`,
      `Campaign language: ${ctx.data.language}`,
      '',
      'World context:',
      ctx.worldContext,
      '',
      'Map context:',
      ctx.mapContext,
      '',
      'Parent area context:',
      areaContext,
    ].join('\n');

    const briefParsed = await this.aiProvider.chatJSON(
      [
        { role: 'system', content: this.getPOIBriefPrompt() },
        { role: 'user', content: briefUserMessage },
      ],
      { validate: (raw) => POIBriefListSchema.parse(raw) }
    );
    ctx.totalPOIs += briefParsed.pois.length;
    this.logger.info(`[Area ${areaIndex + 1}/${totalAreas}] Got ${briefParsed.pois.length} POI stubs for "${area.name}"`);

    const briefListContext = JSON.stringify(briefParsed.pois, null, 2);

    // ---- Phase 2: detail → ASCII → tile display per POI ----
    // POIs are independent, so a batch of them runs concurrently; each POI's own calls stay in order.
    // Promise.all keeps input order, so POIs are saved in the order the brief listed them.
    const stubs = briefParsed.pois;
    const progress: POIAreaProgress = { areaIndex, totalAreas, completed: 0, total: stubs.length };
    const areaPOIs: POIExpansionResult[] = [];

    for (let batchStart = 0; batchStart < stubs.length; batchStart += POI_EXPANSION_BATCH_SIZE) {
      const batchStubs = stubs.slice(batchStart, batchStart + POI_EXPANSION_BATCH_SIZE);
      this.logger.info(
        `[Area ${areaIndex + 1}/${totalAreas}] Expanding POIs ${batchStart + 1}-${batchStart + batchStubs.length}/${stubs.length} concurrently...`
      );

      const batchPOIs = await Promise.all(
        batchStubs.map((stub) => this._expandPOI(stub, area, areaContext, briefListContext, progress, ctx))
      );
      areaPOIs.push(...batchPOIs);
    }

    return areaPOIs;
  }

  /**
   * Runs detail → ASCII → tile display for one POI. Safe to run concurrently with other POIs.
   */
  private async _expandPOI(
    stub: POIStubAIResponse,
    area: AreaDataReturn,
    areaContext: string,
    briefListContext: string,
    progress: POIAreaProgress,
    ctx: POIExpansionContext
  ): Promise<POIExpansionResult> {
    const poiNumber = ++ctx.poiIndex;
    const reportProgress = (message: string): void => {
      ctx.completedShareByArea[progress.areaIndex] = progress.completed / progress.total;
      ctx.onProgress?.({
        message: `Area ${progress.areaIndex + 1}/${progress.totalAreas} (${progress.completed}/${progress.total} POIs done): ${message}`,
        // Fractional area progress: the shares of POIs already done, summed over the concurrently expanding areas
        current: ctx.completedShareByArea.reduce((sum, share) => sum + share, 0),
        total: progress.totalAreas,
      });
    };

    reportProgress(`detailing "${stub.name}" (${stub.type})`);
    this.logger.info(`[POI ${poiNumber}] Expanding "${stub.name}" (${stub.type})...`);

    // -- Detail call --
    const detailUserMessage = [
      this.getLanguageInstruction(),
      '',
      `Theme: ${ctx.data.themePrompt}`,
      `Campaign language: ${ctx.data.language}`,
      '',
      'World context:',
      ctx.worldContext,
      '',
      'Map context:',
      ctx.mapContext,
      '',
      'Parent area context:',
      areaContext,
      '',
      'All POI stubs for this area (for context, avoid overlap):',
      briefListContext,
      '',
      'Target POI stub (expand THIS one):',
      JSON.stringify({ name: stub.name, type: stub.type, description: stub.description }, null, 2),
    ].join('\n');

    const detail = await this.aiProvider.chatJSON(
      [
        { role: 'system', content: ctx.detailSystemPrompt },
        { role: 'user', content: detailUserMessage },
      ],
      { validate: (raw) => POIDetailSchema.parse(raw) }
    );

    // -- ASCII call --
    reportProgress(`drawing the map of "${detail.name}"`);
    const drawing: POIDrawingContext = {
      themePrompt: ctx.data.themePrompt,
      language: ctx.data.language,
      worldContext: ctx.worldContext,
      asciiSystemPrompt: ctx.asciiSystemPrompt,
      tileDisplaySystemPrompt: ctx.tileDisplaySystemPrompt,
    };
    const poiMap = await this._generatePOIAscii(drawing, stub.type, detail);

    // -- Tile display call --
    reportProgress(`painting tiles of "${detail.name}"`);
    const tileDisplay = await this._generatePOITileDisplay(drawing, stub.type, detail, poiMap, poiNumber);

    progress.completed++;
    reportProgress(`finished "${detail.name}"`);
    this.logger.success(`[POI ${poiNumber}] Processed "${detail.name}" in area "${area.name}"`);

    return {
      areaId: area.id,
      type: stub.type,
      name: detail.name,
      description: detail.description,
      descriptiveOverview: detail.descriptiveOverview,
      descriptiveLocation: detail.descriptiveLocation,
      map: poiMap.serialized,
      tileDisplay,
      lore: detail.lore,
    };
  }

  /**
   * Calls AI to generate a structured ASCII map (JSON) for a single POI.
   * Returns the validated { map, legend } serialised for poi.map, plus the parsed grid and legend for the tile display pass.
   */
  private async _generatePOIAscii(
    ctx: POIDrawingContext,
    type: string,
    detail: Pick<POIDetailAIResponse, 'name' | 'description' | 'descriptiveOverview'>,
    layoutPrompt?: string | null
  ): Promise<POIAsciiResult> {
    const userMessage = [
      this.getLanguageInstruction(),
      '',
      `Theme: ${ctx.themePrompt}`,
      `Campaign language: ${ctx.language}`,
      '',
      'World context:',
      ctx.worldContext,
      '',
      `Name: ${detail.name}`,
      `Type: ${type}`,
      '',
      'Description:',
      detail.description,
      '',
      'Descriptive Overview:',
      detail.descriptiveOverview,
      ...(layoutPrompt ? ['', 'Layout instructions:', layoutPrompt] : []),
    ].join('\n');

    const parsed = await this.aiProvider.chatJSON(
      [
        { role: 'system', content: ctx.asciiSystemPrompt },
        { role: 'user', content: userMessage },
      ],
      { validate: (raw) => POIAsciiSchema.parse(raw) }
    );

    // Normalise rows: split plain-string rows into char arrays, then take
    // only the first character of every cell (guards against multi-char output).
    const normalizedMap: string[][] = parsed.map.map((row) => {
      const chars: string[] = typeof row === 'string' ? row.split('') : row;
      return chars.map((cell) => (cell.length > 0 ? cell[0] : ' '));
    });

    // Pad short rows with the edge tile of their row so the grid stays rectangular
    const mapWidth = Math.max(...normalizedMap.map((row) => row.length));
    for (const row of normalizedMap) {
      const padTile = row[row.length - 1] ?? ' ';
      while (row.length < mapWidth) row.push(padTile);
    }

    // Normalise legend symbols the same way.
    const normalizedLegend = parsed.legend.map((entry) => ({
      ...entry,
      symbol: entry.symbol.length > 0 ? entry.symbol[0] : '?',
    }));

    return {
      serialized: JSON.stringify({ map: normalizedMap, legend: normalizedLegend }),
      map: normalizedMap,
      legend: normalizedLegend,
    };
  }

  /**
   * Calls AI to describe how each map symbol is drawn (kind, colour, texture, object SVG, glow).
   * A failed call never loses the map: the display is then built from defaults, without object SVGs.
   */
  private async _generatePOITileDisplay(
    ctx: POIDrawingContext,
    type: string,
    detail: Pick<POIDetailAIResponse, 'name' | 'description'>,
    poiMap: POIAsciiResult,
    poiNumber: number
  ): Promise<PoiTileDisplay> {
    const userMessage = [
      `Theme: ${ctx.themePrompt}`,
      '',
      'World context:',
      ctx.worldContext,
      '',
      `Name: ${detail.name}`,
      `Type: ${type}`,
      '',
      'Description:',
      detail.description,
      '',
      'Map:',
      JSON.stringify(poiMap.map.map((row) => row.join('')), null, 2),
      '',
      'Legend:',
      JSON.stringify(poiMap.legend, null, 2),
    ].join('\n');

    try {
      const tileDisplay = await this.aiProvider.chatJSON(
        [
          { role: 'system', content: ctx.tileDisplaySystemPrompt },
          { role: 'user', content: userMessage },
        ],
        { validate: (raw) => POITileDisplayAISchema.parse(raw) }
      );

      return this._buildPOITileDisplay(poiMap.map, tileDisplay.tiles);
    } catch (error) {
      this.logger.warn(`[POI ${poiNumber}] Tile display generation failed for "${detail.name}", using defaults: ${error}`);
      return this._buildPOITileDisplay(poiMap.map, []);
    }
  }

  /**
   * Builds a display entry for every symbol used in the map.
   * Invalid AI values fall back to safe defaults, and SVGs that fail sanitising are dropped.
   */
  private _buildPOITileDisplay(map: string[][], tiles: POITileDisplayItemAI[]): PoiTileDisplay {
    // Same single-character rule as the map cells
    const aiTileBySymbol = new Map(tiles.map((entry) => [entry.symbol[0], entry]));
    const symbolCounts = new Map<string, number>();
    for (const symbol of map.flat()) {
      symbolCounts.set(symbol, (symbolCounts.get(symbol) ?? 0) + 1);
    }

    const tileDisplay: PoiTileDisplay = {};
    for (const symbol of symbolCounts.keys()) {
      tileDisplay[symbol] = this._buildPOITileDisplayEntry(symbol, aiTileBySymbol.get(symbol));
    }

    // Objects stand on ground: the AI's choice when it is ground, otherwise the most common ground tile
    const groundSymbols = [...symbolCounts.entries()]
      .filter(([symbol]) => this._isGroundTile(tileDisplay[symbol]))
      .sort((a, b) => b[1] - a[1])
      .map(([symbol]) => symbol);

    for (const [symbol, entry] of Object.entries(tileDisplay)) {
      if (entry.kind !== PoiTileKindEnum.OBJECT && entry.kind !== PoiTileKindEnum.DOOR) continue;

      const requestedUnder = aiTileBySymbol.get(symbol)?.under;
      const isValidUnder = !!requestedUnder && this._isGroundTile(tileDisplay[requestedUnder]);
      entry.under = isValidUnder ? requestedUnder : (groundSymbols[0] ?? null);
    }

    return tileDisplay;
  }

  private _buildPOITileDisplayEntry(symbol: string, aiTile: POITileDisplayItemAI | undefined): PoiTileDisplayEntry {
    const kind = isEnumValue(Object.values(PoiTileKindEnum), aiTile?.kind)
      ? aiTile.kind
      : (FALLBACK_TILE_KINDS[symbol] ?? PoiTileKindEnum.OBJECT);
    const isPlacedOnGround = kind === PoiTileKindEnum.OBJECT || kind === PoiTileKindEnum.DOOR;

    return {
      kind,
      color: aiTile?.color && HEX_COLOR_PATTERN.test(aiTile.color) ? aiTile.color : DEFAULT_TILE_COLORS[kind],
      pattern: this._resolveTilePattern(kind, aiTile?.pattern),
      under: null,
      svg: isPlacedOnGround && aiTile?.svg ? sanitizeTileSvg(aiTile.svg) : null,
      light: this._resolveTileLight(aiTile?.light),
    };
  }

  private _resolveTilePattern(
    kind: PoiTileKindEnum,
    pattern: string | null | undefined
  ): PoiFloorPatternEnum | PoiWallPatternEnum | null {
    if (kind === PoiTileKindEnum.FLOOR) {
      return isEnumValue(Object.values(PoiFloorPatternEnum), pattern) ? pattern : PoiFloorPatternEnum.PLAIN;
    }

    if (kind === PoiTileKindEnum.WALL) {
      return isEnumValue(Object.values(PoiWallPatternEnum), pattern) ? pattern : PoiWallPatternEnum.STONE;
    }

    return null;
  }

  private _resolveTileLight(light: PoiTileLight | null | undefined): PoiTileLight | null {
    if (!light || !HEX_COLOR_PATTERN.test(light.color) || !Number.isFinite(light.radius)) return null;

    return {
      color: light.color,
      radius: Math.min(MAX_TILE_LIGHT_RADIUS, Math.max(MIN_TILE_LIGHT_RADIUS, light.radius)),
    };
  }

  private _isGroundTile(entry: PoiTileDisplayEntry | undefined): boolean {
    return entry?.kind === PoiTileKindEnum.FLOOR || entry?.kind === PoiTileKindEnum.VEGETATION;
  }

  async getWorldsByCampaignIds(campaignIds: number[]): Promise<WorldDataReturn[]> {
    if (campaignIds.length === 0) {
      return [];
    }

    const worlds = await this.worldRepository.findAllByCampaignIds(campaignIds);

    return worlds.map((world) => ({
      id: world.id,
      campaignId: world.campaign_id,
      name: world.name,
      description: world.description,
      currencyName: world.currency_name,
      createdAt: world.created_at,
    }));
  }

  async getAreasByCampaignId(campaignId: number): Promise<AreaWithDetailsReturn[]> {
    const world = await this.worldRepository.findOneByCampaignId(campaignId);

    if (!world) {
      return [];
    }

    const map = await this.mapRepository.findOneByWorldId(world.id);

    if (!map) {
      return [];
    }

    const areas = await this.areaRepository.findAllByMapIdWithPois(map.id);

    const areaIds = areas.map((area) => area.id);

    const lores = areaIds.length > 0
      ? await this.loreRepository.findAllByCampaignIdAndSource(campaignId, 'area', areaIds)
      : [];

    const poiIds = areas.flatMap((area) => (area.pois ?? []).map((poi) => poi.id));
    const poiLores = poiIds.length > 0
      ? await this.loreRepository.findAllByCampaignIdAndSource(campaignId, 'poi', poiIds)
      : [];

    const loreMap = new globalThis.Map(lores.map((lore) => [lore.source_id, this.loreToReturn(lore)]));
    const poiLoreMap = new globalThis.Map(poiLores.map((lore) => [lore.source_id, this.loreToReturn(lore)]));

    return areas.map((area) => {
      const baseArea = this.areaToReturn(area);
      const areaPois = (area.pois ?? []).map((poi) => ({
        ...this.poiToReturn(poi),
        lore: poiLoreMap.get(poi.id) ?? null,
      }));
      const areaLore = loreMap.get(area.id) ?? null;

      return {
        ...baseArea,
        pois: areaPois,
        lore: areaLore,
      };
    });
  }

  private loreToReturn(lore: Lore): LoreDataReturn {
    return {
      id: lore.id,
      campaignId: lore.campaign_id,
      sourceId: lore.source_id,
      sourceType: lore.source_type,
      title: lore.title,
      content: lore.content,
      createdAt: lore.created_at,
    };
  }

  private areaToReturn(area: Area): AreaDataReturn {
    return {
      id: area.id,
      mapId: area.map_id,
      parentAreaId: area.parent_area_id,
      depth: area.depth,
      path: area.path,
      levelType: area.level_type,
      name: area.name,
      description: area.description,
      descriptiveOverview: area.descriptive_overview,
      descriptiveLocation: area.descriptive_location,
      factions: area.factions,
      createdAt: area.created_at,
    };
  }

  private poiToReturn(poi: POI): POIDataReturn {
    return {
      id: poi.id,
      areaId: poi.area_id,
      name: poi.name,
      type: poi.type,
      description: poi.description,
      descriptiveOverview: poi.descriptive_overview,
      descriptiveLocation: poi.descriptive_location,
      map: poi.map,
      tileDisplay: poi.tile_display,
      createdAt: poi.created_at,
    };
  }

  async linkNpcToPOI(npcId: number, poiId: number, position?: string | null, transaction?: Transaction): Promise<void> {
    await this.poiNpcRepository.create(
      {
        npc_id: npcId,
        poi_id: poiId,
        position: position ?? null,
      },
      transaction
    );
  }

  async linkNpcsToPOIs(links: { npcId: number; poiId: number; position?: string | null }[], transaction?: Transaction): Promise<void> {
    if (links.length === 0) return;
    await this.poiNpcRepository.bulkCreate(
      links.map((link) => ({
        npc_id: link.npcId,
        poi_id: link.poiId,
        position: link.position ?? null,
      })),
      transaction
    );
  }

  async getLore(campaignId: number): Promise<LoreDataReturn[]> {
    const lore = await this.loreRepository.findAllByCampaignId(campaignId);

    return lore.map((entry) => this.loreToReturn(entry));
  }

  async createLore(record: CreateLoreRecord, transaction?: Transaction): Promise<void> {
    await this.loreRepository.create(record, transaction);
  }

  async chartWorldMap(
    input: ChartWorldMapInput,
    transaction?: Transaction
  ): Promise<{ areas: number; pois: number } | null> {
    const areas = await this.areaRepository.findAllByMapIdWithPois(input.mapId);
    if (areas.length === 0) return null;

    const pois = areas.flatMap((area) => area.pois ?? []);
    const userMessage = [
      'Map overview:',
      input.mapOverview ?? 'None',
      '',
      'Areas:',
      JSON.stringify(
        areas.map((area) => ({
          id: area.id,
          parentId: area.parent_area_id,
          depth: area.depth,
          levelType: area.level_type,
          name: area.name,
          description: (area.description ?? '').slice(0, 300),
          descriptiveLocation: area.descriptive_location,
        })),
        null,
        2
      ),
      '',
      'POIs:',
      JSON.stringify(
        pois.map((poi) => ({ id: poi.id, areaId: poi.area_id, name: poi.name, descriptiveLocation: poi.descriptive_location })),
        null,
        2
      ),
    ].join('\n');

    const proposal = await this.aiProvider.chatJSON(
      [
        { role: 'system', content: loadPrompt('CHART_WORLD_MAP.md') },
        { role: 'user', content: userMessage },
      ],
      { validate: (raw) => ChartAISchema.parse(raw) }
    );

    const chart = settleChart(
      areas.map((area) => ({ id: area.id, parentId: area.parent_area_id, depth: area.depth })),
      pois.map((poi) => ({ id: poi.id, areaId: poi.area_id })),
      proposal
    );

    await this.mapRepository.updateWidthKm(input.mapId, chart.widthKm, transaction);
    for (const [areaId, position] of chart.areas) {
      await this.areaRepository.updatePosition(areaId, position, transaction);
    }
    for (const [poiId, position] of chart.pois) {
      await this.poiRepository.updatePosition(poiId, position, transaction);
    }

    this.logger.success(`Charted the world map: ${chart.areas.size} areas, ${chart.pois.size} POIs, ${chart.widthKm} km wide`);
    return { areas: chart.areas.size, pois: chart.pois.size };
  }

  async placeOnWorldMap(mapId: number, kind: WorldPlaceKindEnum, id: number): Promise<void> {
    const map = await this.mapRepository.findOneById(mapId);
    if (!map?.width_km) return;

    const areas = await this.areaRepository.findAllByMapIdWithPois(mapId);
    const positionOf = (area: Area): AreaPosition | null =>
      area.world_x !== null && area.world_y !== null && area.world_radius !== null
        ? { x: area.world_x, y: area.world_y, radius: area.world_radius }
        : null;

    const newArea = kind === WorldPlaceKindEnum.AREA ? areas.find((area) => area.id === id) : undefined;
    const newPoi =
      kind === WorldPlaceKindEnum.POI ? areas.flatMap((area) => area.pois ?? []).find((poi) => poi.id === id) : undefined;
    const placed = newArea ?? newPoi;
    if (!placed) return;

    const parentId = newArea ? newArea.parent_area_id : newPoi?.area_id;
    const parentArea = areas.find((area) => area.id === parentId);
    const parent = parentArea ? positionOf(parentArea) : null;
    // A new top-level area, or a parent without a position: nothing to anchor it to
    if (!parentArea || !parent) return;

    const siblingAreas = areas.filter((area) => area.parent_area_id === parentArea.id && area.id !== id);
    const siblingPois = (parentArea.pois ?? []).filter((poi) => poi.id !== id);

    let proposal: { x?: number; y?: number; radius?: number } | undefined;
    try {
      const raw = await this.aiProvider.chatJSON(
        [
          { role: 'system', content: loadPrompt('PLACE_ON_WORLD_MAP.md') },
          {
            role: 'user',
            content: JSON.stringify(
              {
                widthKm: map.width_km,
                newPlace: { kind, name: placed.name, descriptiveLocation: placed.descriptive_location },
                parent: { name: parentArea.name, ...parent },
                areasInParent: siblingAreas.flatMap((area) => {
                  const position = positionOf(area);
                  return position ? [{ name: area.name, ...position }] : [];
                }),
                poisInParent: siblingPois.flatMap((poi) =>
                  poi.world_x !== null && poi.world_y !== null ? [{ name: poi.name, x: poi.world_x, y: poi.world_y }] : []
                ),
              },
              null,
              2
            ),
          },
        ],
        { validate: (value) => PlacementAISchema.parse(value) }
      );
      proposal = { x: raw.x, y: raw.y, radius: raw.radius ?? undefined };
    } catch (error) {
      this.logger.warn(`Could not place ${kind} ${id} on the world map; placing it by its parent: ${error}`);
    }

    if (newArea) {
      const siblingCount = siblingAreas.length + 1;
      await this.areaRepository.updatePosition(id, settleArea(proposal, parent, siblingCount - 1, siblingCount));
      return;
    }

    const siblingCount = siblingPois.length + 1;
    const point: Point2D = settlePoi(proposal, parent, siblingCount - 1, siblingCount);
    await this.poiRepository.updatePosition(id, point);
  }

  async getChart(campaignId: number): Promise<WorldChartReturn | null> {
    const world = await this.worldRepository.findOneByCampaignId(campaignId);
    const map = world ? await this.mapRepository.findOneByWorldId(world.id) : null;
    if (!map?.width_km) return null;

    const areas = await this.areaRepository.findAllByMapIdWithPois(map.id);

    return {
      widthKm: map.width_km,
      areas: areas.flatMap((area) =>
        area.world_x !== null && area.world_y !== null && area.world_radius !== null
          ? [
              {
                id: area.id,
                parentId: area.parent_area_id,
                depth: area.depth,
                name: area.name,
                x: area.world_x,
                y: area.world_y,
                radius: area.world_radius,
              },
            ]
          : []
      ),
      pois: areas.flatMap((area) =>
        (area.pois ?? []).flatMap((poi) =>
          poi.world_x !== null && poi.world_y !== null
            ? [{ id: poi.id, areaId: area.id, name: poi.name, x: poi.world_x, y: poi.world_y }]
            : []
        )
      ),
    };
  }

  async drawPOIMap(input: DrawPOIMapInput): Promise<{ map: string; tileDisplay: PoiTileDisplay }> {
    const drawing: POIDrawingContext = {
      themePrompt: input.themePrompt,
      language: input.language,
      worldContext: JSON.stringify(input.world, null, 2),
      asciiSystemPrompt: this.getPOIAsciiPrompt(),
      tileDisplaySystemPrompt: this.getPOITileDisplayPrompt(),
    };
    const detail = { name: input.name, description: input.description, descriptiveOverview: input.descriptiveOverview };

    this.logger.info(`Drawing the map of a new place "${input.name}" (${input.type})...`);
    input.onProgress?.(MapDrawStepEnum.LAYOUT);
    const poiMap = await this._generatePOIAscii(drawing, input.type, detail, input.layoutPrompt);
    input.onProgress?.(MapDrawStepEnum.TILES);
    // A failed tile display falls back to defaults inside; the map itself is never lost
    const tileDisplay = await this._generatePOITileDisplay(drawing, input.type, detail, poiMap, 0);

    return { map: poiMap.serialized, tileDisplay };
  }

  async getWorldByCampaignId(campaignId: number): Promise<WorldDataReturn | null> {
    const world = await this.worldRepository.findOneByCampaignId(campaignId);
    if (!world) return null;
    return {
      id: world.id,
      campaignId: world.campaign_id,
      name: world.name,
      description: world.description,
      currencyName: world.currency_name,
      createdAt: world.created_at,
    };
  }

  async getMapByWorldId(worldId: number): Promise<MapDataReturn | null> {
    const map = await this.mapRepository.findOneByWorldId(worldId);
    if (!map) return null;
    return {
      id: map.id,
      worldId: map.world_id,
      descriptiveOverview: map.descriptive_overview,
      widthKm: map.width_km,
      createdAt: map.created_at,
    };
  }

  async getAreasByMapId(mapId: number): Promise<AreaDataReturn[]> {
    const areas = await this.areaRepository.findAllByMapId(mapId);
    return areas.map((a) => this.areaToReturn(a));
  }

  async countAreasAndPOIsByCampaignId(campaignId: number): Promise<{ areas: number; pois: number }> {
    const world = await this.worldRepository.findOneIdByCampaignId(campaignId);
    if (!world) return { areas: 0, pois: 0 };

    const map = await this.mapRepository.findOneIdByWorldId(world.id);
    if (!map) return { areas: 0, pois: 0 };

    const areas = await this.areaRepository.findAllIdsByMapId(map.id);
    if (areas.length === 0) return { areas: 0, pois: 0 };

    const pois = await this.poiRepository.countByAreaIds(areas.map((area) => area.id));
    return { areas: areas.length, pois };
  }

  async getPOIsByAreaIds(areaIds: number[]): Promise<POIDataReturn[]> {
    if (areaIds.length === 0) return [];
    const pois = await this.poiRepository.findAllByAreaIds(areaIds);
    return pois.map((p) => this.poiToReturn(p));
  }

  async updateWorld(worldId: number, data: CreateWorldDTO, transaction?: Transaction): Promise<void> {
    await this.worldRepository.updateById(
      worldId,
      { name: data.name, description: data.description ?? null, currency_name: data.currencyName ?? 'Gold' },
      transaction
    );
  }

  async updateMapOverview(mapId: number, descriptiveOverview: string | null, transaction?: Transaction): Promise<void> {
    await this.mapRepository.updateById(mapId, { descriptive_overview: descriptiveOverview }, transaction);
  }

  async updateArea(areaId: number, record: Partial<CreateAreaRecord>, transaction?: Transaction): Promise<void> {
    await this.areaRepository.updateById(areaId, record, transaction);
  }

  async updatePOI(poiId: number, record: Partial<CreatePOIRecord>, transaction?: Transaction): Promise<void> {
    await this.poiRepository.updateById(poiId, record, transaction);
  }

  async deleteAreas(areaIds: number[], transaction?: Transaction): Promise<void> {
    await this.areaRepository.deleteByIds(areaIds, transaction);
  }

  async deletePOIs(poiIds: number[], transaction?: Transaction): Promise<void> {
    await this.poiRepository.deleteByIds(poiIds, transaction);
  }

  async getPOIInMap(poiId: number, mapId: number): Promise<POIDataReturn> {
    const poi = await this.poiRepository.findOneByIdAndMapId(poiId, mapId);
    if (!poi) {
      throw new DataNotFound('POI not found');
    }

    return this.poiToReturn(poi);
  }

  async saveLore(
    campaignId: number,
    sourceType: LoreSourceTypeEnum,
    sourceId: number,
    lore: { title: string; content: string } | null,
    transaction?: Transaction
  ): Promise<void> {
    await this.loreRepository.deleteBySources(campaignId, sourceType, [sourceId], transaction);
    if (!lore) return;

    await this.loreRepository.create(
      { campaign_id: campaignId, source_id: sourceId, source_type: sourceType, ...lore },
      transaction
    );
  }

  async deleteLore(
    campaignId: number,
    sourceType: LoreSourceTypeEnum,
    sourceIds: number[],
    transaction?: Transaction
  ): Promise<void> {
    if (sourceIds.length === 0) return;
    await this.loreRepository.deleteBySources(campaignId, sourceType, sourceIds, transaction);
  }

  async getNpcPlacements(poiId: number): Promise<{ linkId: number; npcId: number; position: string | null }[]> {
    const links = await this.poiNpcRepository.findAllByPoiIdWithNpc(poiId);

    return links.map((link) => ({ linkId: link.id, npcId: link.npc_id, position: link.position }));
  }

  async updateNpcPlacement(linkId: number, position: string, transaction?: Transaction): Promise<void> {
    await this.poiNpcRepository.updatePosition(linkId, position, transaction);
  }

  async removeNpcPlacement(npcId: number, transaction?: Transaction): Promise<void> {
    await this.poiNpcRepository.deleteByNpcId(npcId, transaction);
  }

  async applyChart(mapId: number, chart: WorldChartReturn, transaction?: Transaction): Promise<void> {
    await this.mapRepository.updateWidthKm(mapId, chart.widthKm, transaction);
    for (const area of chart.areas) {
      await this.areaRepository.updatePosition(area.id, area, transaction);
    }
    for (const poi of chart.pois) {
      await this.poiRepository.updatePosition(poi.id, poi, transaction);
    }
  }
}
