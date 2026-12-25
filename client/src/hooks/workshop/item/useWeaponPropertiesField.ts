import { RANGED_PROPERTIES } from '@/constants/workshopRules';
import { DEFAULT_DICE, formatDice } from '@/utils/dice';

const DEFAULT_RANGE = { normal: 20, long: 60 };

export type RangedProperty = (typeof RANGED_PROPERTIES)[number];

interface UseWeaponPropertiesFieldReturn {
  selected: string[];
  ranges: { property: RangedProperty; normal: number; long: number }[];
  versatileDamage: string | null;
  handleSelect: (names: string[]) => void;
  handleRange: (property: RangedProperty, normal: number, long: number) => void;
  handleVersatile: (damage: string | null) => void;
}

/** "Thrown (range 20/60)" -> "Thrown" */
const nameOf = (property: string): string => property.split(' (')[0];

const rangeText = (property: string, normal: number, long: number): string => `${property} (range ${normal}/${long})`;
const versatileText = (damage: string): string => `Versatile (${damage})`;

export default function useWeaponPropertiesField(
  value: string[],
  onChange: ((value: string[]) => void) | undefined
): UseWeaponPropertiesFieldReturn {
  const textOf = (name: string): string | undefined => value.find((property) => nameOf(property) === name);
  const replace = (name: string, next: string): void =>
    onChange?.(value.map((property) => (nameOf(property) === name ? next : property)));

  const withDetail = (name: string): string => {
    const existing = textOf(name);
    if (existing) return existing;
    if ((RANGED_PROPERTIES as readonly string[]).includes(name)) {
      return rangeText(name, DEFAULT_RANGE.normal, DEFAULT_RANGE.long);
    }
    return name === 'Versatile' ? versatileText(formatDice({ ...DEFAULT_DICE, sides: 10 })) : name;
  };

  const ranges = RANGED_PROPERTIES.flatMap((property) => {
    const found = textOf(property);
    if (!found) return [];
    const match = /(\d+)\/(\d+)/.exec(found);
    return [{
      property,
      normal: match ? Number(match[1]) : DEFAULT_RANGE.normal,
      long: match ? Number(match[2]) : DEFAULT_RANGE.long,
    }];
  });

  const versatile = textOf('Versatile');

  return {
    selected: value.map(nameOf),
    ranges,
    versatileDamage: versatile ? (/\((.*)\)/.exec(versatile)?.[1] ?? null) : null,
    handleSelect: (names) => onChange?.(names.map(withDetail)),
    handleRange: (property, normal, long) => replace(property, rangeText(property, normal, long)),
    handleVersatile: (damage) => damage && replace('Versatile', versatileText(damage)),
  };
}
