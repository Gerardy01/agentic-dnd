import { Transaction } from 'sequelize';

// models
import { CharacterStatModifier } from '@/models';

// interfaces
import { CreateStatModifierRecord } from '@/interfaces/IPlay';

export interface ICharacterStatModifierRepository {
  create(record: CreateStatModifierRecord, transaction?: Transaction): Promise<CharacterStatModifier>;
  findAllByCharacterId(characterId: number): Promise<CharacterStatModifier[]>;
  updateTtl(id: number, ttl: number, transaction?: Transaction): Promise<void>;
  deleteByIds(ids: number[], transaction?: Transaction): Promise<void>;
  deleteBySourceSlug(characterId: number, sourceSlug: string, transaction?: Transaction): Promise<void>;
}

export class CharacterStatModifierRepository implements ICharacterStatModifierRepository {
  async create(record: CreateStatModifierRecord, transaction?: Transaction): Promise<CharacterStatModifier> {
    return await CharacterStatModifier.create(record, { transaction: transaction ?? undefined });
  }

  async findAllByCharacterId(characterId: number): Promise<CharacterStatModifier[]> {
    return await CharacterStatModifier.findAll({ where: { character_id: characterId }, order: [['id', 'ASC']] });
  }

  async updateTtl(id: number, ttl: number, transaction?: Transaction): Promise<void> {
    await CharacterStatModifier.update({ ttl }, { where: { id }, transaction: transaction ?? undefined });
  }

  async deleteByIds(ids: number[], transaction?: Transaction): Promise<void> {
    await CharacterStatModifier.destroy({ where: { id: ids }, transaction: transaction ?? undefined });
  }

  async deleteBySourceSlug(characterId: number, sourceSlug: string, transaction?: Transaction): Promise<void> {
    await CharacterStatModifier.destroy({
      where: { character_id: characterId, source_slug: sourceSlug },
      transaction: transaction ?? undefined,
    });
  }
}
