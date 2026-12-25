import { Response } from 'express';

// config
import sequelize from '@/config/database';

// orchestration
import type { BlueprintEntryServices, IBlueprintOrchestration } from '@/orchestration/workshop/blueprintOrchestration';

// services
import { IBlueprintService } from '@/services/blueprint.service';
import { IBlueprintPlaceService } from '@/services/blueprintPlace.service';
import { ICampaignService } from '@/services/campaignService';
import { IWorldService } from '@/services/worldService';
import { IMapDrawTrackerService } from '@/services/mapDrawTracker.service';
import { LoggerService } from '@/services/loggerService';

// interfaces
import { WorldChartReturn } from '@/interfaces/IWorld';
import { BlueprintAreaReturn, BlueprintDataReturn, BlueprintPoiReturn, BlueprintWorldReturn, DrawnMapReturn } from '@/interfaces/IWorkshop';
import { ParsedPoiMap } from '@/interfaces/IPlay';

// utils
import { sseManager } from '@/utils/sseManager';
import { MapDrawStepEnum } from '@/utils/enums';
import { Conflict, NotValid, UpstreamFailure } from '@/utils/exceptions';
import { findFreeTile, isWalkable, parsePoiMap, parsePosition, pointKey } from '@/utils/poiMap';
import { SettledChart } from '@/utils/worldChart';

export interface IBlueprintMapOrchestration {
  drawPoiMap(
    blueprintId: number,
    accountId: string,
    poiId: number,
    layoutPrompt: string | null
  ): Promise<{ processId: string }>;
  streamProgress(processId: string, accountId: string, res: Response): boolean;
  getChart(blueprintId: number, accountId: string): Promise<WorldChartReturn | null>;
  drawChart(blueprintId: number, accountId: string): Promise<WorldChartReturn>;
}

type DrawingJob = {
  processId: string;
  blueprint: BlueprintDataReturn;
  world: BlueprintWorldReturn;
  poi: BlueprintPoiReturn;
  layoutPrompt: string | null;
};

const DRAW_STEPS = [MapDrawStepEnum.LAYOUT, MapDrawStepEnum.TILES];

export class BlueprintMapOrchestration implements IBlueprintMapOrchestration {
  private logger = new LoggerService('BlueprintMapOrchestration');

  constructor(
    private blueprintOrchestration: IBlueprintOrchestration,
    private blueprintService: IBlueprintService,
    private placeService: IBlueprintPlaceService,
    private entries: BlueprintEntryServices,
    private worldService: IWorldService,
    private campaignService: ICampaignService,
    private mapDrawTrackerService: IMapDrawTrackerService
  ) {}

  /**
   * Starts drawing a POI's tilemap in the background. The map is saved before the client is told, so closing
   * the tab loses nothing, and a failed drawing leaves the old map in place.
   */
  async drawPoiMap(
    blueprintId: number,
    accountId: string,
    poiId: number,
    layoutPrompt: string | null
  ): Promise<{ processId: string }> {
    const blueprint = await this.blueprintService.get(blueprintId, accountId);
    const world = await this.requireWorld(blueprintId);
    const poi = await this.placeService.getPoi(poiId, blueprintId);
    if (!poi.description) throw new NotValid('Describe the place before drawing it');

    if (!this.mapDrawTrackerService.start(poiId)) throw new Conflict('This map is already being drawn');

    const processId = this.campaignService.generateProcessId();
    sseManager.initChannel(processId, accountId);
    void this.runDrawing({ processId, blueprint, world, poi, layoutPrompt });

    return { processId };
  }

  streamProgress(processId: string, accountId: string, res: Response): boolean {
    return sseManager.connect(processId, accountId, res);
  }

  async getChart(blueprintId: number, accountId: string): Promise<WorldChartReturn | null> {
    await this.blueprintService.get(blueprintId, accountId);

    return await this.blueprintOrchestration.getChartOf(blueprintId);
  }

  async drawChart(blueprintId: number, accountId: string): Promise<WorldChartReturn> {
    await this.blueprintService.get(blueprintId, accountId);
    const world = await this.requireWorld(blueprintId);
    const areas = await this.placeService.getAreas(blueprintId);
    if (areas.length === 0) throw new NotValid('Add an area first');

    const chart = await this.proposeChart(blueprintId, world.descriptiveOverview, areas);
    await sequelize.transaction(async (transaction) => {
      await this.placeService.savePositions(chart, transaction);
      await this.blueprintService.setChartWidth(blueprintId, chart.widthKm, transaction);
    });

    return await this.placeService.getChart(blueprintId, chart.widthKm);
  }

  private async proposeChart(
    blueprintId: number,
    mapOverview: string | null,
    areas: BlueprintAreaReturn[]
  ): Promise<SettledChart> {
    try {
      return await this.worldService.proposeWorldChart({
        mapOverview,
        areas: areas.map((area) => ({
          id: area.id,
          parentId: area.parentAreaId,
          depth: area.depth,
          levelType: area.levelType,
          name: area.name,
          description: area.description,
          descriptiveLocation: area.descriptiveLocation,
        })),
        pois: areas
          .flatMap((area) => area.pois)
          .map((poi) => ({ id: poi.id, areaId: poi.areaId, name: poi.name, descriptiveLocation: poi.descriptiveLocation })),
      });
    } catch (error) {
      this.logger.error(`Could not chart the world map of blueprint ${blueprintId}`, error);
      throw new UpstreamFailure('Could not draw the world map. Try again.');
    }
  }

  private async requireWorld(blueprintId: number): Promise<BlueprintWorldReturn> {
    const world = await this.blueprintService.getWorld(blueprintId);
    if (!world) throw new NotValid('Save the world first');

    return world;
  }

  /** Never rejects: whatever happens is reported on the process channel. */
  private async runDrawing(job: DrawingJob): Promise<void> {
    try {
      const drawn = await this.drawAndSave(job);
      this.mapDrawTrackerService.finish(job.poi.id);
      sseManager.emitComplete(job.processId, drawn, 'Map drawn');
    } catch (error) {
      this.logger.error(`Could not draw the map of POI ${job.poi.id}`, error);
      this.mapDrawTrackerService.finish(job.poi.id);
      sseManager.emitError(job.processId, 'Could not draw the map');
    }
  }

  private async drawAndSave({ processId, blueprint, world, poi, layoutPrompt }: DrawingJob): Promise<DrawnMapReturn> {
    const description = poi.description as string;
    const drawn = await this.worldService.drawPOIMap({
      themePrompt: blueprint.themePrompt ?? '',
      language: blueprint.language,
      world: { name: world.name, description: world.description, currencyName: world.currencyName },
      name: poi.name,
      type: poi.type,
      description,
      descriptiveOverview: poi.descriptiveOverview ?? description,
      layoutPrompt,
      onProgress: (step) => {
        const current = DRAW_STEPS.indexOf(step);
        sseManager.emitStep(processId, {
          step,
          current: current + 1,
          total: DRAW_STEPS.length,
          percent: Math.round((current / DRAW_STEPS.length) * 100),
        });
      },
    });

    const tileMap = parsePoiMap(drawn.map, drawn.tileDisplay);
    if (!tileMap.grid.some((row, y) => row.some((_symbol, x) => isWalkable(tileMap, { x, y })))) {
      throw new Error('The drawn map has no tile anyone could stand on');
    }

    // The place may have been deleted while it was being drawn
    await this.placeService.getPoi(poi.id, blueprint.id);
    const placements = (await this.entries.npcs.list(blueprint.id)).flatMap((npc) =>
      npc.location?.poiId === poi.id ? [{ npcId: npc.id, position: npc.location.position }] : []
    );
    const moves = this.planMoves(tileMap, placements);

    await sequelize.transaction(async (transaction) => {
      await this.placeService.savePoiMap(poi.id, { map: drawn.map, tile_display: drawn.tileDisplay }, transaction);
      for (const move of moves) {
        await this.entries.npcs.patch(move.npcId, { position: move.position }, transaction);
      }
    });
    const movedNpcIds = moves.map((move) => move.npcId);

    return { poiId: poi.id, map: drawn.map, tileDisplay: drawn.tileDisplay, movedNpcIds };
  }

  /** Where the NPCs that the new map left on a blocked tile go: the nearest free one. */
  private planMoves(
    tileMap: ParsedPoiMap,
    placements: { npcId: number; position: string | null }[]
  ): { npcId: number; position: string }[] {
    const placed = placements.flatMap((placement) => {
      const position = parsePosition(placement.position);
      return position ? [{ ...placement, point: position }] : [];
    });
    const occupied = new Set(
      placed.filter((entry) => isWalkable(tileMap, entry.point)).map((entry) => pointKey(entry.point))
    );

    return placed
      .filter((entry) => !isWalkable(tileMap, entry.point))
      .flatMap(({ npcId, point }) => {
        const free = findFreeTile(tileMap, point, occupied);
        if (!free) return [];
        occupied.add(pointKey(free));
        return [{ npcId, position: JSON.stringify(free) }];
      });
  }
}
