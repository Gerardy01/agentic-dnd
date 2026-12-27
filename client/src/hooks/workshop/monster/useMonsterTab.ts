import { useTranslation } from 'react-i18next';

// hooks
import useModuleTab, { type ModuleAdapter, type UseModuleTabReturn } from '@/hooks/workshop/useModuleTab';
import useOptions from '@/hooks/workshop/useOptions';
import type { UnsavedGuard } from '@/hooks/global/useUnsavedGuard';

// components
import type { ModuleCard } from '@/components/workshop/shared/ModuleList';

// utils
import { monsterBody, monsterValues } from '@/utils/workshopMappers';

// interfaces
import type { MonsterBody, WorkshopMonster } from '@/models/workshopInterfaces';

const adapter: ModuleAdapter<'monster', MonsterBody> = { values: monsterValues, body: monsterBody };

interface UseMonsterTabReturn {
  tab: UseModuleTabReturn<'monster', MonsterBody>;
  describe: (row: WorkshopMonster) => ModuleCard;
}

export default function useMonsterTab(
  contentPath: string,
  guard: UnsavedGuard,
  onChanged: () => void
): UseMonsterTabReturn {
  const tab = useModuleTab(contentPath, 'monster', adapter, guard, onChanged);
  const { labelOf } = useOptions();
  const { t } = useTranslation();

  const describe = (row: WorkshopMonster): ModuleCard => ({
    title: row.name,
    description: row.description,
    tags: [
      { label: `${labelOf(row.size)} ${row.type}` },
      { label: t('workshop.cards.cr', { value: row.cr }) },
      { label: t('workshop.cards.hp', { min: row.minHp, max: row.maxHp }) },
    ],
  });

  return { tab, describe };
}
