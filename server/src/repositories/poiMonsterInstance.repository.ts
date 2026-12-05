import { Transaction } from 'sequelize';

// models
import { Monster, MonsterInstance, POIMonsterInstance } from '@/models';

// interfaces
import { CreatePOIMonsterRecord } from '@/interfaces/IWorld';

export interface IPOIMonsterInstanceRepository {
  create(record: CreatePOIMonsterRecord, transaction?: Transaction): Promise<POIMonsterInstance>;
  findAllByPoiIdWithMonster(poiId: number): Promise<POIMonsterInstance[]>;
  deleteByInstanceId(instanceId: number, transaction?: Transaction): Promise<void>;
}

export class POIMonsterInstanceRepository implements IPOIMonsterInstanceRepository {
  async create(record: CreatePOIMonsterRecord, transaction?: Transaction): Promise<POIMonsterInstance> {
    return await POIMonsterInstance.create(record, { transaction: transaction ?? undefined });
  }

  async findAllByPoiIdWithMonster(poiId: number): Promise<POIMonsterInstance[]> {
    return await POIMonsterInstance.findAll({
      where: { poi_id: poiId },
      include: [
        { model: MonsterInstance, as: 'monsterInstance', include: [{ model: Monster, as: 'monster' }] },
      ],
      order: [['monster_instance_id', 'ASC']],
    });
  }

  async deleteByInstanceId(instanceId: number, transaction?: Transaction): Promise<void> {
    await POIMonsterInstance.destroy({ where: { monster_instance_id: instanceId }, transaction: transaction ?? undefined });
  }
}
