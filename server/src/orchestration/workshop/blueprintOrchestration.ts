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
import { CampaignDataReturn } from '@/interfaces/ICampaign';
import { ClassDataReturn } from '@/interfaces/IClass';
import { AreaWithDetailsReturn, WorldChartReturn } from '@/interfaces/IWorld';
import {
  BlueprintCounts,
  BlueprintDetail,
  BlueprintDTO,
  BlueprintSummary,
  BlueprintWorldReturn,
  Readiness,
  ReadinessIssue,
  WorldDTO,
} from '@/interfaces/IWorkshop';

// utils
import { CampaignKindEnum, ReadinessCodeEnum, WorkshopModuleEnum } from '@/utils/enums';

export interface IBlueprintOrchestration {
  list(accountId: string): Promise<BlueprintSummary[]>;
  create(accountId: string, data: BlueprintDTO): Promise<BlueprintDetail>;
  get(blueprintId: number, accountId: string): Promise<BlueprintDetail>;
  update(blueprintId: number, accountId: string, data: BlueprintDTO): Promise<BlueprintDetail>;
  remove(blueprintId: number, accountId: string): Promise<void>;
  saveWorld(blueprintId: number, accountId: string, data: WorldDTO): Promise<BlueprintWorldReturn>;
}

/** What the counts and the readiness of a blueprint are read from */
type BlueprintContent = {
  world: BlueprintWorldReturn | null;
  areas: AreaWithDetailsReturn[];
  chart: WorldChartReturn | null;
  classes: ClassDataReturn[];
  /** Spell levels each class can cast, by class id */
  spellLevelsByClassId: Map<number, Set<number>>;
  counts: BlueprintCounts;
};

export class BlueprintOrchestration implements IBlueprintOrchestration {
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

  async list(accountId: string): Promise<BlueprintSummary[]> {
    const blueprints = await this.campaignService.getBlueprints(accountId);

    return await Promise.all(
      blueprints.map(async (blueprint) => {
        const content = await this.loadContent(blueprint.id);
        return this.toSummary(blueprint, content, this.assess(content));
      })
    );
  }

  async create(accountId: string, data: BlueprintDTO): Promise<BlueprintDetail> {
    const blueprint = await this.campaignService.create({ ...data, kind: CampaignKindEnum.BLUEPRINT }, accountId);

    return await this.get(blueprint.id, accountId);
  }

  async get(blueprintId: number, accountId: string): Promise<BlueprintDetail> {
    const blueprint = await this.campaignService.getBlueprint(blueprintId, accountId);
    const content = await this.loadContent(blueprint.id);
    const readiness = this.assess(content);

    return { ...this.toSummary(blueprint, content, readiness), world: content.world, readiness };
  }

  async update(blueprintId: number, accountId: string, data: BlueprintDTO): Promise<BlueprintDetail> {
    await this.campaignService.updateBlueprint(blueprintId, accountId, data);

    return await this.get(blueprintId, accountId);
  }

  async remove(blueprintId: number, accountId: string): Promise<void> {
    await this.campaignService.deleteBlueprint(blueprintId, accountId);
  }

  /** The world and its map are one form, so they are created and updated together. */
  async saveWorld(blueprintId: number, accountId: string, data: WorldDTO): Promise<BlueprintWorldReturn> {
    await this.campaignService.getBlueprint(blueprintId, accountId);
    const existing = await this.worldService.getWorldByCampaignId(blueprintId);
    const existingMap = existing ? await this.worldService.getMapByWorldId(existing.id) : null;

    await sequelize.transaction(async (transaction) => {
      let worldId = existing?.id;
      if (worldId === undefined) {
        worldId = (await this.worldService.createWorld(data, blueprintId, transaction)).id;
      } else {
        await this.worldService.updateWorld(worldId, data, transaction);
      }

      if (existingMap) {
        await this.worldService.updateMapOverview(existingMap.id, data.descriptiveOverview, transaction);
      } else {
        await this.worldService.createMap({ descriptiveOverview: data.descriptiveOverview }, worldId, transaction);
      }
    });

    return (await this.loadWorld(blueprintId)) as BlueprintWorldReturn;
  }

  private async loadWorld(blueprintId: number): Promise<BlueprintWorldReturn | null> {
    const world = await this.worldService.getWorldByCampaignId(blueprintId);
    if (!world) return null;

    const map = await this.worldService.getMapByWorldId(world.id);

    return { ...world, descriptiveOverview: map?.descriptiveOverview ?? null };
  }

  private async loadContent(blueprintId: number): Promise<BlueprintContent> {
    const [world, areas, chart, classes, spells, factions, races, npcs, items, monsters] = await Promise.all([
      this.loadWorld(blueprintId),
      this.worldService.getAreasByCampaignId(blueprintId),
      this.worldService.getChart(blueprintId),
      this.classService.getByCampaignId(blueprintId),
      this.spellService.getByCampaignId(blueprintId),
      this.factionService.countByCampaignId(blueprintId),
      this.raceService.countByCampaignId(blueprintId),
      this.npcService.countByCampaignId(blueprintId),
      this.itemService.countByCampaignId(blueprintId),
      this.monsterService.countByCampaignId(blueprintId),
    ]);

    const spellLevelById = new Map(spells.map((spell) => [spell.id, spell.level]));
    const spellLevelsByClassId = new Map<number, Set<number>>();
    for (const link of await this.classService.getSpellLinksByClassIds(classes.map((cls) => cls.id))) {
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

    for (const cls of this.classService.getSpellcasterClasses(content.classes)) {
      const levels = content.spellLevelsByClassId.get(cls.id);
      if (!levels?.has(0) || !levels.has(1)) {
        add(warnings, ReadinessCodeEnum.CASTER_WITHOUT_SPELLS, WorkshopModuleEnum.CLASSES, { className: cls.name });
      }
    }

    return { blockers, warnings };
  }

  private toSummary(blueprint: CampaignDataReturn, content: BlueprintContent, readiness: Readiness): BlueprintSummary {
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
