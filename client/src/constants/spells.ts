const DEFAULT_SCHOOL_COLOR = 'var(--color-ink-muted)';

const SCHOOL_COLOR_MAP: Record<string, string> = {
  abjuration: 'var(--color-info)',
  conjuration: 'var(--color-warning)',
  divination: '#2F8076',
  enchantment: '#A8336F',
  evocation: 'var(--color-error)',
  illusion: '#7A4B8F',
  necromancy: 'var(--color-success)',
  transmutation: 'var(--color-bronze)',
};

export const getSchoolColor = (school: string | null): string =>
  (school && SCHOOL_COLOR_MAP[school]) || DEFAULT_SCHOOL_COLOR;
