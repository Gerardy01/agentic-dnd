import { Transaction } from 'sequelize';

// models
import type { Inventory, Item } from '@/models';

// repositories
import { IInventoryRepository } from '@/repositories/inventory.repository';
import { ICharacterStatModifierRepository } from '@/repositories/characterStatModifier.repository';

// interfaces
import { StatBonus } from '@/interfaces/IItem';
import { EquipmentItemReturn, EquipResultReturn } from '@/interfaces/IPlay';

// utils
import { EquipmentSlotEnum, ItemEquipSlotEnum, ModifierSourceEnum, StatModifierTypeEnum } from '@/utils/enums';
import {
  candidateSlots,
  conflictingSlots,
  equipmentSourceSlug,
  hasBonuses,
  resolveItemSlot,
  toStatKey,
} from '@/utils/equipment';
import { DataNotFound, NotValid } from '@/utils/exceptions';

type InventoryWithItem = Inventory & { item?: Item };

export interface IEquipmentService {
  getItems(characterId: number, transaction?: Transaction): Promise<EquipmentItemReturn[]>;
  /** `requestedSlot` picks the hand for a `hand` item; otherwise a free hand is used, or the left hand is swapped. */
  equip(
    characterId: number,
    inventoryId: number,
    requestedSlot?: EquipmentSlotEnum,
    transaction?: Transaction
  ): Promise<EquipResultReturn>;
  unequip(characterId: number, inventoryId: number, transaction?: Transaction): Promise<{ name: string }>;
}

export class EquipmentService implements IEquipmentService {
  constructor(
    private inventoryRepository: IInventoryRepository,
    private characterStatModifierRepository: ICharacterStatModifierRepository
  ) {}

  async getItems(characterId: number, transaction?: Transaction): Promise<EquipmentItemReturn[]> {
    const rows = await this.loadRows(characterId, transaction);
    return rows.map((row) => this.toReturn(row));
  }

  async equip(
    characterId: number,
    inventoryId: number,
    requestedSlot?: EquipmentSlotEnum,
    transaction?: Transaction
  ): Promise<EquipResultReturn> {
    let rows = await this.loadRows(characterId, transaction);
    const row = this.requireRow(rows, inventoryId);
    const item = this.requireItem(row);

    if (row.equipped_slot) throw new NotValid(`${item.name} is already equipped`);

    const itemSlot = resolveItemSlot(item.equip_slot);
    if (!itemSlot) throw new NotValid(`${item.name} cannot be equipped`);

    const slot = this.chooseSlot(rows, itemSlot, requestedSlot);
    const blocking = rows.filter(
      (entry) => entry.equipped_slot !== null && conflictingSlots(slot).includes(entry.equipped_slot as EquipmentSlotEnum)
    );

    const replaced: string[] = [];
    for (const entry of blocking) {
      await this.takeOff(characterId, entry, rows, transaction);
      replaced.push(entry.item?.name ?? `Item ${entry.item_id}`);
      rows = await this.loadRows(characterId, transaction);
    }

    // The stack may have been merged with what was taken off
    const current = rows.find((entry) => entry.id === inventoryId) ?? row;
    const wornId = await this.wear(characterId, current, slot, itemSlot === ItemEquipSlotEnum.AMMUNITION, transaction);
    await this.addBonuses(characterId, wornId, item, transaction);

    return { name: item.name, slot, replaced };
  }

  async unequip(characterId: number, inventoryId: number, transaction?: Transaction): Promise<{ name: string }> {
    const rows = await this.loadRows(characterId, transaction);
    const row = this.requireRow(rows, inventoryId);
    const item = this.requireItem(row);

    if (!row.equipped && !row.equipped_slot) throw new NotValid(`${item.name} is not equipped`);

    await this.takeOff(characterId, row, rows, transaction);
    return { name: item.name };
  }

  // ------------------------------------------
  // Helpers
  // ------------------------------------------

  private async loadRows(characterId: number, transaction?: Transaction): Promise<InventoryWithItem[]> {
    return (await this.inventoryRepository.findAllByCharacterIdWithItem(characterId, transaction)) as InventoryWithItem[];
  }

  private requireRow(rows: InventoryWithItem[], inventoryId: number): InventoryWithItem {
    const row = rows.find((entry) => entry.id === inventoryId);
    if (!row) throw new DataNotFound('That item is not in your inventory');
    return row;
  }

  private requireItem(row: InventoryWithItem): Item {
    if (!row.item) throw new DataNotFound('That item no longer exists');
    return row.item;
  }

  private chooseSlot(
    rows: InventoryWithItem[],
    itemSlot: ItemEquipSlotEnum,
    requestedSlot?: EquipmentSlotEnum
  ): EquipmentSlotEnum {
    const candidates = candidateSlots(itemSlot);

    if (requestedSlot) {
      if (!candidates.includes(requestedSlot)) throw new NotValid(`It cannot be worn in ${requestedSlot}`);
      return requestedSlot;
    }

    const worn = new Set(rows.flatMap((entry) => (entry.equipped_slot ? [entry.equipped_slot] : [])));
    const free = candidates.find((slot) => conflictingSlots(slot).every((conflict) => !worn.has(conflict)));

    return free ?? candidates[candidates.length - 1];
  }

  /** Puts one item of the stack on (ammunition: the whole stack). Returns the worn row. */
  private async wear(
    characterId: number,
    row: InventoryWithItem,
    slot: EquipmentSlotEnum,
    isWholeStack: boolean,
    transaction?: Transaction
  ): Promise<number> {
    if (row.count <= 1 || isWholeStack) {
      await this.inventoryRepository.setEquipped(row.id, slot, transaction);
      return row.id;
    }

    await this.inventoryRepository.updateCount(row.id, row.count - 1, transaction);
    const worn = await this.inventoryRepository.create(
      { character_id: characterId, item_id: row.item_id, count: 1, source: row.source, equipped: true, equipped_slot: slot },
      transaction
    );
    return worn.id;
  }

  /** Removes the item's bonuses and puts it back in the bag, on its stack if there is one. */
  private async takeOff(
    characterId: number,
    row: InventoryWithItem,
    rows: InventoryWithItem[],
    transaction?: Transaction
  ): Promise<void> {
    await this.characterStatModifierRepository.deleteBySourceSlug(characterId, equipmentSourceSlug(row.id), transaction);

    const stack = rows.find((entry) => entry.id !== row.id && entry.item_id === row.item_id && !entry.equipped);
    if (!stack) {
      await this.inventoryRepository.setEquipped(row.id, null, transaction);
      return;
    }

    await this.inventoryRepository.updateCount(stack.id, stack.count + row.count, transaction);
    await this.inventoryRepository.deleteById(row.id, transaction);
  }

  private async addBonuses(characterId: number, inventoryId: number, item: Item, transaction?: Transaction): Promise<void> {
    const entries: [StatBonus[] | null, StatModifierTypeEnum][] = [
      [item.flat_bonus, StatModifierTypeEnum.FLAT],
      [item.override_bonus, StatModifierTypeEnum.OVERRIDE],
    ];

    for (const [bonuses, type] of entries) {
      if (!hasBonuses(bonuses)) continue;

      for (const bonus of bonuses) {
        if (!Number.isFinite(bonus.value)) continue;

        await this.characterStatModifierRepository.create(
          {
            character_id: characterId,
            modifier: toStatKey(bonus.modifier),
            value: bonus.value,
            type,
            source: ModifierSourceEnum.EQUIPMENT,
            source_slug: equipmentSourceSlug(inventoryId),
            label: item.name,
            ttl: null,
          },
          transaction
        );
      }
    }
  }

  private toReturn(row: InventoryWithItem): EquipmentItemReturn {
    const item = row.item;

    return {
      inventoryId: row.id,
      itemId: row.item_id,
      name: item?.name ?? `Item ${row.item_id}`,
      description: item?.description ?? null,
      appearance: item?.appearance ?? null,
      type: item?.type ?? 'gear',
      category: item?.category ?? null,
      rarity: item?.rarity ?? null,
      equipSlot: item ? resolveItemSlot(item.equip_slot) : null,
      equippedSlot: row.equipped_slot ?? (row.equipped ? 'unknown' : null),
      count: row.count,
      weight: Number(item?.weight ?? 0),
      cost: Number(item?.cost ?? 0),
      source: row.source,
      weaponProperties: item?.weapon_properties ?? null,
      armorProperties: item?.armor_properties ?? null,
      flatBonus: item?.flat_bonus ?? null,
      overrideBonus: item?.override_bonus ?? null,
    };
  }
}
