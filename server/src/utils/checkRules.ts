import { randomInt } from 'crypto';

// constants
import { AbilityKey, SKILL_ABILITIES } from '@/constants/dndRules';

// interfaces
import { CheckBreakdown, CheckCardReturn, CheckRoll, RequestedCheck } from '@/interfaces/ICheck';
import { CharacterSheetReturn } from '@/interfaces/IPlay';

// utils
import { CheckOutcomeEnum, ConditionEnum, RollModeEnum, RollSourceEnum } from '@/utils/enums';

// ==========================================
// Ability and skill checks (d20)
// ==========================================

const DIE_SIDES = 20;
/** How far past the target counts as a great success, or short of it as a clear failure */
const DEGREE_MARGIN = 5;

const ABILITY_NAMES: Record<AbilityKey, string> = {
  str: 'Strength',
  dex: 'Dexterity',
  con: 'Constitution',
  int: 'Intelligence',
  wis: 'Wisdom',
  cha: 'Charisma',
};

// Conditions that give disadvantage on every ability check
const HINDERING_CONDITIONS: Partial<Record<ConditionEnum, RollSourceEnum>> = {
  [ConditionEnum.POISONED]: RollSourceEnum.POISONED,
  [ConditionEnum.FRIGHTENED]: RollSourceEnum.FRIGHTENED,
  [ConditionEnum.EXHAUSTION]: RollSourceEnum.EXHAUSTION,
};

export const abilityModifier = (score: number): number => Math.floor((score - 10) / 2);

export const proficiencyBonusAt = (level: number): number => 2 + Math.floor((Math.max(1, level) - 1) / 4);

type CheckSubject = Pick<RequestedCheck, 'skill' | 'ability' | 'mode'>;

/** The character's bonus for a check, and whether they roll with advantage or disadvantage. */
export function breakDownCheck(check: CheckSubject, sheet: CharacterSheetReturn): CheckBreakdown {
  const fromAbility = abilityModifier(sheet.stats[check.ability]);
  const isProficient = check.skill !== null && sheet.proficientSkills.includes(check.skill);
  const proficiencyBonus = isProficient ? proficiencyBonusAt(sheet.level) : 0;

  const advantageSources = check.mode === RollModeEnum.ADVANTAGE ? [RollSourceEnum.DM] : [];
  const disadvantageSources = check.mode === RollModeEnum.DISADVANTAGE ? [RollSourceEnum.DM] : [];

  for (const { condition } of sheet.conditions) {
    const source = HINDERING_CONDITIONS[condition as ConditionEnum];
    if (source && !disadvantageSources.includes(source)) disadvantageSources.push(source);
  }
  if (check.skill === 'Stealth' && sheet.hasStealthDisadvantage) disadvantageSources.push(RollSourceEnum.ARMOR);

  // Any amount of both cancels out
  const hasAdvantage = advantageSources.length > 0;
  const hasDisadvantage = disadvantageSources.length > 0;
  let mode = RollModeEnum.NORMAL;
  if (hasAdvantage && !hasDisadvantage) mode = RollModeEnum.ADVANTAGE;
  if (hasDisadvantage && !hasAdvantage) mode = RollModeEnum.DISADVANTAGE;

  return {
    abilityModifier: fromAbility,
    proficiencyBonus,
    modifier: fromAbility + proficiencyBonus,
    mode,
    advantageSources,
    disadvantageSources,
  };
}

/** A natural 20 or 1 decides by itself; otherwise the distance from the target does. */
export function judgeRoll(kept: number, total: number, dc: number): CheckOutcomeEnum {
  if (kept === DIE_SIDES) return CheckOutcomeEnum.CRITICAL_SUCCESS;
  if (kept === 1) return CheckOutcomeEnum.CRITICAL_FAILURE;

  const margin = total - dc;
  if (margin >= DEGREE_MARGIN) return CheckOutcomeEnum.GREAT_SUCCESS;
  if (margin >= 0) return CheckOutcomeEnum.SUCCESS;
  return margin > -DEGREE_MARGIN ? CheckOutcomeEnum.NEAR_MISS : CheckOutcomeEnum.FAILURE;
}

export const rollDie = (): number => randomInt(1, DIE_SIDES + 1);

export function rollCheck(breakdown: CheckBreakdown, dc: number, roll: () => number = rollDie): CheckRoll {
  const dice = breakdown.mode === RollModeEnum.NORMAL ? [roll()] : [roll(), roll()];
  const kept = breakdown.mode === RollModeEnum.DISADVANTAGE ? Math.min(...dice) : Math.max(...dice);
  const total = kept + breakdown.modifier;

  return { dice, kept, total, outcome: judgeRoll(kept, total, dc) };
}

/** "Perception (Wisdom)" or "Strength" */
export const checkName = (check: Pick<RequestedCheck, 'skill' | 'ability'>): string =>
  check.skill ? `${check.skill} (${ABILITY_NAMES[check.ability]})` : ABILITY_NAMES[check.ability];

export const abilityOfSkill = (skill: string): AbilityKey | null => SKILL_ABILITIES[skill] ?? null;

/** The rolled check as the DM is told about it. */
export function describeCheckResult(card: CheckCardReturn): string {
  const roll = card.roll!;
  const dice = roll.dice.length > 1 ? `${roll.dice.join(' and ')} with ${card.mode}, kept ${roll.kept}` : `${roll.kept}`;
  const modifier = card.modifier >= 0 ? `+ ${card.modifier}` : `- ${-card.modifier}`;

  return `[Check result] ${checkName(card)} check, ${card.reason}: rolled ${dice}, ${modifier} = ${roll.total} against DC ${roll.dc}. Outcome: ${roll.outcome} (margin ${roll.total - roll.dc}). Narrate what happens.`;
}
