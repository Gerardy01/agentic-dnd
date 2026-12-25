import { Transaction } from 'sequelize';

// models
import type { BlueprintArea, BlueprintAreaFaction, BlueprintFaction, BlueprintPoi } from '@/models';

// repositories
import { IBlueprintRowRepository } from '@/repositories/blueprintRow.repository';
import { IBlueprintChildRepository } from '@/repositories/blueprintChild.repository';
import { IBlueprintPoiRepository } from '@/repositories/blueprintPoi.repository';

// interfaces
import { LoreDataReturn, WorldChartReturn } from '@/interfaces/IWorld';
import {
  AreaDTO,
  BlueprintAreaFactionRecord,
  BlueprintAreaRecord,
  BlueprintAreaReturn,
  BlueprintPoiReturn,
  PoiDTO,
  UpdateBlueprintPoiRecord,
} from '@/interfaces/IWorkshop';

// utils
import { LoreSourceTypeEnum } from '@/utils/enums';
import { DataNotFound } from '@/utils/exceptions';
import { SettledChart } from '@/utils/worldChart';

/** Where an area sits in the tree */
export type AreaPlacement = { depth: number; path: string };

/** The areas and places of a blueprint */
export interface IBlueprintPlaceService {
  /** Shallowest first, so a parent comes before its children */
  getAreas(blueprintId: number): Promise<BlueprintAreaReturn[]>;
  createArea(blueprintId: number, data: AreaDTO, placement: AreaPlacement, transaction?: Transaction): Promise<number>;
  /** Run it in a transaction */
  replaceArea(areaId: number, data: AreaDTO, placement: AreaPlacement, transaction?: Transaction): Promise<void>;
  moveArea(areaId: number, placement: AreaPlacement, transaction?: Transaction): Promise<void>;
  /** Takes its sub-areas and places with it */
  deleteArea(areaId: number): Promise<void>;
  /** @throws DataNotFound */
  getPoi(poiId: number, blueprintId: number): Promise<BlueprintPoiReturn>;
  createPoi(data: PoiDTO, transaction?: Transaction): Promise<number>;
  replacePoi(poiId: number, data: PoiDTO, transaction?: Transaction): Promise<void>;
  savePoiMap(poiId: number, drawn: Required<Pick<UpdateBlueprintPoiRecord, 'map' | 'tile_display'>>, transaction?: Transaction): Promise<void>;
  deletePoi(poiId: number): Promise<void>;
  /** The positions of everything that is on the drawn world map */
  getChart(blueprintId: number, widthKm: number): Promise<WorldChartReturn>;
  savePositions(chart: SettledChart, transaction?: Transaction): Promise<void>;
}

type BlueprintAreaRow = BlueprintArea & {
  pois?: BlueprintPoi[];
  factionLinks?: (BlueprintAreaFaction & { faction: BlueprintFaction })[];
};

export class BlueprintPlaceService implements IBlueprintPlaceService {
  constructor(
    private areaRepository: IBlueprintRowRepository<BlueprintArea, BlueprintAreaRecord>,
    private areaFactionRepository: IBlueprintChildRepository<BlueprintAreaFaction, BlueprintAreaFactionRecord>,
    private poiRepository: IBlueprintPoiRepository
  ) {}

  async getAreas(blueprintId: number): Promise<BlueprintAreaReturn[]> {
    const rows: BlueprintAreaRow[] = await this.areaRepository.findAllByBlueprintId(blueprintId);

    return rows.map((row) => ({
      id: row.id,
      // A blueprint has no map row of its own
      mapId: blueprintId,
      parentAreaId: row.parent_area_id,
      depth: row.depth,
      path: row.path,
      levelType: row.level_type,
      name: row.name,
      description: row.description,
      descriptiveOverview: row.descriptive_overview,
      descriptiveLocation: row.descriptive_location,
      factions: (row.factionLinks ?? []).map((link) => ({ id: link.faction_id, name: link.faction.name })),
      createdAt: row.createdAt,
      lore: this.toLore(row, blueprintId, LoreSourceTypeEnum.AREA),
      pois: (row.pois ?? []).map((poi) => this.toPoiReturn(poi, blueprintId)),
    }));
  }

  async createArea(
    blueprintId: number,
    data: AreaDTO,
    placement: AreaPlacement,
    transaction?: Transaction
  ): Promise<number> {
    const row = await this.areaRepository.create(blueprintId, this.toAreaRecord(data, placement), transaction);
    await this.linkFactions(row.id, data.factionIds, transaction);

    return row.id;
  }

  async replaceArea(
    areaId: number,
    data: AreaDTO,
    placement: AreaPlacement,
    transaction?: Transaction
  ): Promise<void> {
    await this.areaRepository.updateById(areaId, this.toAreaRecord(data, placement), transaction);
    await this.areaFactionRepository.deleteByOwnerId(areaId, transaction);
    await this.linkFactions(areaId, data.factionIds, transaction);
  }

  async moveArea(areaId: number, placement: AreaPlacement, transaction?: Transaction): Promise<void> {
    await this.areaRepository.updateById(areaId, placement, transaction);
  }

  async deleteArea(areaId: number): Promise<void> {
    await this.areaRepository.deleteById(areaId);
  }

  async getPoi(poiId: number, blueprintId: number): Promise<BlueprintPoiReturn> {
    const poi = await this.poiRepository.findOneById(poiId, blueprintId);
    if (!poi) {
      throw new DataNotFound('POI not found');
    }

    return this.toPoiReturn(poi, blueprintId);
  }

  async createPoi(data: PoiDTO, transaction?: Transaction): Promise<number> {
    const row = await this.poiRepository.create(this.toPoiRecord(data), transaction);

    return row.id;
  }

  async replacePoi(poiId: number, data: PoiDTO, transaction?: Transaction): Promise<void> {
    await this.poiRepository.updateById(poiId, this.toPoiRecord(data), transaction);
  }

  async savePoiMap(
    poiId: number,
    drawn: Required<Pick<UpdateBlueprintPoiRecord, 'map' | 'tile_display'>>,
    transaction?: Transaction
  ): Promise<void> {
    await this.poiRepository.updateById(poiId, drawn, transaction);
  }

  async deletePoi(poiId: number): Promise<void> {
    await this.poiRepository.deleteById(poiId);
  }

  async getChart(blueprintId: number, widthKm: number): Promise<WorldChartReturn> {
    const areas: BlueprintAreaRow[] = await this.areaRepository.findAllByBlueprintId(blueprintId);

    return {
      widthKm,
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

  async savePositions(chart: SettledChart, transaction?: Transaction): Promise<void> {
    for (const [areaId, { x, y, radius }] of chart.areas) {
      await this.areaRepository.updateById(areaId, { world_x: x, world_y: y, world_radius: radius }, transaction);
    }
    for (const [poiId, { x, y }] of chart.pois) {
      await this.poiRepository.updateById(poiId, { world_x: x, world_y: y }, transaction);
    }
  }

  private async linkFactions(areaId: number, factionIds: number[], transaction?: Transaction): Promise<void> {
    await this.areaFactionRepository.bulkCreate(
      factionIds.map((factionId) => ({ area_id: areaId, faction_id: factionId })),
      transaction
    );
  }

  private toAreaRecord(data: AreaDTO, placement: AreaPlacement): BlueprintAreaRecord {
    return {
      ...placement,
      parent_area_id: data.parentAreaId,
      level_type: data.levelType,
      name: data.name,
      description: data.description,
      descriptive_overview: data.descriptiveOverview,
      descriptive_location: data.descriptiveLocation,
      lore_title: data.lore?.title ?? null,
      lore_content: data.lore?.content ?? null,
    };
  }

  /** The tilemap is not part of the form, so it is never written from here */
  private toPoiRecord(data: PoiDTO): UpdateBlueprintPoiRecord & { area_id: number; name: string; type: string } {
    return {
      area_id: data.areaId,
      name: data.name,
      type: data.type,
      description: data.description,
      descriptive_overview: data.descriptiveOverview,
      descriptive_location: data.descriptiveLocation,
      lore_title: data.lore?.title ?? null,
      lore_content: data.lore?.content ?? null,
    };
  }

  private toPoiReturn(poi: BlueprintPoi, blueprintId: number): BlueprintPoiReturn {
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
      createdAt: poi.createdAt,
      lore: this.toLore(poi, blueprintId, LoreSourceTypeEnum.POI),
    };
  }

  /** Lore is two columns of the area or POI, answered in the shape of a lore entry */
  private toLore(
    place: BlueprintArea | BlueprintPoi,
    blueprintId: number,
    sourceType: LoreSourceTypeEnum
  ): LoreDataReturn | null {
    if (!place.lore_title) return null;

    return {
      id: place.id,
      campaignId: blueprintId,
      sourceId: place.id,
      sourceType,
      title: place.lore_title,
      content: place.lore_content,
      createdAt: place.createdAt,
    };
  }
}
