import { useTranslation } from 'react-i18next';
import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';

// stores
import useAccountStore from '@/stores/useAccountStore';

// api
import { campaignApi, dashboardApi, workshopApi } from '@/api';

// interfaces
import type { ActiveGenerationReturn } from '@/models/campaignInterfaces';
import type { DashboardCampaign, DashboardData } from '@/models/dashboardInterfaces';
import type { BlueprintSummary } from '@/models/workshopInterfaces';

interface UseDashboardReturn {
  username: string;
  isLoading: boolean;
  /** Null when it could not be loaded */
  dashboard: DashboardData | null;
  blueprints: BlueprintSummary[];
  /** A world that is being generated right now */
  generation: ActiveGenerationReturn | null;
  handleRetry: () => void;
  handleOpenCampaign: (campaign: DashboardCampaign) => void;
  handleViewCampaign: (campaign: DashboardCampaign) => void;
  handleCreateCampaign: () => void;
  handleViewCampaigns: () => void;
  handleFollowGeneration: () => void;
  handleOpenBlueprint: (blueprint: BlueprintSummary) => void;
  handleCreateBlueprint: () => void;
  handleViewWorkshop: () => void;
}

export default function useDashboard(): UseDashboardReturn {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const username = useAccountStore((state) => state.username);

  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [blueprints, setBlueprints] = useState<BlueprintSummary[]>([]);
  const [generation, setGeneration] = useState<ActiveGenerationReturn | null>(null);

  const fetchDashboard = useCallback(async (): Promise<void> => {
    // Without the workshop or a running generation the page is still useful, so only the first one may fail it
    const [[, dashboardData], [, blueprintData], [, activeGeneration]] = await Promise.all([
      dashboardApi.getDashboard(),
      workshopApi.getBlueprints(),
      campaignApi.getActiveProcess(),
    ]);

    setDashboard(dashboardData ?? null);
    setBlueprints(blueprintData ?? []);
    setGeneration(activeGeneration ?? null);
    setIsLoading(false);
  }, []);

  useEffect(() => {
    // The state is only set once the answers are in
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchDashboard();
  }, [fetchDashboard]);

  const handleRetry = (): void => {
    setIsLoading(true);
    fetchDashboard();
  };

  const handleViewCampaign = (campaign: DashboardCampaign): void => {
    navigate(`/campaigns/${campaign.id}`);
  };

  return {
    username: username || t('global.adventurer'),
    isLoading,
    dashboard,
    blueprints,
    generation,
    handleRetry,
    // One not begun may still miss a hero or part of its world; its own page sorts that out
    handleOpenCampaign: (campaign) =>
      campaign.isStarted ? navigate(`/campaigns/${campaign.id}/play`) : handleViewCampaign(campaign),
    handleViewCampaign,
    handleCreateCampaign: () => navigate('/campaigns/new'),
    handleViewCampaigns: () => navigate('/campaigns'),
    handleFollowGeneration: () =>
      navigate(generation?.campaignId ? `/campaigns/${generation.campaignId}` : '/campaigns/new'),
    handleOpenBlueprint: (blueprint) => navigate(`/workshop/${blueprint.id}`),
    handleCreateBlueprint: () => navigate('/workshop/new'),
    handleViewWorkshop: () => navigate('/workshop'),
  };
}
