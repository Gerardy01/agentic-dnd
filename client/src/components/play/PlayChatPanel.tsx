import { Button, Input, Spin } from 'antd';
import { SendOutlined } from '@ant-design/icons';

// hooks
import { useTranslation } from 'react-i18next';
import useIsMobile from '@/hooks/global/useIsMobile';
import usePlayChatPanel from '@/hooks/play/usePlayChatPanel';

// components
import PlayActionLine from '@/components/play/PlayActionLine';
import PlayCheckCard from '@/components/play/PlayCheckCard';
import PlayCheckTray from '@/components/play/PlayCheckTray';
import PlayCombatReport from '@/components/play/combat/PlayCombatReport';
import PlayMessage from '@/components/play/PlayMessage';

// constants
import { palette } from '@/constants/theme';

// utils
import { TurnActivityKindEnum } from '@/utils/enums';

// interfaces
import type { ChatMessage } from '@/hooks/play/useCampaignPlay';
import type { CheckCard, PlayerAction, PlayState } from '@/models/playInterfaces';

const MAX_MESSAGE_LENGTH = 2000;

interface Props {
  chapter: PlayState['chapter'];
  turnActivity: PlayState['turnActivity'];
  currencyName: string;
  messages: ChatMessage[];
  actions: PlayerAction[];
  hasOlderMessages: boolean;
  isLoadingOlder: boolean;
  isTurnRunning: boolean;
  pendingCheck: CheckCard | null;
  isRolling: boolean;
  onRollCheck: () => void;
  onDiceSettled: () => void;
  pendingGrantIds: number[];
  offeredQuestIds: number[];
  onSend: (message: string) => Promise<boolean>;
  onLoadOlder: () => Promise<boolean>;
  onReviewGrant: (grantId: number) => void;
  onReviewQuest: (questId: number) => void;
}

export default function PlayChatPanel({
  chapter,
  turnActivity,
  currencyName,
  messages,
  actions,
  hasOlderMessages,
  isLoadingOlder,
  isTurnRunning,
  pendingCheck,
  isRolling,
  onRollCheck,
  onDiceSettled,
  pendingGrantIds,
  offeredQuestIds,
  onSend,
  onLoadOlder,
  onReviewGrant,
  onReviewQuest,
}: Props): React.JSX.Element {
  const { t } = useTranslation();
  const isMobile = useIsMobile();
  const {
    scrollerRef,
    entries,
    draft,
    canSend,
    hasLoadFailed,
    handleScroll,
    handleLoadOlder,
    handleDraftChange,
    handleKeyDown,
    handleSend,
  } = usePlayChatPanel(messages, actions, isTurnRunning, onSend, hasOlderMessages, onLoadOlder, pendingCheck);

  const placeholder = t('campaignPlay.chat.placeholder');

  return (
    <section className="play-chat" style={styles.panel}>
      {chapter && (
        <div style={styles.chapter}>
          {t('campaignPlay.chat.chapter', { number: chapter.number })}
          {chapter.title ? ` · ${chapter.title}` : ''}
        </div>
      )}

      <div ref={scrollerRef} className="play-scroller" style={styles.scroller} onScroll={handleScroll} aria-live="polite">
        {hasOlderMessages && (
          <Button type="link" style={styles.loadOlder} loading={isLoadingOlder} onClick={handleLoadOlder}>
            {t(hasLoadFailed ? 'campaignPlay.chat.loadOlderFailed' : 'campaignPlay.chat.loadOlder')}
          </Button>
        )}

        {entries.map((entry) => {
          if (entry.action) return <PlayActionLine key={entry.key} action={entry.action} />;
          // A turn that reports a roll shows the dice, not the text sent to the DM
          if (entry.message.check) return <PlayCheckCard key={entry.key} check={entry.message.check} />;
          // A finished fight shows its report, not the summary sent to the DM
          if (entry.message.combat) return <PlayCombatReport key={entry.key} report={entry.message.combat} />;

          return (
            <PlayMessage
              key={entry.key}
              message={entry.message}
              currencyName={currencyName}
              pendingGrantIds={pendingGrantIds}
              offeredQuestIds={offeredQuestIds}
              onReviewGrant={onReviewGrant}
              onReviewQuest={onReviewQuest}
            />
          );
        })}

        {isTurnRunning && (
          <div style={styles.thinking}>
            <Spin size="small" />
            <span>
              {turnActivity?.kind === TurnActivityKindEnum.DRAWING_PLACE
                ? t('campaignPlay.chat.drawingPlace', { name: turnActivity.name })
                : t('campaignPlay.chat.thinking')}
            </span>
          </div>
        )}
      </div>

      {pendingCheck ? (
        <PlayCheckTray
          key={pendingCheck.id}
          check={pendingCheck}
          isRolling={isRolling}
          isBusy={isTurnRunning}
          onAct={onRollCheck}
          onDiceSettled={onDiceSettled}
        />
      ) : (
        <div style={styles.composer}>
          <Input.TextArea
            value={draft}
            onChange={(event) => handleDraftChange(event.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={placeholder}
            aria-label={placeholder}
            autoSize={{ minRows: 1, maxRows: 5 }}
            maxLength={MAX_MESSAGE_LENGTH}
            disabled={isTurnRunning}
          />
          <Button
            type="primary"
            icon={<SendOutlined />}
            aria-label={t('campaignPlay.chat.send')}
            disabled={!canSend}
            onClick={handleSend}
          >
            {isMobile ? null : t('campaignPlay.chat.send')}
          </Button>
        </div>
      )}
    </section>
  );
}

const styles: { [key: string]: React.CSSProperties } = {
  panel: {
    display: 'flex',
    flexDirection: 'column',
    gap: '12px',
    minWidth: 0,
  },
  chapter: {
    fontFamily: 'var(--font-display)',
    fontSize: '18px',
    color: palette.bronze,
  },
  scroller: {
    flex: 1,
    minHeight: 0,
    overflowY: 'auto',
    // The hook keeps the reading position itself; the browser's own anchoring would add to it
    overflowAnchor: 'none',
    display: 'flex',
    flexDirection: 'column',
    gap: '10px',
    paddingRight: '6px',
  },
  loadOlder: {
    flexShrink: 0,
  },
  thinking: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    color: palette.inkMuted,
    fontStyle: 'italic',
    padding: '4px 8px',
  },
  composer: {
    display: 'flex',
    alignItems: 'flex-end',
    gap: '8px',
  },
};
