// interfaces
import { StatBonus } from '@/interfaces/IItem';

// utils
import { EquipmentSlotEnum, ItemEquipSlotEnum, StatKeyEnum } from '@/utils/enums';

// ==========================================
// Where equipment can be worn. Shared by the equipment service and the character sheet.
// ==========================================

const HAND_SLOTS: EquipmentSlotEnum[] = [EquipmentSlotEnum.RIGHT_HAND, EquipmentSlotEnum.LEFT_HAND];

/** Stat modifiers created by an equipped item point back to its inventory row with this slug. */
export const equipmentSourceSlug = (inventoryId: number): string => `inventory:${inventoryId}`;

/** The item's `equip_slot`, as GENERATE_ITEM_DETAILED defines it. No slot means it cannot be equipped. */
export function resolveItemSlot(equipSlot: string | null): ItemEquipSlotEnum | null {
  const known = Object.values(ItemEquipSlotEnum) as string[];
  return equipSlot && known.includes(equipSlot) ? (equipSlot as ItemEquipSlotEnum) : null;
}

/** The worn slots an item may go into, in order of preference: `hand` takes either hand. */
export function candidateSlots(itemSlot: ItemEquipSlotEnum): EquipmentSlotEnum[] {
  if (itemSlot === ItemEquipSlotEnum.HAND) return HAND_SLOTS;
  return [itemSlot as string as EquipmentSlotEnum];
}

/** The worn slots that must be emptied first. `two_handed` holds both the right and the left hand. */
export function conflictingSlots(slot: EquipmentSlotEnum): EquipmentSlotEnum[] {
  if (slot === EquipmentSlotEnum.TWO_HANDED) return [EquipmentSlotEnum.TWO_HANDED, ...HAND_SLOTS];
  if (HAND_SLOTS.includes(slot)) return [slot, EquipmentSlotEnum.TWO_HANDED];
  return [slot];
}

/** The item generator writes "hp" for maximum HP. */
export function toStatKey(modifier: string): string {
  return modifier === 'hp' ? StatKeyEnum.MAX_HP : modifier;
}

export function hasBonuses(bonuses: StatBonus[] | null): bonuses is StatBonus[] {
  return Array.isArray(bonuses) && bonuses.length > 0;
}
