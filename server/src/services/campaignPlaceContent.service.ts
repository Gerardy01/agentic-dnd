import { Transaction } from 'sequelize';

// models
import type { Area, Faction, Lore, Map as CampaignMap, POI, World } from '@/models';

// repositories
import { IContentRowRepository } from '@/repositories/contentRow.repository';
import { ILoreRepository } from '@/repositories/lore.repository';

// services
import { AreaPlacement, IContentPlaceService } from '@/services/blueprintPlace.service';
import { createdAtOf } from '@/services/contentEntry.mappers';

// interfaces
import { AreaFactionItem, LoreDataReturn, PoiTileDisplay, WorldChartReturn } from '@/interfaces/IWorld';
import {
  AreaDTO,
  BlueprintAreaReturn,
  BlueprintFactionRecord,
  BlueprintPoiReturn,
  CampaignAreaRecord,
  CampaignMapRecord,
  CampaignPoiRecord,
  CampaignWorldRecord,
  PoiDTO,
} from '@/interfaces/IWorkshop';

// utils
import { LoreSourceTypeEnum } from '@/utils/enums';
import { DataNotFound } from '@/utils/exceptions';
import { SettledChart, toWorldChart } from '@/utils/worldChart';

/** A campaign does not record what kind of place a POI is */
const UNKNOWN_POI_TYPE = 'other';

/**
 * The areas and places of a campaign. Unlike a blueprint's, their lore is in a table of its own that nothing
 * cleans up, and deleting an area does not delete its sub-areas: both are done here.
 */
export class CampaignPlaceContentService implements IContentPlaceService {
  constructor(
    private worldRepository: IContentRowRepository<World, CampaignWorldRecord>,
    private mapRepository: IContentRowRepository<CampaignMap, CampaignMapRecord>,
    private areaRepository: IContentRowRepository<Area, CampaignAreaRecord>,
    private poiRepository: IContentRowRepository<POI, CampaignPoiRecord>,
    private factionRepository: IContentRowRepository<Faction, BlueprintFactionRecord>,
    private loreRepository: ILoreRepository
  ) {}

  async getAreas(campaignId: number): Promise<BlueprintAreaReturn[]> {
    const areas = await this.findAreas(campaignId);
    const lore = await this.loreRepository.findAllByCampaignId(campaignId);

    return areas.map((area) => ({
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
      factions: (area.factions ?? []).map(({ id, name }) => ({ id, name })),
      createdAt: createdAtOf(area),
      lore: this.findLore(lore, LoreSourceTypeEnum.AREA, area.id),
      pois: (area.pois ?? []).map((poi) => this.toPoiReturn(poi, lore)),
    }));
  }

  async createArea(
    campaignId: number,
    data: AreaDTO,
    placement: AreaPlacement,
    transaction?: Transaction
  ): Promise<number> {
    const map = await this.findMap(campaignId, transaction);
    if (!map) throw new DataNotFound('World map not found');

    const record = await this.toAreaRecord(campaignId, data, placement);
    const area = await this.areaRepository.create(map.id, record, transaction);
    await this.saveLore(campaignId, LoreSourceTypeEnum.AREA, area.id, data.lore, transaction);

    return area.id;
  }

  async replaceArea(
    areaId: number,
    campaignId: number,
    data: AreaDTO,
    placement: AreaPlacement,
    transaction?: Transaction
  ): Promise<void> {
    await this.areaRepository.updateById(areaId, await this.toAreaRecord(campaignId, data, placement), transaction);
    await this.saveLore(campaignId, LoreSourceTypeEnum.AREA, areaId, data.lore, transaction);
  }

  async moveArea(areaId: number, placement: AreaPlacement, transaction?: Transaction): Promise<void> {
    await this.areaRepository.updateById(areaId, placement, transaction);
  }

  async deleteArea(areaId: number, campaignId: number, transaction?: Transaction): Promise<void> {
    const areas = await this.findAreas(campaignId, transaction);
    const subtree = areas.filter((area) => area.id === areaId);
    for (let index = 0; index < subtree.length; index++) {
      subtree.push(...areas.filter((area) => area.parent_area_id === subtree[index].id));
    }
    const areaIds = subtree.map((area) => area.id);
    const poiIds = subtree.flatMap((area) => (area.pois ?? []).map((poi) => poi.id));

    await this.loreRepository.deleteBySource(campaignId, LoreSourceTypeEnum.AREA, areaIds, transaction);
    await this.loreRepository.deleteBySource(campaignId, LoreSourceTypeEnum.POI, poiIds, transaction);
    for (const id of areaIds) await this.areaRepository.deleteById(id, transaction);
  }

  async getPoi(poiId: number, campaignId: number): Promise<BlueprintPoiReturn> {
    const poi = (await this.getAreas(campaignId)).flatMap((area) => area.pois).find((entry) => entry.id === poiId);
    if (!poi) {
      throw new DataNotFound('POI not found');
    }

    return poi;
  }

  async createPoi(campaignId: number, data: PoiDTO, transaction?: Transaction): Promise<number> {
    const poi = await this.poiRepository.create(data.areaId, this.toPoiRecord(data), transaction);
    await this.saveLore(campaignId, LoreSourceTypeEnum.POI, poi.id, data.lore, transaction);

    return poi.id;
  }

  async replacePoi(poiId: number, campaignId: number, data: PoiDTO, transaction?: Transaction): Promise<void> {
    await this.poiRepository.updateById(poiId, this.toPoiRecord(data), transaction);
    await this.saveLore(campaignId, LoreSourceTypeEnum.POI, poiId, data.lore, transaction);
  }

  async savePoiMap(
    poiId: number,
    drawn: { map: string; tile_display: PoiTileDisplay },
    transaction?: Transaction
  ): Promise<void> {
    await this.poiRepository.updateById(poiId, drawn, transaction);
  }

  async deletePoi(poiId: number, campaignId: number, transaction?: Transaction): Promise<void> {
    await this.loreRepository.deleteBySource(campaignId, LoreSourceTypeEnum.POI, [poiId], transaction);
    await this.poiRepository.deleteById(poiId, transaction);
  }

  async getChart(campaignId: number, widthKm: number): Promise<WorldChartReturn> {
    return toWorldChart(widthKm, await this.findAreas(campaignId));
  }

  async savePositions(chart: SettledChart, transaction?: Transaction): Promise<void> {
    for (const [areaId, { x, y, radius }] of chart.areas) {
      await this.areaRepository.updateById(areaId, { world_x: x, world_y: y, world_radius: radius }, transaction);
    }
    for (const [poiId, { x, y }] of chart.pois) {
      await this.poiRepository.updateById(poiId, { world_x: x, world_y: y }, transaction);
    }
  }

  private async findMap(campaignId: number, transaction?: Transaction): Promise<CampaignMap | undefined> {
    const [world] = await this.worldRepository.findAllByOwnerId(campaignId, transaction);
    if (!world) return undefined;

    return (await this.mapRepository.findAllByOwnerId(world.id, transaction))[0];
  }

  private async findAreas(campaignId: number, transaction?: Transaction): Promise<Area[]> {
    const map = await this.findMap(campaignId, transaction);

    return map ? await this.areaRepository.findAllByOwnerId(map.id, transaction) : [];
  }

  /** Written anew: the search embedding of the old text goes with it, and is made again when lore is searched */
  private async saveLore(
    campaignId: number,
    sourceType: LoreSourceTypeEnum,
    sourceId: number,
    lore: AreaDTO['lore'],
    transaction?: Transaction
  ): Promise<void> {
    await this.loreRepository.deleteBySource(campaignId, sourceType, [sourceId], transaction);
    if (!lore) return;

    await this.loreRepository.create(
      {
        campaign_id: campaignId,
        source_id: sourceId,
        source_type: sourceType,
        title: lore.title,
        content: lore.content,
      },
      transaction
    );
  }

  private async toAreaRecord(campaignId: number, data: AreaDTO, placement: AreaPlacement): Promise<CampaignAreaRecord> {
    return {
      ...placement,
      parent_area_id: data.parentAreaId,
      level_type: data.levelType,
      name: data.name,
      description: data.description,
      descriptive_overview: data.descriptiveOverview,
      descriptive_location: data.descriptiveLocation,
      factions: await this.toAreaFactions(campaignId, data.factionIds),
    };
  }

  private async toAreaFactions(campaignId: number, factionIds: number[]): Promise<AreaFactionItem[]> {
    if (factionIds.length === 0) return [];
    const factions = await this.factionRepository.findAllByOwnerId(campaignId);

    return factions.filter((faction) => factionIds.includes(faction.id)).map(({ id, name }) => ({ id, name }));
  }

  /** The tilemap is not part of the form, so it is never written from here */
  private toPoiRecord(data: PoiDTO): CampaignPoiRecord {
    return {
      area_id: data.areaId,
      name: data.name,
      description: data.description,
      descriptive_overview: data.descriptiveOverview,
      descriptive_location: data.descriptiveLocation,
    };
  }

  private toPoiReturn(poi: POI, lore: Lore[]): BlueprintPoiReturn {
    return {
      id: poi.id,
      areaId: poi.area_id,
      name: poi.name,
      type: UNKNOWN_POI_TYPE,
      description: poi.description,
      descriptiveOverview: poi.descriptive_overview,
      descriptiveLocation: poi.descriptive_location,
      map: poi.map,
      tileDisplay: poi.tile_display,
      createdAt: createdAtOf(poi),
      lore: this.findLore(lore, LoreSourceTypeEnum.POI, poi.id),
    };
  }

  private findLore(lore: Lore[], sourceType: LoreSourceTypeEnum, sourceId: number): LoreDataReturn | null {
    const entry = lore.find((row) => row.source_type === sourceType && row.source_id === sourceId);
    if (!entry) return null;

    return {
      id: entry.id,
      campaignId: entry.campaign_id,
      sourceId,
      sourceType,
      title: entry.title,
      content: entry.content,
      createdAt: createdAtOf(entry),
    };
  }
}
