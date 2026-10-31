import { Transaction } from 'sequelize';

// models
import { Character } from '@/models';

// interfaces
import { CreateCharacterRecord } from '@/interfaces/ICharacter';

export interface ICharacterRepository {
  create(record: CreateCharacterRecord, transaction?: Transaction): Promise<Character>;
  findAllByCampaignId(campaignId: number, transaction?: Transaction): Promise<Character[]>;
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
}
