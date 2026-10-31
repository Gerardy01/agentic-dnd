import { Transaction } from 'sequelize';

// models
import { Race } from '@/models';

// interfaces
import { CreateRaceRecord } from '@/interfaces/IRace';

export interface IRaceRepository {
  create(record: CreateRaceRecord, transaction?: Transaction): Promise<Race>;
  bulkCreate(records: CreateRaceRecord[], transaction?: Transaction): Promise<Race[]>;
  countByCampaignId(campaignId: number): Promise<number>;
  findAllByCampaignId(campaignId: number): Promise<Race[]>;
  findOneById(raceId: number, campaignId: number, transaction?: Transaction): Promise<Race | null>;
}

export class RaceRepository implements IRaceRepository {
  async create(record: CreateRaceRecord, transaction?: Transaction): Promise<Race> {
    return await Race.create(record, { transaction: transaction ?? undefined });
  }

  async bulkCreate(records: CreateRaceRecord[], transaction?: Transaction): Promise<Race[]> {
    return await Race.bulkCreate(records, { transaction: transaction ?? undefined, returning: true });
  }

  async countByCampaignId(campaignId: number): Promise<number> {
    return await Race.count({ where: { campaign_id: campaignId } });
  }

  async findAllByCampaignId(campaignId: number): Promise<Race[]> {
    return await Race.findAll({
      where: { campaign_id: campaignId },
      order: [['created_at', 'ASC']],
    });
  }

  async findOneById(raceId: number, campaignId: number, transaction?: Transaction): Promise<Race | null> {
    return await Race.findOne({
      where: { id: raceId, campaign_id: campaignId },
      transaction: transaction ?? undefined,
    });
  }
}
