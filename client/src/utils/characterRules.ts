import type { LevelValueProgression } from '@/models/classInterfaces';

export const abilityModifier = (score: number): number => Math.floor((score - 10) / 2);

export const formatModifier = (modifier: number): string => (modifier >= 0 ? `+${modifier}` : `${modifier}`);

/** Value of a per-level progression at a level: the entry with the highest level not above it. */
export const progressionValueAt = (progression: LevelValueProgression[], level: number): number => {
  const reachedEntries = progression.filter((entry) => entry.level <= level);
  if (reachedEntries.length === 0) return 0;

  return reachedEntries.reduce((highest, entry) => (entry.level > highest.level ? entry : highest)).value;
};
