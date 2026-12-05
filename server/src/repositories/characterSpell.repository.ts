import { Transaction } from 'sequelize';

// models
import { CharacterSpell, Spell } from '@/models';

// interfaces
import { CreateCharacterSpellRecord } from '@/interfaces/ICharacter';

export interface ICharacterSpellRepository {
  bulkCreate(records: CreateCharacterSpellRecord[], transaction?: Transaction): Promise<void>;
  findAllByCharacterIdWithSpell(characterId: number, transaction?: Transaction): Promise<CharacterSpell[]>;
  updatePrepared(characterSpellId: number, isPrepared: boolean, transaction?: Transaction): Promise<void>;
}

export class CharacterSpellRepository implements ICharacterSpellRepository {
  async bulkCreate(records: CreateCharacterSpellRecord[], transaction?: Transaction): Promise<void> {
    await CharacterSpell.bulkCreate(records, { transaction: transaction ?? undefined });
  }

  async findAllByCharacterIdWithSpell(characterId: number, transaction?: Transaction): Promise<CharacterSpell[]> {
    return await CharacterSpell.findAll({
      where: { character_id: characterId },
      include: [{ model: Spell, as: 'spell' }],
      order: [['id', 'ASC']],
      transaction: transaction ?? undefined,
    });
  }

  async updatePrepared(characterSpellId: number, isPrepared: boolean, transaction?: Transaction): Promise<void> {
    await CharacterSpell.update(
      { is_prepared: isPrepared },
      { where: { id: characterSpellId }, transaction: transaction ?? undefined }
    );
  }
}
