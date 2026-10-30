import { Transaction } from 'sequelize';

// models
import { Spell } from '@/models';

// interfaces
import { CreateSpellRecord } from '@/interfaces/ISpell';

export interface ISpellRepository {
  create(record: CreateSpellRecord, transaction?: Transaction): Promise<Spell>;
  bulkCreate(records: CreateSpellRecord[], transaction?: Transaction): Promise<Spell[]>;
  countByCampaignId(campaignId: number): Promise<number>;
  findAllByCampaignId(campaignId: number): Promise<Spell[]>;
  findAllByIds(spellIds: number[]): Promise<Spell[]>;
}

export class SpellRepository implements ISpellRepository {
  async create(record: CreateSpellRecord, transaction?: Transaction): Promise<Spell> {
    return await Spell.create(record, { transaction: transaction ?? undefined });
  }

  async bulkCreate(records: CreateSpellRecord[], transaction?: Transaction): Promise<Spell[]> {
    return await Spell.bulkCreate(records, { transaction: transaction ?? undefined, returning: true });
  }

  async countByCampaignId(campaignId: number): Promise<number> {
    return await Spell.count({ where: { campaign_id: campaignId } });
  }

  async findAllByCampaignId(campaignId: number): Promise<Spell[]> {
    return await Spell.findAll({
      where: { campaign_id: campaignId },
      order: [['created_at', 'ASC']],
    });
  }

  async findAllByIds(spellIds: number[]): Promise<Spell[]> {
    return await Spell.findAll({
      where: { id: spellIds },
      order: [['level', 'ASC'], ['name', 'ASC']],
    });
  }
}
