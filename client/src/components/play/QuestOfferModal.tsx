import { Button, Modal, Tag } from 'antd';

// hooks
import { useTranslation } from 'react-i18next';
import useQuestOfferModal from '@/hooks/play/useQuestOfferModal';

// constants
import { palette } from '@/constants/theme';

// interfaces
import type { PlayerQuest } from '@/models/playInterfaces';

interface Props {
  quest: PlayerQuest | null;
  isAnswering: boolean;
  onAnswer: (quest: PlayerQuest, isAccepted: boolean) => Promise<void>;
  onDismiss: (questId: number) => void;
}

export default function QuestOfferModal({ quest, isAnswering, onAnswer, onDismiss }: Props): React.JSX.Element {
  const { handleAccept, handleDecline, handleLater } = useQuestOfferModal(quest, onAnswer, onDismiss);

  const { t } = useTranslation();

  return (
    <Modal
      open={quest !== null}
      title={t('campaignPlay.offer.questTitle')}
      onCancel={handleLater}
      destroyOnHidden
      footer={[
        <Button key="decline" disabled={isAnswering} onClick={handleDecline}>
          {t('campaignPlay.offer.decline')}
        </Button>,
        <Button key="accept" type="primary" loading={isAnswering} onClick={handleAccept}>
          {t('campaignPlay.offer.accept')}
        </Button>,
      ]}
    >
      <h3 style={styles.name}>{quest?.name}</h3>
      {quest?.difficulty && <Tag color="gold">{t(`campaignPlay.difficulty.${quest.difficulty as 'easy'}`)}</Tag>}
      <p style={styles.description}>{quest?.description}</p>
    </Modal>
  );
}

const styles: { [key: string]: React.CSSProperties } = {
  name: {
    fontSize: '20px',
    color: palette.ink,
    marginBottom: '6px',
  },
  description: {
    marginTop: '8px',
    whiteSpace: 'pre-wrap',
    color: palette.inkMuted,
  },
};
