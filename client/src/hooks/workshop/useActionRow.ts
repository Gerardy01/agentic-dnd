import { Form } from 'antd';

// utils
import { text } from '@/utils/workshopMappers';

// interfaces
import type { CreatureActionBody } from '@/models/workshopInterfaces';

interface UseActionRowReturn {
  isAttack: boolean;
  isSave: boolean;
  isHeal: boolean;
  isMultiattack: boolean;
  attackNames: string[];
  handleKindChange: (kind: CreatureActionBody['kind']) => void;
  handleDistanceChange: (key: DistanceKey, value: number | null) => void;
}

type DistanceKey = 'reachFeet' | 'rangeFeet';

export default function useActionRow(listName: string[], index: number): UseActionRowReturn {
  const form = Form.useFormInstance();
  const actions: Partial<CreatureActionBody>[] = Form.useWatch(listName, form) ?? [];
  const kind = actions[index]?.kind;

  // Clears what the new kind does not use, and gives the fields it shows a starting value
  const handleKindChange = (next: CreatureActionBody['kind']): void => {
    const isTargeted = next === 'attack' || next === 'save';
    const current = actions[index] ?? {};

    form.setFieldValue([...listName, index], {
      ...current,
      kind: next,
      attackBonus: next === 'attack' ? (current.attackBonus ?? 0) : null,
      damage: isTargeted ? current.damage : null,
      reachFeet: isTargeted ? current.reachFeet : null,
      rangeFeet: isTargeted || next === 'heal' ? current.rangeFeet : null,
      saveAbility: next === 'save' ? 'dex' : null,
      saveDc: next === 'save' ? 10 : null,
      saveSuccessPercent: next === 'save' ? 50 : null,
      healing: next === 'heal' ? current.healing : null,
      attacks: next === 'multiattack' ? [] : null,
    });
  };

  // An action is melee (reach) or ranged (range). Combat reads reach first, so a leftover one would win.
  const handleDistanceChange = (key: DistanceKey, value: number | null): void => {
    if (value === null) return;
    form.setFieldValue([...listName, index, key === 'reachFeet' ? 'rangeFeet' : 'reachFeet'], null);
  };

  return {
    isAttack: kind === 'attack',
    isSave: kind === 'save',
    isHeal: kind === 'heal',
    isMultiattack: kind === 'multiattack',
    attackNames: actions
      .filter((action) => action?.kind === 'attack' && text(action.name))
      .map((action) => text(action.name)),
    handleKindChange,
    handleDistanceChange,
  };
}
