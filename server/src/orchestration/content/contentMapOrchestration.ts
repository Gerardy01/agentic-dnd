import { Response } from 'express';

// config
import sequelize from '@/config/database';

// orchestration
import type { ContentEntryServices, IContentGuard } from '@/orchestration/content/contentOrchestration';

// services
import { IContentWorldService } from '@/services/blueprint.service';
import { IContentPlaceService } from '@/services/blueprintPlace.service';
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

export interface IContentMapOrchestration {
  drawPoiMap(
    ownerId: number,
    accountId: string,
    poiId: number,
    layoutPrompt: string | null
  ): Promise<{ processId: string }>;
  streamProgress(processId: string, accountId: string, res: Response): boolean;
  getChart(ownerId: number, accountId: string): Promise<WorldChartReturn | null>;
  drawChart(ownerId: number, accountId: string): Promise<WorldChartReturn>;
}

type DrawingJob = {
  processId: string;
  owner: BlueprintDataReturn;
  accountId: string;
  world: BlueprintWorldReturn;
  poi: BlueprintPoiReturn;
  layoutPrompt: string | null;
};

const DRAW_STEPS = [MapDrawStepEnum.LAYOUT, MapDrawStepEnum.TILES];

export class ContentMapOrchestration implements IContentMapOrchestration {
  private logger = new LoggerService('ContentMapOrchestration');

  constructor(
    private guard: IContentGuard,
    private ownWorldService: IContentWorldService,
    private placeService: IContentPlaceService,
    private entries: ContentEntryServices,
    private worldService: IWorldService,
    private campaignService: ICampaignService,
    private mapDrawTrackerService: IMapDrawTrackerService
  ) {}

  /**
   * Starts drawing a POI's tilemap in the background. The map is saved before the client is told, so closing
   * the tab loses nothing, and a failed drawing leaves the old map in place.
   */
  async drawPoiMap(
    ownerId: number,
    accountId: string,
    poiId: number,
    layoutPrompt: string | null
  ): Promise<{ processId: string }> {
    const owner = await this.guard.get(ownerId, accountId);
    const world = await this.requireWorld(ownerId);
    const poi = await this.placeService.getPoi(poiId, ownerId);
    if (!poi.description) throw new NotValid('Describe the place before drawing it');

    if (!this.mapDrawTrackerService.start(poiId)) throw new Conflict('This map is already being drawn');

    const processId = this.campaignService.generateProcessId();
    sseManager.initChannel(processId, accountId);
    void this.runDrawing({ processId, owner, accountId, world, poi, layoutPrompt });

    return { processId };
  }

  streamProgress(processId: string, accountId: string, res: Response): boolean {
    return sseManager.connect(processId, accountId, res);
  }

  async getChart(ownerId: number, accountId: string): Promise<WorldChartReturn | null> {
    await this.guard.get(ownerId, accountId);

    const widthKm = await this.ownWorldService.getChartWidth(ownerId);

    return widthKm === null ? null : await this.placeService.getChart(ownerId, widthKm);
  }

  async drawChart(ownerId: number, accountId: string): Promise<WorldChartReturn> {
    await this.guard.get(ownerId, accountId);
    const world = await this.requireWorld(ownerId);
    const areas = await this.placeService.getAreas(ownerId);
    if (areas.length === 0) throw new NotValid('Add an area first');

    const chart = await this.proposeChart(ownerId, world.descriptiveOverview, areas);
    // Drawing takes a while: the adventure may have started meanwhile
    await this.guard.get(ownerId, accountId);
    await sequelize.transaction(async (transaction) => {
      await this.placeService.savePositions(chart, transaction);
      await this.ownWorldService.setChartWidth(ownerId, chart.widthKm, transaction);
    });

    return await this.placeService.getChart(ownerId, chart.widthKm);
  }

  private async proposeChart(
    ownerId: number,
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
      this.logger.error(`Could not chart the world map of ${ownerId}`, error);
      throw new UpstreamFailure('Could not draw the world map. Try again.');
    }
  }

  private async requireWorld(ownerId: number): Promise<BlueprintWorldReturn> {
    const world = await this.ownWorldService.getWorld(ownerId);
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

  private async drawAndSave({ processId, owner, accountId, world, poi, layoutPrompt }: DrawingJob): Promise<DrawnMapReturn> {
    const description = poi.description as string;
    const drawn = await this.worldService.drawPOIMap({
      themePrompt: owner.themePrompt ?? '',
      language: owner.language,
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

    // Drawing takes a while: the adventure may have started, or the place been deleted, meanwhile
    await this.guard.get(owner.id, accountId);
    await this.placeService.getPoi(poi.id, owner.id);
    const placements = (await this.entries.npcs.list(owner.id)).flatMap((npc) =>
      npc.location?.poiId === poi.id ? [{ npcId: npc.id, position: npc.location.position }] : []
    );
    const moves = this.planMoves(tileMap, placements);

    await sequelize.transaction(async (transaction) => {
      await this.placeService.savePoiMap(poi.id, { map: drawn.map, tile_display: drawn.tileDisplay }, transaction);
      for (const move of moves) {
        await this.entries.npcs.moveTo(move.npcId, move.position, transaction);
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
