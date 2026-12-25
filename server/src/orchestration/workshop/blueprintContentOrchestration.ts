// config
import sequelize from '@/config/database';

// services
import { ICampaignService } from '@/services/campaignService';
import { IWorldService } from '@/services/worldService';
import { IFactionService } from '@/services/factionService';
import { IRaceService } from '@/services/raceService';
import { IClassService } from '@/services/classService';
import { ISpellService } from '@/services/spellService';
import { IItemService } from '@/services/itemService';
import { INpcService } from '@/services/npcService';
import { IMonsterService } from '@/services/monster.service';

// interfaces
import { AreaDataReturn, AreaFactionItem, AreaWithDetailsReturn, POIWithLoreReturn } from '@/interfaces/IWorld';
import { FactionDataReturn } from '@/interfaces/IFaction';
import { RaceDataReturn } from '@/interfaces/IRace';
import { ClassDataReturn } from '@/interfaces/IClass';
import { SpellDataReturn } from '@/interfaces/ISpell';
import { ItemDataReturn } from '@/interfaces/IItem';
import { NpcWithDetailsReturn } from '@/interfaces/INpc';
import { MonsterDataReturn } from '@/interfaces/IMonster';
import {
  AreaDTO,
  ClassDTO,
  DeletedAreaReturn,
  FactionDTO,
  ItemDTO,
  MonsterDTO,
  NpcDTO,
  PoiDTO,
  RaceDTO,
  SpellDTO,
  WorkshopClassReturn,
} from '@/interfaces/IWorkshop';

// constants
import { MAX_AREA_PATH_LENGTH } from '@/constants/workshopRules';

// utils
import { LoreSourceTypeEnum } from '@/utils/enums';
import { Conflict, DataNotFound, InvalidFields, NotValid } from '@/utils/exceptions';
import { isWalkable, parsePoiMap } from '@/utils/poiMap';

/** The four calls every module has */
export interface IWorkshopModule<TData, TReturn> {
  list(blueprintId: number, accountId: string): Promise<TReturn[]>;
  create(blueprintId: number, accountId: string, data: TData): Promise<TReturn>;
  update(blueprintId: number, accountId: string, id: number, data: TData): Promise<TReturn>;
  remove(blueprintId: number, accountId: string, id: number): Promise<void>;
}

export interface IBlueprintContentOrchestration {
  listAreas(blueprintId: number, accountId: string): Promise<AreaWithDetailsReturn[]>;
  createArea(blueprintId: number, accountId: string, data: AreaDTO): Promise<AreaWithDetailsReturn>;
  updateArea(blueprintId: number, accountId: string, areaId: number, data: AreaDTO): Promise<AreaWithDetailsReturn>;
  removeArea(blueprintId: number, accountId: string, areaId: number): Promise<DeletedAreaReturn>;
  createPoi(blueprintId: number, accountId: string, data: PoiDTO): Promise<POIWithLoreReturn>;
  updatePoi(blueprintId: number, accountId: string, poiId: number, data: PoiDTO): Promise<POIWithLoreReturn>;
  removePoi(blueprintId: number, accountId: string, poiId: number): Promise<void>;
  readonly factions: IWorkshopModule<FactionDTO, FactionDataReturn>;
  readonly races: IWorkshopModule<RaceDTO, RaceDataReturn>;
  readonly classes: IWorkshopModule<ClassDTO, WorkshopClassReturn>;
  readonly spells: IWorkshopModule<SpellDTO, SpellDataReturn>;
  readonly items: IWorkshopModule<ItemDTO, ItemDataReturn>;
  readonly npcs: IWorkshopModule<NpcDTO, NpcWithDetailsReturn>;
  readonly monsters: IWorkshopModule<MonsterDTO, MonsterDataReturn>;
}

export class BlueprintContentOrchestration implements IBlueprintContentOrchestration {
  constructor(
    private campaignService: ICampaignService,
    private worldService: IWorldService,
    private factionService: IFactionService,
    private raceService: IRaceService,
    private classService: IClassService,
    private spellService: ISpellService,
    private itemService: IItemService,
    private npcService: INpcService,
    private monsterService: IMonsterService
  ) {}

  // ------------------------------------------
  // Areas
  // ------------------------------------------

  async listAreas(blueprintId: number, accountId: string): Promise<AreaWithDetailsReturn[]> {
    await this.requireBlueprint(blueprintId, accountId);

    return await this.worldService.getAreasByCampaignId(blueprintId);
  }

  async createArea(blueprintId: number, accountId: string, data: AreaDTO): Promise<AreaWithDetailsReturn> {
    await this.requireBlueprint(blueprintId, accountId);
    const mapId = await this.requireMapId(blueprintId);
    const areas = await this.worldService.getAreasByMapId(mapId);
    const parent = this.findParent(areas, data.parentAreaId);
    const factions = await this.resolveFactions(blueprintId, data.factionIds);

    const areaId = await sequelize.transaction(async (transaction) => {
      const area = await this.worldService.createArea(
        { ...data, ...this.placeUnder(parent, data.name), factions },
        mapId,
        transaction
      );
      await this.worldService.saveLore(blueprintId, LoreSourceTypeEnum.AREA, area.id, data.lore, transaction);
      return area.id;
    });

    return await this.getArea(blueprintId, areaId);
  }

  /** Moving or renaming an area also rewrites the depth and path of everything under it. */
  async updateArea(
    blueprintId: number,
    accountId: string,
    areaId: number,
    data: AreaDTO
  ): Promise<AreaWithDetailsReturn> {
    await this.requireBlueprint(blueprintId, accountId);
    const mapId = await this.requireMapId(blueprintId);
    const areas = await this.worldService.getAreasByMapId(mapId);
    if (!areas.some((area) => area.id === areaId)) throw new DataNotFound('Area not found');

    const subtree = this.subtreeOf(areas, areaId);
    if (data.parentAreaId !== null && subtree.some((area) => area.id === data.parentAreaId)) {
      throw new NotValid('An area cannot be moved into itself or one of its sub-areas');
    }
    const parent = this.findParent(areas, data.parentAreaId);
    const factions = await this.resolveFactions(blueprintId, data.factionIds);
    const placement = this.placeUnder(parent, data.name);

    await sequelize.transaction(async (transaction) => {
      await this.worldService.updateArea(
        areaId,
        {
          parent_area_id: data.parentAreaId,
          depth: placement.depth,
          path: placement.path,
          level_type: data.levelType,
          name: data.name,
          description: data.description,
          descriptive_overview: data.descriptiveOverview,
          descriptive_location: data.descriptiveLocation,
          factions,
        },
        transaction
      );

      // The subtree lists every parent before its children
      const placed = new Map([[areaId, { id: areaId, ...placement }]]);
      for (const child of subtree.slice(1)) {
        const childPlacement = this.placeUnder(placed.get(child.parentAreaId as number), child.name);
        placed.set(child.id, { id: child.id, ...childPlacement });
        await this.worldService.updateArea(
          child.id,
          { depth: childPlacement.depth, path: childPlacement.path },
          transaction
        );
      }

      await this.worldService.saveLore(blueprintId, LoreSourceTypeEnum.AREA, areaId, data.lore, transaction);
    });

    return await this.getArea(blueprintId, areaId);
  }

  /** The database only unlinks sub-areas and knows nothing about lore, so both are removed here. */
  async removeArea(blueprintId: number, accountId: string, areaId: number): Promise<DeletedAreaReturn> {
    await this.requireBlueprint(blueprintId, accountId);
    const areas = await this.worldService.getAreasByCampaignId(blueprintId);
    if (!areas.some((area) => area.id === areaId)) throw new DataNotFound('Area not found');

    const areaIds = this.subtreeOf(areas, areaId).map((area) => area.id);
    const poiIds = areas.filter((area) => areaIds.includes(area.id)).flatMap((area) => area.pois.map((poi) => poi.id));

    await sequelize.transaction(async (transaction) => {
      await this.worldService.deleteLore(blueprintId, LoreSourceTypeEnum.AREA, areaIds, transaction);
      await this.worldService.deleteLore(blueprintId, LoreSourceTypeEnum.POI, poiIds, transaction);
      await this.worldService.deletePOIs(poiIds, transaction);
      await this.worldService.deleteAreas(areaIds, transaction);
    });

    return { deletedAreas: areaIds.length, deletedPois: poiIds.length };
  }

  // ------------------------------------------
  // POIs
  // ------------------------------------------

  async createPoi(blueprintId: number, accountId: string, data: PoiDTO): Promise<POIWithLoreReturn> {
    await this.requireBlueprint(blueprintId, accountId);
    await this.requireAreaForPoi(blueprintId, data.areaId);

    const poiId = await sequelize.transaction(async (transaction) => {
      const poi = await this.worldService.createPOI(data, transaction);
      await this.worldService.saveLore(blueprintId, LoreSourceTypeEnum.POI, poi.id, data.lore, transaction);
      return poi.id;
    });

    return await this.getPoi(blueprintId, poiId);
  }

  /** The tilemap is not part of this form: it stays as it is. */
  async updatePoi(blueprintId: number, accountId: string, poiId: number, data: PoiDTO): Promise<POIWithLoreReturn> {
    await this.requireBlueprint(blueprintId, accountId);
    await this.worldService.getPOIInMap(poiId, await this.requireMapId(blueprintId));
    await this.requireAreaForPoi(blueprintId, data.areaId);

    await sequelize.transaction(async (transaction) => {
      await this.worldService.updatePOI(
        poiId,
        {
          area_id: data.areaId,
          name: data.name,
          type: data.type,
          description: data.description,
          descriptive_overview: data.descriptiveOverview,
          descriptive_location: data.descriptiveLocation,
        },
        transaction
      );
      await this.worldService.saveLore(blueprintId, LoreSourceTypeEnum.POI, poiId, data.lore, transaction);
    });

    return await this.getPoi(blueprintId, poiId);
  }

  async removePoi(blueprintId: number, accountId: string, poiId: number): Promise<void> {
    await this.requireBlueprint(blueprintId, accountId);
    await this.worldService.getPOIInMap(poiId, await this.requireMapId(blueprintId));

    await sequelize.transaction(async (transaction) => {
      await this.worldService.deleteLore(blueprintId, LoreSourceTypeEnum.POI, [poiId], transaction);
      await this.worldService.deletePOIs([poiId], transaction);
    });
  }

  // ------------------------------------------
  // Modules
  // ------------------------------------------

  readonly factions: IWorkshopModule<FactionDTO, FactionDataReturn> = {
    list: async (blueprintId, accountId) => {
      await this.requireBlueprint(blueprintId, accountId);
      return await this.factionService.getByCampaignId(blueprintId);
    },
    create: async (blueprintId, accountId, data) => {
      await this.requireBlueprint(blueprintId, accountId);
      return await this.factionService.create(data, blueprintId);
    },
    // Areas keep their factions' names, so a rename or delete has to reach them too
    update: async (blueprintId, accountId, id, data) => {
      await this.requireBlueprint(blueprintId, accountId);
      const areas = await this.areasWithFaction(blueprintId, id);

      return await sequelize.transaction(async (transaction) => {
        const faction = await this.factionService.replace(id, blueprintId, data, transaction);
        for (const area of areas) {
          const factions = area.factions.map((entry) => (entry.id === id ? { id, name: faction.name } : entry));
          await this.worldService.updateArea(area.id, { factions }, transaction);
        }
        return faction;
      });
    },
    remove: async (blueprintId, accountId, id) => {
      await this.requireBlueprint(blueprintId, accountId);
      const areas = await this.areasWithFaction(blueprintId, id);

      await sequelize.transaction(async (transaction) => {
        await this.factionService.delete(id, blueprintId, transaction);
        for (const area of areas) {
          const factions = area.factions.filter((entry) => entry.id !== id);
          await this.worldService.updateArea(area.id, { factions }, transaction);
        }
      });
    },
  };

  readonly races: IWorkshopModule<RaceDTO, RaceDataReturn> = {
    list: async (blueprintId, accountId) => {
      await this.requireBlueprint(blueprintId, accountId);
      return await this.raceService.getByCampaignId(blueprintId);
    },
    create: async (blueprintId, accountId, data) => {
      await this.requireBlueprint(blueprintId, accountId);
      return await this.raceService.create(data, blueprintId);
    },
    update: async (blueprintId, accountId, id, data) => {
      await this.requireBlueprint(blueprintId, accountId);
      return await this.raceService.replace(id, blueprintId, data);
    },
    remove: async (blueprintId, accountId, id) => {
      await this.requireBlueprint(blueprintId, accountId);
      const users = (await this.npcService.getByCampaignId(blueprintId)).filter((npc) => npc.raceId === id);
      if (users.length > 0) {
        throw new Conflict(`This race is used by: ${users.map((npc) => npc.name).join(', ')}`);
      }
      await this.raceService.delete(id, blueprintId);
    },
  };

  readonly spells: IWorkshopModule<SpellDTO, SpellDataReturn> = {
    list: async (blueprintId, accountId) => {
      await this.requireBlueprint(blueprintId, accountId);
      return await this.spellService.getByCampaignId(blueprintId);
    },
    create: async (blueprintId, accountId, data) => {
      await this.requireBlueprint(blueprintId, accountId);
      return await this.spellService.create(data, blueprintId);
    },
    update: async (blueprintId, accountId, id, data) => {
      await this.requireBlueprint(blueprintId, accountId);
      return await this.spellService.replace(id, blueprintId, data);
    },
    remove: async (blueprintId, accountId, id) => {
      await this.requireBlueprint(blueprintId, accountId);
      await this.spellService.delete(id, blueprintId);
    },
  };

  readonly classes: IWorkshopModule<ClassDTO, WorkshopClassReturn> = {
    list: async (blueprintId, accountId) => {
      await this.requireBlueprint(blueprintId, accountId);
      return await this.withSpellIds(await this.classService.getByCampaignId(blueprintId));
    },
    create: async (blueprintId, accountId, data) => {
      await this.requireBlueprint(blueprintId, accountId);
      await this.requireSpells(blueprintId, data.spellIds);

      const cls = await sequelize.transaction(async (transaction) => {
        const created = await this.classService.create(data, blueprintId, transaction);
        await this.classService.setSpellLinks(created.id, data.spellIds, transaction);
        return created;
      });

      return { ...cls, spellIds: data.spellIds };
    },
    update: async (blueprintId, accountId, id, data) => {
      await this.requireBlueprint(blueprintId, accountId);
      await this.requireSpells(blueprintId, data.spellIds);

      const cls = await sequelize.transaction(async (transaction) => {
        const updated = await this.classService.replace(id, blueprintId, data, transaction);
        await this.classService.setSpellLinks(id, data.spellIds, transaction);
        return updated;
      });

      return { ...cls, spellIds: data.spellIds };
    },
    remove: async (blueprintId, accountId, id) => {
      await this.requireBlueprint(blueprintId, accountId);
      await this.classService.delete(id, blueprintId);
    },
  };

  readonly items: IWorkshopModule<ItemDTO, ItemDataReturn> = {
    list: async (blueprintId, accountId) => {
      await this.requireBlueprint(blueprintId, accountId);
      return await this.itemService.getByCampaignId(blueprintId);
    },
    // The item service makes the slug
    create: async (blueprintId, accountId, data) => {
      await this.requireBlueprint(blueprintId, accountId);
      return await this.itemService.create({ ...data, slug: '' }, blueprintId);
    },
    update: async (blueprintId, accountId, id, data) => {
      await this.requireBlueprint(blueprintId, accountId);
      return await this.itemService.replace(id, blueprintId, { ...data, slug: '' });
    },
    remove: async (blueprintId, accountId, id) => {
      await this.requireBlueprint(blueprintId, accountId);
      await this.itemService.delete(id, blueprintId);
    },
  };

  readonly npcs: IWorkshopModule<NpcDTO, NpcWithDetailsReturn> = {
    list: async (blueprintId, accountId) => {
      await this.requireBlueprint(blueprintId, accountId);
      return await this.npcService.getByCampaignId(blueprintId);
    },
    create: async (blueprintId, accountId, data) => {
      await this.requireBlueprint(blueprintId, accountId);
      return await this.saveNpc(blueprintId, null, data);
    },
    update: async (blueprintId, accountId, id, data) => {
      await this.requireBlueprint(blueprintId, accountId);
      return await this.saveNpc(blueprintId, id, data);
    },
    remove: async (blueprintId, accountId, id) => {
      await this.requireBlueprint(blueprintId, accountId);
      await this.npcService.delete(id, blueprintId);
    },
  };

  readonly monsters: IWorkshopModule<MonsterDTO, MonsterDataReturn> = {
    list: async (blueprintId, accountId) => {
      await this.requireBlueprint(blueprintId, accountId);
      return await this.monsterService.getByCampaignId(blueprintId);
    },
    create: async (blueprintId, accountId, data) => {
      await this.requireBlueprint(blueprintId, accountId);
      return await this.monsterService.create(data, blueprintId);
    },
    update: async (blueprintId, accountId, id, data) => {
      await this.requireBlueprint(blueprintId, accountId);
      return await this.monsterService.replace(id, blueprintId, data);
    },
    remove: async (blueprintId, accountId, id) => {
      await this.requireBlueprint(blueprintId, accountId);
      await this.monsterService.delete(id, blueprintId);
    },
  };

  // ------------------------------------------
  // Helpers
  // ------------------------------------------

  private async requireBlueprint(blueprintId: number, accountId: string): Promise<void> {
    await this.campaignService.getBlueprint(blueprintId, accountId);
  }

  private async requireMapId(blueprintId: number): Promise<number> {
    const world = await this.worldService.getWorldByCampaignId(blueprintId);
    const map = world ? await this.worldService.getMapByWorldId(world.id) : null;
    if (!map) throw new NotValid('Save the world first');

    return map.id;
  }

  private findParent(areas: AreaDataReturn[], parentAreaId: number | null): AreaDataReturn | undefined {
    if (parentAreaId === null) return undefined;

    const parent = areas.find((area) => area.id === parentAreaId);
    if (!parent) throw new InvalidFields([{ field: 'parentAreaId', message: 'Unknown area' }]);

    return parent;
  }

  private placeUnder(
    parent: { depth: number; path: string | null } | undefined,
    name: string
  ): { depth: number; path: string } {
    return {
      depth: parent ? parent.depth + 1 : 0,
      path: (parent ? `${parent.path}/${name}` : name).slice(0, MAX_AREA_PATH_LENGTH),
    };
  }

  /** The area itself, then everything under it, parents always before their children */
  private subtreeOf<TArea extends AreaDataReturn>(areas: TArea[], areaId: number): TArea[] {
    const subtree = areas.filter((area) => area.id === areaId);
    for (let index = 0; index < subtree.length; index++) {
      subtree.push(...areas.filter((area) => area.parentAreaId === subtree[index].id));
    }

    return subtree;
  }

  private async resolveFactions(blueprintId: number, factionIds: number[]): Promise<AreaFactionItem[]> {
    if (factionIds.length === 0) return [];

    const factions = await this.factionService.getByCampaignId(blueprintId);

    return factionIds.map((id) => {
      const faction = factions.find((entry) => entry.id === id);
      if (!faction) throw new InvalidFields([{ field: 'factionIds', message: `Unknown faction ${id}` }]);
      return { id, name: faction.name };
    });
  }

  private async areasWithFaction(blueprintId: number, factionId: number): Promise<AreaWithDetailsReturn[]> {
    const areas = await this.worldService.getAreasByCampaignId(blueprintId);

    return areas.filter((area) => area.factions?.some((faction) => faction.id === factionId));
  }

  private async getArea(blueprintId: number, areaId: number): Promise<AreaWithDetailsReturn> {
    const areas = await this.worldService.getAreasByCampaignId(blueprintId);

    return areas.find((area) => area.id === areaId) as AreaWithDetailsReturn;
  }

  private async getPoi(blueprintId: number, poiId: number): Promise<POIWithLoreReturn> {
    const areas = await this.worldService.getAreasByCampaignId(blueprintId);

    return areas.flatMap((area) => area.pois).find((poi) => poi.id === poiId) as POIWithLoreReturn;
  }

  private async requireAreaForPoi(blueprintId: number, areaId: number): Promise<void> {
    const areas = await this.worldService.getAreasByMapId(await this.requireMapId(blueprintId));
    if (!areas.some((area) => area.id === areaId)) {
      throw new InvalidFields([{ field: 'areaId', message: 'Unknown area' }]);
    }
  }

  private async withSpellIds(classes: ClassDataReturn[]): Promise<WorkshopClassReturn[]> {
    const links = await this.classService.getSpellLinksByClassIds(classes.map((cls) => cls.id));

    return classes.map((cls) => ({
      ...cls,
      spellIds: links.filter((link) => link.classId === cls.id).map((link) => link.spellId),
    }));
  }

  private async requireSpells(blueprintId: number, spellIds: number[]): Promise<void> {
    if (spellIds.length === 0) return;

    const known = new Set((await this.spellService.getByCampaignId(blueprintId)).map((spell) => spell.id));
    if (spellIds.some((id) => !known.has(id))) {
      throw new InvalidFields([{ field: 'spellIds', message: 'Unknown spell' }]);
    }
  }

  /** The NPC, its place and its combat profile are one form, so they are saved together. */
  private async saveNpc(blueprintId: number, npcId: number | null, data: NpcDTO): Promise<NpcWithDetailsReturn> {
    const races = await this.raceService.getByCampaignId(blueprintId);
    if (!races.some((race) => race.id === data.raceId)) {
      throw new InvalidFields([{ field: 'raceId', message: 'Unknown race' }]);
    }
    const location = data.location ? await this.resolveLocation(blueprintId, data.location) : null;

    const savedId = await sequelize.transaction(async (transaction) => {
      let id = npcId;
      if (id === null) {
        id = (await this.npcService.create(data, blueprintId, transaction)).id;
      } else {
        await this.npcService.replace(id, blueprintId, data, transaction);
        await this.worldService.removeNpcPlacement(id, transaction);
        await this.npcService.deleteCombatProfile(id, transaction);
      }

      if (location) {
        await this.worldService.linkNpcToPOI(id, location.poiId, location.position, transaction);
      }
      if (data.combatProfile) {
        await this.npcService.createCombatProfile(
          { ...data.combatProfile, npcId: id, hp: data.combatProfile.maxHp },
          transaction
        );
      }
      return id;
    });

    const npcs = await this.npcService.getByCampaignId(blueprintId);

    return npcs.find((npc) => npc.id === savedId) as NpcWithDetailsReturn;
  }

  /** A position only means something on a drawn map, and only on a tile that can be stood on. */
  private async resolveLocation(
    blueprintId: number,
    location: NonNullable<NpcDTO['location']>
  ): Promise<{ poiId: number; position: string | null }> {
    const areas = await this.worldService.getAreasByCampaignId(blueprintId);
    const poi = areas.flatMap((area) => area.pois).find((entry) => entry.id === location.poiId);
    if (!poi) throw new InvalidFields([{ field: 'location.poiId', message: 'Unknown place' }]);

    if (!poi.map || !location.position) return { poiId: poi.id, position: null };

    if (!isWalkable(parsePoiMap(poi.map, poi.tileDisplay), location.position)) {
      throw new InvalidFields([{ field: 'location.position', message: 'No one can stand on that tile' }]);
    }

    return { poiId: poi.id, position: JSON.stringify(location.position) };
  }
}
