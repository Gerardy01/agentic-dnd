import { Transaction } from 'sequelize';

// repositories
import { IWorldRepository } from '@/repositories/world.repository';
import { IMapRepository } from '@/repositories/map.repository';
import { IAreaRepository } from '@/repositories/area.repository';
import { IPOIRepository } from '@/repositories/poi.repository';
import { IPOINPCRepository } from '@/repositories/poiNpc.repository';
import { IPOIItemRepository } from '@/repositories/poiItem.repository';
import { IPOIMonsterInstanceRepository } from '@/repositories/poiMonsterInstance.repository';

// interfaces
import { NearbyPlace, ParsedPoiMap, Point, SceneSurroundings, WorldChartView } from '@/interfaces/IPlay';

// utils
import { MonsterStatusEnum, NpcStatusEnum } from '@/utils/enums';
import { DataNotFound } from '@/utils/exceptions';
import { AreaPosition, Point2D, describeBearing, distanceKm } from '@/utils/worldChart';
import { findFreeTile, isWalkable, parsePoiMap, parsePosition, pointKey } from '@/utils/poiMap';

export type PlayPoiReturn = {
  id: number;
  areaId: number;
  name: string;
  description: string | null;
  descriptiveOverview: string | null;
  areaPath: string[];
  map: ParsedPoiMap;
};

export type PlayAreaReturn = {
  id: number;
  parentAreaId: number | null;
  depth: number;
  name: string;
  levelType: string;
  description: string | null;
  /** Where it lies within its parent, in words */
  location: string | null;
  /** On the world map; null when the campaign's map was never charted */
  position: AreaPosition | null;
  pois: { id: number; name: string; description: string | null; location: string | null; position: Point2D | null }[];
};

export type NpcOccupant = { npcId: number; name: string; status: string; position: Point | null };
export type MonsterOccupant = {
  instanceId: number;
  monsterId: number;
  name: string;
  hp: number;
  maxHp: number;
  ac: number;
  status: string;
  position: Point | null;
};
export type ItemOccupant = {
  poiItemId: number;
  itemId: number;
  name: string;
  count: number;
  isHidden: boolean;
  container: string | null;
  position: Point | null;
};

export type PoiOccupants = {
  npcs: NpcOccupant[];
  monsters: MonsterOccupant[];
  items: ItemOccupant[];
};

export type SceneLayout = PoiOccupants & {
  player: Point | null;
  /** Tiles taken by a creature */
  occupied: Set<string>;
};

export interface ISceneService {
  getAreas(campaignId: number): Promise<PlayAreaReturn[]>;
  getPoi(campaignId: number, poiId: number): Promise<PlayPoiReturn>;
  getNearbyPois(campaignId: number, poiId: number): Promise<NearbyPlace[]>;
  getSurroundings(campaignId: number, poiId: number): Promise<SceneSurroundings>;
  getLayout(poi: PlayPoiReturn, playerPosition: Point | null): Promise<SceneLayout>;
  updatePoiDescription(poiId: number, description: string): Promise<void>;
  placeNpc(npcId: number, poiId: number, position: Point, transaction?: Transaction): Promise<void>;
  getNpcPoiId(npcId: number): Promise<number | null>;
  placeMonster(instanceId: number, poiId: number, position: Point, transaction?: Transaction): Promise<void>;
  removeMonster(instanceId: number, transaction?: Transaction): Promise<void>;
  placeItem(
    poiId: number,
    item: { itemId: number; count: number; isHidden: boolean; container: string | null; position: Point | null },
    transaction?: Transaction
  ): Promise<void>;
  takeItemStock(poiId: number, itemId: number, count: number, transaction?: Transaction): Promise<void>;
}

export class SceneService implements ISceneService {
  constructor(
    private worldRepository: IWorldRepository,
    private mapRepository: IMapRepository,
    private areaRepository: IAreaRepository,
    private poiRepository: IPOIRepository,
    private poiNpcRepository: IPOINPCRepository,
    private poiItemRepository: IPOIItemRepository,
    private poiMonsterInstanceRepository: IPOIMonsterInstanceRepository
  ) {}

  async getAreas(campaignId: number): Promise<PlayAreaReturn[]> {
    return (await this.loadWorld(campaignId)).areas;
  }

  /** Every area with its POIs, and how wide the world map is (null: never charted) */
  private async loadWorld(campaignId: number): Promise<{ widthKm: number | null; areas: PlayAreaReturn[] }> {
    const world = await this.worldRepository.findOneByCampaignId(campaignId);
    if (!world) return { widthKm: null, areas: [] };

    const map = await this.mapRepository.findOneByWorldId(world.id);
    if (!map) return { widthKm: null, areas: [] };

    const areas = await this.areaRepository.findAllByMapIdWithPois(map.id);
    const pointOf = (x: number | null, y: number | null): Point2D | null => (x !== null && y !== null ? { x, y } : null);

    return {
      widthKm: map.width_km,
      areas: areas.map((area) => {
        const centre = pointOf(area.world_x, area.world_y);
        return {
          id: area.id,
          parentAreaId: area.parent_area_id,
          depth: area.depth,
          name: area.name,
          levelType: area.level_type,
          description: area.description,
          location: area.descriptive_location,
          position: centre && area.world_radius !== null ? { ...centre, radius: area.world_radius } : null,
          pois: (area.pois ?? []).map((poi) => ({
            id: poi.id,
            name: poi.name,
            description: poi.description,
            location: poi.descriptive_location,
            position: pointOf(poi.world_x, poi.world_y),
          })),
        };
      }),
    };
  }


  /** Only returns POIs that belong to this campaign. */
  async getPoi(campaignId: number, poiId: number): Promise<PlayPoiReturn> {
    const areas = await this.getAreas(campaignId);
    const area = areas.find((candidate) => candidate.pois.some((poi) => poi.id === poiId));
    const poi = area ? await this.poiRepository.findOneById(poiId) : null;

    if (!area || !poi) {
      throw new DataNotFound(`POI ${poiId} not found in this campaign`);
    }

    const areaById = new Map(areas.map((candidate) => [candidate.id, candidate]));
    const areaPath: string[] = [];
    for (let current: PlayAreaReturn | undefined = area; current; current = areaById.get(current.parentAreaId ?? -1)) {
      areaPath.unshift(current.name);
    }

    return {
      id: poi.id,
      areaId: poi.area_id,
      name: poi.name,
      description: poi.description,
      descriptiveOverview: poi.descriptive_overview,
      areaPath,
      map: parsePoiMap(poi.map, poi.tile_display),
    };
  }

  /** The areas above the place, then its own area and the areas beside it with their places */
  async getSurroundings(campaignId: number, poiId: number): Promise<SceneSurroundings> {
    const { widthKm, areas } = await this.loadWorld(campaignId);
    const home = areas.find((area) => area.pois.some((poi) => poi.id === poiId));
    if (!home) return { trail: [], areas: [], chart: null };

    const areaById = new Map(areas.map((area) => [area.id, area]));
    const trail: SceneSurroundings['trail'] = [];
    for (let parent = areaById.get(home.parentAreaId ?? -1); parent; parent = areaById.get(parent.parentAreaId ?? -1)) {
      trail.unshift({ id: parent.id, name: parent.name, levelType: parent.levelType });
    }

    const neighbours = areas.filter((area) => area.id !== home.id && area.parentAreaId === home.parentAreaId);
    const here = home.pois.find((poi) => poi.id === poiId)?.position ?? null;
    const directionTo = (target: Point2D | null): string | null =>
      here && target && widthKm ? describeBearing(here, target, widthKm) : null;

    return {
      trail,
      areas: [home, ...neighbours].map((area) => ({
        id: area.id,
        name: area.name,
        levelType: area.levelType,
        location: area.location,
        isCurrent: area.id === home.id,
        direction: area.id === home.id ? null : directionTo(area.position),
        pois: area.pois.map((poi) => ({
          id: poi.id,
          name: poi.name,
          location: poi.location,
          isCurrent: poi.id === poiId,
          direction: poi.id === poiId ? null : directionTo(poi.position),
        })),
      })),
      chart: this.toChartView(areas, widthKm, home.id, poiId, [...trail.map((entry) => entry.id), home.id]),
    };
  }

  /** Only charted places are drawn; null when the world map has no positions at all */
  private toChartView(
    areas: PlayAreaReturn[],
    widthKm: number | null,
    homeId: number,
    poiId: number,
    pathAreaIds: number[]
  ): WorldChartView | null {
    if (!widthKm || !areas.find((area) => area.id === homeId)?.position) return null;

    return {
      widthKm,
      areas: areas.flatMap((area) =>
        area.position
          ? [{ id: area.id, parentId: area.parentAreaId, depth: area.depth, name: area.name, ...area.position }]
          : []
      ),
      pois: areas.flatMap((area) =>
        area.pois.flatMap((poi) => (poi.position ? [{ id: poi.id, areaId: area.id, name: poi.name, ...poi.position }] : []))
      ),
      currentPoiId: poiId,
      pathAreaIds,
    };
  }


  /** The other places in the same area, then those in sibling areas. */
  async getNearbyPois(campaignId: number, poiId: number): Promise<NearbyPlace[]> {
    const { widthKm, areas } = await this.loadWorld(campaignId);
    const home = areas.find((area) => area.pois.some((poi) => poi.id === poiId));
    if (!home) return [];

    const here = home.pois.find((poi) => poi.id === poiId)?.position ?? null;
    const siblings = areas.filter((area) => area.id !== home.id && area.parentAreaId === home.parentAreaId);
    const places = [home, ...siblings].flatMap((area) => area.pois).filter((poi) => poi.id !== poiId);

    // With positions, the nearest come first
    if (here) {
      places.sort(
        (left, right) =>
          (left.position ? distanceKm(here, left.position, 1) : Infinity) -
          (right.position ? distanceKm(here, right.position, 1) : Infinity)
      );
    }

    return places.slice(0, 8).map((poi) => ({
      id: poi.id,
      name: poi.name,
      location: poi.location,
      direction: here && poi.position && widthKm ? describeBearing(here, poi.position, widthKm) : null,
    }));
  }


  /**
   * Who and what is in a POI, each on a valid tile. Stored positions that are walls or already taken
   * (generated positions are guesses) move to the nearest free tile, the same way on every call.
   * Dead and missing creatures are left out.
   */
  async getLayout(poi: PlayPoiReturn, playerPosition: Point | null): Promise<SceneLayout> {
    const [npcLinks, monsterLinks, itemLinks] = await Promise.all([
      this.poiNpcRepository.findAllByPoiIdWithNpc(poi.id),
      this.poiMonsterInstanceRepository.findAllByPoiIdWithMonster(poi.id),
      this.poiItemRepository.findAllByPoiIdWithItem(poi.id),
    ]);

    const occupied = new Set<string>();
    const claim = (stored: Point | null): Point | null => {
      const isUsable = stored !== null && isWalkable(poi.map, stored) && !occupied.has(pointKey(stored));
      const position = isUsable ? stored : findFreeTile(poi.map, stored, occupied);
      if (position) occupied.add(pointKey(position));
      return position;
    };

    const player = playerPosition ? claim(playerPosition) : null;

    const npcs: NpcOccupant[] = npcLinks.flatMap((link) => {
      const npc = (link as typeof link & { npc?: { name: string; status: string } }).npc;
      if (!npc || npc.status === NpcStatusEnum.DEAD || npc.status === NpcStatusEnum.MISSING) return [];

      return [{ npcId: link.npc_id, name: npc.name, status: npc.status, position: claim(parsePosition(link.position)) }];
    });

    type MonsterLink = (typeof monsterLinks)[number] & {
      monsterInstance?: { monster_id: number; hp: number; max_hp: number; status: string; monster?: { name: string; ac: number } };
    };
    const monsters: MonsterOccupant[] = (monsterLinks as MonsterLink[]).flatMap((link) => {
      const instance = link.monsterInstance;
      if (!instance?.monster) return [];
      if (instance.status === MonsterStatusEnum.DEAD || instance.status === MonsterStatusEnum.FLED) return [];

      return [
        {
          instanceId: link.monster_instance_id,
          monsterId: instance.monster_id,
          name: instance.monster.name,
          hp: instance.hp,
          maxHp: instance.max_hp,
          ac: instance.monster.ac,
          status: instance.status,
          position: claim(parsePosition(link.position)),
        },
      ];
    });

    // Items lie on tiles but do not block them
    const items: ItemOccupant[] = itemLinks.flatMap((link) => {
      const item = (link as typeof link & { item?: { name: string } }).item;
      if (!item) return [];

      return [
        {
          poiItemId: link.id,
          itemId: link.item_id,
          name: item.name,
          count: link.count,
          isHidden: link.is_hidden,
          container: link.container,
          position: parsePosition(link.position),
        },
      ];
    });

    return { player, npcs, monsters, items, occupied };
  }

  async updatePoiDescription(poiId: number, description: string): Promise<void> {
    await this.poiRepository.updateById(poiId, { description });
  }

  /** An NPC is in one place at a time. */
  async placeNpc(npcId: number, poiId: number, position: Point, transaction?: Transaction): Promise<void> {
    await this.poiNpcRepository.deleteByNpcId(npcId, transaction);
    await this.poiNpcRepository.create({ npc_id: npcId, poi_id: poiId, position: JSON.stringify(position) }, transaction);
  }

  async getNpcPoiId(npcId: number): Promise<number | null> {
    const link = await this.poiNpcRepository.findOneByNpcId(npcId);
    return link?.poi_id ?? null;
  }

  async placeMonster(instanceId: number, poiId: number, position: Point, transaction?: Transaction): Promise<void> {
    await this.poiMonsterInstanceRepository.deleteByInstanceId(instanceId, transaction);
    await this.poiMonsterInstanceRepository.create(
      { monster_instance_id: instanceId, poi_id: poiId, position: JSON.stringify(position) },
      transaction
    );
  }

  async removeMonster(instanceId: number, transaction?: Transaction): Promise<void> {
    await this.poiMonsterInstanceRepository.deleteByInstanceId(instanceId, transaction);
  }

  async placeItem(
    poiId: number,
    item: { itemId: number; count: number; isHidden: boolean; container: string | null; position: Point | null },
    transaction?: Transaction
  ): Promise<void> {
    await this.poiItemRepository.create(
      {
        poi_id: poiId,
        item_id: item.itemId,
        count: item.count,
        is_hidden: item.isHidden,
        container: item.container,
        position: item.position ? JSON.stringify(item.position) : null,
      },
      transaction
    );
  }

  /** Removes up to `count` of an item lying in the POI. */
  async takeItemStock(poiId: number, itemId: number, count: number, transaction?: Transaction): Promise<void> {
    const links = await this.poiItemRepository.findAllByPoiIdWithItem(poiId, transaction);
    let remaining = count;

    for (const link of links) {
      if (link.item_id !== itemId || remaining <= 0) continue;

      const taken = Math.min(link.count, remaining);
      remaining -= taken;

      if (taken === link.count) {
        await this.poiItemRepository.deleteById(link.id, transaction);
      } else {
        await this.poiItemRepository.updateCount(link.id, link.count - taken, transaction);
      }
    }
  }
}
