import { Transaction } from 'sequelize';

// models
import { CharacterSpellcasting } from '@/models';

// interfaces
import { CreateCharacterSpellcastingRecord, SpellSlot } from '@/interfaces/ICharacter';

export interface ICharacterSpellcastingRepository {
  create(record: CreateCharacterSpellcastingRecord, transaction?: Transaction): Promise<CharacterSpellcasting>;
  findOneByCharacterId(characterId: number, transaction?: Transaction): Promise<CharacterSpellcasting | null>;
  updateSpellSlots(id: number, spellSlots: SpellSlot[], transaction?: Transaction): Promise<void>;
}

export class CharacterSpellcastingRepository implements ICharacterSpellcastingRepository {
  async create(record: CreateCharacterSpellcastingRecord, transaction?: Transaction): Promise<CharacterSpellcasting> {
    return await CharacterSpellcasting.create(record, { transaction: transaction ?? undefined });
  }

  async findOneByCharacterId(characterId: number, transaction?: Transaction): Promise<CharacterSpellcasting | null> {
    return await CharacterSpellcasting.findOne({
      where: { character_id: characterId },
      transaction: transaction ?? undefined,
    });
  }

  async updateSpellSlots(id: number, spellSlots: SpellSlot[], transaction?: Transaction): Promise<void> {
    await CharacterSpellcasting.update(
      { spell_slots: spellSlots },
      { where: { id }, transaction: transaction ?? undefined }
    );
  }
}
