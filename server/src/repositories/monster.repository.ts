import { Transaction } from 'sequelize';

// models
import { Monster } from '@/models';

// interfaces
import { CreateMonsterRecord } from '@/interfaces/IMonster';

export interface IMonsterRepository {
  create(record: CreateMonsterRecord, transaction?: Transaction): Promise<Monster>;
  findAllByCampaignId(campaignId: number): Promise<Monster[]>;
  findOneById(monsterId: number, campaignId: number): Promise<Monster | null>;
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
}
