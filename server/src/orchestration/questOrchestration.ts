// config
import sequelize from '@/config/database';

// services
import { INpcService } from '@/services/npcService';
import { IPlayerActionService } from '@/services/playerAction.service';
import { IQuestService } from '@/services/questService';
import { ISceneService } from '@/services/scene.service';

// orchestration
import { ICampaignContextOrchestration } from '@/orchestration/campaignContextOrchestration';

// interfaces
import { PlayerQuestReturn, QuestDataReturn } from '@/interfaces/IQuest';

// utils
import { PlayerActionTypeEnum, QuestStatusEnum } from '@/utils/enums';
import { DataNotFound } from '@/utils/exceptions';

// "open" quests are the DM's plans; the player has not heard of them
/** Also the order of the quest log: what is active first */
const PLAYER_VISIBLE_STATUSES: string[] = [
  QuestStatusEnum.IN_PROGRESS,
  QuestStatusEnum.OFFERED,
  QuestStatusEnum.COMPLETE,
  QuestStatusEnum.FAILED,
  QuestStatusEnum.DECLINED,
];

type QuestNames = {
  npcs: Map<number, string>;
  pois: Map<number, { name: string; areaName: string }>;
};

export interface IQuestOrchestration {
  getQuests(campaignId: number, accountId: string, status?: string): Promise<PlayerQuestReturn[]>;
  acceptQuest(campaignId: number, accountId: string, questId: number): Promise<PlayerQuestReturn>;
  declineQuest(campaignId: number, accountId: string, questId: number): Promise<PlayerQuestReturn>;
}

export class QuestOrchestration implements IQuestOrchestration {
  constructor(
    private campaignContext: ICampaignContextOrchestration,
    private questService: IQuestService,
    private playerActionService: IPlayerActionService,
    private npcService: INpcService,
    private sceneService: ISceneService
  ) {}

  async getQuests(campaignId: number, accountId: string, status?: string): Promise<PlayerQuestReturn[]> {
    await this.campaignContext.requirePlayable(campaignId, accountId);
    const statuses = status ? PLAYER_VISIBLE_STATUSES.filter((entry) => entry === status) : PLAYER_VISIBLE_STATUSES;
    const [quests, names] = await Promise.all([
      this.questService.getByCampaignId(campaignId, statuses),
      this.loadNames(campaignId),
    ]);

    return quests
      .sort(
        (left, right) =>
          PLAYER_VISIBLE_STATUSES.indexOf(left.status) - PLAYER_VISIBLE_STATUSES.indexOf(right.status) ||
          right.id - left.id
      )
      .map((quest) => this.toPlayerReturn(quest, names));
  }

  async acceptQuest(campaignId: number, accountId: string, questId: number): Promise<PlayerQuestReturn> {
    return this.answerOffer(
      campaignId,
      accountId,
      questId,
      QuestStatusEnum.IN_PROGRESS,
      PlayerActionTypeEnum.ACCEPT_QUEST
    );
  }

  async declineQuest(campaignId: number, accountId: string, questId: number): Promise<PlayerQuestReturn> {
    return this.answerOffer(
      campaignId,
      accountId,
      questId,
      QuestStatusEnum.DECLINED,
      PlayerActionTypeEnum.DECLINE_QUEST
    );
  }

  private async answerOffer(
    campaignId: number,
    accountId: string,
    questId: number,
    status: QuestStatusEnum,
    actionType: PlayerActionTypeEnum
  ): Promise<PlayerQuestReturn> {
    const { characterId } = await this.campaignContext.requirePlayable(campaignId, accountId);
    const quest = await this.questService.getById(questId, campaignId);
    if (!PLAYER_VISIBLE_STATUSES.includes(quest.status)) {
      throw new DataNotFound(`Quest ${questId} not found`);
    }

    await sequelize.transaction(async (transaction) => {
      await this.questService.transition(questId, campaignId, QuestStatusEnum.OFFERED, status, transaction);
      await this.playerActionService.record(
        { campaignId, characterId, type: actionType, payload: { questId, subject: quest.name } },
        transaction
      );
    });

    return this.toPlayerReturn({ ...quest, status }, await this.loadNames(campaignId));
  }

  /** Names of the people and places quests point at */
  private async loadNames(campaignId: number): Promise<QuestNames> {
    const [npcs, areas] = await Promise.all([
      this.npcService.getByCampaignId(campaignId),
      this.sceneService.getAreas(campaignId),
    ]);

    return {
      npcs: new Map(npcs.map((npc) => [npc.id, npc.name])),
      pois: new Map(
        areas.flatMap((area) => area.pois.map((poi) => [poi.id, { name: poi.name, areaName: area.name }] as const))
      ),
    };
  }

  /** Never includes the DM's secret instructions. */
  private toPlayerReturn(quest: QuestDataReturn, names: QuestNames): PlayerQuestReturn {
    const location = quest.questLocation ? names.pois.get(quest.questLocation) : undefined;

    return {
      id: quest.id,
      name: quest.name,
      description: quest.description,
      difficulty: quest.questDifficulty,
      status: quest.status,
      giverName: quest.questGiver ? (names.npcs.get(quest.questGiver) ?? null) : null,
      locationName: location?.name ?? null,
      locationAreaName: location?.areaName ?? null,
    };
  }
}
