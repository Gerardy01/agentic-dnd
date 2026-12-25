import { Response } from 'express';

// config
import sequelize from '@/config/database';

// services
import { ICampaignService } from '@/services/campaignService';
import { IWorldService } from '@/services/worldService';
import { IMapDrawTrackerService } from '@/services/mapDrawTracker.service';
import { LoggerService } from '@/services/loggerService';

// interfaces
import { CampaignDataReturn } from '@/interfaces/ICampaign';
import { MapDataReturn, POIDataReturn, WorldChartReturn, WorldDataReturn } from '@/interfaces/IWorld';
import { DrawnMapReturn } from '@/interfaces/IWorkshop';
import { ParsedPoiMap } from '@/interfaces/IPlay';

// utils
import { sseManager } from '@/utils/sseManager';
import { MapDrawStepEnum } from '@/utils/enums';
import { Conflict, NotValid, UpstreamFailure } from '@/utils/exceptions';
import { findFreeTile, isWalkable, parsePoiMap, parsePosition, pointKey } from '@/utils/poiMap';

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
  blueprint: CampaignDataReturn;
  world: WorldDataReturn;
  mapId: number;
  poi: POIDataReturn;
  layoutPrompt: string | null;
};

const DRAW_STEPS = [MapDrawStepEnum.LAYOUT, MapDrawStepEnum.TILES];

export class BlueprintMapOrchestration implements IBlueprintMapOrchestration {
  private logger = new LoggerService('BlueprintMapOrchestration');

  constructor(
    private campaignService: ICampaignService,
    private worldService: IWorldService,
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
    const blueprint = await this.campaignService.getBlueprint(blueprintId, accountId);
    const { world, map } = await this.requireWorld(blueprintId);
    const poi = await this.worldService.getPOIInMap(poiId, map.id);
    if (!poi.description) throw new NotValid('Describe the place before drawing it');

    if (!this.mapDrawTrackerService.start(poiId)) throw new Conflict('This map is already being drawn');

    const processId = this.campaignService.generateProcessId();
    sseManager.initChannel(processId, accountId);
    void this.runDrawing({ processId, blueprint, world, mapId: map.id, poi, layoutPrompt });

    return { processId };
  }

  streamProgress(processId: string, accountId: string, res: Response): boolean {
    return sseManager.connect(processId, accountId, res);
  }

  async getChart(blueprintId: number, accountId: string): Promise<WorldChartReturn | null> {
    await this.campaignService.getBlueprint(blueprintId, accountId);

    return await this.worldService.getChart(blueprintId);
  }

  async drawChart(blueprintId: number, accountId: string): Promise<WorldChartReturn> {
    await this.campaignService.getBlueprint(blueprintId, accountId);
    const { map } = await this.requireWorld(blueprintId);
    if ((await this.worldService.getAreasByMapId(map.id)).length === 0) throw new NotValid('Add an area first');

    try {
      await sequelize.transaction((transaction) =>
        this.worldService.chartWorldMap({ mapId: map.id, mapOverview: map.descriptiveOverview }, transaction)
      );
    } catch (error) {
      this.logger.error(`Could not chart the world map of blueprint ${blueprintId}`, error);
      throw new UpstreamFailure('Could not draw the world map. Try again.');
    }

    return (await this.worldService.getChart(blueprintId)) as WorldChartReturn;
  }

  private async requireWorld(blueprintId: number): Promise<{ world: WorldDataReturn; map: MapDataReturn }> {
    const world = await this.worldService.getWorldByCampaignId(blueprintId);
    const map = world ? await this.worldService.getMapByWorldId(world.id) : null;
    if (!world || !map) throw new NotValid('Save the world first');

    return { world, map };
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

  private async drawAndSave({ processId, blueprint, world, mapId, poi, layoutPrompt }: DrawingJob): Promise<DrawnMapReturn> {
    const description = poi.description as string;
    const drawn = await this.worldService.drawPOIMap({
      themePrompt: blueprint.themePrompt ?? '',
      language: blueprint.language,
      world: { name: world.name, description: world.description, currencyName: world.currencyName },
      name: poi.name,
      type: poi.type ?? 'other',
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
    await this.worldService.getPOIInMap(poi.id, mapId);
    const movedNpcIds = await sequelize.transaction(async (transaction) => {
      await this.worldService.updatePOI(poi.id, { map: drawn.map, tile_display: drawn.tileDisplay }, transaction);

      const moves = this.planMoves(tileMap, await this.worldService.getNpcPlacements(poi.id));
      for (const move of moves) {
        await this.worldService.updateNpcPlacement(move.linkId, move.position, transaction);
      }
      return moves.map((move) => move.npcId);
    });

    return { poiId: poi.id, map: drawn.map, tileDisplay: drawn.tileDisplay, movedNpcIds };
  }

  /** Where the NPCs that the new map left on a blocked tile go: the nearest free one. */
  private planMoves(
    tileMap: ParsedPoiMap,
    placements: { linkId: number; npcId: number; position: string | null }[]
  ): { linkId: number; npcId: number; position: string }[] {
    const placed = placements.flatMap((placement) => {
      const position = parsePosition(placement.position);
      return position ? [{ ...placement, point: position }] : [];
    });
    const occupied = new Set(
      placed.filter((entry) => isWalkable(tileMap, entry.point)).map((entry) => pointKey(entry.point))
    );

    return placed
      .filter((entry) => !isWalkable(tileMap, entry.point))
      .flatMap(({ linkId, npcId, point }) => {
        const free = findFreeTile(tileMap, point, occupied);
        if (!free) return [];
        occupied.add(pointKey(free));
        return [{ linkId, npcId, position: JSON.stringify(free) }];
      });
  }
}
