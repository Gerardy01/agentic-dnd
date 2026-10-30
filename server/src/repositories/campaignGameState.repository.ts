import { Transaction } from 'sequelize';

// models
import { CampaignGameState } from '@/models';

// interfaces
import { CreateCampaignGameStateRecord } from '@/interfaces/ICampaign';

export interface ICampaignGameStateRepository {
  create(record: CreateCampaignGameStateRecord, transaction?: Transaction): Promise<CampaignGameState>;
}

export class CampaignGameStateRepository implements ICampaignGameStateRepository {
  async create(record: CreateCampaignGameStateRecord, transaction?: Transaction): Promise<CampaignGameState> {
    return await CampaignGameState.create(record, { transaction: transaction ?? undefined });
  }
}
