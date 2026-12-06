import { AbilityKey } from '@/constants/dndRules';
import { CheckKindEnum, CheckOutcomeEnum, RollModeEnum, RollSourceEnum } from '@/utils/enums';

/** What the DM asks for */
export type RequestedCheck = {
  kind: CheckKindEnum;
  skill: string | null;
  ability: AbilityKey;
  dc: number;
  mode: RollModeEnum;
  /** Shown to the player, in the campaign language */
  reason: string;
};

/** The character's side of a check */
export type CheckBreakdown = {
  abilityModifier: number;
  proficiencyBonus: number;
  modifier: number;
  mode: RollModeEnum;
  advantageSources: RollSourceEnum[];
  disadvantageSources: RollSourceEnum[];
};

export type CheckRoll = {
  /** One die, or two with advantage or disadvantage */
  dice: number[];
  kept: number;
  total: number;
  outcome: CheckOutcomeEnum;
};

/** Stored once the dice are rolled, so later changes to the character do not rewrite history */
export type CheckResult = CheckBreakdown & CheckRoll;

export type SkillCheckReturn = RequestedCheck & {
  id: number;
  result: CheckResult | null;
  resolvedTurnNumber: number | null;
};

/** What the player sees. The target number appears only with the roll. */
export type CheckCardReturn = CheckBreakdown & {
  id: number;
  kind: CheckKindEnum;
  skill: string | null;
  ability: AbilityKey;
  reason: string;
  roll: (CheckRoll & { dc: number }) | null;
};

export type CreateSkillCheckRecord = {
  campaign_id: number;
  character_id: number;
  turn_number: number;
  kind: CheckKindEnum;
  skill: string | null;
  ability: AbilityKey;
  dc: number;
  mode: RollModeEnum;
  reason: string;
};
