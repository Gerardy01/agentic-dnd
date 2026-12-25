import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import type en from '@/constants/locales/en.json';

export type OptionKey = keyof (typeof en)['workshop']['options'];

interface UseOptionsReturn {
  labelOf: (value: string) => string;
  toOptions: <T extends string>(values: readonly T[]) => { value: T; label: string }[];
}

/** Labels of the fixed values; the values themselves are stored untranslated */
export default function useOptions(): UseOptionsReturn {
  const { t, i18n } = useTranslation();

  const labelOf = useCallback(
    (value: string): string => {
      const key = `workshop.options.${value}`;
      return i18n.exists(key) ? t(`workshop.options.${value as OptionKey}`) : value;
    },
    [t, i18n]
  );

  const toOptions = <T extends string>(values: readonly T[]): { value: T; label: string }[] =>
    values.map((value) => ({ value, label: labelOf(value) }));

  return { labelOf, toOptions };
}
