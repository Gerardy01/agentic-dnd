import { Op, Transaction } from 'sequelize';

// models
import { Area, POI } from '@/models';

// interfaces
import { CreatePOIRecord } from '@/interfaces/IWorld';

export interface IPOIRepository {
  create(record: CreatePOIRecord, transaction?: Transaction): Promise<POI>;
  bulkCreate(records: CreatePOIRecord[], transaction?: Transaction): Promise<POI[]>;
  countByAreaIds(areaIds: number[]): Promise<number>;
  findAllByAreaIds(areaIds: number[]): Promise<POI[]>;
  findOneById(poiId: number): Promise<POI | null>;
  updateById(poiId: number, record: Partial<CreatePOIRecord>, transaction?: Transaction): Promise<void>;
  updatePosition(poiId: number, position: { x: number; y: number }, transaction?: Transaction): Promise<void>;
  findOneByIdAndMapId(poiId: number, mapId: number): Promise<POI | null>;
  deleteByIds(poiIds: number[], transaction?: Transaction): Promise<void>;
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

  async findOneById(poiId: number): Promise<POI | null> {
    return await POI.findByPk(poiId);
  }

  async updateById(poiId: number, record: Partial<CreatePOIRecord>, transaction?: Transaction): Promise<void> {
    await POI.update(record, { where: { id: poiId }, transaction: transaction ?? undefined });
  }

  async updatePosition(poiId: number, position: { x: number; y: number }, transaction?: Transaction): Promise<void> {
    await POI.update({ world_x: position.x, world_y: position.y }, { where: { id: poiId }, transaction: transaction ?? undefined });
  }

  async findOneByIdAndMapId(poiId: number, mapId: number): Promise<POI | null> {
    return await POI.findOne({
      where: { id: poiId },
      include: [{ model: Area, as: 'area', where: { map_id: mapId }, attributes: [] }],
    });
  }

  async deleteByIds(poiIds: number[], transaction?: Transaction): Promise<void> {
    await POI.destroy({ where: { id: poiIds }, transaction: transaction ?? undefined });
  }
}
