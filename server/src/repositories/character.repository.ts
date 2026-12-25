import { Transaction } from 'sequelize';

// models
import { Character } from '@/models';

// interfaces
import { CreateCharacterRecord } from '@/interfaces/ICharacter';

export interface ICharacterRepository {
  create(record: CreateCharacterRecord, transaction?: Transaction): Promise<Character>;
  findAllByCampaignId(campaignId: number, transaction?: Transaction): Promise<Character[]>;
  findOneById(characterId: number, transaction?: Transaction): Promise<Character | null>;
  updateById(characterId: number, record: { hp?: number; balance?: number; hit_dice_used?: number }, transaction?: Transaction): Promise<void>;
}

export class CharacterRepository implements ICharacterRepository {
  async create(record: CreateCharacterRecord, transaction?: Transaction): Promise<Character> {
    return await Character.create(record, { transaction: transaction ?? undefined });
  }

  async findAllByCampaignId(campaignId: number, transaction?: Transaction): Promise<Character[]> {
    return await Character.findAll({
      where: { campaign_id: campaignId },
      order: [['created_at', 'ASC']],
      transaction: transaction ?? undefined,
    });
  }

  /** Locks the row when inside a transaction, so concurrent balance or HP changes queue up. */
  async findOneById(characterId: number, transaction?: Transaction): Promise<Character | null> {
    return await Character.findByPk(characterId, {
      transaction: transaction ?? undefined,
      lock: transaction ? transaction.LOCK.UPDATE : undefined,
    });
  }

  async updateById(characterId: number, record: { hp?: number; balance?: number; hit_dice_used?: number }, transaction?: Transaction): Promise<void> {
    await Character.update(record, { where: { id: characterId }, transaction: transaction ?? undefined });
  }
}
