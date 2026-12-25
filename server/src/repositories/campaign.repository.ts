import { Transaction } from 'sequelize';

// models
import { Campaign } from '@/models';

// interfaces
import { CreateCampaignRecord, UpdateCampaignRecord } from '@/interfaces/ICampaign';

// utils
import { CampaignKindEnum } from '@/utils/enums';

export interface ICampaignRepository {
  findOneById(campaignId: number, accountId: string): Promise<Campaign | null>;
  findAllByAccountId(accountId: string): Promise<Campaign[]>;
  findOneBlueprintById(blueprintId: number, accountId: string): Promise<Campaign | null>;
  findAllBlueprintsByAccountId(accountId: string): Promise<Campaign[]>;
  updateById(campaignId: number, record: UpdateCampaignRecord, transaction?: Transaction): Promise<void>;
  create(record: CreateCampaignRecord, transaction?: Transaction): Promise<Campaign>;
  delete(campaign: Campaign, transaction?: Transaction): Promise<void>;
}

export class CampaignRepository implements ICampaignRepository {
  async findOneById(campaignId: number, accountId: string): Promise<Campaign | null> {
    return await Campaign.findOne({
      where: { id: campaignId, account_id: accountId, kind: CampaignKindEnum.CAMPAIGN },
    });
  }

  async findAllByAccountId(accountId: string): Promise<Campaign[]> {
    return await Campaign.findAll({
      where: { account_id: accountId, kind: CampaignKindEnum.CAMPAIGN },
      order: [['created_at', 'DESC']],
    });
  }

  async findOneBlueprintById(blueprintId: number, accountId: string): Promise<Campaign | null> {
    return await Campaign.findOne({
      where: { id: blueprintId, account_id: accountId, kind: CampaignKindEnum.BLUEPRINT },
    });
  }

  async findAllBlueprintsByAccountId(accountId: string): Promise<Campaign[]> {
    return await Campaign.findAll({
      where: { account_id: accountId, kind: CampaignKindEnum.BLUEPRINT },
      order: [['created_at', 'DESC']],
    });
  }

  async updateById(campaignId: number, record: UpdateCampaignRecord, transaction?: Transaction): Promise<void> {
    await Campaign.update(record, { where: { id: campaignId }, transaction: transaction ?? undefined });
  }

  async create(record: CreateCampaignRecord, transaction?: Transaction): Promise<Campaign> {
    return await Campaign.create(record, { transaction: transaction ?? undefined });
  }

  async delete(campaign: Campaign, transaction?: Transaction): Promise<void> {
    await campaign.destroy({ transaction: transaction ?? undefined });
  }
}
