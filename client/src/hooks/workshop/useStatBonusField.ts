import type { StatBonusBody } from '@/models/workshopInterfaces';

interface UseStatBonusFieldReturn {
  handleChangeAt: (index: number, change: Partial<StatBonusBody>) => void;
  handleRemoveAt: (index: number) => void;
  handleAdd: () => void;
}

export default function useStatBonusField(
  value: StatBonusBody[],
  onChange: ((value: StatBonusBody[]) => void) | undefined
): UseStatBonusFieldReturn {
  return {
    handleChangeAt: (index, change) =>
      onChange?.(value.map((row, i) => (i === index ? { ...row, ...change } : row))),
    handleRemoveAt: (index) => onChange?.(value.filter((_, i) => i !== index)),
    handleAdd: () => onChange?.([...value, { modifier: 'str', value: 1 }]),
  };
}
