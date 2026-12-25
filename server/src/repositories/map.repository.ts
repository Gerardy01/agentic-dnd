import { Transaction } from 'sequelize';

// models
import { Map } from '@/models';

// interfaces
import { CreateMapRecord } from '@/interfaces/IWorld';

export interface IMapRepository {
  create(record: CreateMapRecord, transaction?: Transaction): Promise<Map>;
  findOneByWorldId(worldId: number): Promise<Map | null>;
  findOneIdByWorldId(worldId: number): Promise<Map | null>;
  findOneById(mapId: number): Promise<Map | null>;
  updateWidthKm(mapId: number, widthKm: number, transaction?: Transaction): Promise<void>;
  updateById(mapId: number, record: Partial<CreateMapRecord>, transaction?: Transaction): Promise<void>;
}

export class MapRepository implements IMapRepository {
  async create(record: CreateMapRecord, transaction?: Transaction): Promise<Map> {
    return await Map.create(record, { transaction: transaction ?? undefined });
  }

  async findOneByWorldId(worldId: number): Promise<Map | null> {
    return await Map.findOne({ where: { world_id: worldId } });
  }

  async findOneIdByWorldId(worldId: number): Promise<Map | null> {
    return await Map.findOne({ where: { world_id: worldId }, attributes: ['id'] });
  }

  async updateWidthKm(mapId: number, widthKm: number, transaction?: Transaction): Promise<void> {
    await Map.update({ width_km: widthKm }, { where: { id: mapId }, transaction: transaction ?? undefined });
  }

  async findOneById(mapId: number): Promise<Map | null> {
    return await Map.findByPk(mapId);
  }

  async updateById(mapId: number, record: Partial<CreateMapRecord>, transaction?: Transaction): Promise<void> {
    await Map.update(record, { where: { id: mapId }, transaction: transaction ?? undefined });
  }
}
