// config
import sequelize from '@/config/database';

// orchestration
import type { BlueprintEntryServices } from '@/orchestration/workshop/blueprintOrchestration';

// services
import { IBlueprintService } from '@/services/blueprint.service';
import { IBlueprintPlaceService, AreaPlacement } from '@/services/blueprintPlace.service';
import { IBlueprintClassService } from '@/services/blueprintClass.service';
import { IBlueprintEntryService } from '@/services/blueprintEntry.service';

// interfaces
import { ClassDataReturn } from '@/interfaces/IClass';
import { FactionDataReturn } from '@/interfaces/IFaction';
import { ItemDataReturn } from '@/interfaces/IItem';
import { NpcWithDetailsReturn } from '@/interfaces/INpc';
import { RaceDataReturn } from '@/interfaces/IRace';
import { SpellDataReturn } from '@/interfaces/ISpell';
import {
  AreaDTO,
  BlueprintAreaReturn,
  BlueprintMonsterReturn,
  BlueprintNpcData,
  BlueprintPoiReturn,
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
  listAreas(blueprintId: number, accountId: string): Promise<BlueprintAreaReturn[]>;
  createArea(blueprintId: number, accountId: string, data: AreaDTO): Promise<BlueprintAreaReturn>;
  updateArea(blueprintId: number, accountId: string, areaId: number, data: AreaDTO): Promise<BlueprintAreaReturn>;
  removeArea(blueprintId: number, accountId: string, areaId: number): Promise<DeletedAreaReturn>;
  createPoi(blueprintId: number, accountId: string, data: PoiDTO): Promise<BlueprintPoiReturn>;
  updatePoi(blueprintId: number, accountId: string, poiId: number, data: PoiDTO): Promise<BlueprintPoiReturn>;
  removePoi(blueprintId: number, accountId: string, poiId: number): Promise<void>;
  readonly factions: IWorkshopModule<FactionDTO, FactionDataReturn>;
  readonly races: IWorkshopModule<RaceDTO, RaceDataReturn>;
  readonly classes: IWorkshopModule<ClassDTO, WorkshopClassReturn>;
  readonly spells: IWorkshopModule<SpellDTO, SpellDataReturn>;
  readonly items: IWorkshopModule<ItemDTO, ItemDataReturn>;
  readonly npcs: IWorkshopModule<NpcDTO, NpcWithDetailsReturn>;
  readonly monsters: IWorkshopModule<MonsterDTO, BlueprintMonsterReturn>;
}

export class BlueprintContentOrchestration implements IBlueprintContentOrchestration {
  constructor(
    private blueprintService: IBlueprintService,
    private placeService: IBlueprintPlaceService,
    private classService: IBlueprintClassService,
    private entries: BlueprintEntryServices
  ) {}

  // ------------------------------------------
  // Areas
  // ------------------------------------------

  async listAreas(blueprintId: number, accountId: string): Promise<BlueprintAreaReturn[]> {
    await this.requireBlueprint(blueprintId, accountId);

    return await this.placeService.getAreas(blueprintId);
  }

  async createArea(blueprintId: number, accountId: string, data: AreaDTO): Promise<BlueprintAreaReturn> {
    await this.requireBlueprint(blueprintId, accountId);
    await this.requireWorld(blueprintId);
    const areas = await this.placeService.getAreas(blueprintId);
    const parent = this.findParent(areas, data.parentAreaId);
    await this.requireFactions(blueprintId, data.factionIds);

    const areaId = await sequelize.transaction((transaction) =>
      this.placeService.createArea(blueprintId, data, this.placeUnder(parent, data.name), transaction)
    );

    return await this.getArea(blueprintId, areaId);
  }

  /** Moving or renaming an area also rewrites the depth and path of everything under it. */
  async updateArea(
    blueprintId: number,
    accountId: string,
    areaId: number,
    data: AreaDTO
  ): Promise<BlueprintAreaReturn> {
    await this.requireBlueprint(blueprintId, accountId);
    const areas = await this.placeService.getAreas(blueprintId);
    if (!areas.some((area) => area.id === areaId)) throw new DataNotFound('Area not found');

    const subtree = this.subtreeOf(areas, areaId);
    if (data.parentAreaId !== null && subtree.some((area) => area.id === data.parentAreaId)) {
      throw new NotValid('An area cannot be moved into itself or one of its sub-areas');
    }
    const parent = this.findParent(areas, data.parentAreaId);
    await this.requireFactions(blueprintId, data.factionIds);
    const placement = this.placeUnder(parent, data.name);

    await sequelize.transaction(async (transaction) => {
      await this.placeService.replaceArea(areaId, data, placement, transaction);

      // The subtree lists every parent before its children
      const placed = new Map([[areaId, placement]]);
      for (const child of subtree.slice(1)) {
        const childPlacement = this.placeUnder(placed.get(child.parentAreaId as number), child.name);
        placed.set(child.id, childPlacement);
        await this.placeService.moveArea(child.id, childPlacement, transaction);
      }
    });

    return await this.getArea(blueprintId, areaId);
  }

  async removeArea(blueprintId: number, accountId: string, areaId: number): Promise<DeletedAreaReturn> {
    await this.requireBlueprint(blueprintId, accountId);
    const areas = await this.placeService.getAreas(blueprintId);
    if (!areas.some((area) => area.id === areaId)) throw new DataNotFound('Area not found');

    // Counted before the delete takes them along
    const subtree = this.subtreeOf(areas, areaId);
    const deletedPois = subtree.reduce((sum, area) => sum + area.pois.length, 0);
    await this.placeService.deleteArea(areaId);

    return { deletedAreas: subtree.length, deletedPois };
  }

  // ------------------------------------------
  // POIs
  // ------------------------------------------

  async createPoi(blueprintId: number, accountId: string, data: PoiDTO): Promise<BlueprintPoiReturn> {
    await this.requireBlueprint(blueprintId, accountId);
    await this.requireAreaForPoi(blueprintId, data.areaId);
    const poiId = await this.placeService.createPoi(data);

    return await this.placeService.getPoi(poiId, blueprintId);
  }

  /** The tilemap is not part of this form: it stays as it is. */
  async updatePoi(blueprintId: number, accountId: string, poiId: number, data: PoiDTO): Promise<BlueprintPoiReturn> {
    await this.requireBlueprint(blueprintId, accountId);
    await this.placeService.getPoi(poiId, blueprintId);
    await this.requireAreaForPoi(blueprintId, data.areaId);
    await this.placeService.replacePoi(poiId, data);

    return await this.placeService.getPoi(poiId, blueprintId);
  }

  async removePoi(blueprintId: number, accountId: string, poiId: number): Promise<void> {
    await this.requireBlueprint(blueprintId, accountId);
    await this.placeService.getPoi(poiId, blueprintId);
    await this.placeService.deletePoi(poiId);
  }

  // ------------------------------------------
  // Modules
  // ------------------------------------------

  readonly factions = this.moduleOf<FactionDTO, FactionDataReturn>(() => this.entries.factions);

  readonly spells = this.moduleOf<SpellDTO, SpellDataReturn>(() => this.entries.spells);

  readonly items = this.moduleOf<ItemDTO, ItemDataReturn>(() => this.entries.items);

  readonly monsters = this.moduleOf<MonsterDTO, BlueprintMonsterReturn>(() => this.entries.monsters);

  readonly races: IWorkshopModule<RaceDTO, RaceDataReturn> = {
    ...this.moduleOf<RaceDTO, RaceDataReturn>(() => this.entries.races),
    remove: async (blueprintId, accountId, id) => {
      await this.requireBlueprint(blueprintId, accountId);
      const users = (await this.entries.npcs.list(blueprintId)).filter((npc) => npc.raceId === id);
      if (users.length > 0) {
        throw new Conflict(`This race is used by: ${users.map((npc) => npc.name).join(', ')}`);
      }
      await this.entries.races.delete(id, blueprintId);
    },
  };

  readonly npcs: IWorkshopModule<NpcDTO, NpcWithDetailsReturn> = {
    list: async (blueprintId, accountId) => {
      await this.requireBlueprint(blueprintId, accountId);
      return await this.entries.npcs.list(blueprintId);
    },
    create: async (blueprintId, accountId, data) => {
      await this.requireBlueprint(blueprintId, accountId);
      return await this.entries.npcs.create(blueprintId, await this.checkNpc(blueprintId, data));
    },
    update: async (blueprintId, accountId, id, data) => {
      await this.requireBlueprint(blueprintId, accountId);
      return await this.entries.npcs.replace(id, blueprintId, await this.checkNpc(blueprintId, data));
    },
    remove: async (blueprintId, accountId, id) => {
      await this.requireBlueprint(blueprintId, accountId);
      await this.entries.npcs.delete(id, blueprintId);
    },
  };

  readonly classes: IWorkshopModule<ClassDTO, WorkshopClassReturn> = {
    list: async (blueprintId, accountId) => {
      await this.requireBlueprint(blueprintId, accountId);
      return await this.withSpellIds(await this.classService.list(blueprintId));
    },
    create: async (blueprintId, accountId, data) => {
      await this.requireBlueprint(blueprintId, accountId);
      await this.requireSpells(blueprintId, data.spellIds);
      const cls = await sequelize.transaction((transaction) =>
        this.classService.create(blueprintId, data, transaction)
      );
      return { ...cls, spellIds: data.spellIds };
    },
    update: async (blueprintId, accountId, id, data) => {
      await this.requireBlueprint(blueprintId, accountId);
      await this.requireSpells(blueprintId, data.spellIds);
      const cls = await sequelize.transaction((transaction) =>
        this.classService.replace(id, blueprintId, data, transaction)
      );
      return { ...cls, spellIds: data.spellIds };
    },
    remove: async (blueprintId, accountId, id) => {
      await this.requireBlueprint(blueprintId, accountId);
      await this.classService.delete(id, blueprintId);
    },
  };

  // ------------------------------------------
  // Helpers
  // ------------------------------------------

  /** The four calls of a list with no rules of its own. The service is read late: this runs while fields are set. */
  private moduleOf<TData, TReturn>(
    service: () => IBlueprintEntryService<TData, object, TReturn>
  ): IWorkshopModule<TData, TReturn> {
    return {
      list: async (blueprintId, accountId) => {
        await this.requireBlueprint(blueprintId, accountId);
        return await service().list(blueprintId);
      },
      create: async (blueprintId, accountId, data) => {
        await this.requireBlueprint(blueprintId, accountId);
        return await service().create(blueprintId, data);
      },
      update: async (blueprintId, accountId, id, data) => {
        await this.requireBlueprint(blueprintId, accountId);
        return await service().replace(id, blueprintId, data);
      },
      remove: async (blueprintId, accountId, id) => {
        await this.requireBlueprint(blueprintId, accountId);
        await service().delete(id, blueprintId);
      },
    };
  }

  private async requireBlueprint(blueprintId: number, accountId: string): Promise<void> {
    await this.blueprintService.get(blueprintId, accountId);
  }

  private async requireWorld(blueprintId: number): Promise<void> {
    if (!(await this.blueprintService.getWorld(blueprintId))) throw new NotValid('Save the world first');
  }

  private findParent(areas: BlueprintAreaReturn[], parentAreaId: number | null): BlueprintAreaReturn | undefined {
    if (parentAreaId === null) return undefined;

    const parent = areas.find((area) => area.id === parentAreaId);
    if (!parent) throw new InvalidFields([{ field: 'parentAreaId', message: 'Unknown area' }]);

    return parent;
  }

  private placeUnder(parent: { depth: number; path: string | null } | undefined, name: string): AreaPlacement {
    return {
      depth: parent ? parent.depth + 1 : 0,
      path: (parent ? `${parent.path}/${name}` : name).slice(0, MAX_AREA_PATH_LENGTH),
    };
  }

  /** The area itself, then everything under it, parents always before their children */
  private subtreeOf(areas: BlueprintAreaReturn[], areaId: number): BlueprintAreaReturn[] {
    const subtree = areas.filter((area) => area.id === areaId);
    for (let index = 0; index < subtree.length; index++) {
      subtree.push(...areas.filter((area) => area.parentAreaId === subtree[index].id));
    }

    return subtree;
  }

  private async requireFactions(blueprintId: number, factionIds: number[]): Promise<void> {
    if (factionIds.length === 0) return;

    const known = new Set((await this.entries.factions.list(blueprintId)).map((faction) => faction.id));
    const unknown = factionIds.find((id) => !known.has(id));
    if (unknown !== undefined) {
      throw new InvalidFields([{ field: 'factionIds', message: `Unknown faction ${unknown}` }]);
    }
  }

  private async getArea(blueprintId: number, areaId: number): Promise<BlueprintAreaReturn> {
    const areas = await this.placeService.getAreas(blueprintId);

    return areas.find((area) => area.id === areaId) as BlueprintAreaReturn;
  }

  private async requireAreaForPoi(blueprintId: number, areaId: number): Promise<void> {
    await this.requireWorld(blueprintId);
    const areas = await this.placeService.getAreas(blueprintId);
    if (!areas.some((area) => area.id === areaId)) {
      throw new InvalidFields([{ field: 'areaId', message: 'Unknown area' }]);
    }
  }

  private async withSpellIds(classes: ClassDataReturn[]): Promise<WorkshopClassReturn[]> {
    const links = await this.classService.getSpellLinks(classes.map((cls) => cls.id));

    return classes.map((cls) => ({
      ...cls,
      spellIds: links.filter((link) => link.classId === cls.id).map((link) => link.spellId),
    }));
  }

  private async requireSpells(blueprintId: number, spellIds: number[]): Promise<void> {
    if (spellIds.length === 0) return;

    const known = new Set((await this.entries.spells.list(blueprintId)).map((spell) => spell.id));
    if (spellIds.some((id) => !known.has(id))) {
      throw new InvalidFields([{ field: 'spellIds', message: 'Unknown spell' }]);
    }
  }

  /** Its race and its place must belong to this blueprint. */
  private async checkNpc(blueprintId: number, data: NpcDTO): Promise<BlueprintNpcData> {
    const races = await this.entries.races.list(blueprintId);
    if (!races.some((race) => race.id === data.raceId)) {
      throw new InvalidFields([{ field: 'raceId', message: 'Unknown race' }]);
    }
    const { location, ...npc } = data;

    return { ...npc, ...(await this.resolveLocation(blueprintId, location)) };
  }

  /** A position only means something on a drawn map, and only on a tile that can be stood on. */
  private async resolveLocation(
    blueprintId: number,
    location: NpcDTO['location']
  ): Promise<{ poiId: number | null; position: string | null }> {
    if (!location) return { poiId: null, position: null };

    const areas = await this.placeService.getAreas(blueprintId);
    const poi = areas.flatMap((area) => area.pois).find((entry) => entry.id === location.poiId);
    if (!poi) throw new InvalidFields([{ field: 'location.poiId', message: 'Unknown place' }]);

    if (!poi.map || !location.position) return { poiId: poi.id, position: null };

    if (!isWalkable(parsePoiMap(poi.map, poi.tileDisplay), location.position)) {
      throw new InvalidFields([{ field: 'location.position', message: 'No one can stand on that tile' }]);
    }

    return { poiId: poi.id, position: JSON.stringify(location.position) };
  }
}
