import { Transaction } from 'sequelize';

// models
import { CharacterSpell } from '@/models';

// interfaces
import { CreateCharacterSpellRecord } from '@/interfaces/ICharacter';

export interface ICharacterSpellRepository {
  bulkCreate(records: CreateCharacterSpellRecord[], transaction?: Transaction): Promise<void>;
}

export class CharacterSpellRepository implements ICharacterSpellRepository {
  async bulkCreate(records: CreateCharacterSpellRecord[], transaction?: Transaction): Promise<void> {
    await CharacterSpell.bulkCreate(records, { transaction: transaction ?? undefined });
  }
}
