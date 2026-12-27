import { Button, Progress, Spin } from 'antd';
import { CheckOutlined } from '@ant-design/icons';

// hooks
import { useTranslation } from 'react-i18next';
import usePlayOpeningProgress from '@/hooks/play/usePlayOpeningProgress';

// constants
import { palette } from '@/constants/theme';

// utils
import { OpeningStepEnum, type GameStatusType } from '@/utils/enums';

const STEPS = Object.values(OpeningStepEnum);

interface Props {
  campaignId: number;
  status: GameStatusType;
  onReady: () => Promise<void>;
  onBack: () => void;
}

export default function PlayOpeningProgress({ campaignId, status, onReady, onBack }: Props): React.JSX.Element {
  const { currentStep, percent, hasFailed, errorMessage, handleRetry } = usePlayOpeningProgress(
    campaignId,
    status,
    onReady
  );

  const { t } = useTranslation();
  const currentIndex = STEPS.indexOf(currentStep);

  return (
    <section style={styles.card}>
      <h1 style={styles.title}>
        {hasFailed ? t('campaignPlay.opening.failedTitle') : t('campaignPlay.opening.title')}
      </h1>
      <p style={styles.subtitle}>
        {hasFailed ? (errorMessage ?? t('campaignPlay.opening.failedText')) : t('campaignPlay.opening.subtitle')}
      </p>

      {hasFailed ? (
        <div style={styles.buttons}>
          <Button onClick={onBack}>{t('campaignPlay.backToCampaign')}</Button>
          <Button type="primary" onClick={handleRetry}>
            {t('campaignPlay.opening.retry')}
          </Button>
        </div>
      ) : (
        <>
          <Progress percent={percent} status="active" showInfo={false} />
          <ul style={styles.steps}>
            {STEPS.map((step, index) => (
              <li key={step} style={{ ...styles.step, ...(index > currentIndex ? styles.stepWaiting : {}) }}>
                <span style={styles.stepIcon}>
                  {index < currentIndex && <CheckOutlined />}
                  {index === currentIndex && <Spin size="small" />}
                </span>
                {t(`campaignPlay.opening.steps.${step}`)}
              </li>
            ))}
          </ul>
          <Button type="link" onClick={onBack}>
            {t('campaignPlay.backToCampaign')}
          </Button>
        </>
      )}
    </section>
  );
}

const styles: { [key: string]: React.CSSProperties } = {
  card: {
    maxWidth: '520px',
    margin: '48px auto',
    padding: '32px',
    borderRadius: '24px',
    textAlign: 'center',
    background: palette.surface,
    border: `1px solid ${palette.border}`,
  },
  title: {
    fontFamily: 'var(--font-display)',
    fontSize: '30px',
    color: palette.ink,
  },
  subtitle: {
    color: palette.inkMuted,
    marginBottom: '20px',
  },
  buttons: {
    display: 'flex',
    justifyContent: 'center',
    gap: '8px',
  },
  steps: {
    listStyle: 'none',
    textAlign: 'left',
    marginTop: '16px',
  },
  step: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    padding: '4px 0',
    color: palette.ink,
  },
  stepWaiting: {
    color: palette.inkSubtle,
  },
  stepIcon: {
    display: 'inline-flex',
    justifyContent: 'center',
    width: '18px',
  },
};
