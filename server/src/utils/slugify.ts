/** Keeps the letters and digits of any script, so Japanese, Korean or Chinese names still get a slug. */
export function slugify(name: string): string {
  return name
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}\s-]/gu, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

/** The first of `base`, `base-2`, `base-3`… that is not in `taken`; `fallback` stands in for an empty base. */
export function uniqueSlug(base: string, taken: Set<string>, fallback: string): string {
  const stem = base || fallback;
  let slug = stem;
  for (let suffix = 2; taken.has(slug); suffix++) {
    slug = `${stem}-${suffix}`;
  }

  return slug;
}
