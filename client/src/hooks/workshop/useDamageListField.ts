import { DEFAULT_DICE, formatDice } from '@/utils/dice';

interface UseDamageListFieldReturn {
  handleChangeAt: (index: number, damage: string | null) => void;
  handleRemoveAt: (index: number) => void;
  handleAdd: () => void;
}

export default function useDamageListField(
  value: string[],
  onChange: ((value: string[]) => void) | undefined
): UseDamageListFieldReturn {
  const handleRemoveAt = (index: number): void => onChange?.(value.filter((_, i) => i !== index));

  return {
    handleChangeAt: (index, damage) => {
      if (damage === null) handleRemoveAt(index);
      else onChange?.(value.map((entry, i) => (i === index ? damage : entry)));
    },
    handleRemoveAt,
    handleAdd: () => onChange?.([...value, formatDice({ ...DEFAULT_DICE, damageType: 'fire' })]),
  };
}
