import type { LevelValueProgression, ResourceRecoveryDetail } from '@/models/classInterfaces';

export const abilityModifier = (score: number): number => Math.floor((score - 10) / 2);

export const formatModifier = (modifier: number): string => (modifier >= 0 ? `+${modifier}` : `${modifier}`);

/** Value of a per-level progression at a level: the entry with the highest level not above it. */
export const progressionValueAt = (progression: LevelValueProgression[], level: number): number => {
  const reachedEntries = progression.filter((entry) => entry.level <= level);
  if (reachedEntries.length === 0) return 0;

  return reachedEntries.reduce((highest, entry) => (entry.level > highest.level ? entry : highest)).value;
};

/** What a rest gives back of a resource. A percentage rounds up, so a recovery above 0 always gives something. */
export const recoveredAmount = (recovery: ResourceRecoveryDetail, max: number): number => {
  if (recovery.value <= 0) return 0;
  if (recovery.type === 'flat') return Math.min(max, Math.floor(recovery.value));

  return Math.min(max, Math.ceil((max * Math.min(100, recovery.value)) / 100));
};

/** Hit dice that return after a long rest: half of the levels, at least one. */
export const hitDiceRecoveredOnLongRest = (level: number): number => Math.max(1, Math.floor(level / 2));
