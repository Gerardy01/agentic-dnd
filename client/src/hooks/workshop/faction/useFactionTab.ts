import { useTranslation } from 'react-i18next';

// hooks
import useModuleTab, { type ModuleAdapter, type UseModuleTabReturn } from '@/hooks/workshop/useModuleTab';
import useOptions from '@/hooks/workshop/useOptions';
import type { UnsavedGuard } from '@/hooks/global/useUnsavedGuard';

// components
import type { ModuleCard } from '@/components/workshop/shared/ModuleList';

// utils
import { factionBody, factionValues } from '@/utils/workshopMappers';

// interfaces
import type { FactionDataReturn } from '@/models/factionInterfaces';
import type { FactionBody } from '@/models/workshopInterfaces';

const adapter: ModuleAdapter<'faction', FactionBody> = { values: factionValues, body: factionBody };

interface UseFactionTabReturn {
  tab: UseModuleTabReturn<'faction', FactionBody>;
  describe: (row: FactionDataReturn) => ModuleCard;
}

export default function useFactionTab(
  blueprintId: number,
  guard: UnsavedGuard,
  onChanged: () => void
): UseFactionTabReturn {
  const tab = useModuleTab(blueprintId, 'faction', adapter, guard, onChanged);
  const { labelOf } = useOptions();
  const { t } = useTranslation();

  const describe = (row: FactionDataReturn): ModuleCard => ({
    title: row.name,
    description: row.description,
    tags: [{ label: labelOf(row.reputation) }, { label: t('workshop.cards.influence', { value: row.influence }) }],
  });

  return { tab, describe };
}
