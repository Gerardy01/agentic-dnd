import { useTranslation } from 'react-i18next';

// hooks
import useModuleTab, { type ModuleAdapter, type UseModuleTabReturn } from '@/hooks/workshop/useModuleTab';
import useOptions from '@/hooks/workshop/useOptions';
import type { UnsavedGuard } from '@/hooks/global/useUnsavedGuard';

// components
import type { ModuleCard } from '@/components/workshop/shared/ModuleList';

// constants
import { getSchoolColor } from '@/constants/spells';

// utils
import { spellBody, spellValues, type SpellFormValues } from '@/utils/workshopMappers';

// interfaces
import type { WorkshopSpell } from '@/models/workshopInterfaces';

const adapter: ModuleAdapter<'spell', SpellFormValues> = { values: spellValues, body: spellBody };

interface UseSpellTabReturn {
  tab: UseModuleTabReturn<'spell', SpellFormValues>;
  describe: (row: WorkshopSpell) => ModuleCard;
}

export default function useSpellTab(
  contentPath: string,
  guard: UnsavedGuard,
  onChanged: () => void
): UseSpellTabReturn {
  const tab = useModuleTab(contentPath, 'spell', adapter, guard, onChanged);
  const { labelOf } = useOptions();
  const { t } = useTranslation();

  const describe = (row: WorkshopSpell): ModuleCard => ({
    title: row.name,
    description: row.description,
    tags: [
      { label: row.level === 0 ? t('workshop.fields.cantrip') : t('workshop.fields.levelN', { level: row.level }) },
      { label: labelOf(row.school ?? ''), color: getSchoolColor(row.school) },
    ],
  });

  return { tab, describe };
}
