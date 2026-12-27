import { Transaction } from 'sequelize';

// models
import { Item, POIItem } from '@/models';

// interfaces
import { CreatePOIItemRecord } from '@/interfaces/IWorld';

export interface IPOIItemRepository {
  create(record: CreatePOIItemRecord, transaction?: Transaction): Promise<POIItem>;
  findAllByPoiIdWithItem(poiId: number, transaction?: Transaction): Promise<POIItem[]>;
  updateCount(poiItemId: number, count: number, transaction?: Transaction): Promise<void>;
  deleteById(poiItemId: number, transaction?: Transaction): Promise<void>;
}

export class POIItemRepository implements IPOIItemRepository {
  async create(record: CreatePOIItemRecord, transaction?: Transaction): Promise<POIItem> {
    return await POIItem.create(record, { transaction: transaction ?? undefined });
  }

  async findAllByPoiIdWithItem(poiId: number, transaction?: Transaction): Promise<POIItem[]> {
    return await POIItem.findAll({
      where: { poi_id: poiId },
      include: [{ model: Item, as: 'item' }],
      order: [['id', 'ASC']],
      transaction: transaction ?? undefined,
    });
  }

  async updateCount(poiItemId: number, count: number, transaction?: Transaction): Promise<void> {
    await POIItem.update({ count }, { where: { id: poiItemId }, transaction: transaction ?? undefined });
  }

  async deleteById(poiItemId: number, transaction?: Transaction): Promise<void> {
    await POIItem.destroy({ where: { id: poiItemId }, transaction: transaction ?? undefined });
  }
}
