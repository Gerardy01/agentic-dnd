import { Op, Transaction } from 'sequelize';

// models
import { POI } from '@/models';

// interfaces
import { CreatePOIRecord } from '@/interfaces/IWorld';

export interface IPOIRepository {
  create(record: CreatePOIRecord, transaction?: Transaction): Promise<POI>;
  bulkCreate(records: CreatePOIRecord[], transaction?: Transaction): Promise<POI[]>;
  countByAreaIds(areaIds: number[]): Promise<number>;
  findAllByAreaIds(areaIds: number[]): Promise<POI[]>;
}

export class POIRepository implements IPOIRepository {
  async create(record: CreatePOIRecord, transaction?: Transaction): Promise<POI> {
    return await POI.create(record, { transaction: transaction ?? undefined });
  }

  async bulkCreate(records: CreatePOIRecord[], transaction?: Transaction): Promise<POI[]> {
    return await POI.bulkCreate(records, { transaction: transaction ?? undefined, returning: true });
  }

  async countByAreaIds(areaIds: number[]): Promise<number> {
    return await POI.count({ where: { area_id: { [Op.in]: areaIds } } });
  }

  async findAllByAreaIds(areaIds: number[]): Promise<POI[]> {
    return await POI.findAll({
      where: { area_id: { [Op.in]: areaIds } },
      order: [['id', 'ASC']],
    });
  }
}
