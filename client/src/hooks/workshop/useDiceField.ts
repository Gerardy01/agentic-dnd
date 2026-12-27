import { DEFAULT_DICE, formatDice, parseDiceText, type DiceParts } from '@/utils/dice';

interface UseDiceFieldReturn {
  parts: DiceParts | null;
  handleChange: (change: Partial<DiceParts>) => void;
  handleAdd: () => void;
  handleClear: () => void;
}

export default function useDiceField(
  value: string | null | undefined,
  onChange: ((value: string | null) => void) | undefined
): UseDiceFieldReturn {
  const parts = parseDiceText(value);

  return {
    parts,
    handleChange: (change) => onChange?.(formatDice({ ...(parts ?? DEFAULT_DICE), ...change })),
    handleAdd: () => onChange?.(formatDice(DEFAULT_DICE)),
    handleClear: () => onChange?.(null),
  };
}
