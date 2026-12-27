import { Op, Transaction } from 'sequelize';

// models
import { Quest } from '@/models';

// interfaces
import { CreateQuestRecord } from '@/interfaces/IQuest';

export interface IQuestRepository {
  create(record: CreateQuestRecord, transaction?: Transaction): Promise<Quest>;
  findAllByCampaignId(campaignId: number, statuses?: string[]): Promise<Quest[]>;
  findOneById(questId: number, campaignId: number): Promise<Quest | null>;
  updateById(questId: number, record: Partial<CreateQuestRecord>, transaction?: Transaction): Promise<void>;
  updateStatusIfCurrent(questId: number, campaignId: number, expected: string, status: string, transaction?: Transaction): Promise<boolean>;
}

export class QuestRepository implements IQuestRepository {
  async create(record: CreateQuestRecord, transaction?: Transaction): Promise<Quest> {
    return await Quest.create(record, { transaction: transaction ?? undefined });
  }

  async findAllByCampaignId(campaignId: number, statuses?: string[]): Promise<Quest[]> {
    return await Quest.findAll({
      where: { campaign_id: campaignId, ...(statuses ? { status: { [Op.in]: statuses } } : {}) },
      order: [['id', 'ASC']],
    });
  }

  async findOneById(questId: number, campaignId: number): Promise<Quest | null> {
    return await Quest.findOne({ where: { id: questId, campaign_id: campaignId } });
  }

  async updateById(questId: number, record: Partial<CreateQuestRecord>, transaction?: Transaction): Promise<void> {
    await Quest.update(record, { where: { id: questId }, transaction: transaction ?? undefined });
  }

  async updateStatusIfCurrent(
    questId: number,
    campaignId: number,
    expected: string,
    status: string,
    transaction?: Transaction
  ): Promise<boolean> {
    const [updatedCount] = await Quest.update(
      { status },
      { where: { id: questId, campaign_id: campaignId, status: expected }, transaction: transaction ?? undefined }
    );
    return updatedCount > 0;
  }
}
