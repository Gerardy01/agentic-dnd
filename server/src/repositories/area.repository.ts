import { Transaction } from 'sequelize';

// models
import { Area, POI } from '@/models';

// interfaces
import { CreateAreaRecord } from '@/interfaces/IWorld';

export interface IAreaRepository {
  create(record: CreateAreaRecord, transaction?: Transaction): Promise<Area>;
  bulkCreate(records: CreateAreaRecord[], transaction?: Transaction): Promise<Area[]>;
  findAllByMapId(mapId: number): Promise<Area[]>;
  findAllIdsByMapId(mapId: number): Promise<Area[]>;
  findAllByMapIdWithPois(mapId: number): Promise<Area[]>;
  updatePosition(areaId: number, position: { x: number; y: number; radius: number }, transaction?: Transaction): Promise<void>;
  updateById(areaId: number, record: Partial<CreateAreaRecord>, transaction?: Transaction): Promise<void>;
  deleteByIds(areaIds: number[], transaction?: Transaction): Promise<void>;
}

export class AreaRepository implements IAreaRepository {
  async create(record: CreateAreaRecord, transaction?: Transaction): Promise<Area> {
    return await Area.create(record, { transaction: transaction ?? undefined });
  }

  async bulkCreate(records: CreateAreaRecord[], transaction?: Transaction): Promise<Area[]> {
    return await Area.bulkCreate(records, { transaction: transaction ?? undefined, returning: true });
  }

  async findAllByMapId(mapId: number): Promise<Area[]> {
    return await Area.findAll({
      where: { map_id: mapId },
      order: [['depth', 'ASC'], ['id', 'ASC']],
    });
  }

  async findAllIdsByMapId(mapId: number): Promise<Area[]> {
    return await Area.findAll({ where: { map_id: mapId }, attributes: ['id'] });
  }

  async findAllByMapIdWithPois(mapId: number): Promise<Area[]> {
    return await Area.findAll({
      where: { map_id: mapId },
      include: [
        {
          model: POI,
          as: 'pois',
        },
      ],
      order: [
        ['depth', 'ASC'],
        ['id', 'ASC'],
        [{ model: POI, as: 'pois' }, 'id', 'ASC'],
      ],
    });
  }

  async updatePosition(
    areaId: number,
    position: { x: number; y: number; radius: number },
    transaction?: Transaction
  ): Promise<void> {
    await Area.update(
      { world_x: position.x, world_y: position.y, world_radius: position.radius },
      { where: { id: areaId }, transaction: transaction ?? undefined }
    );
  }

  async updateById(areaId: number, record: Partial<CreateAreaRecord>, transaction?: Transaction): Promise<void> {
    await Area.update(record, { where: { id: areaId }, transaction: transaction ?? undefined });
  }

  async deleteByIds(areaIds: number[], transaction?: Transaction): Promise<void> {
    await Area.destroy({ where: { id: areaIds }, transaction: transaction ?? undefined });
  }
}
