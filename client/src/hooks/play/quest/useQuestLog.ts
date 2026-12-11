import { useEffect, useMemo, useState } from 'react';

// api
import { playApi } from '@/api';

// utils
import { QuestStatusEnum, type QuestStatus } from '@/utils/enums';

// interfaces
import type { PlayerQuest } from '@/models/playInterfaces';

export interface QuestGroup {
  status: QuestStatus;
  quests: PlayerQuest[];
}

interface UseQuestLogReturn {
  /** Null while loading */
  groups: QuestGroup[] | null;
  hasLoadFailed: boolean;
}

// Active first, then what still needs an answer, then the finished ones
const GROUP_ORDER: QuestStatus[] = [
  QuestStatusEnum.IN_PROGRESS,
  QuestStatusEnum.OFFERED,
  QuestStatusEnum.COMPLETE,
  QuestStatusEnum.FAILED,
  QuestStatusEnum.DECLINED,
];

export default function useQuestLog(campaignId: number, isOpen: boolean): UseQuestLogReturn {
  const [quests, setQuests] = useState<PlayerQuest[] | null>(null);
  const [hasLoadFailed, setHasLoadFailed] = useState<boolean>(false);

  // Fresh every time it opens: the DM may have changed a quest since
  useEffect(() => {
    if (!isOpen) return;

    let cancelled = false;
    const loadQuests = async (): Promise<void> => {
      const [error, data] = await playApi.getQuests(campaignId);
      if (cancelled) return;

      setHasLoadFailed(Boolean(error));
      if (!error) setQuests(data);
    };

    loadQuests();
    return () => {
      cancelled = true;
    };
  }, [isOpen, campaignId]);

  const groups = useMemo<QuestGroup[] | null>(() => {
    if (!quests) return null;

    return GROUP_ORDER.map((status) => ({
      status,
      quests: quests.filter((quest) => quest.status === status),
    })).filter((group) => group.quests.length > 0);
  }, [quests]);

  return { groups, hasLoadFailed };
}
