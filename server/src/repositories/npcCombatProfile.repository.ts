import { Transaction } from 'sequelize';

// models
import { NPCCombatProfile } from '@/models';

// interfaces
import { CreateNpcCombatProfileRecord } from '@/interfaces/INpc';

export interface INpcCombatProfileRepository {
  create(record: CreateNpcCombatProfileRecord, transaction?: Transaction): Promise<NPCCombatProfile>;
  bulkCreate(records: CreateNpcCombatProfileRecord[], transaction?: Transaction): Promise<NPCCombatProfile[]>;
  findOneByNpcId(npcId: number, transaction?: Transaction): Promise<NPCCombatProfile | null>;
  updateHp(profileId: number, hp: number, transaction?: Transaction): Promise<void>;
  deleteByNpcId(npcId: number, transaction?: Transaction): Promise<void>;
}

export class NpcCombatProfileRepository implements INpcCombatProfileRepository {
  async create(record: CreateNpcCombatProfileRecord, transaction?: Transaction): Promise<NPCCombatProfile> {
    return await NPCCombatProfile.create(record, { transaction: transaction ?? undefined });
  }

  async bulkCreate(records: CreateNpcCombatProfileRecord[], transaction?: Transaction): Promise<NPCCombatProfile[]> {
    return await NPCCombatProfile.bulkCreate(records, { transaction: transaction ?? undefined, returning: true });
  }

  async findOneByNpcId(npcId: number, transaction?: Transaction): Promise<NPCCombatProfile | null> {
    return await NPCCombatProfile.findOne({ where: { npc_id: npcId }, transaction: transaction ?? undefined });
  }

  async updateHp(profileId: number, hp: number, transaction?: Transaction): Promise<void> {
    await NPCCombatProfile.update({ hp }, { where: { id: profileId }, transaction: transaction ?? undefined });
  }

  async deleteByNpcId(npcId: number, transaction?: Transaction): Promise<void> {
    await NPCCombatProfile.destroy({ where: { npc_id: npcId }, transaction: transaction ?? undefined });
  }
}
