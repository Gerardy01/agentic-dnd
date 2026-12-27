// The dice text the server's parseDice can read, e.g. "2d6+3 fire". It needs a die or a signed
// flat number, so the builder always writes at least one die.

export interface DiceParts {
  count: number;
  sides: number;
  bonus: number;
  damageType: string | null;
}

const DICE_PATTERN = /^\s*(\d+)\s*d\s*(\d+)\s*(?:([+-])\s*(\d+))?\s*([a-zA-Z][a-zA-Z\s-]*)?\s*$/;

export const DEFAULT_DICE: DiceParts = { count: 1, sides: 6, bonus: 0, damageType: null };

export function parseDiceText(text: string | null | undefined): DiceParts | null {
  const match = DICE_PATTERN.exec(text ?? '');
  if (!match) return null;

  const [, count, sides, sign, flat, damageType] = match;
  return {
    count: Number(count),
    sides: Number(sides),
    bonus: flat ? Number(flat) * (sign === '-' ? -1 : 1) : 0,
    damageType: damageType?.trim().toLowerCase() || null,
  };
}

export function formatDice({ count, sides, bonus, damageType }: DiceParts): string {
  const flat = bonus === 0 ? '' : `${bonus > 0 ? '+' : ''}${bonus}`;
  return [`${count}d${sides}${flat}`, damageType].filter(Boolean).join(' ');
}
