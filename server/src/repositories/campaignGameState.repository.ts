import { Op, Transaction } from 'sequelize';

// models
import { CampaignGameState } from '@/models';

// interfaces
import { CreateCampaignGameStateRecord } from '@/interfaces/ICampaign';

export interface ICampaignGameStateRepository {
  create(record: CreateCampaignGameStateRecord, transaction?: Transaction): Promise<CampaignGameState>;
  findAllByCampaignIds(campaignIds: number[]): Promise<CampaignGameState[]>;
}

export class CampaignGameStateRepository implements ICampaignGameStateRepository {
  async create(record: CreateCampaignGameStateRecord, transaction?: Transaction): Promise<CampaignGameState> {
    return await CampaignGameState.create(record, { transaction: transaction ?? undefined });
  }

  async findAllByCampaignIds(campaignIds: number[]): Promise<CampaignGameState[]> {
    return await CampaignGameState.findAll({
      where: { campaign_id: { [Op.in]: campaignIds } },
    });
  }
}
