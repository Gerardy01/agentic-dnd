import { useTranslation } from 'react-i18next';

// hooks
import useModuleTab, { type ModuleAdapter, type UseModuleTabReturn } from '@/hooks/workshop/useModuleTab';
import type { UnsavedGuard } from '@/hooks/global/useUnsavedGuard';

// components
import type { ModuleCard } from '@/components/workshop/shared/ModuleList';

// utils
import { raceBody, raceValues } from '@/utils/workshopMappers';

// interfaces
import type { RaceDataReturn } from '@/models/raceInterfaces';
import type { RaceBody } from '@/models/workshopInterfaces';

const adapter: ModuleAdapter<'race', RaceBody> = { values: raceValues, body: raceBody };

interface UseRaceTabReturn {
  tab: UseModuleTabReturn<'race', RaceBody>;
  describe: (row: RaceDataReturn) => ModuleCard;
}

export default function useRaceTab(contentPath: string, guard: UnsavedGuard, onChanged: () => void): UseRaceTabReturn {
  const tab = useModuleTab(contentPath, 'race', adapter, guard, onChanged);
  const { t } = useTranslation();

  const describe = (row: RaceDataReturn): ModuleCard => ({
    title: row.name,
    description: row.description,
    tags: [
      { label: t('workshop.cards.speed', { value: row.speed }) },
      { label: t('workshop.cards.traits', { value: row.traits.length }) },
    ],
  });

  return { tab, describe };
}
