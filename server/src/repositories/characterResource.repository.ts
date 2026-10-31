import { Transaction } from 'sequelize';

// models
import { CharacterResource } from '@/models';

// interfaces
import { CreateCharacterResourceRecord } from '@/interfaces/ICharacter';

export interface ICharacterResourceRepository {
  bulkCreate(records: CreateCharacterResourceRecord[], transaction?: Transaction): Promise<void>;
}

export class CharacterResourceRepository implements ICharacterResourceRepository {
  async bulkCreate(records: CreateCharacterResourceRecord[], transaction?: Transaction): Promise<void> {
    await CharacterResource.bulkCreate(records, { transaction: transaction ?? undefined });
  }
}
