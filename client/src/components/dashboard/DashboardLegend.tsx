import type { ReactNode } from 'react';
import { BookOutlined, FlagOutlined, MessageOutlined, ThunderboltOutlined } from '@ant-design/icons';

// hooks
import { useTranslation } from 'react-i18next';

// components
import D20Icon from '@/components/global/D20Icon';

// interfaces
import type { DashboardTotals } from '@/models/dashboardInterfaces';

const ICONS: Record<keyof DashboardTotals, ReactNode> = {
  turns: <MessageOutlined />,
  chapters: <BookOutlined />,
  questsCompleted: <FlagOutlined />,
  battlesWon: <ThunderboltOutlined />,
  naturalTwenties: <D20Icon />,
};

/** What the player did across all campaigns */
export default function DashboardLegend({ totals }: { totals: DashboardTotals }): React.JSX.Element {
  const { t } = useTranslation();

  return (
    <dl className="home-legend">
      {(Object.keys(ICONS) as (keyof DashboardTotals)[]).map((key) => (
        <div key={key}>
          <dt>
            {ICONS[key]} {t(`dashboard.legend.${key}`)}
          </dt>
          <dd>{totals[key]}</dd>
        </div>
      ))}
    </dl>
  );
}
