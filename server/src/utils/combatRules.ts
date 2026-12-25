// interfaces
import { ParsedPoiMap, Point } from '@/interfaces/IPlay';

// utils
import { isWalkable, pointKey } from '@/utils/poiMap';
import { rollDieOf } from '@/utils/dice';

/** One map tile is five feet; a diagonal step costs the same as a straight one */
export const FEET_PER_TILE = 5;
export const MELEE_REACH_FEET = 5;
const DEFAULT_SPELL_RANGE_FEET = 30;

export const distanceFeet = (from: Point, to: Point): number =>
  Math.max(Math.abs(from.x - to.x), Math.abs(from.y - to.y)) * FEET_PER_TILE;

export const abilityModifierOf = (score: number): number => Math.floor((score - 10) / 2);

export const rollInitiative = (dexScore: number): number => rollDieOf(20) + abilityModifierOf(dexScore);

const STEPS: Point[] = [-1, 0, 1].flatMap((dx) => [-1, 0, 1].map((dy) => ({ x: dx, y: dy }))).filter((step) => step.x || step.y);

/**
 * Feet needed to reach every tile within `maxFeet`, over walkable tiles not taken by another creature.
 * The start tile costs 0.
 */
export function movementCosts(map: ParsedPoiMap, start: Point, maxFeet: number, occupied: Set<string>): Map<string, { point: Point; feet: number }> {
  const costs = new Map<string, { point: Point; feet: number }>([[pointKey(start), { point: start, feet: 0 }]]);
  const queue: Point[] = [start];

  while (queue.length > 0) {
    const current = queue.shift()!;
    const currentFeet = costs.get(pointKey(current))!.feet;
    if (currentFeet + FEET_PER_TILE > maxFeet) continue;

    for (const step of STEPS) {
      const next = { x: current.x + step.x, y: current.y + step.y };
      const key = pointKey(next);
      if (costs.has(key) || occupied.has(key) || !isWalkable(map, next)) continue;

      costs.set(key, { point: next, feet: currentFeet + FEET_PER_TILE });
      queue.push(next);
    }
  }

  return costs;
}

/**
 * Where to stop when heading for `goal` with `maxFeet` of movement: the reachable tile closest to it
 * (the cheaper one on a tie). Stops next to the goal rather than on it.
 */
export function stepToward(
  map: ParsedPoiMap,
  start: Point,
  goal: Point,
  maxFeet: number,
  occupied: Set<string>
): { point: Point; feet: number } {
  const options = [...movementCosts(map, start, maxFeet, occupied).values()];

  return options.reduce((best, option) => {
    const distance = distanceFeet(option.point, goal);
    const bestDistance = distanceFeet(best.point, goal);
    if (distance !== bestDistance) return distance < bestDistance ? option : best;

    return option.feet < best.feet ? option : best;
  });
}

/** "Self" 0, "Touch" 5, "60 feet" 60, "Self (15-foot cone)" 15; anything else 30. */
export function rangeFeetOf(range: string | null): number {
  if (!range) return DEFAULT_SPELL_RANGE_FEET;

  const text = range.toLowerCase();
  if (text.startsWith('touch')) return MELEE_REACH_FEET;

  const feet = /(\d+)\s*-?\s*(?:feet|foot|ft)/.exec(text);
  if (feet) return Number(feet[1]);
  if (text.startsWith('self')) return 0;

  const miles = /(\d+)\s*mile/.exec(text);
  return miles ? Number(miles[1]) * 5280 : DEFAULT_SPELL_RANGE_FEET;
}

/** A weapon's reach or normal range from its properties ("reach", "range (80/320)", "thrown (20/60)"). */
export function weaponRangeFeet(properties: string[]): { isRanged: boolean; feet: number } {
  const lowered = properties.map((property) => property.toLowerCase());
  const range = lowered.map((property) => /(\d+)\s*\/\s*\d+/.exec(property)).find(Boolean);
  const isRanged = lowered.some((property) => property.startsWith('ammunition') || property.startsWith('range'));

  if (isRanged) return { isRanged: true, feet: range ? Number(range[1]) : 80 };
  return { isRanged: false, feet: lowered.some((property) => property.startsWith('reach')) ? 10 : MELEE_REACH_FEET };
}

// ------------------------------------------
// Challenge ceilings for NPCs made at combat start
// ------------------------------------------

type ChallengeCeiling = { cr: number; maxHp: number; maxAc: number; maxAttackBonus: number; maxSaveDc: number };

/** Upper bounds per challenge rating, from typical stat blocks; a profile is clamped to the row of its ceiling. */
const CHALLENGE_CEILINGS: ChallengeCeiling[] = [
  { cr: 0, maxHp: 10, maxAc: 12, maxAttackBonus: 2, maxSaveDc: 10 },
  { cr: 0.125, maxHp: 16, maxAc: 13, maxAttackBonus: 3, maxSaveDc: 11 },
  { cr: 0.25, maxHp: 22, maxAc: 14, maxAttackBonus: 4, maxSaveDc: 11 },
  { cr: 0.5, maxHp: 32, maxAc: 15, maxAttackBonus: 4, maxSaveDc: 12 },
  { cr: 1, maxHp: 45, maxAc: 16, maxAttackBonus: 5, maxSaveDc: 13 },
  { cr: 2, maxHp: 65, maxAc: 16, maxAttackBonus: 5, maxSaveDc: 13 },
  { cr: 3, maxHp: 85, maxAc: 17, maxAttackBonus: 6, maxSaveDc: 14 },
  { cr: 4, maxHp: 105, maxAc: 17, maxAttackBonus: 6, maxSaveDc: 14 },
  { cr: 5, maxHp: 130, maxAc: 18, maxAttackBonus: 7, maxSaveDc: 15 },
  { cr: 8, maxHp: 175, maxAc: 18, maxAttackBonus: 8, maxSaveDc: 16 },
  { cr: 12, maxHp: 240, maxAc: 19, maxAttackBonus: 9, maxSaveDc: 17 },
];

/** The highest challenge an NPC may get when it is first given a combat profile: the party's level, at least 1/2. */
export const challengeCeilingFor = (partyLevel: number): number => Math.max(0.5, partyLevel);

export function ceilingAt(cr: number): ChallengeCeiling {
  return CHALLENGE_CEILINGS.filter((row) => row.cr <= cr).at(-1) ?? CHALLENGE_CEILINGS[0];
}
