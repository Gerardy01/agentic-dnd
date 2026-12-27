import { useState, useMemo } from 'react';

// hooks
import { useTranslation } from 'react-i18next';

// interfaces
import type { SpellDataReturn } from '@/models/spellInterfaces';

// enums
import { SpellAttackFilterEnum, type SpellAttackFilterType } from '@/utils/enums';

const ALL_FILTER = 'all';

interface FilterOption<TValue extends string = string> {
  value: TValue;
  label: string;
}

interface UseCampaignSpellsTabReturn {
  searchQuery: string;
  levelFilter: string;
  schoolFilter: string;
  attackFilter: SpellAttackFilterType;
  levelOptions: FilterOption[];
  schoolOptions: FilterOption[];
  attackOptions: FilterOption<SpellAttackFilterType>[];
  filteredSpells: SpellDataReturn[];
  selectedSpell: SpellDataReturn | null;
  setSearchQuery: (query: string) => void;
  setLevelFilter: (level: string) => void;
  setSchoolFilter: (school: string) => void;
  setAttackFilter: (attackFilter: SpellAttackFilterType) => void;
  getLevelLabel: (level: number) => string;
  handleSelectSpell: (spell: SpellDataReturn) => void;
  handleCloseSpell: () => void;
}

export default function useCampaignSpellsTab(spells: SpellDataReturn[]): UseCampaignSpellsTabReturn {

  const { t } = useTranslation();

  const [searchQuery, setSearchQuery] = useState<string>('');
  const [levelFilter, setLevelFilter] = useState<string>(ALL_FILTER);
  const [schoolFilter, setSchoolFilter] = useState<string>(ALL_FILTER);
  const [attackFilter, setAttackFilter] = useState<SpellAttackFilterType>(SpellAttackFilterEnum.ALL);
  const [selectedSpell, setSelectedSpell] = useState<SpellDataReturn | null>(null);

  const getLevelLabel = (level: number): string =>
    level === 0 ? t('campaignDetail.spells.cantrip') : t('campaignDetail.spells.level', { level });

  const levelOptions = useMemo<FilterOption[]>(() => {
    const levels = [...new Set(spells.map((spell) => spell.level))].sort((a, b) => a - b);
    return [
      { value: ALL_FILTER, label: t('campaignDetail.spells.allLevels') },
      ...levels.map((level) => ({
        value: String(level),
        label: level === 0 ? t('campaignDetail.spells.cantrip') : t('campaignDetail.spells.level', { level }),
      })),
    ];
  }, [spells, t]);

  const schoolOptions = useMemo<FilterOption[]>(() => {
    const schools = [...new Set(spells.flatMap((spell) => (spell.school ? [spell.school] : [])))].sort();
    return [
      { value: ALL_FILTER, label: t('campaignDetail.spells.allSchools') },
      ...schools.map((school) => ({ value: school, label: school.charAt(0).toUpperCase() + school.slice(1) })),
    ];
  }, [spells, t]);

  const attackOptions = useMemo<FilterOption<SpellAttackFilterType>[]>(() => [
    { value: SpellAttackFilterEnum.ALL, label: t('campaignDetail.spells.allSpellTypes') },
    { value: SpellAttackFilterEnum.ATTACK, label: t('campaignDetail.spells.attackSpells') },
    { value: SpellAttackFilterEnum.NON_ATTACK, label: t('campaignDetail.spells.nonAttackSpells') },
  ], [t]);

  const filteredSpells = useMemo<SpellDataReturn[]>(() => {
    const query = searchQuery.trim().toLowerCase();

    return spells.filter((spell) => {
      const matchesSearch =
        !query ||
        spell.name.toLowerCase().includes(query) ||
        (spell.description?.toLowerCase().includes(query) ?? false) ||
        (spell.school?.toLowerCase().includes(query) ?? false);

      const matchesLevel = levelFilter === ALL_FILTER || String(spell.level) === levelFilter;
      const matchesSchool = schoolFilter === ALL_FILTER || spell.school === schoolFilter;

      const matchesAttack =
        attackFilter === SpellAttackFilterEnum.ALL ||
        (attackFilter === SpellAttackFilterEnum.ATTACK) === (spell.attackProperties !== null);

      return matchesSearch && matchesLevel && matchesSchool && matchesAttack;
    });
  }, [spells, searchQuery, levelFilter, schoolFilter, attackFilter]);

  const handleSelectSpell = (spell: SpellDataReturn): void => {
    setSelectedSpell(spell);
  };

  const handleCloseSpell = (): void => {
    setSelectedSpell(null);
  };

  return {
    searchQuery,
    levelFilter,
    schoolFilter,
    attackFilter,
    levelOptions,
    schoolOptions,
    attackOptions,
    filteredSpells,
    selectedSpell,
    setSearchQuery,
    setLevelFilter,
    setSchoolFilter,
    setAttackFilter,
    getLevelLabel,
    handleSelectSpell,
    handleCloseSpell,
  };
}
