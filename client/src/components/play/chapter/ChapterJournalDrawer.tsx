import { Drawer, Empty, Spin, Tag } from 'antd';

// hooks
import { useTranslation } from 'react-i18next';
import useChapterJournal from '@/hooks/play/chapter/useChapterJournal';

// constants
import { palette } from '@/constants/theme';

interface Props {
  campaignId: number;
  isOpen: boolean;
  onClose: () => void;
}

export default function ChapterJournalDrawer({ campaignId, isOpen, onClose }: Props): React.JSX.Element {
  const { chapters, hasLoadFailed } = useChapterJournal(campaignId, isOpen);

  const { t } = useTranslation();

  const renderBody = (): React.JSX.Element => {
    if (hasLoadFailed) return <Empty description={t('campaignPlay.chapters.loadFailed')} />;
    if (!chapters) {
      return (
        <div style={styles.loading}>
          <Spin />
        </div>
      );
    }
    if (chapters.length === 0) return <Empty description={t('campaignPlay.chapters.empty')} />;

    return (
      <ol style={styles.list}>
        {chapters.map((chapter) => (
          <li key={chapter.number} style={styles.entry}>
            <div style={styles.number}>
              {t('campaignPlay.chat.chapter', { number: chapter.number })}
              {chapter.isCurrent && (
                <Tag color="gold" style={styles.tag}>
                  {t('campaignPlay.chapters.current')}
                </Tag>
              )}
            </div>
            <h3 style={styles.title}>{chapter.title ?? t('campaignPlay.chapters.untitled')}</h3>

            {chapter.isCurrent ? (
              <p style={chapter.notes ? styles.recap : styles.muted}>
                {chapter.notes ?? t('campaignPlay.chapters.inProgress')}
              </p>
            ) : (
              <p style={chapter.recap ? styles.recap : styles.muted}>
                {chapter.recap ?? t('campaignPlay.chapters.noRecap')}
              </p>
            )}

            {chapter.playerDecisions.length > 0 && (
              <>
                <div style={styles.decisionsLabel}>{t('campaignPlay.chapters.decisions')}</div>
                <ul style={styles.decisions}>
                  {chapter.playerDecisions.map((decision) => (
                    <li key={decision}>{decision}</li>
                  ))}
                </ul>
              </>
            )}
          </li>
        ))}
      </ol>
    );
  };

  return (
    <Drawer open={isOpen} onClose={onClose} title={t('campaignPlay.chapters.title')} size="min(520px, 100vw)">
      {renderBody()}
    </Drawer>
  );
}

const styles: { [key: string]: React.CSSProperties } = {
  loading: {
    display: 'flex',
    justifyContent: 'center',
    padding: '48px 0',
  },
  list: {
    listStyle: 'none',
    margin: 0,
    padding: 0,
    display: 'flex',
    flexDirection: 'column',
    gap: '24px',
  },
  entry: {
    paddingBottom: '20px',
    borderBottom: `1px solid ${palette.border}`,
  },
  number: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    fontSize: '11px',
    letterSpacing: '2px',
    textTransform: 'uppercase',
    color: palette.bronze,
  },
  tag: {
    letterSpacing: 0,
    textTransform: 'none',
  },
  title: {
    fontFamily: 'var(--font-display)',
    fontSize: '22px',
    color: palette.ink,
    margin: '2px 0 8px',
  },
  recap: {
    color: palette.ink,
    lineHeight: 1.7,
    whiteSpace: 'pre-wrap',
    margin: 0,
  },
  muted: {
    color: palette.inkMuted,
    fontStyle: 'italic',
    margin: 0,
  },
  decisionsLabel: {
    marginTop: '12px',
    fontSize: '12px',
    color: palette.inkMuted,
  },
  decisions: {
    margin: '4px 0 0',
    paddingLeft: '20px',
    color: palette.ink,
    lineHeight: 1.6,
  },
};
