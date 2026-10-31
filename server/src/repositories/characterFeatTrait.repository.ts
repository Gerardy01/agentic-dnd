import { Transaction } from 'sequelize';

// models
import { CharacterFeatTrait } from '@/models';

// interfaces
import { CreateCharacterFeatTraitRecord } from '@/interfaces/ICharacter';

export interface ICharacterFeatTraitRepository {
  bulkCreate(records: CreateCharacterFeatTraitRecord[], transaction?: Transaction): Promise<void>;
}

export class CharacterFeatTraitRepository implements ICharacterFeatTraitRepository {
  async bulkCreate(records: CreateCharacterFeatTraitRecord[], transaction?: Transaction): Promise<void> {
    await CharacterFeatTrait.bulkCreate(records, { transaction: transaction ?? undefined });
  }
}
