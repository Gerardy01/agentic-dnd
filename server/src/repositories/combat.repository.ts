import { Transaction } from 'sequelize';

// models
import { Combat } from '@/models';

// interfaces
import { CreateCombatRecord, UpdateCombatRecord } from '@/interfaces/ICombat';

export interface ICombatRepository {
  create(record: CreateCombatRecord, transaction?: Transaction): Promise<Combat>;
  findOneById(combatId: number, campaignId: number, transaction?: Transaction): Promise<Combat | null>;
  /** The newest combat of the campaign that is still going or still waits for the DM's aftermath */
  findLatestUnresolved(campaignId: number, transaction?: Transaction): Promise<Combat | null>;
  updateById(combatId: number, record: UpdateCombatRecord, transaction?: Transaction): Promise<void>;
}

export class CombatRepository implements ICombatRepository {
  async create(record: CreateCombatRecord, transaction?: Transaction): Promise<Combat> {
    return await Combat.create(record, { transaction: transaction ?? undefined });
  }

  async findOneById(combatId: number, campaignId: number, transaction?: Transaction): Promise<Combat | null> {
    return await Combat.findOne({ where: { id: combatId, campaign_id: campaignId }, transaction: transaction ?? undefined });
  }

  async findLatestUnresolved(campaignId: number, transaction?: Transaction): Promise<Combat | null> {
    return await Combat.findOne({
      where: { campaign_id: campaignId, resolved_turn_number: null },
      order: [['id', 'DESC']],
      transaction: transaction ?? undefined,
    });
  }

  async updateById(combatId: number, record: UpdateCombatRecord, transaction?: Transaction): Promise<void> {
    await Combat.update(record, { where: { id: combatId }, transaction: transaction ?? undefined });
  }
}
