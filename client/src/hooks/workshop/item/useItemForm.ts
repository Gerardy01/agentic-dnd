import { Form } from 'antd';

// constants
import { ITEM_CATEGORIES } from '@/constants/workshopRules';

// utils
import { DEFAULT_DICE, formatDice } from '@/utils/dice';

// interfaces
import type { ItemBody } from '@/models/workshopInterfaces';

interface UseItemFormReturn {
  isWeapon: boolean;
  isArmor: boolean;
  isGear: boolean;
  categories: readonly string[];
  handleTypeChange: (type: ItemBody['type']) => void;
}

export default function useItemForm(): UseItemFormReturn {
  const form = Form.useFormInstance();
  const type: ItemBody['type'] = Form.useWatch('type', { form, preserve: true }) ?? 'gear';

  // What belongs to the old type is cleared, and the new type's fields get a starting value
  const handleTypeChange = (next: ItemBody['type']): void => {
    form.setFieldsValue({
      category: undefined,
      equipSlot: null,
      weaponProperties:
        next === 'weapon'
          ? { damage: formatDice({ ...DEFAULT_DICE, damageType: 'slashing' }), properties: [] }
          : null,
      armorProperties: next === 'armor' ? { ac: 11, strRequirements: 0, stealthDisadvantage: false } : null,
    });
  };

  return {
    isWeapon: type === 'weapon',
    isArmor: type === 'armor',
    isGear: type === 'gear',
    categories: ITEM_CATEGORIES[type],
    handleTypeChange,
  };
}
