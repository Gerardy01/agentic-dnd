import { Transaction } from 'sequelize';

// models
import { NPCCombatProfile } from '@/models';

// interfaces
import { CreateNpcCombatProfileRecord } from '@/interfaces/INpc';

export interface INpcCombatProfileRepository {
  create(record: CreateNpcCombatProfileRecord, transaction?: Transaction): Promise<NPCCombatProfile>;
  bulkCreate(records: CreateNpcCombatProfileRecord[], transaction?: Transaction): Promise<NPCCombatProfile[]>;
}

export class NpcCombatProfileRepository implements INpcCombatProfileRepository {
  async create(record: CreateNpcCombatProfileRecord, transaction?: Transaction): Promise<NPCCombatProfile> {
    return await NPCCombatProfile.create(record, { transaction: transaction ?? undefined });
  }

  async bulkCreate(records: CreateNpcCombatProfileRecord[], transaction?: Transaction): Promise<NPCCombatProfile[]> {
    return await NPCCombatProfile.bulkCreate(records, { transaction: transaction ?? undefined, returning: true });
  }
}
