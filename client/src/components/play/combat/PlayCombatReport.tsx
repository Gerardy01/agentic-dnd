import { Collapse } from 'antd';

// hooks
import { useTranslation } from 'react-i18next';

// constants
import { palette } from '@/constants/theme';

// interfaces
import type { CombatReport } from '@/models/combatInterfaces';

interface Props {
  report: CombatReport;
}

/** A finished fight in the chat, in place of the summary the DM was sent. */
export default function PlayCombatReport({ report }: Props): React.JSX.Element {
  const { t } = useTranslation();

  return (
    <div style={styles.card}>
      <div style={styles.label}>{t('campaignPlay.combat.report')}</div>
      <div style={styles.summary}>
        {t('campaignPlay.combat.reportSummary', {
          outcome: t(`campaignPlay.combat.outcome.${report.outcome}`),
          rounds: report.rounds,
        })}
      </div>
      <Collapse
        ghost
        size="small"
        items={[
          {
            key: 'log',
            label: t('campaignPlay.combat.log'),
            children: (
              <ol style={styles.log}>
                {report.lines.map((line, index) => (
                  <li key={index}>{line}</li>
                ))}
              </ol>
            ),
          },
        ]}
      />
    </div>
  );
}

const styles: { [key: string]: React.CSSProperties } = {
  card: {
    padding: '10px 16px',
    borderRadius: '14px',
    border: `1px solid ${palette.crimson}`,
    background: palette.surface,
  },
  label: {
    fontSize: '11.5px',
    color: palette.inkSubtle,
    textTransform: 'uppercase',
    letterSpacing: '0.5px',
  },
  summary: {
    fontFamily: 'var(--font-display)',
    fontSize: '18px',
    color: palette.ink,
  },
  log: {
    margin: 0,
    paddingLeft: '18px',
    fontSize: '13px',
    color: palette.inkMuted,
  },
};
