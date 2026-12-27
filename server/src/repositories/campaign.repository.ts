import { Transaction } from 'sequelize';

// models
import { Campaign } from '@/models';

// interfaces
import { CreateCampaignRecord } from '@/interfaces/ICampaign';

export interface ICampaignRepository {
  findOneById(campaignId: number, accountId: string): Promise<Campaign | null>;
  findAllByAccountId(accountId: string): Promise<Campaign[]>;
  create(record: CreateCampaignRecord, transaction?: Transaction): Promise<Campaign>;
  delete(campaign: Campaign, transaction?: Transaction): Promise<void>;
}

export class CampaignRepository implements ICampaignRepository {
  async findOneById(campaignId: number, accountId: string): Promise<Campaign | null> {
    return await Campaign.findOne({
      where: { id: campaignId, account_id: accountId },
    });
  }

  async findAllByAccountId(accountId: string): Promise<Campaign[]> {
    return await Campaign.findAll({
      where: { account_id: accountId },
      order: [['created_at', 'DESC']],
    });
  }

  async create(record: CreateCampaignRecord, transaction?: Transaction): Promise<Campaign> {
    return await Campaign.create(record, { transaction: transaction ?? undefined });
  }

  async delete(campaign: Campaign, transaction?: Transaction): Promise<void> {
    await campaign.destroy({ transaction: transaction ?? undefined });
  }
}
