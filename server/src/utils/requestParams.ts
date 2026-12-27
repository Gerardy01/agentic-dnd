import { NotValid } from '@/utils/exceptions';

/** A positive whole number from the path or query string. */
export function parseId(raw: unknown, name: string): number {
  const value = Number(raw);
  if (!Number.isInteger(value) || value <= 0) {
    throw new NotValid(`${name} is required and must be a valid number`);
  }

  return value;
}
