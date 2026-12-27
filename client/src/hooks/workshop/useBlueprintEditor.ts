import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

// hooks
import useUnsavedGuard, { type UnsavedGuard } from '@/hooks/global/useUnsavedGuard';
import useNotification from '@/hooks/global/useNotification';

// api
import { blueprintContentPath, workshopApi } from '@/api';

// constants
import { EditorTabEnum, type EditorTab } from '@/constants/workshopRules';

// utils
import { errorMessageOf } from '@/utils/formErrors';

// interfaces
import type { BlueprintDetail } from '@/models/workshopInterfaces';

const TABS = Object.values(EditorTabEnum) as string[];

interface UseBlueprintEditorReturn {
  blueprintId: number;
  contentPath: string;
  classFormPath: string;
  blueprint: BlueprintDetail | null;
  activeTab: EditorTab;
  guard: UnsavedGuard;
  reload: () => Promise<void>;
  handleTabChange: (tab: string) => void;
  handleCreateCampaign: () => void;
  handleBack: () => void;
}

export default function useBlueprintEditor(): UseBlueprintEditorReturn {
  const { id } = useParams<{ id: string }>();
  const blueprintId = Number(id);
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const guard = useUnsavedGuard();
  const { errorNotification } = useNotification();
  const { t } = useTranslation();

  const [blueprint, setBlueprint] = useState<BlueprintDetail | null>(null);

  // The tab lives in the URL, so coming back from the class page returns to it
  const requestedTab = searchParams.get('tab') ?? '';
  const activeTab = (TABS.includes(requestedTab) ? requestedTab : EditorTabEnum.OVERVIEW) as EditorTab;

  const reload = useCallback(async (): Promise<void> => {
    const [error, data] = await workshopApi.getBlueprint(blueprintId);
    if (error) {
      errorNotification(errorMessageOf(error, t('global.serverError')));
      navigate('/workshop', { replace: true });
      return;
    }
    setBlueprint(data);
    // errorNotification is recreated on every render
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [blueprintId, navigate, t]);

  useEffect(() => {
    reload();
  }, [reload]);

  return {
    blueprintId,
    contentPath: blueprintContentPath(blueprintId),
    classFormPath: `/workshop/${blueprintId}/class`,
    blueprint,
    activeTab,
    guard,
    reload,
    handleTabChange: (tab) => setSearchParams({ tab }, { replace: true }),
    handleCreateCampaign: () => navigate(`/campaigns/new?blueprint=${blueprintId}`),
    handleBack: () => navigate('/workshop'),
  };
}
