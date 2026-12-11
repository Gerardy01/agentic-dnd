// hooks
import { useTranslation } from 'react-i18next';

// components
import PlayChapterDivider from '@/components/play/PlayChapterDivider';
import PlayEventChip from '@/components/play/PlayEventChip';

// constants
import { palette } from '@/constants/theme';

// utils
import { ConversationRoleEnum, TurnEventTypeEnum } from '@/utils/enums';

// interfaces
import type { ChatMessage } from '@/hooks/play/useCampaignPlay';

interface Props {
  message: ChatMessage;
  currencyName: string;
  pendingGrantIds: number[];
  offeredQuestIds: number[];
  onReviewGrant: (grantId: number) => void;
  onReviewQuest: (questId: number) => void;
}

export default function PlayMessage({
  message,
  currencyName,
  pendingGrantIds,
  offeredQuestIds,
  onReviewGrant,
  onReviewQuest,
}: Props): React.JSX.Element {
  const { t } = useTranslation();
  const isPlayer = message.role === ConversationRoleEnum.USER;
  // A requested check has its own card, and a chapter's end its own divider
  const events = message.events.filter(
    (event) => event.type !== TurnEventTypeEnum.CHECK_REQUESTED && event.type !== TurnEventTypeEnum.CHAPTER_ENDED
  );
  const chapterEnd = message.events.find((event) => event.type === TurnEventTypeEnum.CHAPTER_ENDED);

  return (
    <>
      <article style={isPlayer ? styles.player : styles.narrator}>
        <div style={styles.speaker}>{isPlayer ? t('campaignPlay.chat.you') : t('campaignPlay.chat.dm')}</div>
        <p style={styles.content}>{message.content}</p>

        {events.length > 0 && (
          <div style={styles.events}>
            {events.map((event, index) => {
              const { grantId, questId } = event;
              let review: (() => void) | undefined;
              if (event.type === TurnEventTypeEnum.ITEM_GRANT && grantId && pendingGrantIds.includes(grantId)) {
                review = () => onReviewGrant(grantId);
              }
              if (event.type === TurnEventTypeEnum.QUEST_OFFER && questId && offeredQuestIds.includes(questId)) {
                review = () => onReviewQuest(questId);
              }

              return <PlayEventChip key={index} event={event} currencyName={currencyName} onReview={review} />;
            })}
          </div>
        )}
      </article>
      {chapterEnd && <PlayChapterDivider event={chapterEnd} />}
    </>
  );
}

const bubble: React.CSSProperties = {
  padding: '10px 16px',
  borderRadius: '14px',
  border: `1px solid ${palette.border}`,
};

const styles: { [key: string]: React.CSSProperties } = {
  narrator: {
    ...bubble,
    background: palette.surface,
    marginRight: '24px',
  },
  player: {
    ...bubble,
    background: palette.surfaceInset,
    marginLeft: '48px',
  },
  speaker: {
    fontSize: '11px',
    letterSpacing: '1.5px',
    textTransform: 'uppercase',
    color: palette.bronze,
    marginBottom: '2px',
  },
  content: {
    color: palette.ink,
    whiteSpace: 'pre-wrap',
    overflowWrap: 'anywhere',
    lineHeight: 1.7,
  },
  events: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: '6px',
    marginTop: '8px',
  },
};
