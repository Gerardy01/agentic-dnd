// config
import sequelize from '@/config/database';

// services
import { IPlayerActionService } from '@/services/playerAction.service';
import { IQuestService } from '@/services/questService';

// orchestration
import { ICampaignContextOrchestration } from '@/orchestration/campaignContextOrchestration';

// interfaces
import { PlayerQuestReturn, QuestDataReturn } from '@/interfaces/IQuest';

// utils
import { PlayerActionTypeEnum, QuestStatusEnum } from '@/utils/enums';
import { DataNotFound } from '@/utils/exceptions';

// "open" quests are the DM's plans; the player has not heard of them
const PLAYER_VISIBLE_STATUSES: string[] = [
  QuestStatusEnum.OFFERED,
  QuestStatusEnum.IN_PROGRESS,
  QuestStatusEnum.COMPLETE,
  QuestStatusEnum.FAILED,
  QuestStatusEnum.DECLINED,
];

export interface IQuestOrchestration {
  getQuests(campaignId: number, accountId: string, status?: string): Promise<PlayerQuestReturn[]>;
  acceptQuest(campaignId: number, accountId: string, questId: number): Promise<PlayerQuestReturn>;
  declineQuest(campaignId: number, accountId: string, questId: number): Promise<PlayerQuestReturn>;
}

export class QuestOrchestration implements IQuestOrchestration {
  constructor(
    private campaignContext: ICampaignContextOrchestration,
    private questService: IQuestService,
    private playerActionService: IPlayerActionService
  ) {}

  async getQuests(campaignId: number, accountId: string, status?: string): Promise<PlayerQuestReturn[]> {
    await this.campaignContext.requirePlayable(campaignId, accountId);
    const statuses = status ? PLAYER_VISIBLE_STATUSES.filter((entry) => entry === status) : PLAYER_VISIBLE_STATUSES;
    const quests = await this.questService.getByCampaignId(campaignId, statuses);

    return quests.map((quest) => this.toPlayerReturn(quest));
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

    return this.toPlayerReturn({ ...quest, status });
  }

  /** Never includes the DM's secret instructions. */
  private toPlayerReturn(quest: QuestDataReturn): PlayerQuestReturn {
    return {
      id: quest.id,
      name: quest.name,
      description: quest.description,
      difficulty: quest.questDifficulty,
      status: quest.status,
    };
  }
}
