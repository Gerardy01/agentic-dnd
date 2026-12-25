import { Transaction } from 'sequelize';

// models
import { Monster } from '@/models';

// interfaces
import { CreateMonsterRecord } from '@/interfaces/IMonster';

export interface IMonsterRepository {
  create(record: CreateMonsterRecord, transaction?: Transaction): Promise<Monster>;
  findAllByCampaignId(campaignId: number): Promise<Monster[]>;
  findOneById(monsterId: number, campaignId: number): Promise<Monster | null>;
  updateById(monsterId: number, record: Partial<CreateMonsterRecord>, transaction?: Transaction): Promise<void>;
  deleteById(monsterId: number, transaction?: Transaction): Promise<void>;
  countByCampaignId(campaignId: number): Promise<number>;
}

export class MonsterRepository implements IMonsterRepository {
  async create(record: CreateMonsterRecord, transaction?: Transaction): Promise<Monster> {
    return await Monster.create(record, { transaction: transaction ?? undefined });
  }

  async findAllByCampaignId(campaignId: number): Promise<Monster[]> {
    return await Monster.findAll({ where: { campaign_id: campaignId }, order: [['id', 'ASC']] });
  }

  async findOneById(monsterId: number, campaignId: number): Promise<Monster | null> {
    return await Monster.findOne({ where: { id: monsterId, campaign_id: campaignId } });
  }

  async updateById(monsterId: number, record: Partial<CreateMonsterRecord>, transaction?: Transaction): Promise<void> {
    await Monster.update(record, { where: { id: monsterId }, transaction: transaction ?? undefined });
  }

  async deleteById(monsterId: number, transaction?: Transaction): Promise<void> {
    await Monster.destroy({ where: { id: monsterId }, transaction: transaction ?? undefined });
  }

  async countByCampaignId(campaignId: number): Promise<number> {
    return await Monster.count({ where: { campaign_id: campaignId } });
  }
}
