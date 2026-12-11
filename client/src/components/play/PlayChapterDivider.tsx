// hooks
import { useTranslation } from 'react-i18next';

// constants
import { palette } from '@/constants/theme';

// interfaces
import type { TurnEvent } from '@/models/playInterfaces';

interface Props {
  /** A chapter_ended event */
  event: TurnEvent;
}

/** Where one chapter ends and the next begins, with the recap of the one that ended */
export default function PlayChapterDivider({ event }: Props): React.JSX.Element {
  const { t } = useTranslation();

  return (
    <div style={styles.wrapper} role="separator" aria-label={t('campaignPlay.chapters.ended', { number: event.chapterNumber })}>
      <div style={styles.ended}>
        {t('campaignPlay.chapters.ended', { number: event.chapterNumber })}
        {event.title ? ` · ${event.title}` : ''}
      </div>
      {event.recap && <p style={styles.recap}>{event.recap}</p>}

      <div style={styles.rule} />

      <div style={styles.next}>{t('campaignPlay.chat.chapter', { number: event.nextChapterNumber })}</div>
      {event.nextTitle && <div style={styles.nextTitle}>{event.nextTitle}</div>}
    </div>
  );
}

const styles: { [key: string]: React.CSSProperties } = {
  wrapper: {
    margin: '12px 0',
    padding: '18px 20px',
    borderTop: `1px solid ${palette.borderStrong}`,
    borderBottom: `1px solid ${palette.borderStrong}`,
    textAlign: 'center',
  },
  ended: {
    fontSize: '11px',
    letterSpacing: '2px',
    textTransform: 'uppercase',
    color: palette.inkMuted,
  },
  recap: {
    margin: '10px auto 0',
    maxWidth: '560px',
    color: palette.ink,
    fontStyle: 'italic',
    lineHeight: 1.7,
    whiteSpace: 'pre-wrap',
  },
  rule: {
    width: '48px',
    margin: '14px auto',
    borderTop: `1px solid ${palette.bronze}`,
  },
  next: {
    fontSize: '11px',
    letterSpacing: '2px',
    textTransform: 'uppercase',
    color: palette.bronze,
  },
  nextTitle: {
    fontFamily: 'var(--font-display)',
    fontSize: '24px',
    color: palette.ink,
  },
};
