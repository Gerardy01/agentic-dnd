import { Transaction } from 'sequelize';

// models
import { Item } from '@/models';

// interfaces
import { CreateItemRecord } from '@/interfaces/IItem';

export interface IItemRepository {
  create(record: CreateItemRecord, transaction?: Transaction): Promise<Item>;
  bulkCreate(records: CreateItemRecord[], transaction?: Transaction): Promise<Item[]>;
  countByCampaignId(campaignId: number): Promise<number>;
  findAllByCampaignId(campaignId: number): Promise<Item[]>;
  findSlugsByCampaignId(campaignId: number, transaction?: Transaction): Promise<Item[]>;
}

export class ItemRepository implements IItemRepository {
  async create(record: CreateItemRecord, transaction?: Transaction): Promise<Item> {
    return await Item.create(record, { transaction: transaction ?? undefined });
  }

  async bulkCreate(records: CreateItemRecord[], transaction?: Transaction): Promise<Item[]> {
    return await Item.bulkCreate(records, { transaction: transaction ?? undefined, returning: true });
  }

  async countByCampaignId(campaignId: number): Promise<number> {
    return await Item.count({ where: { campaign_id: campaignId } });
  }

  async findAllByCampaignId(campaignId: number): Promise<Item[]> {
    return await Item.findAll({
      where: { campaign_id: campaignId },
      order: [['created_at', 'ASC']],
    });
  }

  async findSlugsByCampaignId(campaignId: number, transaction?: Transaction): Promise<Item[]> {
    return await Item.findAll({
      where: { campaign_id: campaignId },
      attributes: ['slug'],
      transaction: transaction ?? undefined,
    });
  }
}
