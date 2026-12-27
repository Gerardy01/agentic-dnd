import { Transaction } from 'sequelize';

// config
import sequelize from '@/config/database';

// orchestration
import type { ContentEntryServices } from '@/orchestration/content/contentOrchestration';
import type { IBlueprintOrchestration } from '@/orchestration/workshop/blueprintOrchestration';

// services
import { IContentPlaceService } from '@/services/blueprintPlace.service';
import { IContentClassService } from '@/services/contentClass.service';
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
import { AreaFactionItem, WorldChartReturn } from '@/interfaces/IWorld';
import { FactionDataReturn } from '@/interfaces/IFaction';
import { RaceDataReturn } from '@/interfaces/IRace';
import { ClassDataReturn, ClassSpellLinkDTO } from '@/interfaces/IClass';
import { SpellDataReturn } from '@/interfaces/ISpell';
import { ItemDataReturn } from '@/interfaces/IItem';
import { NpcWithDetailsReturn } from '@/interfaces/INpc';
import { BlueprintAreaReturn, BlueprintMonsterReturn, BlueprintWorldReturn } from '@/interfaces/IWorkshop';

// utils
import { LoreSourceTypeEnum } from '@/utils/enums';
import { BlueprintNotReady } from '@/utils/exceptions';
import { SettledChart } from '@/utils/worldChart';

export interface IBlueprintCopyOrchestration {
  createCampaign(blueprintId: number, name: string, accountId: string): Promise<CampaignDataReturn>;
}

/** Everything of a blueprint that a campaign gets a copy of */
type BlueprintSource = {
  world: BlueprintWorldReturn;
  areas: BlueprintAreaReturn[];
  chart: WorldChartReturn | null;
  factions: FactionDataReturn[];
  races: RaceDataReturn[];
  spells: SpellDataReturn[];
  classes: ClassDataReturn[];
  classSpellLinks: ClassSpellLinkDTO[];
  items: ItemDataReturn[];
  npcs: NpcWithDetailsReturn[];
  monsters: BlueprintMonsterReturn[];
};

/** Blueprint id → campaign id */
type IdMap = Map<number, number>;

const mapIds = (from: { id: number }[], to: { id: number }[]): IdMap =>
  new Map(from.map((row, index) => [row.id, to[index].id]));

export class BlueprintCopyOrchestration implements IBlueprintCopyOrchestration {
  constructor(
    private blueprintOrchestration: IBlueprintOrchestration,
    private placeService: IContentPlaceService,
    private blueprintClassService: IContentClassService,
    private entries: ContentEntryServices,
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

  /** A campaign is a full copy: nothing done to the blueprint afterwards reaches it. No AI is involved. */
  async createCampaign(blueprintId: number, name: string, accountId: string): Promise<CampaignDataReturn> {
    const blueprint = await this.blueprintOrchestration.get(blueprintId, accountId);
    if (!blueprint.world || !blueprint.isReady) {
      throw new BlueprintNotReady(blueprint.readiness.blockers);
    }
    const source = await this.loadSource(blueprintId, blueprint.world);

    return await sequelize.transaction(async (transaction) => {
      const campaign = await this.campaignService.create(
        { name, themePrompt: blueprint.themePrompt ?? '', language: blueprint.language, sourceBlueprintId: blueprintId },
        accountId,
        transaction
      );
      await this.campaignService.createGameState({ campaignId: campaign.id }, transaction);
      await this.copyContent(source, campaign.id, transaction);

      return campaign;
    });
  }

  private async loadSource(blueprintId: number, world: BlueprintWorldReturn): Promise<BlueprintSource> {
    const [areas, chart, classes, factions, races, spells, items, npcs, monsters] = await Promise.all([
      this.placeService.getAreas(blueprintId),
      this.blueprintOrchestration.getChartOf(blueprintId),
      this.blueprintClassService.list(blueprintId),
      this.entries.factions.list(blueprintId),
      this.entries.races.list(blueprintId),
      this.entries.spells.list(blueprintId),
      this.entries.items.list(blueprintId),
      this.entries.npcs.list(blueprintId),
      this.entries.monsters.list(blueprintId),
    ]);
    const classSpellLinks = await this.blueprintClassService.getSpellLinks(classes.map((cls) => cls.id));

    return { world, areas, chart, factions, races, spells, classes, classSpellLinks, items, npcs, monsters };
  }

  private async copyContent(source: BlueprintSource, campaignId: number, transaction: Transaction): Promise<void> {
    const world = await this.worldService.createWorld(source.world, campaignId, transaction);
    const map = await this.worldService.createMap(source.world, world.id, transaction);
    const factions = await this.factionService.createBulk(source.factions, campaignId, transaction);

    const { areaIds, poiIds } = await this.copyPlaces(
      source.areas,
      mapIds(source.factions, factions),
      campaignId,
      map.id,
      transaction
    );
    if (source.chart) {
      await this.worldService.saveChart(map.id, this.remapChart(source.chart, areaIds, poiIds), transaction);
    }

    const races = await this.raceService.createBulk(source.races, campaignId, transaction);
    const spells = await this.spellService.createBulk(source.spells, campaignId, transaction);
    const classes = await this.classService.createBulk(source.classes, campaignId, transaction);
    await this.classService.createResourcesBulk(source.classes, classes, transaction);
    const classIds = mapIds(source.classes, classes);
    const spellIds = mapIds(source.spells, spells);
    await this.classService.linkSpellsToClasses(
      source.classSpellLinks.map((link) => ({
        classId: classIds.get(link.classId) as number,
        spellId: spellIds.get(link.spellId) as number,
      })),
      transaction
    );

    await this.itemService.createBulk(source.items, campaignId, transaction);
    await this.copyNpcs(source.npcs, mapIds(source.races, races), poiIds, campaignId, transaction);
    for (const monster of source.monsters) {
      await this.monsterService.create(monster, campaignId, transaction);
    }
  }

  private async copyPlaces(
    areas: BlueprintAreaReturn[],
    factionIds: IdMap,
    campaignId: number,
    mapId: number,
    transaction: Transaction
  ): Promise<{ areaIds: IdMap; poiIds: IdMap }> {
    const areaIds: IdMap = new Map();
    const poiIds: IdMap = new Map();
    const remapFaction = (faction: AreaFactionItem): AreaFactionItem[] => {
      const id = factionIds.get(faction.id);
      return id === undefined ? [] : [{ ...faction, id }];
    };

    // Areas come shallowest first, so a parent already has its new id
    for (const area of areas) {
      const created = await this.worldService.createArea(
        {
          ...area,
          parentAreaId: area.parentAreaId === null ? null : areaIds.get(area.parentAreaId),
          factions: (area.factions ?? []).flatMap(remapFaction),
        },
        mapId,
        transaction
      );
      areaIds.set(area.id, created.id);
      await this.copyLore(area, campaignId, LoreSourceTypeEnum.AREA, created.id, transaction);

      for (const poi of area.pois) {
        const copy = await this.worldService.createPOI({ ...poi, areaId: created.id }, transaction);
        poiIds.set(poi.id, copy.id);
        await this.copyLore(poi, campaignId, LoreSourceTypeEnum.POI, copy.id, transaction);
      }
    }

    return { areaIds, poiIds };
  }

  private remapChart(chart: WorldChartReturn, areaIds: IdMap, poiIds: IdMap): SettledChart {
    return {
      widthKm: chart.widthKm,
      areas: new Map(chart.areas.map(({ id, x, y, radius }) => [areaIds.get(id) as number, { x, y, radius }])),
      pois: new Map(chart.pois.map(({ id, x, y }) => [poiIds.get(id) as number, { x, y }])),
    };
  }

  private async copyLore(
    place: { lore: { title: string; content: string | null } | null },
    campaignId: number,
    sourceType: LoreSourceTypeEnum,
    sourceId: number,
    transaction: Transaction
  ): Promise<void> {
    if (!place.lore) return;

    await this.worldService.createLore(
      {
        campaign_id: campaignId,
        source_id: sourceId,
        source_type: sourceType,
        title: place.lore.title,
        content: place.lore.content ?? '',
      },
      transaction
    );
  }

  private async copyNpcs(
    npcs: NpcWithDetailsReturn[],
    raceIds: IdMap,
    poiIds: IdMap,
    campaignId: number,
    transaction: Transaction
  ): Promise<void> {
    const copies = await this.npcService.createBulk(
      npcs.map((npc) => ({ ...npc, raceId: npc.raceId === null ? null : raceIds.get(npc.raceId) })),
      campaignId,
      transaction
    );
    const npcIds = mapIds(npcs, copies);

    await this.npcService.createCombatProfileBulk(
      npcs.flatMap((npc) => (npc.combatProfile ? [{ ...npc.combatProfile, npcId: npcIds.get(npc.id) as number }] : [])),
      transaction
    );
    await this.worldService.linkNpcsToPOIs(
      npcs.flatMap((npc) =>
        npc.location
          ? [
              {
                npcId: npcIds.get(npc.id) as number,
                poiId: poiIds.get(npc.location.poiId) as number,
                position: npc.location.position,
              },
            ]
          : []
      ),
      transaction
    );
  }
}
