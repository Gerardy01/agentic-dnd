import type { AbilityKey } from '@/constants/dndRules';
import type { CreatureActionCostEnum, CreatureActionKindEnum } from '@/utils/enums';

// ==========================================
// Shared Types
// ==========================================

export interface AbilityScores {
  str: number;
  dex: number;
  con: number;
  int: number;
  wis: number;
  cha: number;
}

export interface CreatureAction {
  name: string;
  description: string;
  /** The combat fields below exist for content generated after combat mode (2026-12-23) */
  cost?: CreatureActionCostEnum;
  kind?: CreatureActionKindEnum;
  /** Attack roll bonus (kind attack) */
  attackBonus?: number | null;
  /** e.g. "1d6+2 piercing" (attack, save) */
  damage?: string | null;
  /** Melee reach in feet; null for a ranged action */
  reachFeet?: number | null;
  /** Normal range in feet for a ranged action */
  rangeFeet?: number | null;
  saveAbility?: AbilityKey | null;
  saveDc?: number | null;
  /** Save: share of the damage on a success, 0 or 50 */
  saveSuccessPercent?: number | null;
  /** e.g. "2d4+2" (kind heal) */
  healing?: string | null;
  /** Multiattack: the names of the attacks it makes, repeats allowed */
  attacks?: string[] | null;
}
