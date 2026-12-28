import { Steps } from 'antd';

// hooks
import { useTranslation } from 'react-i18next';
import useIsMobile from '@/hooks/global/useIsMobile';

// constants
import { palette } from '@/constants/theme';

interface Props {
  steps: { key: string; title: string }[];
  /** Index of the current step */
  current: number;
  style?: React.CSSProperties;
}

/** Where the user is in a form with several steps. The phone view names only the current one. */
export default function StepProgress({ steps, current, style }: Props): React.JSX.Element {
  const isMobile = useIsMobile();
  const { t } = useTranslation();

  if (!isMobile) return <Steps size="small" current={current} items={steps} style={style} />;

  return (
    <div style={style}>
      <div style={styles.line}>
        <strong style={styles.title}>{steps[current]?.title}</strong>
        <span>{t('global.stepOf', { current: current + 1, total: steps.length })}</span>
      </div>
      <div style={styles.bars} aria-hidden>
        {steps.map((step, index) => (
          <span key={step.key} style={{ ...styles.bar, ...(index <= current ? styles.barDone : {}) }} />
        ))}
      </div>
    </div>
  );
}

const styles: { [key: string]: React.CSSProperties } = {
  line: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    color: palette.inkMuted,
    fontSize: '14px',
    marginBottom: '8px',
  },
  title: { color: palette.ink, fontSize: '16px' },
  bars: { display: 'flex', gap: '6px' },
  bar: { flex: 1, height: '4px', borderRadius: '2px', background: palette.borderStrong },
  barDone: { background: palette.crimson },
};
