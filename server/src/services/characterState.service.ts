import type { Model, Transaction } from 'sequelize';

// models
import type { Character, Inventory, Item } from '@/models';

// repositories
import { ICharacterRepository } from '@/repositories/character.repository';
import { ICharacterFeatTraitRepository } from '@/repositories/characterFeatTrait.repository';
import { ICharacterResourceRepository } from '@/repositories/characterResource.repository';
import { ICharacterStatModifierRepository } from '@/repositories/characterStatModifier.repository';
import { ICharacterEffectModifierRepository } from '@/repositories/characterEffectModifier.repository';
import { ICharacterConditionRepository } from '@/repositories/characterCondition.repository';
import { IInventoryRepository } from '@/repositories/inventory.repository';
import { IClassRepository } from '@/repositories/class.repository';

// constants
import { ABILITY_KEYS } from '@/constants/dndRules';

// interfaces
import { AbilityScores } from '@/interfaces/ICommon';
import { ResourceRecovery } from '@/interfaces/IClass';
import {
  CharacterSheetReturn,
  ConditionReturn,
  CreateConditionDTO,
  CreateEffectModifierDTO,
  CreateStatModifierDTO,
  EffectModifierReturn,
  InventoryEntryReturn,
  RestReturn,
  StatModifierReturn,
} from '@/interfaces/IPlay';

// utils
import {
  ConditionEnum,
  EffectModifierTypeEnum,
  EquipmentSlotEnum,
  ModifierSourceEnum,
  RestTypeEnum,
  StatKeyEnum,
  StatModifierTypeEnum,
} from '@/utils/enums';
import { equipmentSourceSlug } from '@/utils/equipment';
import { DataNotFound, NotValid } from '@/utils/exceptions';
import { hitDiceRecoveredOnLongRest, recoveredAmount, rollHitDie } from '@/utils/restRules';

export type ExpiredEffects = {
  statModifiers: StatModifierReturn[];
  effectModifiers: EffectModifierReturn[];
  conditions: ConditionReturn[];
};

export type ResourceRecoveryRule = { name: string; recovery: ResourceRecovery | null };

export type HitDiceSpent = { rolls: number[]; healed: number };

export interface ICharacterStateService {
  getSheet(characterId: number, transaction?: Transaction): Promise<CharacterSheetReturn>;
  addStatModifier(characterId: number, data: CreateStatModifierDTO, transaction?: Transaction): Promise<void>;
  removeStatModifiers(characterId: number, label: string, transaction?: Transaction): Promise<StatModifierReturn[]>;
  addEffectModifier(characterId: number, data: CreateEffectModifierDTO, transaction?: Transaction): Promise<void>;
  removeEffectModifiers(characterId: number, label: string, transaction?: Transaction): Promise<EffectModifierReturn[]>;
  addCondition(characterId: number, data: CreateConditionDTO, transaction?: Transaction): Promise<void>;
  removeConditions(characterId: number, nameOrLabel: string, transaction?: Transaction): Promise<ConditionReturn[]>;
  changeHp(characterId: number, delta: number, transaction?: Transaction): Promise<{ hp: number; maxHp: number }>;
  adjustBalance(characterId: number, amount: number, transaction?: Transaction): Promise<number>;
  addItem(characterId: number, itemId: number, count: number, source: string, transaction?: Transaction): Promise<void>;
  removeItem(characterId: number, itemId: number, count: number, transaction?: Transaction): Promise<InventoryEntryReturn>;
  changeResource(characterId: number, resourceName: string, delta: number, transaction?: Transaction): Promise<{ name: string; current: number; max: number }>;
  tickDurations(characterId: number, createdBefore: Date, transaction?: Transaction): Promise<ExpiredEffects>;
  /** Gives back what a rest returns of each resource; a resource without a rule returns in full on a long rest only. */
  recoverResources(
    characterId: number,
    rest: RestTypeEnum,
    rules: ResourceRecoveryRule[],
    transaction?: Transaction
  ): Promise<RestReturn['resources']>;
  /** Rolls and spends hit dice, healing the character by each roll plus the Constitution modifier. */
  spendHitDice(characterId: number, count: number, hitDie: number, transaction?: Transaction): Promise<HitDiceSpent>;
  /** Half the hit dice return after a long rest; returns how many came back. */
  recoverHitDice(characterId: number, transaction?: Transaction): Promise<number>;
  /** A long rest lifts one level of exhaustion; null when there was none. */
  reduceExhaustion(characterId: number, transaction?: Transaction): Promise<{ from: number; to: number } | null>;
}

const abilityModifier = (score: number): number => Math.floor((score - 10) / 2);

export class CharacterStateService implements ICharacterStateService {
  constructor(
    private characterRepository: ICharacterRepository,
    private characterFeatTraitRepository: ICharacterFeatTraitRepository,
    private characterResourceRepository: ICharacterResourceRepository,
    private characterStatModifierRepository: ICharacterStatModifierRepository,
    private characterEffectModifierRepository: ICharacterEffectModifierRepository,
    private characterConditionRepository: ICharacterConditionRepository,
    private inventoryRepository: IInventoryRepository,
    private classRepository: IClassRepository
  ) {}

  /** The character with every modifier applied. */
  async getSheet(characterId: number, transaction?: Transaction): Promise<CharacterSheetReturn> {
    const character = await this.requireCharacter(characterId, transaction);

    const [statModifiers, effectModifiers, conditions, resources, features, inventoryRows, characterClass] = await Promise.all([
      this.getStatModifiers(characterId),
      this.getEffectModifiers(characterId),
      this.getConditions(characterId),
      this.characterResourceRepository.findAllByCharacterId(characterId),
      this.characterFeatTraitRepository.findAllByCharacterId(characterId),
      this.inventoryRepository.findAllByCharacterIdWithItem(characterId, transaction),
      character.class_id ? this.classRepository.findOneById(character.class_id, transaction) : null,
    ]);

    const armor = inventoryRows
      .map((row) => (row as typeof row & { item?: Item }).item)
      .find((item, index) => inventoryRows[index].equipped_slot === EquipmentSlotEnum.ARMOR && item?.armor_properties);
    const derived = this.deriveStats(character, statModifiers, armor?.armor_properties?.ac ?? null);

    return {
      id: character.id,
      name: character.name,
      level: character.level,
      alignment: character.alignment,
      baseStats: character.stat,
      stats: derived.stats,
      hp: Math.min(character.hp, derived.maxHp),
      maxHp: derived.maxHp,
      ac: derived.ac,
      speed: derived.speed,
      balance: Number(character.balance),
      proficientSkills: character.skills.filter((skill) => skill.proficient).map((skill) => skill.name),
      skills: character.skills.map((skill) => ({ name: skill.name, proficient: skill.proficient })),
      hasStealthDisadvantage: Boolean(armor?.armor_properties?.stealthDisadvantage),
      savingThrowProficiencies: characterClass?.saving_throws ?? [],
      languages: character.languages ?? [],
      features: features.map((feature) => ({
        name: feature.name,
        description: feature.description,
        source: feature.source,
        sourceName: feature.source_name,
        level: feature.level,
      })),
      statModifiers,
      effectModifiers,
      conditions,
      resources: resources.map((resource) => ({
        id: resource.id,
        name: resource.name,
        max: resource.max,
        current: resource.current_value,
      })),
      hitDiceUsed: character.hit_dice_used,
      inventory: inventoryRows.map((row) => this.toInventoryEntry(row)),
      appearance: character.appearance,
      personality: character.personality,
      backstory: character.backstory,
      mannerism: character.mannerism,
      raceId: character.race_id,
      classId: character.class_id,
    };
  }

  async addStatModifier(characterId: number, data: CreateStatModifierDTO, transaction?: Transaction): Promise<void> {
    await this.characterStatModifierRepository.create(
      {
        character_id: characterId,
        modifier: data.modifier,
        value: data.value,
        type: data.type,
        source: ModifierSourceEnum.EFFECT,
        label: data.label,
        ttl: data.ttl ?? null,
      },
      transaction
    );
  }

  async removeStatModifiers(characterId: number, label: string, transaction?: Transaction): Promise<StatModifierReturn[]> {
    const matches = (await this.getStatModifiers(characterId)).filter(
      // Equipment modifiers only go away by unequipping
      (modifier) => modifier.source === ModifierSourceEnum.EFFECT && this.isSameText(modifier.label, label)
    );
    await this.characterStatModifierRepository.deleteByIds(matches.map((modifier) => modifier.id), transaction);
    return matches;
  }

  async addEffectModifier(characterId: number, data: CreateEffectModifierDTO, transaction?: Transaction): Promise<void> {
    await this.characterEffectModifierRepository.create(
      {
        character_id: characterId,
        type: data.type,
        effect: data.effect.toLowerCase(),
        source: ModifierSourceEnum.EFFECT,
        label: data.label,
        ttl: data.ttl ?? null,
      },
      transaction
    );
  }

  async removeEffectModifiers(characterId: number, label: string, transaction?: Transaction): Promise<EffectModifierReturn[]> {
    const matches = (await this.getEffectModifiers(characterId)).filter((modifier) => this.isSameText(modifier.label, label));
    await this.characterEffectModifierRepository.deleteByIds(matches.map((modifier) => modifier.id), transaction);
    return matches;
  }

  async addCondition(characterId: number, data: CreateConditionDTO, transaction?: Transaction): Promise<void> {
    if (data.condition === ConditionEnum.CUSTOM && !data.label) {
      throw new NotValid('A custom condition needs a label');
    }

    const effects = await this.getEffectModifiers(characterId);
    const isImmune = effects.some(
      (effect) => effect.type === EffectModifierTypeEnum.CONDITION_IMMUNITIES && effect.effect === data.condition
    );
    if (isImmune) {
      throw new NotValid(`The character is immune to being ${data.condition}`);
    }

    // Suffering the same condition again replaces it, e.g. a new exhaustion level
    const existing = (await this.getConditions(characterId)).filter(
      (condition) => condition.condition === data.condition && this.isSameText(condition.label, data.label ?? null)
    );
    await this.characterConditionRepository.deleteByIds(existing.map((condition) => condition.id), transaction);

    await this.characterConditionRepository.create(
      {
        character_id: characterId,
        condition: data.condition,
        label: data.label ?? null,
        description: data.description ?? null,
        level: data.condition === ConditionEnum.EXHAUSTION ? (data.level ?? 1) : null,
        source: ModifierSourceEnum.EFFECT,
        ttl: data.ttl ?? null,
      },
      transaction
    );
  }

  async removeConditions(characterId: number, nameOrLabel: string, transaction?: Transaction): Promise<ConditionReturn[]> {
    const matches = (await this.getConditions(characterId)).filter(
      (condition) => this.isSameText(condition.condition, nameOrLabel) || this.isSameText(condition.label, nameOrLabel)
    );
    await this.characterConditionRepository.deleteByIds(matches.map((condition) => condition.id), transaction);
    return matches;
  }

  /** Damage (negative) or healing, kept between 0 and the effective maximum. */
  async changeHp(characterId: number, delta: number, transaction?: Transaction): Promise<{ hp: number; maxHp: number }> {
    const character = await this.requireCharacter(characterId, transaction);
    const { maxHp } = this.deriveStats(character, await this.getStatModifiers(characterId), null);
    const hp = Math.max(0, Math.min(maxHp, Math.min(character.hp, maxHp) + delta));

    await this.characterRepository.updateById(characterId, { hp }, transaction);
    return { hp, maxHp };
  }

  async adjustBalance(characterId: number, amount: number, transaction?: Transaction): Promise<number> {
    const character = await this.requireCharacter(characterId, transaction);
    const balance = Math.round((Number(character.balance) + amount) * 100) / 100;

    if (balance < 0) {
      throw new NotValid(`Not enough money: the character has ${Number(character.balance)}`);
    }

    await this.characterRepository.updateById(characterId, { balance }, transaction);
    return balance;
  }

  async addItem(characterId: number, itemId: number, count: number, source: string, transaction?: Transaction): Promise<void> {
    const entries = await this.inventoryRepository.findAllByCharacterIdWithItem(characterId, transaction);
    const stack = entries.find((entry) => entry.item_id === itemId && !entry.equipped);

    if (stack) {
      await this.inventoryRepository.updateCount(stack.id, stack.count + count, transaction);
      return;
    }

    await this.inventoryRepository.create({ character_id: characterId, item_id: itemId, count, source }, transaction);
  }

  async removeItem(characterId: number, itemId: number, count: number, transaction?: Transaction): Promise<InventoryEntryReturn> {
    // What is in the bag goes before what is being worn
    const stack = (await this.getInventory(characterId, transaction))
      .filter((entry) => entry.itemId === itemId)
      .sort((first, second) => Number(first.equipped) - Number(second.equipped))
      .find((entry) => entry.count >= count);

    if (!stack || stack.count < count) {
      throw new NotValid(`The character does not carry ${count} of item ${itemId}`);
    }

    if (stack.count === count) {
      await this.inventoryRepository.deleteById(stack.id, transaction);
      // An equipped item takes its bonuses with it
      await this.characterStatModifierRepository.deleteBySourceSlug(characterId, equipmentSourceSlug(stack.id), transaction);
    } else {
      await this.inventoryRepository.updateCount(stack.id, stack.count - count, transaction);
    }

    return { ...stack, count };
  }

  async changeResource(
    characterId: number,
    resourceName: string,
    delta: number,
    transaction?: Transaction
  ): Promise<{ name: string; current: number; max: number }> {
    const resources = await this.characterResourceRepository.findAllByCharacterId(characterId);
    const resource = resources.find((candidate) => this.isSameText(candidate.name, resourceName));

    if (!resource) {
      throw new DataNotFound(`The character has no resource called "${resourceName}"`);
    }

    const current = resource.current_value + delta;
    if (current < 0) {
      throw new NotValid(`Only ${resource.current_value} ${resource.name} left`);
    }

    const clamped = Math.min(resource.max, current);
    await this.characterResourceRepository.updateCurrentValue(resource.id, clamped, transaction);

    return { name: resource.name, current: clamped, max: resource.max };
  }

  async recoverResources(
    characterId: number,
    rest: RestTypeEnum,
    rules: ResourceRecoveryRule[],
    transaction?: Transaction
  ): Promise<RestReturn['resources']> {
    const resources = await this.characterResourceRepository.findAllByCharacterId(characterId);
    const restored: RestReturn['resources'] = [];

    for (const resource of resources) {
      const recovery = rules.find((rule) => this.isSameText(rule.name, resource.name))?.recovery ?? null;
      const detail = recovery ? (rest === RestTypeEnum.LONG ? recovery.long : recovery.short) : null;
      const amount = detail ? recoveredAmount(detail, resource.max) : rest === RestTypeEnum.LONG ? resource.max : 0;

      const after = Math.min(resource.max, resource.current_value + amount);
      if (after === resource.current_value) continue;

      await this.characterResourceRepository.updateCurrentValue(resource.id, after, transaction);
      restored.push({ name: resource.name, before: resource.current_value, after, max: resource.max });
    }

    return restored;
  }

  async spendHitDice(characterId: number, count: number, hitDie: number, transaction?: Transaction): Promise<HitDiceSpent> {
    if (count === 0) return { rolls: [], healed: 0 };

    const character = await this.requireCharacter(characterId, transaction);
    const remaining = character.level - character.hit_dice_used;
    if (count > remaining) {
      throw new NotValid(remaining > 0 ? `Only ${remaining} hit dice left` : 'No hit dice left to spend');
    }

    const stats = this.deriveStats(character, await this.getStatModifiers(characterId), null).stats;
    const rolls = Array.from({ length: count }, () => rollHitDie(hitDie));
    const healed = rolls.reduce((total, roll) => total + Math.max(0, roll + abilityModifier(stats.con)), 0);

    await this.characterRepository.updateById(characterId, { hit_dice_used: character.hit_dice_used + count }, transaction);
    await this.changeHp(characterId, healed, transaction);

    return { rolls, healed };
  }

  async recoverHitDice(characterId: number, transaction?: Transaction): Promise<number> {
    const character = await this.requireCharacter(characterId, transaction);
    const recovered = Math.min(character.hit_dice_used, hitDiceRecoveredOnLongRest(character.level));
    if (recovered === 0) return 0;

    await this.characterRepository.updateById(characterId, { hit_dice_used: character.hit_dice_used - recovered }, transaction);
    return recovered;
  }

  async reduceExhaustion(characterId: number, transaction?: Transaction): Promise<{ from: number; to: number } | null> {
    const exhaustion = (await this.getConditions(characterId)).find((condition) => condition.condition === ConditionEnum.EXHAUSTION);
    if (!exhaustion) return null;

    const from = exhaustion.level ?? 1;
    await this.characterConditionRepository.deleteByIds([exhaustion.id], transaction);

    if (from > 1) {
      await this.characterConditionRepository.create(
        {
          character_id: characterId,
          condition: ConditionEnum.EXHAUSTION,
          label: exhaustion.label,
          description: exhaustion.description,
          level: from - 1,
          source: ModifierSourceEnum.EFFECT,
          ttl: exhaustion.ttl,
        },
        transaction
      );
    }

    return { from, to: from - 1 };
  }

  /**
   * Counts one turn off every temporary effect that existed before the turn began,
   * and removes the ones that ran out.
   */
  async tickDurations(characterId: number, createdBefore: Date, transaction?: Transaction): Promise<ExpiredEffects> {
    const [statRows, effectRows, conditionRows] = await Promise.all([
      this.characterStatModifierRepository.findAllByCharacterId(characterId),
      this.characterEffectModifierRepository.findAllByCharacterId(characterId),
      this.characterConditionRepository.findAllByCharacterId(characterId),
    ]);

    const tick = async <T extends Model & { id: number; ttl: number | null }>(
      rows: T[],
      repository: {
        updateTtl(id: number, ttl: number, transaction?: Transaction): Promise<void>;
        deleteByIds(ids: number[], transaction?: Transaction): Promise<void>;
      }
    ): Promise<Set<number>> => {
      const expired = new Set<number>();

      for (const row of rows) {
        const createdAt = row.get('createdAt') as Date;
        if (row.ttl === null || createdAt >= createdBefore) continue;

        if (row.ttl <= 1) expired.add(row.id);
        else await repository.updateTtl(row.id, row.ttl - 1, transaction);
      }

      await repository.deleteByIds([...expired], transaction);
      return expired;
    };

    const [statBefore, effectBefore, conditionBefore] = await Promise.all([
      this.getStatModifiers(characterId),
      this.getEffectModifiers(characterId),
      this.getConditions(characterId),
    ]);

    const expiredStats = await tick(statRows, this.characterStatModifierRepository);
    const expiredEffects = await tick(effectRows, this.characterEffectModifierRepository);
    const expiredConditions = await tick(conditionRows, this.characterConditionRepository);

    return {
      statModifiers: statBefore.filter((modifier) => expiredStats.has(modifier.id)),
      effectModifiers: effectBefore.filter((modifier) => expiredEffects.has(modifier.id)),
      conditions: conditionBefore.filter((condition) => expiredConditions.has(condition.id)),
    };
  }

  // ------------------------------------------
  // Helpers
  // ------------------------------------------

  private async requireCharacter(characterId: number, transaction?: Transaction): Promise<Character> {
    const character = await this.characterRepository.findOneById(characterId, transaction);
    if (!character) {
      throw new DataNotFound('Character not found');
    }

    return character;
  }

  private isSameText(first: string | null, second: string | null): boolean {
    return (first ?? '').trim().toLowerCase() === (second ?? '').trim().toLowerCase();
  }

  /**
   * Base value, then flat bonuses; an override replaces the result (the highest override wins).
   * AC and max HP also follow changes to DEX and CON.
   */
  /** `armorAc`: the AC of the equipped armor, which replaces the unarmored AC (no D&D category caps). */
  private deriveStats(
    character: Character,
    modifiers: StatModifierReturn[],
    armorAc: number | null
  ): { stats: AbilityScores; ac: number; maxHp: number; speed: number } {
    const apply = (key: string, base: number): number => {
      const relevant = modifiers.filter((modifier) => modifier.modifier === key);
      const overrides = relevant.filter((modifier) => modifier.type === StatModifierTypeEnum.OVERRIDE);
      if (overrides.length > 0) return Math.max(...overrides.map((modifier) => modifier.value));

      return relevant.reduce((total, modifier) => total + modifier.value, base);
    };

    const stats = { ...character.stat };
    for (const key of ABILITY_KEYS) {
      stats[key] = apply(key, character.stat[key]);
    }

    const dexChange = abilityModifier(stats.dex) - abilityModifier(character.stat.dex);
    const conChange = abilityModifier(stats.con) - abilityModifier(character.stat.con);

    return {
      stats,
      ac: apply(StatKeyEnum.AC, armorAc !== null ? armorAc + abilityModifier(stats.dex) : character.ac + dexChange),
      maxHp: Math.max(1, apply(StatKeyEnum.MAX_HP, character.max_hp + conChange * character.level)),
      speed: Math.max(0, apply(StatKeyEnum.SPEED, character.speed)),
    };
  }

  private async getStatModifiers(characterId: number): Promise<StatModifierReturn[]> {
    const rows = await this.characterStatModifierRepository.findAllByCharacterId(characterId);
    return rows.map((row) => ({
      id: row.id,
      modifier: row.modifier,
      value: row.value,
      type: row.type,
      source: row.source,
      label: row.label,
      ttl: row.ttl,
    }));
  }

  private async getEffectModifiers(characterId: number): Promise<EffectModifierReturn[]> {
    const rows = await this.characterEffectModifierRepository.findAllByCharacterId(characterId);
    return rows.map((row) => ({ id: row.id, type: row.type, effect: row.effect, label: row.label, ttl: row.ttl }));
  }

  private async getConditions(characterId: number): Promise<ConditionReturn[]> {
    const rows = await this.characterConditionRepository.findAllByCharacterId(characterId);
    return rows.map((row) => ({
      id: row.id,
      condition: row.condition,
      label: row.label,
      description: row.description,
      level: row.level,
      ttl: row.ttl,
    }));
  }

  private async getInventory(characterId: number, transaction?: Transaction): Promise<InventoryEntryReturn[]> {
    const rows = await this.inventoryRepository.findAllByCharacterIdWithItem(characterId, transaction);
    return rows.map((row) => this.toInventoryEntry(row));
  }

  private toInventoryEntry(row: Inventory): InventoryEntryReturn {
    const item = (row as Inventory & { item?: Item }).item;

    return {
      id: row.id,
      itemId: row.item_id,
      name: item?.name ?? `Item ${row.item_id}`,
      type: item?.type ?? 'gear',
      rarity: item?.rarity ?? null,
      count: row.count,
      source: row.source,
      equipped: row.equipped,
      equippedSlot: row.equipped_slot,
    };
  }

}
