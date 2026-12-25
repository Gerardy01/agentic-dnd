import { Transaction } from 'sequelize';

// config
import sequelize from '@/config/database';

// orchestration
import { IBlueprintOrchestration } from '@/orchestration/workshop/blueprintOrchestration';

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
import { AreaFactionItem, AreaWithDetailsReturn, WorldChartReturn } from '@/interfaces/IWorld';
import { FactionDataReturn } from '@/interfaces/IFaction';
import { RaceDataReturn } from '@/interfaces/IRace';
import { ClassDataReturn, ClassSpellLinkDTO } from '@/interfaces/IClass';
import { SpellDataReturn } from '@/interfaces/ISpell';
import { ItemDataReturn } from '@/interfaces/IItem';
import { NpcWithDetailsReturn } from '@/interfaces/INpc';
import { MonsterDataReturn } from '@/interfaces/IMonster';
import { BlueprintWorldReturn } from '@/interfaces/IWorkshop';

// utils
import { LoreSourceTypeEnum } from '@/utils/enums';
import { BlueprintNotReady } from '@/utils/exceptions';

export interface IBlueprintCopyOrchestration {
  createCampaign(blueprintId: number, name: string, accountId: string): Promise<CampaignDataReturn>;
}

/** Everything of a blueprint that a campaign gets a copy of */
type BlueprintSource = {
  world: BlueprintWorldReturn;
  areas: AreaWithDetailsReturn[];
  chart: WorldChartReturn | null;
  factions: FactionDataReturn[];
  races: RaceDataReturn[];
  spells: SpellDataReturn[];
  classes: ClassDataReturn[];
  classSpellLinks: ClassSpellLinkDTO[];
  items: ItemDataReturn[];
  npcs: NpcWithDetailsReturn[];
  monsters: MonsterDataReturn[];
};

/** Blueprint id → campaign id */
type IdMap = Map<number, number>;

const mapIds = (from: { id: number }[], to: { id: number }[]): IdMap =>
  new Map(from.map((row, index) => [row.id, to[index].id]));

export class BlueprintCopyOrchestration implements IBlueprintCopyOrchestration {
  constructor(
    private blueprintOrchestration: IBlueprintOrchestration,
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
    const [areas, chart, factions, races, spells, classes, items, npcs, monsters] = await Promise.all([
      this.worldService.getAreasByCampaignId(blueprintId),
      this.worldService.getChart(blueprintId),
      this.factionService.getByCampaignId(blueprintId),
      this.raceService.getByCampaignId(blueprintId),
      this.spellService.getByCampaignId(blueprintId),
      this.classService.getByCampaignId(blueprintId),
      this.itemService.getByCampaignId(blueprintId),
      this.npcService.getByCampaignId(blueprintId),
      this.monsterService.getByCampaignId(blueprintId),
    ]);
    const classSpellLinks = await this.classService.getSpellLinksByClassIds(classes.map((cls) => cls.id));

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
      await this.worldService.applyChart(
        map.id,
        {
          widthKm: source.chart.widthKm,
          areas: source.chart.areas.map((area) => ({ ...area, id: areaIds.get(area.id) as number })),
          pois: source.chart.pois.map((poi) => ({ ...poi, id: poiIds.get(poi.id) as number })),
        },
        transaction
      );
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
    areas: AreaWithDetailsReturn[],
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
      await this.worldService.saveLore(campaignId, LoreSourceTypeEnum.AREA, created.id, this.toLore(area), transaction);

      for (const poi of area.pois) {
        const copy = await this.worldService.createPOI({ ...poi, areaId: created.id }, transaction);
        poiIds.set(poi.id, copy.id);
        await this.worldService.saveLore(campaignId, LoreSourceTypeEnum.POI, copy.id, this.toLore(poi), transaction);
      }
    }

    return { areaIds, poiIds };
  }

  private toLore(place: {
    lore: { title: string; content: string | null } | null;
  }): { title: string; content: string } | null {
    return place.lore ? { title: place.lore.title, content: place.lore.content ?? '' } : null;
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
