import sequelize from '@/config/database';

// services
import { IBlueprintService } from '@/services/blueprint.service';
import { IBlueprintPlaceService } from '@/services/blueprintPlace.service';
import { IBlueprintClassService } from '@/services/blueprintClass.service';
import { IBlueprintEntryService } from '@/services/blueprintEntry.service';
import { IClassService } from '@/services/classService';

// interfaces
import { ClassDataReturn } from '@/interfaces/IClass';
import { FactionDataReturn } from '@/interfaces/IFaction';
import { ItemDataReturn } from '@/interfaces/IItem';
import { NpcWithDetailsReturn } from '@/interfaces/INpc';
import { RaceDataReturn } from '@/interfaces/IRace';
import { SpellDataReturn } from '@/interfaces/ISpell';
import { WorldChartReturn } from '@/interfaces/IWorld';
import {
  BlueprintAreaReturn,
  BlueprintCounts,
  BlueprintDataReturn,
  BlueprintDetail,
  BlueprintDTO,
  BlueprintFactionRecord,
  BlueprintItemRecord,
  BlueprintMonsterRecord,
  BlueprintMonsterReturn,
  BlueprintNpcData,
  BlueprintNpcRecord,
  BlueprintRaceRecord,
  BlueprintSpellRecord,
  BlueprintSummary,
  BlueprintWorldReturn,
  FactionDTO,
  ItemDTO,
  MonsterDTO,
  RaceDTO,
  Readiness,
  ReadinessIssue,
  SpellDTO,
  WorldDTO,
} from '@/interfaces/IWorkshop';

// utils
import { ReadinessCodeEnum, WorkshopModuleEnum } from '@/utils/enums';

export interface IBlueprintOrchestration {
  list(accountId: string): Promise<BlueprintSummary[]>;
  create(accountId: string, data: BlueprintDTO): Promise<BlueprintDetail>;
  get(blueprintId: number, accountId: string): Promise<BlueprintDetail>;
  update(blueprintId: number, accountId: string, data: BlueprintDTO): Promise<BlueprintDetail>;
  remove(blueprintId: number, accountId: string): Promise<void>;
  saveWorld(blueprintId: number, accountId: string, data: WorldDTO): Promise<BlueprintWorldReturn>;
  /** The drawn world map of a blueprint already known to be the caller's */
  getChartOf(blueprintId: number): Promise<WorldChartReturn | null>;
}

/** The services of the lists a blueprint holds */
export type BlueprintEntryServices = {
  factions: IBlueprintEntryService<FactionDTO, BlueprintFactionRecord, FactionDataReturn>;
  races: IBlueprintEntryService<RaceDTO, BlueprintRaceRecord, RaceDataReturn>;
  spells: IBlueprintEntryService<SpellDTO, BlueprintSpellRecord, SpellDataReturn>;
  items: IBlueprintEntryService<ItemDTO, BlueprintItemRecord, ItemDataReturn>;
  monsters: IBlueprintEntryService<MonsterDTO, BlueprintMonsterRecord, BlueprintMonsterReturn>;
  npcs: IBlueprintEntryService<BlueprintNpcData, BlueprintNpcRecord, NpcWithDetailsReturn>;
};

/** What the counts and the readiness of a blueprint are read from */
type BlueprintContent = {
  world: BlueprintWorldReturn | null;
  areas: BlueprintAreaReturn[];
  chart: WorldChartReturn | null;
  classes: ClassDataReturn[];
  /** Spell levels each class can cast, by class id */
  spellLevelsByClassId: Map<number, Set<number>>;
  counts: BlueprintCounts;
};

export class BlueprintOrchestration implements IBlueprintOrchestration {
  constructor(
    private blueprintService: IBlueprintService,
    private placeService: IBlueprintPlaceService,
    private classService: IBlueprintClassService,
    private entries: BlueprintEntryServices,
    private campaignClassService: IClassService
  ) {}

  async list(accountId: string): Promise<BlueprintSummary[]> {
    const blueprints = await this.blueprintService.list(accountId);

    return await Promise.all(
      blueprints.map(async (blueprint) => {
        const content = await this.loadContent(blueprint.id);
        return this.toSummary(blueprint, content, this.assess(content));
      })
    );
  }

  async create(accountId: string, data: BlueprintDTO): Promise<BlueprintDetail> {
    const blueprint = await this.blueprintService.create(accountId, data);

    return await this.get(blueprint.id, accountId);
  }

  async get(blueprintId: number, accountId: string): Promise<BlueprintDetail> {
    const blueprint = await this.blueprintService.get(blueprintId, accountId);
    const content = await this.loadContent(blueprint.id);
    const readiness = this.assess(content);

    return { ...this.toSummary(blueprint, content, readiness), world: content.world, readiness };
  }

  async update(blueprintId: number, accountId: string, data: BlueprintDTO): Promise<BlueprintDetail> {
    await this.blueprintService.update(blueprintId, accountId, data);

    return await this.get(blueprintId, accountId);
  }

  async remove(blueprintId: number, accountId: string): Promise<void> {
    await this.blueprintService.delete(blueprintId, accountId);
  }

  async saveWorld(blueprintId: number, accountId: string, data: WorldDTO): Promise<BlueprintWorldReturn> {
    await this.blueprintService.get(blueprintId, accountId);
    await sequelize.transaction((transaction) => this.blueprintService.saveWorld(blueprintId, data, transaction));

    return (await this.blueprintService.getWorld(blueprintId)) as BlueprintWorldReturn;
  }

  async getChartOf(blueprintId: number): Promise<WorldChartReturn | null> {
    const widthKm = await this.blueprintService.getChartWidth(blueprintId);

    return widthKm === null ? null : await this.placeService.getChart(blueprintId, widthKm);
  }

  private async loadContent(blueprintId: number): Promise<BlueprintContent> {
    const [world, areas, chart, classes, spells, factions, races, npcs, items, monsters] = await Promise.all([
      this.blueprintService.getWorld(blueprintId),
      this.placeService.getAreas(blueprintId),
      this.getChartOf(blueprintId),
      this.classService.list(blueprintId),
      this.entries.spells.list(blueprintId),
      this.entries.factions.count(blueprintId),
      this.entries.races.count(blueprintId),
      this.entries.npcs.count(blueprintId),
      this.entries.items.count(blueprintId),
      this.entries.monsters.count(blueprintId),
    ]);

    const spellLevelById = new Map(spells.map((spell) => [spell.id, spell.level]));
    const spellLevelsByClassId = new Map<number, Set<number>>();
    for (const link of await this.classService.getSpellLinks(classes.map((cls) => cls.id))) {
      const level = spellLevelById.get(link.spellId);
      if (level === undefined) continue;
      spellLevelsByClassId.set(link.classId, (spellLevelsByClassId.get(link.classId) ?? new Set()).add(level));
    }

    return {
      world,
      areas,
      chart,
      classes,
      spellLevelsByClassId,
      counts: {
        areas: areas.length,
        pois: areas.reduce((sum, area) => sum + area.pois.length, 0),
        factions,
        classes: classes.length,
        races,
        npcs,
        items,
        spells: spells.length,
        monsters,
      },
    };
  }

  private assess(content: BlueprintContent): Readiness {
    const blockers: ReadinessIssue[] = [];
    const warnings: ReadinessIssue[] = [];
    const add = (
      list: ReadinessIssue[],
      code: ReadinessCodeEnum,
      module: WorkshopModuleEnum,
      params: ReadinessIssue['params'] = {}
    ): void => {
      list.push({ code, module, params });
    };

    const { counts, areas, chart } = content;
    const pois = areas.flatMap((area) => area.pois);

    if (!content.world) add(blockers, ReadinessCodeEnum.WORLD_MISSING, WorkshopModuleEnum.WORLD);
    if (counts.areas === 0) add(blockers, ReadinessCodeEnum.AREA_MISSING, WorkshopModuleEnum.WORLD);
    if (!pois.some((poi) => poi.map)) add(blockers, ReadinessCodeEnum.POI_WITH_MAP_MISSING, WorkshopModuleEnum.WORLD);
    if (counts.races === 0) add(blockers, ReadinessCodeEnum.RACE_MISSING, WorkshopModuleEnum.RACES);
    if (counts.classes === 0) add(blockers, ReadinessCodeEnum.CLASS_MISSING, WorkshopModuleEnum.CLASSES);

    if (counts.factions === 0) add(warnings, ReadinessCodeEnum.FACTIONS_EMPTY, WorkshopModuleEnum.FACTIONS);
    if (counts.npcs === 0) add(warnings, ReadinessCodeEnum.NPCS_EMPTY, WorkshopModuleEnum.NPCS);
    if (counts.items === 0) add(warnings, ReadinessCodeEnum.ITEMS_EMPTY, WorkshopModuleEnum.ITEMS);

    const withoutMap = pois.filter((poi) => !poi.map).length;
    if (withoutMap > 0) {
      add(warnings, ReadinessCodeEnum.POI_WITHOUT_MAP, WorkshopModuleEnum.WORLD, { count: withoutMap });
    }

    // Drawing the world map is optional, so this only speaks up once there is one
    const unplaced = chart ? counts.areas + counts.pois - chart.areas.length - chart.pois.length : 0;
    if (unplaced > 0) {
      add(warnings, ReadinessCodeEnum.NOT_ON_WORLD_MAP, WorkshopModuleEnum.WORLD, { count: unplaced });
    }

    for (const cls of this.campaignClassService.getSpellcasterClasses(content.classes)) {
      const levels = content.spellLevelsByClassId.get(cls.id);
      if (!levels?.has(0) || !levels.has(1)) {
        add(warnings, ReadinessCodeEnum.CASTER_WITHOUT_SPELLS, WorkshopModuleEnum.CLASSES, { className: cls.name });
      }
    }

    return { blockers, warnings };
  }

  private toSummary(
    blueprint: BlueprintDataReturn,
    content: BlueprintContent,
    readiness: Readiness
  ): BlueprintSummary {
    return {
      id: blueprint.id,
      name: blueprint.name,
      language: blueprint.language,
      themePrompt: blueprint.themePrompt,
      worldDescription: content.world?.description ?? null,
      counts: content.counts,
      isReady: readiness.blockers.length === 0,
      createdAt: blueprint.createdAt,
    };
  }
}
