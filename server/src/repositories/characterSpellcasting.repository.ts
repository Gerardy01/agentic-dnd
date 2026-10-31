import { Transaction } from 'sequelize';

// models
import { CharacterSpellcasting } from '@/models';

// interfaces
import { CreateCharacterSpellcastingRecord } from '@/interfaces/ICharacter';

export interface ICharacterSpellcastingRepository {
  create(record: CreateCharacterSpellcastingRecord, transaction?: Transaction): Promise<CharacterSpellcasting>;
}

export class CharacterSpellcastingRepository implements ICharacterSpellcastingRepository {
  async create(record: CreateCharacterSpellcastingRecord, transaction?: Transaction): Promise<CharacterSpellcasting> {
    return await CharacterSpellcasting.create(record, { transaction: transaction ?? undefined });
  }
}
