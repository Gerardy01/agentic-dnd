import { Transaction } from 'sequelize';

// models
import { CharacterResource } from '@/models';

// interfaces
import { CreateCharacterResourceRecord } from '@/interfaces/ICharacter';

export interface ICharacterResourceRepository {
  findAllByCharacterId(characterId: number): Promise<CharacterResource[]>;
  updateCurrentValue(resourceId: number, currentValue: number, transaction?: Transaction): Promise<void>;
  bulkCreate(records: CreateCharacterResourceRecord[], transaction?: Transaction): Promise<void>;
}

export class CharacterResourceRepository implements ICharacterResourceRepository {
  async findAllByCharacterId(characterId: number): Promise<CharacterResource[]> {
    return await CharacterResource.findAll({ where: { character_id: characterId }, order: [['id', 'ASC']] });
  }

  async updateCurrentValue(resourceId: number, currentValue: number, transaction?: Transaction): Promise<void> {
    await CharacterResource.update(
      { current_value: currentValue },
      { where: { id: resourceId }, transaction: transaction ?? undefined }
    );
  }

  async bulkCreate(records: CreateCharacterResourceRecord[], transaction?: Transaction): Promise<void> {
    await CharacterResource.bulkCreate(records, { transaction: transaction ?? undefined });
  }
}
