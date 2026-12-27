// config
import sequelize from '@/config/database';

// services
import { ICharacterStateService } from '@/services/characterState.service';
import { IChapterService } from '@/services/chapter.service';
import { IConversationService } from '@/services/conversation.service';
import { IGameStateService } from '@/services/gameState.service';
import { IItemGrantService } from '@/services/itemGrant.service';
import { IItemService } from '@/services/itemService';
import { IClassService } from '@/services/classService';
import { IMonsterService } from '@/services/monster.service';
import { ISkillCheckService } from '@/services/skillCheck.service';
import { IRaceService } from '@/services/raceService';
import { IPlayerActionService } from '@/services/playerAction.service';
import { ISceneService, MonsterOccupant, PlayPoiReturn, SceneLayout } from '@/services/scene.service';
import { INpcService } from '@/services/npcService';
import { IWorldService } from '@/services/worldService';

// orchestration
import { ICampaignContextOrchestration } from '@/orchestration/campaignContextOrchestration';
import { IOpeningOrchestration } from '@/orchestration/openingOrchestration';

// interfaces
import { ChapterJournalEntryReturn } from '@/interfaces/IChapter';
import { CheckCardReturn } from '@/interfaces/ICheck';
import {
  ConversationPageReturn,
  ItemGrantDetailReturn,
  ItemGrantReturn,
  PlayerActionReturn,
  PlayStateReturn,
  Point,
  SceneReturn,
  SceneToken,
} from '@/interfaces/IPlay';

// utils
import { turnActivity } from '@/utils/turnActivity';
import {
  GameStatusEnum,
  ItemGrantStatusEnum,
  ItemSourceEnum,
  MonsterStatusEnum,
  NpcStatusEnum,
  PlayerActionTypeEnum,
  SceneTokenTypeEnum,
} from '@/utils/enums';
import { DataNotFound } from '@/utils/exceptions';

export interface IPlayOrchestration {
  getState(campaignId: number, accountId: string): Promise<PlayStateReturn>;
  getScene(campaignId: number, accountId: string): Promise<SceneReturn>;
  getConversations(
    campaignId: number,
    accountId: string,
    limit: number,
    beforeTurn?: number
  ): Promise<ConversationPageReturn>;
  getPendingGrants(campaignId: number, accountId: string): Promise<ItemGrantDetailReturn[]>;
  /** Every chapter's title and player-facing recap, oldest first */
  getChapters(campaignId: number, accountId: string): Promise<ChapterJournalEntryReturn[]>;
  getPendingCheck(campaignId: number, accountId: string): Promise<CheckCardReturn | null>;
  rollCheck(campaignId: number, accountId: string, checkId: number): Promise<CheckCardReturn>;
  acceptGrant(campaignId: number, accountId: string, grantId: number): Promise<ItemGrantDetailReturn>;
  declineGrant(campaignId: number, accountId: string, grantId: number): Promise<ItemGrantDetailReturn>;
}

export class PlayOrchestration implements IPlayOrchestration {
  constructor(
    private campaignContext: ICampaignContextOrchestration,
    private openingOrchestration: IOpeningOrchestration,
    private gameStateService: IGameStateService,
    private sceneService: ISceneService,
    private chapterService: IChapterService,
    private conversationService: IConversationService,
    private playerActionService: IPlayerActionService,
    private itemGrantService: IItemGrantService,
    private itemService: IItemService,
    private npcService: INpcService,
    private worldService: IWorldService,
    private characterStateService: ICharacterStateService,
    private raceService: IRaceService,
    private classService: IClassService,
    private monsterService: IMonsterService,
    private skillCheckService: ISkillCheckService
  ) {}

  async getState(campaignId: number, accountId: string): Promise<PlayStateReturn> {
    const { characterId } = await this.campaignContext.requirePlayable(campaignId, accountId);
    const [state, character, world] = await Promise.all([
      this.gameStateService.get(campaignId),
      this.characterStateService.getSheet(characterId),
      this.worldService.getWorldByCampaignId(campaignId),
    ]);

    const chapter = state.currentChapterId ? await this.chapterService.findById(state.currentChapterId) : null;
    const poi = state.currentPoiId ? await this.sceneService.getPoi(campaignId, state.currentPoiId) : null;

    const isRunning = this.openingOrchestration.isRunning(campaignId);
    // "starting" with nothing running means the server restarted halfway through
    const isAbandoned = state.status === GameStatusEnum.STARTING && !isRunning;

    return {
      status: isAbandoned ? GameStatusEnum.START_FAILED : state.status,
      mode: state.mode,
      partyLevel: state.partyLevel,
      inGameTime: state.inGameTime,
      inGameWeather: state.inGameWeather,
      chapter: chapter ? { number: chapter.number, title: chapter.title } : null,
      location: poi ? { poiId: poi.id, poiName: poi.name, areaPath: poi.areaPath } : null,
      activeStartProcessId: isRunning ? state.startProcessId : null,
      turnInProgress: state.isTurnLocked,
      turnActivity: turnActivity.get(campaignId),
      currencyName: world?.currencyName ?? '',
      character,
    };
  }

  async getChapters(campaignId: number, accountId: string): Promise<ChapterJournalEntryReturn[]> {
    await this.campaignContext.requirePlayable(campaignId, accountId);
    const state = await this.gameStateService.get(campaignId);

    return await this.chapterService.getJournal(campaignId, state.currentChapterId, state.chapterSummary);
  }

  async getScene(campaignId: number, accountId: string): Promise<SceneReturn> {
    const { characterId } = await this.campaignContext.requirePlayable(campaignId, accountId);
    const { poi, layout } = await this.loadCurrentStage(campaignId);

    const [character, npcs, races, monsters, items, nearbyPois, surroundings] = await Promise.all([
      this.characterStateService.getSheet(characterId),
      this.npcService.getByCampaignId(campaignId),
      this.raceService.getByCampaignId(campaignId),
      this.monsterService.getByCampaignId(campaignId),
      this.itemService.getByCampaignId(campaignId),
      this.sceneService.getNearbyPois(campaignId, poi.id),
      this.sceneService.getSurroundings(campaignId, poi.id),
    ]);
    const characterClass = character.classId ? await this.classService.getById(character.classId, campaignId) : null;
    const raceName = (raceId: number | null | undefined): string | undefined =>
      races.find((race) => race.id === raceId)?.name;
    const present = (values: (string | null | undefined)[]): string[] =>
      values.filter((value): value is string => Boolean(value));

    const tokens: SceneToken[] = [];
    const addToken = (token: Omit<SceneToken, 'x' | 'y'>, position: Point | null): void => {
      if (position) tokens.push({ ...token, x: position.x, y: position.y });
    };

    addToken(
      {
        type: SceneTokenTypeEnum.PLAYER,
        id: characterId,
        name: character.name,
        detail: null,
        appearance: character.appearance,
        traits: present([raceName(character.raceId), characterClass?.name]),
        container: null,
        isUnconscious: false,
        npc: null,
        item: null,
      },
      layout.player
    );

    for (const occupant of layout.npcs) {
      const npc = npcs.find((candidate) => candidate.id === occupant.npcId);
      const relationship = npc?.playerRelationship.find((entry) => entry.characterId === characterId);
      addToken(
        {
          type: SceneTokenTypeEnum.NPC,
          id: occupant.npcId,
          name: occupant.name,
          detail: relationship?.relationshipLevel ?? null,
          appearance: npc?.appearance ?? null,
          traits: present([raceName(npc?.raceId)]),
          container: null,
          isUnconscious: occupant.status === NpcStatusEnum.UNCONSCIOUS,
          npc: { mannerism: npc?.mannerism ?? null, tags: relationship?.tags ?? [] },
          item: null,
        },
        occupant.position
      );
    }

    for (const occupant of layout.monsters) {
      const monster = monsters.find((candidate) => candidate.id === occupant.monsterId);
      addToken(
        {
          type: SceneTokenTypeEnum.MONSTER,
          id: occupant.instanceId,
          name: occupant.name,
          detail: this.describeHealth(occupant),
          appearance: monster?.appearance ?? null,
          traits: present([monster?.size, monster?.type]),
          container: null,
          isUnconscious: occupant.status === MonsterStatusEnum.UNCONSCIOUS,
          npc: null,
          item: null,
        },
        occupant.position
      );
    }

    for (const entry of layout.items.filter((candidate) => !candidate.isHidden)) {
      const item = items.find((candidate) => candidate.id === entry.itemId);
      addToken(
        {
          type: SceneTokenTypeEnum.ITEM,
          id: entry.poiItemId,
          name: entry.name,
          detail: String(entry.count),
          appearance: item?.appearance ?? null,
          traits: present([item?.rarity, item?.type]),
          container: entry.container,
          isUnconscious: false,
          npc: null,
          item: item
            ? {
                description: item.description,
                category: item.category,
                equipSlot: item.equipSlot,
                weight: item.weight,
                cost: item.cost,
                weaponProperties: item.weaponProperties,
                armorProperties: item.armorProperties,
                flatBonus: item.flatBonus,
                overrideBonus: item.overrideBonus,
              }
            : null,
        },
        entry.position
      );
    }

    return {
      poiId: poi.id,
      poiName: poi.name,
      description: poi.description,
      areaPath: poi.areaPath,
      grid: poi.map.grid,
      legend: poi.map.legend,
      tileDisplay: poi.map.tileDisplay,
      tokens,
      nearbyPois,
      surroundings,
    };
  }

  async getConversations(
    campaignId: number,
    accountId: string,
    limit: number,
    beforeTurn?: number
  ): Promise<ConversationPageReturn> {
    await this.campaignContext.requirePlayable(campaignId, accountId);
    const { messages, hasMore } = await this.conversationService.getPage(campaignId, limit, beforeTurn);

    let actions: PlayerActionReturn[] = [];
    if (messages.length > 0) {
      actions = await this.playerActionService.getByTurnRange(
        campaignId,
        messages[0].turnNumber,
        messages[messages.length - 1].turnNumber
      );
    }
    // The newest page also carries what happened since the last message
    if (beforeTurn === undefined) {
      actions = [...actions, ...(await this.playerActionService.getPending(campaignId))];
    }

    return { messages, actions, hasMore };
  }

  async getPendingGrants(campaignId: number, accountId: string): Promise<ItemGrantDetailReturn[]> {
    await this.campaignContext.requirePlayable(campaignId, accountId);
    return this.describeGrants(campaignId, await this.itemGrantService.getPending(campaignId));
  }

  async getPendingCheck(campaignId: number, accountId: string): Promise<CheckCardReturn | null> {
    const { characterId } = await this.campaignContext.requirePlayable(campaignId, accountId);
    const check = await this.skillCheckService.getOpen(campaignId);
    if (!check) return null;

    return this.skillCheckService.describe(check, await this.characterStateService.getSheet(characterId));
  }

  /** The server rolls; the story continues with `TurnOrchestration.resolveCheck`. */
  async rollCheck(campaignId: number, accountId: string, checkId: number): Promise<CheckCardReturn> {
    const { characterId } = await this.campaignContext.requirePlayable(campaignId, accountId);
    const sheet = await this.characterStateService.getSheet(characterId);

    return this.skillCheckService.describe(await this.skillCheckService.roll(checkId, campaignId, sheet), sheet);
  }

  async acceptGrant(campaignId: number, accountId: string, grantId: number): Promise<ItemGrantDetailReturn> {
    const { characterId } = await this.campaignContext.requirePlayable(campaignId, accountId);
    const grant = await this.itemGrantService.getById(grantId, campaignId);
    const [detail] = await this.describeGrants(campaignId, [grant]);

    await sequelize.transaction(async (transaction) => {
      // First, so a second click finds the offer already answered
      await this.itemGrantService.resolve(grantId, ItemGrantStatusEnum.ACCEPTED, transaction);

      if (grant.cost > 0) {
        await this.characterStateService.adjustBalance(characterId, -grant.cost, transaction);
      }

      for (const entry of grant.items) {
        await this.characterStateService.addItem(characterId, entry.itemId, entry.count, grant.source, transaction);

        if (grant.source === ItemSourceEnum.LOOT && grant.poiId) {
          await this.sceneService.takeItemStock(grant.poiId, entry.itemId, entry.count, transaction);
        }
      }

      await this.playerActionService.record(
        {
          campaignId,
          characterId,
          type: PlayerActionTypeEnum.ACCEPT_ITEMS,
          payload: { grantId, subject: this.summarizeGrant(detail) },
        },
        transaction
      );
    });

    return { ...detail, status: ItemGrantStatusEnum.ACCEPTED };
  }

  async declineGrant(campaignId: number, accountId: string, grantId: number): Promise<ItemGrantDetailReturn> {
    const { characterId } = await this.campaignContext.requirePlayable(campaignId, accountId);
    const grant = await this.itemGrantService.getById(grantId, campaignId);
    const [detail] = await this.describeGrants(campaignId, [grant]);

    await sequelize.transaction(async (transaction) => {
      await this.itemGrantService.resolve(grantId, ItemGrantStatusEnum.DECLINED, transaction);
      await this.playerActionService.record(
        {
          campaignId,
          characterId,
          type: PlayerActionTypeEnum.DECLINE_ITEMS,
          payload: { grantId, subject: this.summarizeGrant(detail) },
        },
        transaction
      );
    });

    return { ...detail, status: ItemGrantStatusEnum.DECLINED };
  }

  // ------------------------------------------
  // Helpers
  // ------------------------------------------

  private async loadCurrentStage(campaignId: number): Promise<{ poi: PlayPoiReturn; layout: SceneLayout }> {
    const state = await this.gameStateService.get(campaignId);
    if (!state.currentPoiId) {
      throw new DataNotFound('The adventure has no current location yet');
    }

    const poi = await this.sceneService.getPoi(campaignId, state.currentPoiId);
    const layout = await this.sceneService.getLayout(poi, state.playerPosition);

    return { poi, layout };
  }

  private describeHealth(monster: MonsterOccupant): string {
    if (monster.hp >= monster.maxHp) return 'healthy';
    return monster.hp > monster.maxHp / 2 ? 'hurt' : 'badly_hurt';
  }

  private async describeGrants(campaignId: number, grants: ItemGrantReturn[]): Promise<ItemGrantDetailReturn[]> {
    const [items, world] = await Promise.all([
      this.itemService.getByCampaignId(campaignId),
      this.worldService.getWorldByCampaignId(campaignId),
    ]);

    return grants.map((grant) => ({
      ...grant,
      currencyName: world?.currencyName ?? '',
      items: grant.items.map((entry) => {
        const item = items.find((candidate) => candidate.id === entry.itemId);
        return {
          ...entry,
          name: item?.name ?? `Item ${entry.itemId}`,
          rarity: item?.rarity ?? null,
          type: item?.type ?? 'gear',
        };
      }),
    }));
  }

  private summarizeGrant(grant: ItemGrantDetailReturn): string {
    const items = grant.items.map((item) => `${item.name} x${item.count}`).join(', ');
    return grant.cost > 0 ? `${items} for ${grant.cost} ${grant.currencyName}` : items;
  }
}
