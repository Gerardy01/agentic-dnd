import { Transaction } from 'sequelize';

// models
import { CharacterFeatTrait } from '@/models';

// interfaces
import { CreateCharacterFeatTraitRecord } from '@/interfaces/ICharacter';

export interface ICharacterFeatTraitRepository {
  findAllByCharacterId(characterId: number): Promise<CharacterFeatTrait[]>;
  bulkCreate(records: CreateCharacterFeatTraitRecord[], transaction?: Transaction): Promise<void>;
}

export class CharacterFeatTraitRepository implements ICharacterFeatTraitRepository {
  async findAllByCharacterId(characterId: number): Promise<CharacterFeatTrait[]> {
    return await CharacterFeatTrait.findAll({ where: { character_id: characterId }, order: [['id', 'ASC']] });
  }

  async bulkCreate(records: CreateCharacterFeatTraitRecord[], transaction?: Transaction): Promise<void> {
    await CharacterFeatTrait.bulkCreate(records, { transaction: transaction ?? undefined });
  }
}
