import { Transaction } from 'sequelize';

// models
import { Monster, MonsterInstance } from '@/models';

// interfaces
import { CreateMonsterInstanceRecord } from '@/interfaces/IMonster';

export interface IMonsterInstanceRepository {
  create(record: CreateMonsterInstanceRecord, transaction?: Transaction): Promise<MonsterInstance>;
  findOneByIdWithMonster(instanceId: number, campaignId: number): Promise<MonsterInstance | null>;
  updateById(instanceId: number, record: { hp?: number; status?: string }, transaction?: Transaction): Promise<void>;
}

export class MonsterInstanceRepository implements IMonsterInstanceRepository {
  async create(record: CreateMonsterInstanceRecord, transaction?: Transaction): Promise<MonsterInstance> {
    return await MonsterInstance.create(record, { transaction: transaction ?? undefined });
  }

  async findOneByIdWithMonster(instanceId: number, campaignId: number): Promise<MonsterInstance | null> {
    return await MonsterInstance.findOne({
      where: { id: instanceId, campaign_id: campaignId },
      include: [{ model: Monster, as: 'monster' }],
    });
  }

  async updateById(instanceId: number, record: { hp?: number; status?: string }, transaction?: Transaction): Promise<void> {
    await MonsterInstance.update(record, { where: { id: instanceId }, transaction: transaction ?? undefined });
  }
}
