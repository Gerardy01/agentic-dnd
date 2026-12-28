import { CompassOutlined, RightOutlined } from '@ant-design/icons';

// hooks
import { useTranslation } from 'react-i18next';

// utils
import { formatRelativeTime } from '@/utils/relativeTime';

// interfaces
import type { DashboardCampaign } from '@/models/dashboardInterfaces';

interface Props {
  campaign: DashboardCampaign;
  onOpen: () => void;
}

export default function DashboardCampaignRow({ campaign, onOpen }: Props): React.JSX.Element {
  const { t, i18n } = useTranslation();
  const { character, chapter, isStarted } = campaign;

  const status = campaign.waitingFor
    ? t(`dashboard.waiting.${campaign.waitingFor}`)
    : t(isStarted ? 'dashboard.row.started' : character ? 'dashboard.row.ready' : 'dashboard.row.needsHero');
  const detail = isStarted
    ? [character?.name, chapter && t('campaignPlay.chat.chapter', { number: chapter.number }), campaign.placeName]
        .filter(Boolean)
        .join(' · ')
    : campaign.worldDescription;

  return (
    <button type="button" className="home-row" onClick={onOpen}>
      <span className="home-row-icon">
        <CompassOutlined />
      </span>
      <span className="home-row-body">
        <span className="home-row-title">{campaign.name}</span>
        {detail && <span className="home-row-detail">{detail}</span>}
        <span className="home-row-status">
          {status}
          {campaign.lastPlayedAt && ` · ${formatRelativeTime(campaign.lastPlayedAt, i18n.language)}`}
        </span>
      </span>
      <RightOutlined className="home-row-arrow" />
    </button>
  );
}
