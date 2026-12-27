import { Transaction } from 'sequelize';

// models
import type { CharacterSpell, Spell } from '@/models';

// repositories
import { ICharacterSpellcastingRepository } from '@/repositories/characterSpellcasting.repository';
import { ICharacterSpellRepository } from '@/repositories/characterSpell.repository';

// interfaces
import { SpellSlot } from '@/interfaces/ICharacter';
import { SpellbookDataReturn, SpellbookSpellReturn } from '@/interfaces/IPlay';

// utils
import { DataNotFound, NotValid } from '@/utils/exceptions';

type CharacterSpellWithSpell = CharacterSpell & { spell?: Spell };

export interface ISpellbookService {
  /** Null when the character cannot cast spells. */
  get(characterId: number, transaction?: Transaction): Promise<SpellbookDataReturn | null>;
  /** Only for prepared casters; the caller checks that. Cantrips are always prepared. */
  setPrepared(characterId: number, spellId: number, isPrepared: boolean, transaction?: Transaction): Promise<{ name: string }>;
  /** Uses one slot of exactly `level`. With a spell, it must be ready and not above that level. */
  spendSlot(characterId: number, level: number, spellId?: number, transaction?: Transaction): Promise<SpellSlotChange>;
  /** Without a level every slot comes back (a long rest); otherwise `amount` slots of that level. */
  restoreSlots(characterId: number, level?: number, amount?: number, transaction?: Transaction): Promise<SpellSlot[]>;
}

export type SpellSlotChange = { level: number; remaining: number; available: number; spellName: string | null };

export class SpellbookService implements ISpellbookService {
  constructor(
    private characterSpellcastingRepository: ICharacterSpellcastingRepository,
    private characterSpellRepository: ICharacterSpellRepository
  ) {}

  async get(characterId: number, transaction?: Transaction): Promise<SpellbookDataReturn | null> {
    const spellcasting = await this.characterSpellcastingRepository.findOneByCharacterId(characterId, transaction);
    if (!spellcasting) return null;

    const rows = await this.loadSpells(characterId, transaction);

    return {
      maxCantrip: spellcasting.max_cantrip,
      maxSpell: spellcasting.max_spell,
      slots: spellcasting.spell_slots ?? [],
      spells: rows
        .flatMap((row) => (row.spell ? [this.toReturn(row, row.spell)] : []))
        .sort((first, second) => first.level - second.level || first.name.localeCompare(second.name)),
    };
  }

  async setPrepared(
    characterId: number,
    spellId: number,
    isPrepared: boolean,
    transaction?: Transaction
  ): Promise<{ name: string }> {
    const spellcasting = await this.characterSpellcastingRepository.findOneByCharacterId(characterId, transaction);
    if (!spellcasting) throw new NotValid('This character cannot cast spells');

    const rows = await this.loadSpells(characterId, transaction);
    const row = rows.find((entry) => entry.spell_id === spellId);
    if (!row?.spell) throw new DataNotFound('That spell is not in your spellbook');

    if (row.spell.level === 0) throw new NotValid('Cantrips are always prepared');
    if (row.is_prepared === isPrepared) return { name: row.spell.name };

    if (isPrepared) {
      const preparedCount = rows.filter((entry) => entry.is_prepared && (entry.spell?.level ?? 0) > 0).length;
      if (preparedCount >= spellcasting.max_spell) {
        throw new NotValid(`You can prepare at most ${spellcasting.max_spell} spell(s). Unprepare one first.`);
      }
    }

    await this.characterSpellRepository.updatePrepared(row.id, isPrepared, transaction);
    return { name: row.spell.name };
  }

  async spendSlot(characterId: number, level: number, spellId?: number, transaction?: Transaction): Promise<SpellSlotChange> {
    const spellcasting = await this.characterSpellcastingRepository.findOneByCharacterId(characterId, transaction);
    if (!spellcasting) throw new NotValid('This character cannot cast spells');

    let spellName: string | null = null;
    if (spellId !== undefined) {
      const row = (await this.loadSpells(characterId, transaction)).find((entry) => entry.spell_id === spellId);
      if (!row?.spell) throw new NotValid('That spell is not in the character\'s spellbook');
      if (row.spell.level === 0) throw new NotValid(`${row.spell.name} is a cantrip and needs no slot`);
      if (!row.is_prepared) throw new NotValid(`${row.spell.name} is not prepared`);
      if (level < row.spell.level) throw new NotValid(`${row.spell.name} needs a slot of level ${row.spell.level} or higher`);
      spellName = row.spell.name;
    }

    const slots = spellcasting.spell_slots ?? [];
    const slot = slots.find((entry) => entry.level === level);
    if (!slot) throw new NotValid(`The character has no level ${level} spell slots`);
    if (slot.used >= slot.available) {
      const others = slots.filter((entry) => entry.used < entry.available).map((entry) => entry.level);
      throw new NotValid(
        `No level ${level} slots left.${others.length ? ` Slots remain at level ${others.join(', ')}.` : ' None remain at any level.'}`
      );
    }

    const updated = slots.map((entry) => (entry.level === level ? { ...entry, used: entry.used + 1 } : entry));
    await this.characterSpellcastingRepository.updateSpellSlots(spellcasting.id, updated, transaction);

    return { level, remaining: slot.available - slot.used - 1, available: slot.available, spellName };
  }

  async restoreSlots(characterId: number, level?: number, amount?: number, transaction?: Transaction): Promise<SpellSlot[]> {
    const spellcasting = await this.characterSpellcastingRepository.findOneByCharacterId(characterId, transaction);
    if (!spellcasting) throw new NotValid('This character cannot cast spells');

    const slots = spellcasting.spell_slots ?? [];
    if (level !== undefined && !slots.some((entry) => entry.level === level)) {
      throw new NotValid(`The character has no level ${level} spell slots`);
    }

    const updated = slots.map((entry) => {
      if (level !== undefined && entry.level !== level) return entry;
      const used = amount === undefined ? 0 : Math.max(0, entry.used - amount);
      return { ...entry, used };
    });
    await this.characterSpellcastingRepository.updateSpellSlots(spellcasting.id, updated, transaction);

    return updated;
  }

  private async loadSpells(characterId: number, transaction?: Transaction): Promise<CharacterSpellWithSpell[]> {
    return (await this.characterSpellRepository.findAllByCharacterIdWithSpell(characterId, transaction)) as CharacterSpellWithSpell[];
  }

  private toReturn(row: CharacterSpell, spell: Spell): SpellbookSpellReturn {
    return {
      spellId: spell.id,
      name: spell.name,
      description: spell.description,
      level: spell.level,
      school: spell.school,
      range: spell.range,
      isPrepared: row.is_prepared,
      attackProperties: spell.attack_properties,
      saveProperties: spell.spell_save_properties,
      combat: spell.combat,
    };
  }
}
