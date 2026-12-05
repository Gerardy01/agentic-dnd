import { Op, Transaction } from 'sequelize';

// models
import { CampaignGameState } from '@/models';

// interfaces
import { CreateCampaignGameStateRecord, UpdateCampaignGameStateRecord } from '@/interfaces/ICampaign';

export interface ICampaignGameStateRepository {
  create(record: CreateCampaignGameStateRecord, transaction?: Transaction): Promise<CampaignGameState>;
  findAllByCampaignIds(campaignIds: number[]): Promise<CampaignGameState[]>;
  findOneByCampaignId(campaignId: number, transaction?: Transaction): Promise<CampaignGameState | null>;
  updateByCampaignId(campaignId: number, record: UpdateCampaignGameStateRecord, transaction?: Transaction): Promise<void>;
  updateStatusIfCurrent(campaignId: number, expected: string[], record: UpdateCampaignGameStateRecord): Promise<boolean>;
  lockTurn(campaignId: number, now: Date, staleBefore: Date): Promise<boolean>;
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

  async findOneByCampaignId(campaignId: number, transaction?: Transaction): Promise<CampaignGameState | null> {
    return await CampaignGameState.findOne({
      where: { campaign_id: campaignId },
      transaction: transaction ?? undefined,
    });
  }

  async updateByCampaignId(campaignId: number, record: UpdateCampaignGameStateRecord, transaction?: Transaction): Promise<void> {
    await CampaignGameState.update(record, { where: { campaign_id: campaignId }, transaction: transaction ?? undefined });
  }

  /** A single UPDATE, so two requests cannot both move the state on. */
  async updateStatusIfCurrent(campaignId: number, expected: string[], record: UpdateCampaignGameStateRecord): Promise<boolean> {
    const [updatedCount] = await CampaignGameState.update(record, {
      where: { campaign_id: campaignId, status: { [Op.in]: expected } },
    });
    return updatedCount > 0;
  }

  async lockTurn(campaignId: number, now: Date, staleBefore: Date): Promise<boolean> {
    const [updatedCount] = await CampaignGameState.update(
      { turn_started_at: now },
      {
        where: {
          campaign_id: campaignId,
          [Op.or]: [{ turn_started_at: null }, { turn_started_at: { [Op.lt]: staleBefore } }],
        },
      }
    );
    return updatedCount > 0;
  }
}
