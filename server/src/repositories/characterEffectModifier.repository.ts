import { Transaction } from 'sequelize';

// models
import { CharacterEffectModifier } from '@/models';

// interfaces
import { CreateEffectModifierRecord } from '@/interfaces/IPlay';

export interface ICharacterEffectModifierRepository {
  create(record: CreateEffectModifierRecord, transaction?: Transaction): Promise<CharacterEffectModifier>;
  findAllByCharacterId(characterId: number): Promise<CharacterEffectModifier[]>;
  updateTtl(id: number, ttl: number, transaction?: Transaction): Promise<void>;
  deleteByIds(ids: number[], transaction?: Transaction): Promise<void>;
}

export class CharacterEffectModifierRepository implements ICharacterEffectModifierRepository {
  async create(record: CreateEffectModifierRecord, transaction?: Transaction): Promise<CharacterEffectModifier> {
    return await CharacterEffectModifier.create(record, { transaction: transaction ?? undefined });
  }

  async findAllByCharacterId(characterId: number): Promise<CharacterEffectModifier[]> {
    return await CharacterEffectModifier.findAll({ where: { character_id: characterId }, order: [['id', 'ASC']] });
  }

  async updateTtl(id: number, ttl: number, transaction?: Transaction): Promise<void> {
    await CharacterEffectModifier.update({ ttl }, { where: { id }, transaction: transaction ?? undefined });
  }

  async deleteByIds(ids: number[], transaction?: Transaction): Promise<void> {
    await CharacterEffectModifier.destroy({ where: { id: ids }, transaction: transaction ?? undefined });
  }
}
