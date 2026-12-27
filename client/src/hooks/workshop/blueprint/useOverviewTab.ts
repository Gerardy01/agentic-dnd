import { useState } from 'react';
import { useTranslation } from 'react-i18next';

// hooks
import useNotification from '@/hooks/global/useNotification';
import type { UnsavedGuard } from '@/hooks/global/useUnsavedGuard';

// api
import { workshopApi } from '@/api';

// constants
import { CAMPAIGN_LANGUAGE_OPTIONS } from '@/constants/selections';

// utils
import { text } from '@/utils/workshopMappers';

// interfaces
import type { CampaignStat } from '@/components/campaign/detail/CampaignStatsStrip';
import type { Detail } from '@/components/workshop/shared/DetailList';
import type { ErrorResponse } from '@/models/globalInterfaces';
import type { BlueprintBody, BlueprintDetail } from '@/models/workshopInterfaces';

const STAT_KEYS = [
  'areas', 'pois', 'factions', 'classes', 'races', 'npcs', 'items', 'spells', 'monsters',
] as const;

interface UseOverviewTabReturn {
  stats: CampaignStat[];
  details: Detail[];
  /** What the drawer starts with; null while it is closed */
  editing: BlueprintBody | null;
  handleEdit: () => void;
  handleClose: () => void;
  handleSave: (values: BlueprintBody) => Promise<ErrorResponse | null>;
}

export default function useOverviewTab(
  blueprint: BlueprintDetail,
  guard: UnsavedGuard,
  onChanged: () => void
): UseOverviewTabReturn {
  const { successNotification } = useNotification();
  const { t } = useTranslation();
  const [editing, setEditing] = useState<BlueprintBody | null>(null);

  const handleClose = (): void => {
    guard.markClean();
    setEditing(null);
  };

  const handleSave = async (values: BlueprintBody): Promise<ErrorResponse | null> => {
    const [error] = await workshopApi.updateBlueprint(blueprint.id, {
      name: text(values.name),
      language: values.language,
      themePrompt: text(values.themePrompt),
    });
    if (error) return error;

    successNotification(t('workshop.saved'));
    onChanged();
    handleClose();
    return null;
  };

  const language = CAMPAIGN_LANGUAGE_OPTIONS.find((option) => option.value === blueprint.language);

  return {
    stats: STAT_KEYS.map((key) => ({ key, label: t(`workshop.stats.${key}`), value: blueprint.counts[key] })),
    details: [
      { label: t('workshop.fields.name'), value: blueprint.name },
      { label: t('campaigns.languageLabel'), value: language?.label ?? blueprint.language },
      { label: t('workshop.fields.themePrompt'), value: blueprint.themePrompt },
    ],
    editing,
    handleEdit: () =>
      setEditing({
        name: blueprint.name,
        language: blueprint.language,
        themePrompt: blueprint.themePrompt ?? '',
      }),
    handleClose,
    handleSave,
  };
}
