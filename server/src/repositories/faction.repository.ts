import { Transaction } from 'sequelize';

// models
import { Faction } from '@/models';

// interfaces
import { CreateFactionRecord } from '@/interfaces/IFaction';

export interface IFactionRepository {
  create(record: CreateFactionRecord, transaction?: Transaction): Promise<Faction>;
  bulkCreate(records: CreateFactionRecord[], transaction?: Transaction): Promise<Faction[]>;
  countByCampaignId(campaignId: number): Promise<number>;
  findAllByCampaignId(campaignId: number): Promise<Faction[]>;
}

export class FactionRepository implements IFactionRepository {
  async create(record: CreateFactionRecord, transaction?: Transaction): Promise<Faction> {
    return await Faction.create(record, { transaction: transaction ?? undefined });
  }

  async bulkCreate(records: CreateFactionRecord[], transaction?: Transaction): Promise<Faction[]> {
    return await Faction.bulkCreate(records, { transaction: transaction ?? undefined, returning: true });
  }

  async countByCampaignId(campaignId: number): Promise<number> {
    return await Faction.count({ where: { campaign_id: campaignId } });
  }

  async findAllByCampaignId(campaignId: number): Promise<Faction[]> {
    return await Faction.findAll({
      where: { campaign_id: campaignId },
      order: [['created_at', 'ASC']],
    });
  }
}
