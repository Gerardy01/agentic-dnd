import { Op, Transaction } from 'sequelize';

// models
import { World } from '@/models';

// interfaces
import { CreateWorldRecord } from '@/interfaces/IWorld';

export interface IWorldRepository {
  create(record: CreateWorldRecord, transaction?: Transaction): Promise<World>;
  findOneByCampaignId(campaignId: number): Promise<World | null>;
  findOneIdByCampaignId(campaignId: number): Promise<World | null>;
  findAllByCampaignIds(campaignIds: number[]): Promise<World[]>;
  updateById(worldId: number, record: Partial<CreateWorldRecord>, transaction?: Transaction): Promise<void>;
}

export class WorldRepository implements IWorldRepository {
  async create(record: CreateWorldRecord, transaction?: Transaction): Promise<World> {
    return await World.create(record, { transaction: transaction ?? undefined });
  }

  async findOneByCampaignId(campaignId: number): Promise<World | null> {
    return await World.findOne({ where: { campaign_id: campaignId } });
  }

  async findOneIdByCampaignId(campaignId: number): Promise<World | null> {
    return await World.findOne({ where: { campaign_id: campaignId }, attributes: ['id'] });
  }

  async findAllByCampaignIds(campaignIds: number[]): Promise<World[]> {
    return await World.findAll({
      where: {
        campaign_id: {
          [Op.in]: campaignIds,
        },
      },
    });
  }

  async updateById(worldId: number, record: Partial<CreateWorldRecord>, transaction?: Transaction): Promise<void> {
    await World.update(record, { where: { id: worldId }, transaction: transaction ?? undefined });
  }
}
