// Names of map tiles as the player reads them: columns are lettered, rows numbered from 1.
// The server uses the same names when it describes the scene to the DM.

const LETTERS = 26;

/** 0 is A, 25 is Z, 26 is AA */
export function columnLabel(x: number): string {
  const letter = String.fromCharCode(65 + (x % LETTERS));
  return x < LETTERS ? letter : `${columnLabel(Math.floor(x / LETTERS) - 1)}${letter}`;
}

export const rowLabel = (y: number): string => String(y + 1);

export const tileRef = (x: number, y: number): string => `${columnLabel(x)}${rowLabel(y)}`;
