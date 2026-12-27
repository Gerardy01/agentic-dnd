import { useState } from 'react';

// interfaces
import type { WorkshopSpell } from '@/models/workshopInterfaces';

interface UseSpellPickerReturn {
  search: string;
  level: number | null;
  school: string | null;
  filtered: WorkshopSpell[];
  setSearch: (search: string) => void;
  setLevel: (level: number | null) => void;
  setSchool: (school: string | null) => void;
}

export default function useSpellPicker(spells: WorkshopSpell[]): UseSpellPickerReturn {
  const [search, setSearch] = useState<string>('');
  const [level, setLevel] = useState<number | null>(null);
  const [school, setSchool] = useState<string | null>(null);

  const query = search.trim().toLowerCase();
  const filtered = spells.filter(
    (spell) =>
      (!query || spell.name.toLowerCase().includes(query)) &&
      (level === null || spell.level === level) &&
      (school === null || spell.school === school)
  );

  return { search, level, school, filtered, setSearch, setLevel, setSchool };
}
