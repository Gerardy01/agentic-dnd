import { Transaction } from 'sequelize';

// models
import { CharacterCondition } from '@/models';

// interfaces
import { CreateConditionRecord } from '@/interfaces/IPlay';

export interface ICharacterConditionRepository {
  create(record: CreateConditionRecord, transaction?: Transaction): Promise<CharacterCondition>;
  findAllByCharacterId(characterId: number): Promise<CharacterCondition[]>;
  updateTtl(id: number, ttl: number, transaction?: Transaction): Promise<void>;
  deleteByIds(ids: number[], transaction?: Transaction): Promise<void>;
}

export class CharacterConditionRepository implements ICharacterConditionRepository {
  async create(record: CreateConditionRecord, transaction?: Transaction): Promise<CharacterCondition> {
    return await CharacterCondition.create(record, { transaction: transaction ?? undefined });
  }

  async findAllByCharacterId(characterId: number): Promise<CharacterCondition[]> {
    return await CharacterCondition.findAll({ where: { character_id: characterId }, order: [['id', 'ASC']] });
  }

  async updateTtl(id: number, ttl: number, transaction?: Transaction): Promise<void> {
    await CharacterCondition.update({ ttl }, { where: { id }, transaction: transaction ?? undefined });
  }

  async deleteByIds(ids: number[], transaction?: Transaction): Promise<void> {
    await CharacterCondition.destroy({ where: { id: ids }, transaction: transaction ?? undefined });
  }
}
