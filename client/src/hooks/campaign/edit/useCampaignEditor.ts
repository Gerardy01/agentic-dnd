import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

// hooks
import useUnsavedGuard, { type UnsavedGuard } from '@/hooks/global/useUnsavedGuard';
import useNotification from '@/hooks/global/useNotification';

// api
import { campaignContentPath, workshopApi } from '@/api';

// constants
import { EditorTabEnum, type EditorTab } from '@/constants/workshopRules';

// utils
import { errorMessageOf } from '@/utils/formErrors';

// interfaces
import type { World } from '@/models/workshopInterfaces';

const TABS = Object.values(EditorTabEnum).filter((tab) => tab !== EditorTabEnum.OVERVIEW) as string[];

interface UseCampaignEditorReturn {
  contentPath: string;
  classFormPath: string;
  world: World | null;
  loading: boolean;
  activeTab: EditorTab;
  guard: UnsavedGuard;
  handleTabChange: (tab: string) => void;
  handleChanged: () => void;
}

export default function useCampaignEditor(campaignId: number, onChanged: () => void): UseCampaignEditorReturn {
  const contentPath = campaignContentPath(campaignId);
  const [searchParams, setSearchParams] = useSearchParams();
  const guard = useUnsavedGuard();
  const { errorNotification } = useNotification();
  const { t } = useTranslation();

  const [world, setWorld] = useState<World | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  // The tab lives in the URL, so coming back from the class page returns to it
  const requestedTab = searchParams.get('tab') ?? '';
  const activeTab = (TABS.includes(requestedTab) ? requestedTab : EditorTabEnum.WORLD) as EditorTab;

  const fetchWorld = useCallback(async (): Promise<void> => {
    try {
      const [error, data] = await workshopApi.getWorld(contentPath);
      if (error) {
        errorNotification(errorMessageOf(error, t('global.serverError')));
        return;
      }
      setWorld(data);
    } finally {
      setLoading(false);
    }
    // errorNotification is recreated on every render
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [contentPath, t]);

  useEffect(() => {
    fetchWorld();
  }, [fetchWorld]);

  return {
    contentPath,
    classFormPath: `/campaigns/${campaignId}/class`,
    world,
    loading,
    activeTab,
    guard,
    handleTabChange: (tab) => setSearchParams({ edit: '1', tab }, { replace: true }),
    handleChanged: () => {
      fetchWorld();
      onChanged();
    },
  };
}
