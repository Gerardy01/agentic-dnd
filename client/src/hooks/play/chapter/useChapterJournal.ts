import { useEffect, useState } from 'react';

// api
import { playApi } from '@/api';

// interfaces
import type { ChapterJournalEntry } from '@/models/playInterfaces';

interface UseChapterJournalReturn {
  /** Newest first; null while loading */
  chapters: ChapterJournalEntry[] | null;
  hasLoadFailed: boolean;
}

export default function useChapterJournal(campaignId: number, isOpen: boolean): UseChapterJournalReturn {
  const [chapters, setChapters] = useState<ChapterJournalEntry[] | null>(null);
  const [hasLoadFailed, setHasLoadFailed] = useState<boolean>(false);

  // Fresh every time it opens: a chapter may have ended since
  useEffect(() => {
    if (!isOpen) return;

    let cancelled = false;
    const loadChapters = async (): Promise<void> => {
      setHasLoadFailed(false);
      const [error, data] = await playApi.getChapters(campaignId);
      if (cancelled) return;
      if (error) {
        setHasLoadFailed(true);
        return;
      }

      setChapters([...data].reverse());
    };

    loadChapters();
    return () => {
      cancelled = true;
    };
  }, [isOpen, campaignId]);

  return { chapters, hasLoadFailed };
}
