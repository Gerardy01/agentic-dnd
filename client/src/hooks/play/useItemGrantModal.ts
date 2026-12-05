// interfaces
import type { ItemGrant } from '@/models/playInterfaces';

interface UseItemGrantModalReturn {
  handleAccept: () => void;
  handleDecline: () => void;
  handleLater: () => void;
}

export default function useItemGrantModal(
  grant: ItemGrant | null,
  onAnswer: (grant: ItemGrant, isAccepted: boolean) => Promise<void>,
  onDismiss: (grantId: number) => void
): UseItemGrantModalReturn {
  const answer = (isAccepted: boolean): void => {
    if (grant) onAnswer(grant, isAccepted);
  };

  const handleLater = (): void => {
    if (grant) onDismiss(grant.id);
  };

  return { handleAccept: () => answer(true), handleDecline: () => answer(false), handleLater };
}
