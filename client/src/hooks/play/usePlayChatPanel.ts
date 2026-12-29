import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type RefObject,
} from 'react';

// utils
import { ConversationRoleEnum } from '@/utils/enums';

// interfaces
import type { ChatMessage } from '@/hooks/play/useCampaignPlay';
import type { CheckCard, PlayerAction } from '@/models/playInterfaces';

/** Earlier messages are fetched when the reader gets this close to the top, in pixels */
const LOAD_OLDER_DISTANCE = 200;

export type ChatEntry =
  | { key: string; message: ChatMessage; action?: undefined }
  | { key: string; action: PlayerAction; message?: undefined };

interface UsePlayChatPanelReturn {
  scrollerRef: RefObject<HTMLDivElement | null>;
  entries: ChatEntry[];
  draft: string;
  canSend: boolean;
  hasLoadFailed: boolean;
  handleScroll: () => void;
  handleLoadOlder: () => Promise<void>;
  handleDraftChange: (value: string) => void;
  handleKeyDown: (event: KeyboardEvent<HTMLTextAreaElement>) => void;
  handleSend: () => Promise<void>;
}

const toActionEntry = (action: PlayerAction): ChatEntry => ({ key: `action-${action.id}`, action });

/** Messages in order, each turn preceded by what the player did before sending it. */
function buildEntries(messages: ChatMessage[], actions: PlayerAction[]): ChatEntry[] {
  const entries: ChatEntry[] = [];
  const unassigned = actions.filter((action) => action.turnNumber === null);
  let hasPlacedUnassigned = false;

  messages.forEach((message, index) => {
    if (message.isPending) {
      entries.push(...unassigned.map(toActionEntry));
      hasPlacedUnassigned = true;
    } else if (messages[index - 1]?.turnNumber !== message.turnNumber) {
      entries.push(...actions.filter((action) => action.turnNumber === message.turnNumber).map(toActionEntry));
    }

    entries.push({ key: `message-${message.id}`, message });
  });

  if (!hasPlacedUnassigned) entries.push(...unassigned.map(toActionEntry));

  return entries;
}

export default function usePlayChatPanel(
  messages: ChatMessage[],
  actions: PlayerAction[],
  isBusy: boolean,
  onSend: (message: string) => Promise<boolean>,
  hasOlderMessages: boolean,
  onLoadOlder: () => Promise<boolean>,
  pendingCheck: CheckCard | null
): UsePlayChatPanelReturn {
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const [draft, setDraft] = useState<string>('');
  const [hasLoadFailed, setHasLoadFailed] = useState<boolean>(false);
  // A ref, because scroll events arrive faster than the loading state re-renders
  const isFetchingRef = useRef<boolean>(false);
  const renderedRef = useRef<{ firstKey?: string; height: number }>({ height: 0 });

  const entries = useMemo(() => buildEntries(messages, actions), [messages, actions]);
  const firstKey = entries[0]?.key;
  const lastKey = entries[entries.length - 1]?.key;
  const isWaiting = messages[messages.length - 1]?.role === ConversationRoleEnum.USER;
  const checkId = pendingCheck?.id;
  const isCheckRolled = Boolean(pendingCheck?.roll);

  // Entries added above would push the text being read down: scroll by the same amount, before painting.
  // No dependency list, so the remembered height is always that of the previous render
  useLayoutEffect(() => {
    const scroller = scrollerRef.current;
    if (!scroller) return;

    const { firstKey: previousFirstKey, height } = renderedRef.current;
    if (entries.findIndex((entry) => entry.key === previousFirstKey) > 0) {
      scroller.scrollTop += scroller.scrollHeight - height;
    }
    renderedRef.current = { firstKey, height: scroller.scrollHeight };
  });

  // Follows new entries; loading older ones leaves the reading position alone
  useEffect(() => {
    const scroller = scrollerRef.current;
    if (scroller) scroller.scrollTop = scroller.scrollHeight;
  }, [lastKey, isWaiting, checkId, isCheckRolled]);

  // The phone's keyboard, a longer draft or a dice tray change the list's height. What was at its bottom edge
  // stays there, or the newest messages would slide out of view behind them
  useEffect(() => {
    const scroller = scrollerRef.current;
    if (!scroller) return undefined;

    let height = scroller.clientHeight;
    let fromBottom = 0;
    const remember = (): void => {
      // A scroll event caused by the resize itself must not replace what is to be restored
      if (scroller.clientHeight === height) fromBottom = scroller.scrollHeight - scroller.scrollTop - height;
    };
    const observer = new ResizeObserver(() => {
      // Zero while the map covers the chat on a phone
      if (scroller.clientHeight === 0 || scroller.clientHeight === height) return;
      height = scroller.clientHeight;
      scroller.scrollTop = scroller.scrollHeight - height - fromBottom;
    });

    remember();
    observer.observe(scroller);
    scroller.addEventListener('scroll', remember, { passive: true });

    return () => {
      observer.disconnect();
      scroller.removeEventListener('scroll', remember);
    };
  }, []);

  const handleLoadOlder = useCallback(async (): Promise<void> => {
    if (isFetchingRef.current) return;

    isFetchingRef.current = true;
    setHasLoadFailed(false);
    try {
      setHasLoadFailed(!(await onLoadOlder()));
    } finally {
      isFetchingRef.current = false;
    }
  }, [onLoadOlder]);

  // After a failure only the button retries, so scrolling does not repeat a failing request
  const loadOlderIfNear = useCallback(
    (isNear: (scroller: HTMLDivElement) => boolean): void => {
      const scroller = scrollerRef.current;
      if (scroller && hasOlderMessages && !hasLoadFailed && isNear(scroller)) handleLoadOlder();
    },
    [hasOlderMessages, hasLoadFailed, handleLoadOlder]
  );

  const handleScroll = (): void => loadOlderIfNear((scroller) => scroller.scrollTop < LOAD_OLDER_DISTANCE);

  // A first page too short to scroll would never fire a scroll event
  useEffect(() => {
    loadOlderIfNear((scroller) => scroller.scrollHeight <= scroller.clientHeight);
  }, [entries, loadOlderIfNear]);

  const canSend = !isBusy && !pendingCheck && draft.trim().length > 0;

  const handleSend = async (): Promise<void> => {
    if (!canSend) return;

    const message = draft.trim();
    setDraft('');
    const isSent = await onSend(message);
    // Give the text back so it can be sent again
    if (!isSent) setDraft(message);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>): void => {
    // Shift+Enter makes a new line; Enter while composing (IME) picks a character
    if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return;

    event.preventDefault();
    handleSend();
  };

  return {
    scrollerRef,
    entries,
    draft,
    canSend,
    hasLoadFailed,
    handleScroll,
    handleLoadOlder,
    handleDraftChange: setDraft,
    handleKeyDown,
    handleSend,
  };
}
