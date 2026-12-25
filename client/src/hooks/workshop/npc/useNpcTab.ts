import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

// hooks
import useModuleTab, { type ModuleAdapter, type UseModuleTabReturn } from '@/hooks/workshop/useModuleTab';
import type { UnsavedGuard } from '@/hooks/global/useUnsavedGuard';

// components
import type { ModuleCard } from '@/components/workshop/shared/ModuleList';

// api
import { workshopApi } from '@/api';

// utils
import { npcBody, npcValues, type NpcFormValues } from '@/utils/workshopMappers';

// interfaces
import type { NpcWithDetailsReturn } from '@/models/npcInterfaces';
import type { RaceDataReturn } from '@/models/raceInterfaces';
import type { WorkshopPoi } from '@/models/workshopInterfaces';

const adapter: ModuleAdapter<'npc', NpcFormValues> = { values: npcValues, body: npcBody };

interface UseNpcTabReturn {
  tab: UseModuleTabReturn<'npc', NpcFormValues>;
  describe: (row: NpcWithDetailsReturn) => ModuleCard;
  races: RaceDataReturn[];
  pois: WorkshopPoi[];
}

export default function useNpcTab(blueprintId: number, guard: UnsavedGuard, onChanged: () => void): UseNpcTabReturn {
  const tab = useModuleTab(blueprintId, 'npc', adapter, guard, onChanged);
  const [races, setRaces] = useState<RaceDataReturn[]>([]);
  const [pois, setPois] = useState<WorkshopPoi[]>([]);
  const { t } = useTranslation();

  const fetchChoices = useCallback(async (): Promise<void> => {
    const [[raceError, raceRows], [areaError, areas]] = await Promise.all([
      workshopApi.getRows(blueprintId, 'race'),
      workshopApi.getAreas(blueprintId),
    ]);
    if (!raceError) setRaces(raceRows);
    if (!areaError) setPois(areas.flatMap((area) => area.pois));
  }, [blueprintId]);

  useEffect(() => {
    fetchChoices();
  }, [fetchChoices]);

  const describe = (row: NpcWithDetailsReturn): ModuleCard => ({
    title: row.name,
    description: row.personality,
    tags: [
      ...(row.race ? [{ label: row.race.name }] : []),
      ...(row.location ? [{ label: row.location.poiName }] : []),
      ...(row.combatProfile ? [{ label: t('workshop.cards.combatant') }] : []),
    ],
  });

  return { tab, describe, races, pois };
}
