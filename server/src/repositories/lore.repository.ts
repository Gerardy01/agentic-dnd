import { Op, Transaction } from 'sequelize';

// models
import { Lore } from '@/models';

// interfaces
import { CreateLoreRecord } from '@/interfaces/IWorld';

export interface ILoreRepository {
  create(record: CreateLoreRecord, transaction?: Transaction): Promise<Lore>;
  bulkCreate(records: CreateLoreRecord[], transaction?: Transaction): Promise<void>;
  findAllByCampaignIdAndSource(campaignId: number, sourceType: string, sourceIds: number[]): Promise<Lore[]>;
  findAllByCampaignId(campaignId: number): Promise<Lore[]>;
}

export class LoreRepository implements ILoreRepository {
  async create(record: CreateLoreRecord, transaction?: Transaction): Promise<Lore> {
    return await Lore.create(record, { transaction: transaction ?? undefined });
  }

  async bulkCreate(records: CreateLoreRecord[], transaction?: Transaction): Promise<void> {
    await Lore.bulkCreate(records, { transaction: transaction ?? undefined });
  }

  async findAllByCampaignIdAndSource(campaignId: number, sourceType: string, sourceIds: number[]): Promise<Lore[]> {
    return await Lore.findAll({
      where: {
        campaign_id: campaignId,
        source_type: sourceType,
        source_id: {
          [Op.in]: sourceIds,
        },
      },
    });
  }

  async findAllByCampaignId(campaignId: number): Promise<Lore[]> {
    return await Lore.findAll({ where: { campaign_id: campaignId }, order: [['id', 'ASC']] });
  }
}
