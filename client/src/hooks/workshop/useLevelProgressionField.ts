import { useState } from 'react';

// utils
import { fullProgression } from '@/utils/workshopMappers';

// interfaces
import type { LevelValue } from '@/models/workshopInterfaces';

interface UseLevelProgressionFieldReturn {
  cells: LevelValue[];
  activeLevel: number;
  setActiveLevel: (level: number) => void;
  handleChangeAt: (level: number, next: number) => void;
  handleFillDown: () => void;
}

export default function useLevelProgressionField(
  value: LevelValue[] | null | undefined,
  onChange: ((value: LevelValue[]) => void) | undefined
): UseLevelProgressionFieldReturn {
  const cells = fullProgression(value);
  const [activeLevel, setActiveLevel] = useState<number>(1);

  return {
    cells,
    activeLevel,
    setActiveLevel,
    handleChangeAt: (level, next) =>
      onChange?.(cells.map((cell) => (cell.level === level ? { level, value: next } : cell))),
    // Copies the chosen level's value to every level after it
    handleFillDown: () => {
      const source = cells[activeLevel - 1].value;
      onChange?.(cells.map((cell) => (cell.level > activeLevel ? { level: cell.level, value: source } : cell)));
    },
  };
}
