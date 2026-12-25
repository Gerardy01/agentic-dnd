import { Transaction } from 'sequelize';

// models
import { POINPC, NPC } from '@/models';

// interfaces
import { CreatePOINPCRecord } from '@/interfaces/IWorld';

export interface IPOINPCRepository {
  create(record: CreatePOINPCRecord, transaction?: Transaction): Promise<POINPC>;
  bulkCreate(records: CreatePOINPCRecord[], transaction?: Transaction): Promise<void>;
  findAllByPoiIdWithNpc(poiId: number): Promise<POINPC[]>;
  findOneByNpcId(npcId: number): Promise<POINPC | null>;
  deleteByNpcId(npcId: number, transaction?: Transaction): Promise<void>;
  updatePosition(linkId: number, position: string, transaction?: Transaction): Promise<void>;
}

export class POINPCRepository implements IPOINPCRepository {
  async create(record: CreatePOINPCRecord, transaction?: Transaction): Promise<POINPC> {
    return await POINPC.create(record, { transaction: transaction ?? undefined });
  }

  async bulkCreate(records: CreatePOINPCRecord[], transaction?: Transaction): Promise<void> {
    await POINPC.bulkCreate(records, { transaction: transaction ?? undefined });
  }

  async findAllByPoiIdWithNpc(poiId: number): Promise<POINPC[]> {
    return await POINPC.findAll({
      where: { poi_id: poiId },
      include: [{ model: NPC, as: 'npc' }],
      order: [['npc_id', 'ASC']],
    });
  }

  async findOneByNpcId(npcId: number): Promise<POINPC | null> {
    return await POINPC.findOne({ where: { npc_id: npcId } });
  }

  async deleteByNpcId(npcId: number, transaction?: Transaction): Promise<void> {
    await POINPC.destroy({ where: { npc_id: npcId }, transaction: transaction ?? undefined });
  }

  async updatePosition(linkId: number, position: string, transaction?: Transaction): Promise<void> {
    await POINPC.update({ position }, { where: { id: linkId }, transaction: transaction ?? undefined });
  }
}
