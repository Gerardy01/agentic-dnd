import { Button, Result, Skeleton, Spin } from 'antd';
import { PlusOutlined, RightOutlined } from '@ant-design/icons';

// hooks
import { useTranslation } from 'react-i18next';
import useIsMobile from '@/hooks/global/useIsMobile';
import useDashboard from '@/hooks/dashboard/useDashboard';

// components
import DashboardCampaignRow from '@/components/dashboard/DashboardCampaignRow';
import DashboardHero from '@/components/dashboard/DashboardHero';
import DashboardLegend from '@/components/dashboard/DashboardLegend';
import DashboardSection from '@/components/dashboard/DashboardSection';
import DashboardWelcome from '@/components/dashboard/DashboardWelcome';
import DashboardWorkshop from '@/components/dashboard/DashboardWorkshop';

const MAX_OTHER_CAMPAIGNS = 4;

export default function Dashboard(): React.JSX.Element {
  const {
    username,
    isLoading,
    dashboard,
    blueprints,
    generation,
    handleRetry,
    handleOpenCampaign,
    handleViewCampaign,
    handleCreateCampaign,
    handleViewCampaigns,
    handleFollowGeneration,
    handleOpenBlueprint,
    handleCreateBlueprint,
    handleViewWorkshop,
  } = useDashboard();

  const { t } = useTranslation();
  const isMobile = useIsMobile();

  const [featured, ...others] = dashboard?.campaigns ?? [];
  const hasPlayed = dashboard?.campaigns.some((campaign) => campaign.isStarted) ?? false;

  return (
    <div className="home">
      <header className="home-header">
        <h1>{t(featured ? 'dashboard.welcomeBack' : 'dashboard.welcome', { name: username })}</h1>
        {featured && (
          <Button icon={<PlusOutlined />} aria-label={t('dashboard.newCampaign')} onClick={handleCreateCampaign}>
            {isMobile ? null : t('dashboard.newCampaign')}
          </Button>
        )}
      </header>

      {generation && (
        <button type="button" className="home-generation" onClick={handleFollowGeneration}>
          <Spin size="small" />
          <span>{t('dashboard.generation')}</span>
          <RightOutlined />
        </button>
      )}

      {isLoading && (
        <div className="home-hero home-hero-loading">
          <Skeleton active paragraph={{ rows: 6 }} />
        </div>
      )}

      {!isLoading && !dashboard && (
        <Result
          status="warning"
          title={t('dashboard.error.title')}
          extra={<Button onClick={handleRetry}>{t('dashboard.error.retry')}</Button>}
        />
      )}

      {!isLoading && dashboard && (
        <>
          {featured ? (
            <DashboardHero
              campaign={featured}
              resume={dashboard.resume}
              onOpen={() => handleOpenCampaign(featured)}
              onView={() => handleViewCampaign(featured)}
            />
          ) : (
            <DashboardWelcome onCreateCampaign={handleCreateCampaign} onCreateBlueprint={handleCreateBlueprint} />
          )}

          {(others.length > 0 || hasPlayed) && (
            <div className="home-columns">
              {others.length > 0 && (
                <DashboardSection
                  title={t('dashboard.otherCampaigns')}
                  action={{ label: t('dashboard.viewAll'), onClick: handleViewCampaigns }}
                >
                  <div className="home-rows">
                    {others.slice(0, MAX_OTHER_CAMPAIGNS).map((campaign) => (
                      <DashboardCampaignRow
                        key={campaign.id}
                        campaign={campaign}
                        onOpen={() => handleOpenCampaign(campaign)}
                      />
                    ))}
                  </div>
                </DashboardSection>
              )}
              {hasPlayed && (
                <DashboardSection title={t('dashboard.legend.title')}>
                  <DashboardLegend totals={dashboard.totals} />
                </DashboardSection>
              )}
            </div>
          )}

          {(featured || blueprints.length > 0) && (
            <DashboardSection
              title={t('dashboard.workshop.title')}
              action={{ label: t('dashboard.workshop.open'), onClick: handleViewWorkshop }}
            >
              <DashboardWorkshop blueprints={blueprints} onOpen={handleOpenBlueprint} onCreate={handleCreateBlueprint} />
            </DashboardSection>
          )}
        </>
      )}
    </div>
  );
}
