import { Progress, Tag } from 'antd';

// hooks
import { useTranslation } from 'react-i18next';

// components
import CharacterSection from '@/components/play/character/CharacterSection';

// constants
import { palette } from '@/constants/theme';

// interfaces
import type { CharacterResourceEntry } from '@/models/playInterfaces';
import type { ResourceRecoveryDetail } from '@/models/classInterfaces';

interface Props {
  entries: CharacterResourceEntry[];
}

/** The class resources the character has right now, and when each comes back. */
export default function CharacterResourcesTab({ entries }: Props): React.JSX.Element {
  const { t } = useTranslation();

  const describeRecovery = (detail: ResourceRecoveryDetail): string => {
    if (detail.value <= 0) return t('campaignPlay.character.resources.recoverNone');
    if (detail.type === 'flat') return t('campaignPlay.character.resources.recoverFlat', { count: detail.value });

    return detail.value >= 100
      ? t('campaignPlay.character.resources.recoverAll')
      : t('campaignPlay.character.resources.recoverPercent', { percent: detail.value });
  };

  return (
    <CharacterSection title={t('campaignPlay.character.resources.title')}>
      {entries.map((entry) => (
        <div key={entry.name} style={styles.entry}>
          <div style={styles.header}>
            <span style={styles.name}>{entry.name}</span>
            <span style={styles.value}>
              {entry.current}/{entry.max}
            </span>
          </div>

          {entry.max > 0 && (
            <Progress
              percent={Math.round((entry.current / entry.max) * 100)}
              showInfo={false}
              size="small"
              strokeColor={palette.bronze}
              railColor={palette.border}
            />
          )}

          {entry.description && <div style={styles.text}>{entry.description}</div>}

          <div style={styles.recovery}>
            <span style={styles.label}>{t('campaignPlay.character.resources.recovers')}</span>
            {entry.recovery ? (
              <>
                <Tag>{t('campaignPlay.character.resources.onShort', { value: describeRecovery(entry.recovery.short) })}</Tag>
                <Tag>{t('campaignPlay.character.resources.onLong', { value: describeRecovery(entry.recovery.long) })}</Tag>
              </>
            ) : (
              <Tag>{t('campaignPlay.character.resources.onLong', { value: t('campaignPlay.character.resources.recoverAll') })}</Tag>
            )}
          </div>
        </div>
      ))}
    </CharacterSection>
  );
}

const styles: { [key: string]: React.CSSProperties } = {
  entry: {
    padding: '10px 0',
    borderBottom: `1px solid ${palette.border}`,
  },
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    gap: '8px',
  },
  name: {
    fontWeight: 600,
    color: palette.ink,
  },
  value: {
    fontFamily: 'var(--font-display)',
    fontSize: '17px',
    color: palette.ink,
  },
  recovery: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: '4px',
    margin: '6px 0 2px',
  },
  label: {
    fontSize: '11.5px',
    color: palette.inkSubtle,
    textTransform: 'uppercase',
    letterSpacing: '0.5px',
  },
  text: {
    margin: '4px 0',
    fontSize: '13.5px',
    color: palette.inkMuted,
    whiteSpace: 'pre-wrap',
  },
};
