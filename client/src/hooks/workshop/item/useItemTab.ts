// hooks
import useModuleTab, { type ModuleAdapter, type UseModuleTabReturn } from '@/hooks/workshop/useModuleTab';
import useOptions from '@/hooks/workshop/useOptions';
import type { UnsavedGuard } from '@/hooks/global/useUnsavedGuard';

// components
import { RARITY_COLOR_MAP } from '@/components/campaign/detail/CampaignItemsTab';
import type { ModuleCard } from '@/components/workshop/shared/ModuleList';

// utils
import { itemBody, itemValues, type ItemFormValues } from '@/utils/workshopMappers';

// interfaces
import type { ItemDataReturn } from '@/models/itemInterfaces';

const adapter: ModuleAdapter<'item', ItemFormValues> = { values: itemValues, body: itemBody };

interface UseItemTabReturn {
  tab: UseModuleTabReturn<'item', ItemFormValues>;
  describe: (row: ItemDataReturn) => ModuleCard;
}

export default function useItemTab(contentPath: string, guard: UnsavedGuard, onChanged: () => void): UseItemTabReturn {
  const tab = useModuleTab(contentPath, 'item', adapter, guard, onChanged);
  const { labelOf } = useOptions();

  const describe = (row: ItemDataReturn): ModuleCard => ({
    title: row.name,
    description: row.description,
    tags: [
      { label: labelOf(row.type) },
      { label: labelOf(row.rarity ?? 'common'), color: RARITY_COLOR_MAP[row.rarity ?? 'common'] },
    ],
  });

  return { tab, describe };
}
