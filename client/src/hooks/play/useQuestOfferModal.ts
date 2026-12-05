// interfaces
import type { PlayerQuest } from '@/models/playInterfaces';

interface UseQuestOfferModalReturn {
  handleAccept: () => void;
  handleDecline: () => void;
  handleLater: () => void;
}

export default function useQuestOfferModal(
  quest: PlayerQuest | null,
  onAnswer: (quest: PlayerQuest, isAccepted: boolean) => Promise<void>,
  onDismiss: (questId: number) => void
): UseQuestOfferModalReturn {
  const answer = (isAccepted: boolean): void => {
    if (quest) onAnswer(quest, isAccepted);
  };

  const handleLater = (): void => {
    if (quest) onDismiss(quest.id);
  };

  return { handleAccept: () => answer(true), handleDecline: () => answer(false), handleLater };
}
