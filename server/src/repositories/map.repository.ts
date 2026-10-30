import { Transaction } from 'sequelize';

// models
import { Map } from '@/models';

// interfaces
import { CreateMapRecord } from '@/interfaces/IWorld';

export interface IMapRepository {
  create(record: CreateMapRecord, transaction?: Transaction): Promise<Map>;
  findOneByWorldId(worldId: number): Promise<Map | null>;
  findOneIdByWorldId(worldId: number): Promise<Map | null>;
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
}
