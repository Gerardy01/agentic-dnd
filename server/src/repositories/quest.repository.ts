import { Transaction } from 'sequelize';

// models
import { Quest } from '@/models';

// interfaces
import { CreateQuestRecord } from '@/interfaces/IQuest';

export interface IQuestRepository {
  create(record: CreateQuestRecord, transaction?: Transaction): Promise<Quest>;
}

export class QuestRepository implements IQuestRepository {
  async create(record: CreateQuestRecord, transaction?: Transaction): Promise<Quest> {
    return await Quest.create(record, { transaction: transaction ?? undefined });
  }
}
