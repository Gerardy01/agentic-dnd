import { Transaction } from 'sequelize';
import { Quest } from '@/models';
import { IQuestRepository } from '@/repositories/quest.repository';
import { CreateQuestDTO, QuestDataReturn } from '@/interfaces/IQuest';
import { Conflict, DataNotFound } from '@/utils/exceptions';

export interface IQuestService {
  getCreatePrompt(): string;
  create(data: CreateQuestDTO, campaignId: number, transaction?: Transaction): Promise<QuestDataReturn>;
  createBulk(data: CreateQuestDTO[], campaignId: number, transaction?: Transaction): Promise<QuestDataReturn[]>;
  getByCampaignId(campaignId: number, statuses?: string[]): Promise<QuestDataReturn[]>;
  getById(questId: number, campaignId: number): Promise<QuestDataReturn>;
  update(
    questId: number,
    campaignId: number,
    changes: { status?: string; description?: string; gmInstruction?: string },
    transaction?: Transaction
  ): Promise<QuestDataReturn>;
  transition(questId: number, campaignId: number, from: string, to: string, transaction?: Transaction): Promise<void>;
}

export class QuestService implements IQuestService {
  constructor(private questRepository: IQuestRepository) {}

  getCreatePrompt(): string {
    // TODO: return the AI prompt for generating quests (used during chapter creation)
    return '';
  }

  /**
   * Creates a single quest. Designed to be versatile — used both during chapter
   * creation and as an in-game AI tool call (create_quest).
   */
  async create(data: CreateQuestDTO, campaignId: number, transaction?: Transaction): Promise<QuestDataReturn> {
    const quest = await this.questRepository.create(
      {
        campaign_id: campaignId,
        name: data.name,
        description: data.description ?? null,
        gm_instruction: data.gmInstruction ?? null,
        quest_giver: data.questGiver ?? null,
        quest_location: data.questLocation ?? null,
        quest_difficulty: data.questDifficulty ?? null,
        quest_tag: data.questTag ?? null,
        quest_prerequisites: data.questPrerequisites ?? null,
        status: data.status ?? 'open',
      },
      transaction
    );

    return this.toReturn(quest);
  }

  async createBulk(data: CreateQuestDTO[], campaignId: number, transaction?: Transaction): Promise<QuestDataReturn[]> {
    const results: QuestDataReturn[] = [];

    for (const questData of data) {
      const q = await this.create(questData, campaignId, transaction);
      results.push(q);
    }

    return results;
  }

  async getByCampaignId(campaignId: number, statuses?: string[]): Promise<QuestDataReturn[]> {
    const quests = await this.questRepository.findAllByCampaignId(campaignId, statuses);
    return quests.map((quest) => this.toReturn(quest));
  }

  async getById(questId: number, campaignId: number): Promise<QuestDataReturn> {
    const quest = await this.questRepository.findOneById(questId, campaignId);
    if (!quest) {
      throw new DataNotFound(`Quest ${questId} not found`);
    }

    return this.toReturn(quest);
  }

  async update(
    questId: number,
    campaignId: number,
    changes: { status?: string; description?: string; gmInstruction?: string },
    transaction?: Transaction
  ): Promise<QuestDataReturn> {
    const quest = await this.getById(questId, campaignId);

    await this.questRepository.updateById(
      questId,
      {
        status: changes.status ?? quest.status,
        description: changes.description ?? quest.description,
        gm_instruction: changes.gmInstruction ?? quest.gmInstruction,
      },
      transaction
    );

    return {
      ...quest,
      status: changes.status ?? quest.status,
      description: changes.description ?? quest.description,
      gmInstruction: changes.gmInstruction ?? quest.gmInstruction,
    };
  }

  async transition(questId: number, campaignId: number, from: string, to: string, transaction?: Transaction): Promise<void> {
    const moved = await this.questRepository.updateStatusIfCurrent(questId, campaignId, from, to, transaction);
    if (!moved) {
      throw new Conflict('This quest was already answered');
    }
  }

  private toReturn(quest: Quest): QuestDataReturn {
    return {
      id: quest.id,
      campaignId: quest.campaign_id,
      name: quest.name,
      description: quest.description,
      gmInstruction: quest.gm_instruction,
      questGiver: quest.quest_giver,
      questLocation: quest.quest_location,
      questDifficulty: quest.quest_difficulty,
      questTag: quest.quest_tag,
      questPrerequisites: quest.quest_prerequisites,
      status: quest.status,
      createdAt: quest.createdAt,
    };
  }
}
