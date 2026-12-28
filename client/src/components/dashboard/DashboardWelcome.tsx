import { Button } from 'antd';
import { FireOutlined, ToolOutlined } from '@ant-design/icons';

// hooks
import { useTranslation } from 'react-i18next';

// components
import D20Icon from '@/components/global/D20Icon';

const STEPS = ['world', 'hero', 'play'] as const;

interface Props {
  onCreateCampaign: () => void;
  onCreateBlueprint: () => void;
}

/** Takes the hero's place for a player without a campaign: what this is and how to begin. */
export default function DashboardWelcome({ onCreateCampaign, onCreateBlueprint }: Props): React.JSX.Element {
  const { t } = useTranslation();

  return (
    <section className="home-hero home-welcome">
      <D20Icon className="home-hero-mark" aria-hidden />

      <div className="home-hero-story">
        <div className="home-eyebrow">{t('dashboard.first.badge')}</div>
        <h2 className="home-hero-title">{t('dashboard.first.title')}</h2>
        <p className="home-welcome-text">{t('dashboard.first.text')}</p>

        <ol className="home-steps">
          {STEPS.map((step, index) => (
            <li key={step}>
              <span className="home-step-number">{index + 1}</span>
              <strong>{t(`dashboard.first.steps.${step}.title`)}</strong>
              <span>{t(`dashboard.first.steps.${step}.text`)}</span>
            </li>
          ))}
        </ol>

        <div className="home-hero-actions">
          <Button type="primary" size="large" icon={<FireOutlined />} onClick={onCreateCampaign}>
            {t('dashboard.first.create')}
          </Button>
          <Button type="text" size="large" className="home-hero-link" icon={<ToolOutlined />} onClick={onCreateBlueprint}>
            {t('dashboard.first.build')}
          </Button>
        </div>
      </div>
    </section>
  );
}
