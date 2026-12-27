import { randomInt } from 'crypto';

export type DiceExpression = { count: number; sides: number; bonus: number; damageType: string | null };

export type DiceRoll = { total: number; rolls: number[]; bonus: number; damageType: string | null };

const DICE_PATTERN = /^\s*(?:(\d+)\s*d\s*(\d+))?\s*(?:([+-])\s*(\d+))?\s*([a-zA-Z][a-zA-Z\s-]*)?\s*$/;

/** "2d6+3 fire", "1d8", "5 bludgeoning"; null when the text is not a dice expression. */
export function parseDice(text: string | null | undefined): DiceExpression | null {
  if (!text) return null;

  const match = DICE_PATTERN.exec(text);
  if (!match) return null;

  const [, count, sides, sign, flat, damageType] = match;
  if (!count && !flat) return null;

  return {
    count: count ? Number(count) : 0,
    sides: sides ? Number(sides) : 0,
    bonus: flat ? Number(flat) * (sign === '-' ? -1 : 1) : 0,
    damageType: damageType?.trim().toLowerCase() || null,
  };
}

export const rollDieOf = (sides: number): number => randomInt(1, sides + 1);

/** A critical hit rolls the dice twice; the flat bonus is added once. `extraBonus` is e.g. an ability modifier. */
export function rollDice(expression: DiceExpression, extraBonus = 0, isCritical = false): DiceRoll {
  const diceCount = expression.count * (isCritical ? 2 : 1);
  const rolls = Array.from({ length: diceCount }, () => rollDieOf(expression.sides));
  const bonus = expression.bonus + extraBonus;

  return { total: Math.max(0, rolls.reduce((sum, roll) => sum + roll, 0) + bonus), rolls, bonus, damageType: expression.damageType };
}

export const averageDice = (expression: DiceExpression, extraBonus = 0): number =>
  (expression.count * (expression.sides + 1)) / 2 + expression.bonus + extraBonus;

export const describeDice = (expression: DiceExpression, extraBonus = 0): string => {
  const bonus = expression.bonus + extraBonus;
  const dice = expression.count > 0 ? `${expression.count}d${expression.sides}` : '';
  const flat = bonus === 0 ? '' : `${dice ? (bonus > 0 ? '+' : '') : ''}${bonus}`;

  return [`${dice}${flat}` || '0', expression.damageType].filter(Boolean).join(' ');
};
