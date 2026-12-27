import { randomInt } from 'crypto';

// interfaces
import { ResourceRecoveryDetail } from '@/interfaces/IClass';

/** How many hit dice a character has back after a long rest: half of the levels, at least one. */
export const hitDiceRecoveredOnLongRest = (level: number): number => Math.max(1, Math.floor(level / 2));

/** What a rest gives back of a resource. A percentage rounds up, so a recovery above 0 always gives something. */
export function recoveredAmount(recovery: ResourceRecoveryDetail, max: number): number {
  if (recovery.value <= 0) return 0;
  if (recovery.type === 'flat') return Math.min(max, Math.floor(recovery.value));

  return Math.min(max, Math.ceil((max * Math.min(100, recovery.value)) / 100));
}

export const rollHitDie = (sides: number): number => randomInt(1, sides + 1);
