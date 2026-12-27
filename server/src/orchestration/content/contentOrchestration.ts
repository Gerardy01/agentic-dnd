// config
import sequelize from '@/config/database';

// services
import { IContentWorldService } from '@/services/blueprint.service';
import { IContentPlaceService, AreaPlacement } from '@/services/blueprintPlace.service';
import { IContentClassService } from '@/services/contentClass.service';
import { IContentEntryService, IContentNpcService } from '@/services/contentEntry.service';
import { CharacterUsage, ICharacterUsageService } from '@/services/characterUsage.service';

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
  BlueprintDataReturn,
  BlueprintMonsterReturn,
  BlueprintNpcData,
  BlueprintPoiReturn,
  BlueprintWorldReturn,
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
  WorldDTO,
} from '@/interfaces/IWorkshop';

// constants
import { MAX_AREA_PATH_LENGTH } from '@/constants/workshopRules';

// utils
import { Conflict, DataNotFound, InvalidFields, NotValid } from '@/utils/exceptions';
import { isWalkable, parsePoiMap } from '@/utils/poiMap';

/** Whose content it is: returns the owner when this account may edit it, throws otherwise */
export interface IContentGuard {
  /** @throws DataNotFound @throws Conflict */
  get(ownerId: number, accountId: string): Promise<BlueprintDataReturn>;
}

/** The services of the lists a blueprint or a campaign holds */
export type ContentEntryServices = {
  factions: IContentEntryService<FactionDTO, FactionDataReturn>;
  races: IContentEntryService<RaceDTO, RaceDataReturn>;
  spells: IContentEntryService<SpellDTO, SpellDataReturn>;
  items: IContentEntryService<ItemDTO, ItemDataReturn>;
  monsters: IContentEntryService<MonsterDTO, BlueprintMonsterReturn>;
  npcs: IContentNpcService;
};

/** The four calls every module has */
export interface IWorkshopModule<TData, TReturn> {
  list(ownerId: number, accountId: string): Promise<TReturn[]>;
  create(ownerId: number, accountId: string, data: TData): Promise<TReturn>;
  update(ownerId: number, accountId: string, id: number, data: TData): Promise<TReturn>;
  remove(ownerId: number, accountId: string, id: number): Promise<void>;
}

export interface IContentOrchestration {
  getWorld(ownerId: number, accountId: string): Promise<BlueprintWorldReturn | null>;
  saveWorld(ownerId: number, accountId: string, data: WorldDTO): Promise<BlueprintWorldReturn>;
  listAreas(ownerId: number, accountId: string): Promise<BlueprintAreaReturn[]>;
  createArea(ownerId: number, accountId: string, data: AreaDTO): Promise<BlueprintAreaReturn>;
  updateArea(ownerId: number, accountId: string, areaId: number, data: AreaDTO): Promise<BlueprintAreaReturn>;
  removeArea(ownerId: number, accountId: string, areaId: number): Promise<DeletedAreaReturn>;
  createPoi(ownerId: number, accountId: string, data: PoiDTO): Promise<BlueprintPoiReturn>;
  updatePoi(ownerId: number, accountId: string, poiId: number, data: PoiDTO): Promise<BlueprintPoiReturn>;
  removePoi(ownerId: number, accountId: string, poiId: number): Promise<void>;
  readonly factions: IWorkshopModule<FactionDTO, FactionDataReturn>;
  readonly races: IWorkshopModule<RaceDTO, RaceDataReturn>;
  readonly classes: IWorkshopModule<ClassDTO, WorkshopClassReturn>;
  readonly spells: IWorkshopModule<SpellDTO, SpellDataReturn>;
  readonly items: IWorkshopModule<ItemDTO, ItemDataReturn>;
  readonly npcs: IWorkshopModule<NpcDTO, NpcWithDetailsReturn>;
  readonly monsters: IWorkshopModule<MonsterDTO, BlueprintMonsterReturn>;
}

/**
 * Editing the content of a blueprint, or of a campaign that has not started. The rules are the same;
 * the guard and the services decide which of the two it is.
 */
export class ContentOrchestration implements IContentOrchestration {
  constructor(
    private guard: IContentGuard,
    private worldService: IContentWorldService,
    private placeService: IContentPlaceService,
    private classService: IContentClassService,
    private entries: ContentEntryServices,
    /** Only a campaign has characters */
    private characterUsage: ICharacterUsageService | null = null
  ) {}

  // ------------------------------------------
  // World
  // ------------------------------------------

  async getWorld(ownerId: number, accountId: string): Promise<BlueprintWorldReturn | null> {
    await this.requireOwner(ownerId, accountId);

    return await this.worldService.getWorld(ownerId);
  }

  async saveWorld(ownerId: number, accountId: string, data: WorldDTO): Promise<BlueprintWorldReturn> {
    await this.requireOwner(ownerId, accountId);
    await sequelize.transaction((transaction) => this.worldService.saveWorld(ownerId, data, transaction));

    return (await this.worldService.getWorld(ownerId)) as BlueprintWorldReturn;
  }

  // ------------------------------------------
  // Areas
  // ------------------------------------------

  async listAreas(ownerId: number, accountId: string): Promise<BlueprintAreaReturn[]> {
    await this.requireOwner(ownerId, accountId);

    return await this.placeService.getAreas(ownerId);
  }

  async createArea(ownerId: number, accountId: string, data: AreaDTO): Promise<BlueprintAreaReturn> {
    await this.requireOwner(ownerId, accountId);
    await this.requireWorld(ownerId);
    const areas = await this.placeService.getAreas(ownerId);
    const parent = this.findParent(areas, data.parentAreaId);
    await this.requireFactions(ownerId, data.factionIds);

    const areaId = await sequelize.transaction((transaction) =>
      this.placeService.createArea(ownerId, data, this.placeUnder(parent, data.name), transaction)
    );

    return await this.getArea(ownerId, areaId);
  }

  /** Moving or renaming an area also rewrites the depth and path of everything under it. */
  async updateArea(
    ownerId: number,
    accountId: string,
    areaId: number,
    data: AreaDTO
  ): Promise<BlueprintAreaReturn> {
    await this.requireOwner(ownerId, accountId);
    const areas = await this.placeService.getAreas(ownerId);
    if (!areas.some((area) => area.id === areaId)) throw new DataNotFound('Area not found');

    const subtree = this.subtreeOf(areas, areaId);
    if (data.parentAreaId !== null && subtree.some((area) => area.id === data.parentAreaId)) {
      throw new NotValid('An area cannot be moved into itself or one of its sub-areas');
    }
    const parent = this.findParent(areas, data.parentAreaId);
    await this.requireFactions(ownerId, data.factionIds);
    const placement = this.placeUnder(parent, data.name);

    await sequelize.transaction(async (transaction) => {
      await this.placeService.replaceArea(areaId, ownerId, data, placement, transaction);

      // The subtree lists every parent before its children
      const placed = new Map([[areaId, placement]]);
      for (const child of subtree.slice(1)) {
        const childPlacement = this.placeUnder(placed.get(child.parentAreaId as number), child.name);
        placed.set(child.id, childPlacement);
        await this.placeService.moveArea(child.id, childPlacement, transaction);
      }
    });

    return await this.getArea(ownerId, areaId);
  }

  async removeArea(ownerId: number, accountId: string, areaId: number): Promise<DeletedAreaReturn> {
    await this.requireOwner(ownerId, accountId);
    const areas = await this.placeService.getAreas(ownerId);
    if (!areas.some((area) => area.id === areaId)) throw new DataNotFound('Area not found');

    // Counted before the delete takes them along
    const subtree = this.subtreeOf(areas, areaId);
    const deletedPois = subtree.reduce((sum, area) => sum + area.pois.length, 0);
    await sequelize.transaction((transaction) => this.placeService.deleteArea(areaId, ownerId, transaction));

    return { deletedAreas: subtree.length, deletedPois };
  }

  // ------------------------------------------
  // POIs
  // ------------------------------------------

  async createPoi(ownerId: number, accountId: string, data: PoiDTO): Promise<BlueprintPoiReturn> {
    await this.requireOwner(ownerId, accountId);
    await this.requireAreaForPoi(ownerId, data.areaId);
    const poiId = await sequelize.transaction((transaction) => this.placeService.createPoi(ownerId, data, transaction));

    return await this.placeService.getPoi(poiId, ownerId);
  }

  /** The tilemap is not part of this form: it stays as it is. */
  async updatePoi(ownerId: number, accountId: string, poiId: number, data: PoiDTO): Promise<BlueprintPoiReturn> {
    await this.requireOwner(ownerId, accountId);
    await this.placeService.getPoi(poiId, ownerId);
    await this.requireAreaForPoi(ownerId, data.areaId);
    await sequelize.transaction((transaction) => this.placeService.replacePoi(poiId, ownerId, data, transaction));

    return await this.placeService.getPoi(poiId, ownerId);
  }

  async removePoi(ownerId: number, accountId: string, poiId: number): Promise<void> {
    await this.requireOwner(ownerId, accountId);
    await this.placeService.getPoi(poiId, ownerId);
    await sequelize.transaction((transaction) => this.placeService.deletePoi(poiId, ownerId, transaction));
  }

  // ------------------------------------------
  // Modules
  // ------------------------------------------

  readonly factions = this.moduleOf<FactionDTO, FactionDataReturn>(() => this.entries.factions);

  readonly spells = this.moduleOf<SpellDTO, SpellDataReturn>(
    () => this.entries.spells,
    (usage) => usage.spellIds
  );

  readonly items = this.moduleOf<ItemDTO, ItemDataReturn>(
    () => this.entries.items,
    (usage) => usage.itemIds
  );

  readonly monsters = this.moduleOf<MonsterDTO, BlueprintMonsterReturn>(() => this.entries.monsters);

  readonly races: IWorkshopModule<RaceDTO, RaceDataReturn> = {
    ...this.moduleOf<RaceDTO, RaceDataReturn>(() => this.entries.races),
    remove: async (ownerId, accountId, id) => {
      await this.requireOwner(ownerId, accountId);
      const users = (await this.entries.npcs.list(ownerId)).filter((npc) => npc.raceId === id);
      if (users.length > 0) {
        throw new Conflict(`This race is used by: ${users.map((npc) => npc.name).join(', ')}`);
      }
      await this.requireUnused(ownerId, id, (usage) => usage.raceIds);
      await sequelize.transaction((transaction) => this.entries.races.delete(id, ownerId, transaction));
    },
  };

  readonly npcs: IWorkshopModule<NpcDTO, NpcWithDetailsReturn> = {
    list: async (ownerId, accountId) => {
      await this.requireOwner(ownerId, accountId);
      return await this.entries.npcs.list(ownerId);
    },
    create: async (ownerId, accountId, data) => {
      await this.requireOwner(ownerId, accountId);
      const npc = await this.checkNpc(ownerId, data);
      return await sequelize.transaction((transaction) => this.entries.npcs.create(ownerId, npc, transaction));
    },
    update: async (ownerId, accountId, id, data) => {
      await this.requireOwner(ownerId, accountId);
      const current = (await this.entries.npcs.list(ownerId)).find((entry) => entry.id === id);
      const npc = await this.checkNpc(ownerId, data, current);
      return await sequelize.transaction((transaction) => this.entries.npcs.replace(id, ownerId, npc, transaction));
    },
    remove: async (ownerId, accountId, id) => {
      await this.requireOwner(ownerId, accountId);
      await sequelize.transaction((transaction) => this.entries.npcs.delete(id, ownerId, transaction));
    },
  };

  readonly classes: IWorkshopModule<ClassDTO, WorkshopClassReturn> = {
    list: async (ownerId, accountId) => {
      await this.requireOwner(ownerId, accountId);
      return await this.withSpellIds(await this.classService.list(ownerId));
    },
    create: async (ownerId, accountId, data) => {
      await this.requireOwner(ownerId, accountId);
      await this.requireSpells(ownerId, data.spellIds);
      const cls = await sequelize.transaction((transaction) =>
        this.classService.create(ownerId, data, transaction)
      );
      return { ...cls, spellIds: data.spellIds };
    },
    update: async (ownerId, accountId, id, data) => {
      await this.requireOwner(ownerId, accountId);
      await this.requireSpells(ownerId, data.spellIds);
      const cls = await sequelize.transaction((transaction) =>
        this.classService.replace(id, ownerId, data, transaction)
      );
      return { ...cls, spellIds: data.spellIds };
    },
    remove: async (ownerId, accountId, id) => {
      await this.requireOwner(ownerId, accountId);
      await this.requireUnused(ownerId, id, (usage) => usage.classIds);
      await sequelize.transaction((transaction) => this.classService.delete(id, ownerId, transaction));
    },
  };

  // ------------------------------------------
  // Helpers
  // ------------------------------------------

  /** The four calls of a list with no rules of its own. The service is read late: this runs while fields are set. */
  private moduleOf<TData, TReturn>(
    service: () => IContentEntryService<TData, TReturn>,
    usedIds?: (usage: CharacterUsage) => number[]
  ): IWorkshopModule<TData, TReturn> {
    return {
      list: async (ownerId, accountId) => {
        await this.requireOwner(ownerId, accountId);
        return await service().list(ownerId);
      },
      create: async (ownerId, accountId, data) => {
        await this.requireOwner(ownerId, accountId);
        return await sequelize.transaction((transaction) => service().create(ownerId, data, transaction));
      },
      update: async (ownerId, accountId, id, data) => {
        await this.requireOwner(ownerId, accountId);
        return await sequelize.transaction((transaction) => service().replace(id, ownerId, data, transaction));
      },
      remove: async (ownerId, accountId, id) => {
        await this.requireOwner(ownerId, accountId);
        if (usedIds) await this.requireUnused(ownerId, id, usedIds);
        await sequelize.transaction((transaction) => service().delete(id, ownerId, transaction));
      },
    };
  }

  private async requireOwner(ownerId: number, accountId: string): Promise<void> {
    await this.guard.get(ownerId, accountId);
  }

  private async requireUnused(ownerId: number, id: number, usedIds: (usage: CharacterUsage) => number[]): Promise<void> {
    if (!this.characterUsage) return;

    if (usedIds(await this.characterUsage.get(ownerId)).includes(id)) {
      throw new Conflict('Your character uses this. You can edit it, but not delete it.');
    }
  }

  private async requireWorld(ownerId: number): Promise<void> {
    if (!(await this.worldService.getWorld(ownerId))) throw new NotValid('Save the world first');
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

  private async requireFactions(ownerId: number, factionIds: number[]): Promise<void> {
    if (factionIds.length === 0) return;

    const known = new Set((await this.entries.factions.list(ownerId)).map((faction) => faction.id));
    const unknown = factionIds.find((id) => !known.has(id));
    if (unknown !== undefined) {
      throw new InvalidFields([{ field: 'factionIds', message: `Unknown faction ${unknown}` }]);
    }
  }

  private async getArea(ownerId: number, areaId: number): Promise<BlueprintAreaReturn> {
    const areas = await this.placeService.getAreas(ownerId);

    return areas.find((area) => area.id === areaId) as BlueprintAreaReturn;
  }

  private async requireAreaForPoi(ownerId: number, areaId: number): Promise<void> {
    await this.requireWorld(ownerId);
    const areas = await this.placeService.getAreas(ownerId);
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

  private async requireSpells(ownerId: number, spellIds: number[]): Promise<void> {
    if (spellIds.length === 0) return;

    const known = new Set((await this.entries.spells.list(ownerId)).map((spell) => spell.id));
    if (spellIds.some((id) => !known.has(id))) {
      throw new InvalidFields([{ field: 'spellIds', message: 'Unknown spell' }]);
    }
  }

  /** Its race and its place must belong to the same owner. */
  private async checkNpc(
    ownerId: number,
    data: NpcDTO,
    current?: NpcWithDetailsReturn
  ): Promise<BlueprintNpcData> {
    const races = await this.entries.races.list(ownerId);
    if (!races.some((race) => race.id === data.raceId)) {
      throw new InvalidFields([{ field: 'raceId', message: 'Unknown race' }]);
    }
    const { location, ...npc } = data;

    return { ...npc, ...(await this.resolveLocation(ownerId, location, current)) };
  }

  /**
   * A position only means something on a drawn map, and only on a tile that can be stood on. The AI does
   * not always keep to that, so an NPC that stays where it was is not refused.
   */
  private async resolveLocation(
    ownerId: number,
    location: NpcDTO['location'],
    current?: NpcWithDetailsReturn
  ): Promise<{ poiId: number | null; position: string | null }> {
    if (!location) return { poiId: null, position: null };

    const areas = await this.placeService.getAreas(ownerId);
    const poi = areas.flatMap((area) => area.pois).find((entry) => entry.id === location.poiId);
    if (!poi) throw new InvalidFields([{ field: 'location.poiId', message: 'Unknown place' }]);

    if (!poi.map || !location.position) return { poiId: poi.id, position: null };

    const hasStayed =
      current?.location?.poiId === poi.id && current.location.position === JSON.stringify(location.position);
    if (!hasStayed && !isWalkable(parsePoiMap(poi.map, poi.tileDisplay), location.position)) {
      throw new InvalidFields([{ field: 'location.position', message: 'No one can stand on that tile' }]);
    }

    return { poiId: poi.id, position: JSON.stringify(location.position) };
  }
}
