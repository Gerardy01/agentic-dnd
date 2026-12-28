import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';

// hooks
import { useTranslation } from 'react-i18next';
import useNotification from '@/hooks/global/useNotification';
import useStaticModal from '@/hooks/global/useStaticModal';

// api
import { campaignApi, characterApi, playApi } from '@/api';

// utils
import {
  ConversationRoleEnum,
  GameStatusEnum,
  PlayerActionTypeEnum,
  type PlayerActionType,
  CombatantKindEnum,
  CombatStatusEnum,
  SceneTokenTypeEnum,
  TurnEventTypeEnum,
} from '@/utils/enums';

// interfaces
import type { CombatView } from '@/models/combatInterfaces';
import type { CampaignListReturn } from '@/models/campaignInterfaces';
import type { ErrorResponse } from '@/models/globalInterfaces';
import type {
  CheckCard,
  ItemGrant,
  PlayMessageData,
  PlayScene,
  PlayState,
  PlayerAction,
  PlayerQuest,
  SceneToken,
  TurnResult,
} from '@/models/playInterfaces';

const TURN_POLL_INTERVAL_MS = 3000;

/** A message in the chat; `isPending` marks the one still waiting for the DM */
export type ChatMessage = PlayMessageData & { isPending?: boolean };

interface UseCampaignPlayReturn {
  campaignId: number;
  pageLoad: boolean;
  campaign: CampaignListReturn | null;
  playState: PlayState | null;
  scene: PlayScene | null;
  messages: ChatMessage[];
  actions: PlayerAction[];
  hasOlderMessages: boolean;
  isLoadingOlder: boolean;
  isTurnRunning: boolean;
  pendingCheck: CheckCard | null;
  isRolling: boolean;
  handleRollCheck: () => Promise<void>;
  handleDiceSettled: () => void;
  isMapOpen: boolean;
  isCharacterOpen: boolean;
  isJournalOpen: boolean;
  isQuestLogOpen: boolean;
  /** What the running turn is busy with, when it takes long */
  turnActivity: PlayState['turnActivity'];
  isAnswering: boolean;
  pendingGrantIds: number[];
  openGrant: ItemGrant | null;
  offeredQuestIds: number[];
  openQuest: PlayerQuest | null;
  handleBackToCampaign: () => void;
  handleToggleMap: () => void;
  handleToggleCharacter: () => void;
  handleToggleJournal: () => void;
  handleToggleQuestLog: () => void;
  handleReviewQuestFromLog: (questId: number) => void;
  handleCharacterChanged: (action: PlayerAction) => void;
  handleOpeningReady: () => Promise<void>;
  handleSendMessage: (message: string) => Promise<boolean>;
  /** False when the earlier messages could not be fetched */
  handleLoadOlder: () => Promise<boolean>;
  handleReviewGrant: (grantId: number) => void;
  handleDismissGrant: (grantId: number) => void;
  handleAnswerGrant: (grant: ItemGrant, isAccepted: boolean) => Promise<void>;
  handleReviewQuest: (questId: number) => void;
  handleDismissQuest: (questId: number) => void;
  handleAnswerQuest: (quest: PlayerQuest, isAccepted: boolean) => Promise<void>;
  isTokenPanelOpen: boolean;
  selectedTokens: SceneToken[];
  handleSelectTokens: (tokens: SceneToken[]) => void;
  handleCloseTokenPanel: () => void;
  /** The fight going on, or the one waiting for the DM's aftermath */
  combat: CombatView | null;
  isStartingCombat: boolean;
  handleAttackToken: (token: SceneToken) => Promise<void>;
  handleCombatChange: (view: CombatView) => void;
  handleCombatFinished: () => Promise<void>;
}

/** The story goes on after this long even if the dice were not seen landing, e.g. in a hidden tab, in ms */
const DICE_LANDING_LIMIT = 8000;

// Scrolling can ask for the same page again before the first answer is on screen
const prependNew = <T extends { id: number }>(older: T[], current: T[]): T[] => {
  const shownIds = new Set(current.map((entry) => entry.id));
  return [...older.filter((entry) => !shownIds.has(entry.id)), ...current];
};

export default function useCampaignPlay(): UseCampaignPlayReturn {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { serverErrorModal } = useStaticModal();
  const { errorNotification } = useNotification();

  const campaignId = Number(id);
  // Local ids for things shown before the server has numbered them
  const localIdRef = useRef<number>(0);
  const nextLocalId = (): number => --localIdRef.current;

  const [pageLoad, setPageLoad] = useState<boolean>(true);
  const [campaign, setCampaign] = useState<CampaignListReturn | null>(null);
  const [playState, setPlayState] = useState<PlayState | null>(null);
  const [scene, setScene] = useState<PlayScene | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [actions, setActions] = useState<PlayerAction[]>([]);
  const [hasOlderMessages, setHasOlderMessages] = useState<boolean>(false);
  const [isLoadingOlder, setIsLoadingOlder] = useState<boolean>(false);
  const [isSending, setIsSending] = useState<boolean>(false);
  const [pendingCheck, setPendingCheck] = useState<CheckCard | null>(null);
  const [isRolling, setIsRolling] = useState<boolean>(false);
  const diceLandedRef = useRef<() => void>(() => undefined);
  const [isMapOpen, setIsMapOpen] = useState<boolean>(false);
  const [isCharacterOpen, setIsCharacterOpen] = useState<boolean>(false);
  const [isJournalOpen, setIsJournalOpen] = useState<boolean>(false);
  const [isQuestLogOpen, setIsQuestLogOpen] = useState<boolean>(false);
  const [turnActivity, setTurnActivity] = useState<PlayState['turnActivity']>(null);
  const [isAnswering, setIsAnswering] = useState<boolean>(false);
  const [isTokenPanelOpen, setIsTokenPanelOpen] = useState<boolean>(false);
  // Keys rather than tokens, so the panel follows the scene as it changes
  const [selectedTokenKeys, setSelectedTokenKeys] = useState<string[]>([]);
  const [grants, setGrants] = useState<ItemGrant[]>([]);
  const [quests, setQuests] = useState<PlayerQuest[]>([]);
  const [dismissedGrantIds, setDismissedGrantIds] = useState<number[]>([]);
  const [dismissedQuestIds, setDismissedQuestIds] = useState<number[]>([]);
  const [combat, setCombat] = useState<CombatView | null>(null);
  const [isStartingCombat, setIsStartingCombat] = useState<boolean>(false);

  const errorText = (error: ErrorResponse): string => {
    const message = error.response?.data?.userMessage;
    return message && message !== '500' ? message : t('global.serverError');
  };

  const refreshState = useCallback(async (): Promise<PlayState | null> => {
    const [error, data] = await playApi.getState(campaignId);
    if (error) return null;

    setPlayState(data);
    return data;
  }, [campaignId]);

  const refreshScene = useCallback(async (): Promise<void> => {
    const [error, data] = await playApi.getScene(campaignId);
    if (error) return;

    // The map of a place never changes: keeping its references avoids repainting the terrain
    setScene((previous) =>
      previous?.poiId === data.poiId
        ? { ...data, grid: previous.grid, legend: previous.legend, tileDisplay: previous.tileDisplay }
        : data
    );
  }, [campaignId]);

  // Everything waiting on the player: items, quests and a dice roll
  const refreshOffers = useCallback(async (): Promise<void> => {
    const [[grantsError, pendingGrants], [questsError, offeredQuests], [checkError, check]] = await Promise.all([
      playApi.getPendingGrants(campaignId),
      playApi.getOfferedQuests(campaignId),
      playApi.getPendingCheck(campaignId),
    ]);

    if (!checkError) setPendingCheck(check);

    if (!grantsError) setGrants(pendingGrants);
    if (!questsError) setQuests(offeredQuests);
  }, [campaignId]);

  const refreshConversation = useCallback(async (): Promise<void> => {
    const [error, page] = await playApi.getConversations(campaignId);
    if (error) return;

    setMessages(page.messages);
    setActions(page.actions);
    setHasOlderMessages(page.hasMore);
  }, [campaignId]);

  const refreshCombat = useCallback(async (): Promise<void> => {
    const [error, data] = await playApi.getCombat(campaignId);
    if (!error) setCombat(data);
  }, [campaignId]);

  const loadStory = useCallback(async (): Promise<void> => {
    await Promise.all([refreshScene(), refreshConversation(), refreshOffers(), refreshCombat()]);
  }, [refreshScene, refreshConversation, refreshOffers, refreshCombat]);

  // Opening play directly without a character sends the player to character creation
  useEffect(() => {
    const loadPlayData = async (): Promise<void> => {
      if (!campaignId || isNaN(campaignId)) {
        navigate('/campaigns');
        return;
      }

      setPageLoad(true);
      try {
        const [[campaignErr, campaignData], [charactersErr, characters]] = await Promise.all([
          campaignApi.getCampaignById(campaignId),
          characterApi.getCharacters(campaignId),
        ]);

        if (campaignErr || charactersErr) {
          serverErrorModal();
          navigate(`/campaigns/${campaignId}`);
          return;
        }

        if (characters.length === 0) {
          navigate(`/campaigns/${campaignId}/character/new`, { replace: true });
          return;
        }

        const state = await refreshState();
        if (!state) {
          serverErrorModal();
          navigate(`/campaigns/${campaignId}`);
          return;
        }

        setCampaign(campaignData);
        if (state.status === GameStatusEnum.ACTIVE) await loadStory();
      } finally {
        setPageLoad(false);
      }
    };

    loadPlayData();
    // Runs once per campaign; the modal helper is recreated on every render
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [campaignId, navigate]);

  // A turn started before a reload (or in another tab): wait for it, then show its result
  const isWaitingForOtherTurn = Boolean(playState?.turnInProgress) && !isSending;
  useEffect(() => {
    if (!isWaitingForOtherTurn) return;

    const timer = window.setInterval(async () => {
      const state = await refreshState();
      if (state && !state.turnInProgress) await loadStory();
    }, TURN_POLL_INTERVAL_MS);

    return () => window.clearInterval(timer);
  }, [isWaitingForOtherTurn, refreshState, loadStory]);

  const isTurnRunning = isSending || isWaitingForOtherTurn;

  // A long turn (drawing a new place) says what it is doing. Only the activity is read here:
  // the full state is refreshed once the answer arrives.
  useEffect(() => {
    if (!isSending) return;

    let cancelled = false;
    const timer = window.setInterval(async () => {
      const [error, state] = await playApi.getState(campaignId);
      if (!error && !cancelled) setTurnActivity(state.turnActivity);
    }, TURN_POLL_INTERVAL_MS);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
      setTurnActivity(null);
    };
  }, [isSending, campaignId]);

  const handleOpeningReady = useCallback(async (): Promise<void> => {
    await loadStory();
    await refreshState();
  }, [loadStory, refreshState]);

  /** Adds the DM's answer and refreshes what the turn may have changed */
  const showAnswer = async (result: TurnResult): Promise<void> => {
    const answerId = nextLocalId();
    setMessages((previous) => [
      ...previous,
      {
        id: answerId,
        role: ConversationRoleEnum.ASSISTANT,
        content: result.narration,
        turnNumber: result.turnNumber,
        events: result.events,
      },
    ]);
    // The DM has now been told about everything done since the last message
    setActions((previous) =>
      previous.map((action) => (action.turnNumber === null ? { ...action, turnNumber: result.turnNumber } : action))
    );

    const hasCombatStarted = result.events.some((event) => event.type === TurnEventTypeEnum.COMBAT_STARTED);
    await Promise.all([
      refreshState(),
      refreshOffers(),
      result.sceneChanged ? refreshScene() : null,
      hasCombatStarted ? refreshCombat() : null,
    ]);
  };

  const handleSendMessage = async (message: string): Promise<boolean> => {
    if (isTurnRunning || pendingCheck) return false;

    const pendingId = nextLocalId();
    const lastTurn = messages[messages.length - 1]?.turnNumber ?? 0;
    setIsSending(true);
    setMessages((previous) => [
      ...previous,
      {
        id: pendingId,
        role: ConversationRoleEnum.USER,
        content: message,
        turnNumber: lastTurn + 1,
        events: [],
        isPending: true,
      },
    ]);

    try {
      const [error, result] = await playApi.takeTurn(campaignId, message);

      if (error) {
        setMessages((previous) => previous.filter((entry) => entry.id !== pendingId));
        errorNotification(t('campaignPlay.errors.turnTitle'), errorText(error));
        await Promise.all([refreshState(), refreshOffers()]);
        return false;
      }

      setMessages((previous) =>
        previous.map((entry) =>
          entry.id === pendingId ? { ...entry, turnNumber: result.turnNumber, isPending: false } : entry
        )
      );
      await showAnswer(result);
      return true;
    } finally {
      setIsSending(false);
    }
  };

  /** Rolls the waiting check (once), then asks the DM to tell what happened. */
  const handleRollCheck = async (): Promise<void> => {
    if (!pendingCheck || isTurnRunning || isRolling) return;

    let check = pendingCheck;
    if (!check.roll) {
      setIsRolling(true);
      try {
        const [error, rolled] = await playApi.rollCheck(campaignId, check.id);
        if (error) {
          errorNotification(t('campaignPlay.errors.checkTitle'), errorText(error));
          await refreshOffers();
          return;
        }

        check = rolled;
        const diceLanded = new Promise<void>((resolve) => {
          diceLandedRef.current = resolve;
          setTimeout(resolve, DICE_LANDING_LIMIT);
        });
        setPendingCheck(rolled);
        // The DM hears of the roll only once the player has seen it
        await diceLanded;
      } finally {
        setIsRolling(false);
      }
    }

    setIsSending(true);
    try {
      const [error, result] = await playApi.resolveCheck(campaignId, check.id);
      // The roll is kept, so the player can ask the DM again with the same dice
      if (error) {
        errorNotification(t('campaignPlay.errors.turnTitle'), errorText(error));
        await Promise.all([refreshState(), refreshOffers()]);
        return;
      }

      setMessages((previous) => [
        ...previous,
        {
          id: nextLocalId(),
          role: ConversationRoleEnum.USER,
          content: '',
          turnNumber: result.turnNumber,
          events: [],
          check,
        },
      ]);
      setPendingCheck(null);
      await showAnswer(result);
    } finally {
      setIsSending(false);
    }
  };

  const handleDiceSettled = (): void => diceLandedRef.current();

  const handleLoadOlder = async (): Promise<boolean> => {
    const firstTurn = messages[0]?.turnNumber;
    if (isLoadingOlder || firstTurn === undefined) return true;

    setIsLoadingOlder(true);
    try {
      const [error, page] = await playApi.getConversations(campaignId, firstTurn);
      if (error) return false;

      setMessages((previous) => prependNew(page.messages, previous));
      setActions((previous) => prependNew(page.actions, previous));
      setHasOlderMessages(page.hasMore);
      return true;
    } finally {
      setIsLoadingOlder(false);
    }
  };

  /** Shows what the player just decided as a line in the chat */
  const addLocalAction = (type: PlayerActionType, subject: string): void => {
    setActions((previous) => [
      ...previous,
      { id: nextLocalId(), type, payload: { subject }, turnNumber: null },
    ]);
  };

  const handleAnswerGrant = async (grant: ItemGrant, isAccepted: boolean): Promise<void> => {
    setIsAnswering(true);
    try {
      const [error] = await playApi.answerGrant(campaignId, grant.id, isAccepted);

      if (error) {
        errorNotification(t('campaignPlay.errors.offerTitle'), errorText(error));
        await refreshOffers();
        return;
      }

      const subject = grant.items.map((item) => `${item.name} x${item.count}`).join(', ');
      addLocalAction(isAccepted ? PlayerActionTypeEnum.ACCEPT_ITEMS : PlayerActionTypeEnum.DECLINE_ITEMS, subject);
      setGrants((previous) => previous.filter((entry) => entry.id !== grant.id));
      await Promise.all([refreshState(), refreshScene()]);
    } finally {
      setIsAnswering(false);
    }
  };

  const handleAnswerQuest = async (quest: PlayerQuest, isAccepted: boolean): Promise<void> => {
    setIsAnswering(true);
    try {
      const [error] = await playApi.answerQuest(campaignId, quest.id, isAccepted);

      if (error) {
        errorNotification(t('campaignPlay.errors.offerTitle'), errorText(error));
        await refreshOffers();
        return;
      }

      addLocalAction(isAccepted ? PlayerActionTypeEnum.ACCEPT_QUEST : PlayerActionTypeEnum.DECLINE_QUEST, quest.name);
      setQuests((previous) => previous.filter((entry) => entry.id !== quest.id));
    } finally {
      setIsAnswering(false);
    }
  };

  const openGrant = grants.find((grant) => !dismissedGrantIds.includes(grant.id)) ?? null;
  // One decision at a time: items first, then quests
  const openQuest = openGrant ? null : (quests.find((quest) => !dismissedQuestIds.includes(quest.id)) ?? null);

  const handleReviewGrant = (grantId: number): void => {
    setDismissedGrantIds(grants.map((grant) => grant.id).filter((entry) => entry !== grantId));
  };

  const handleDismissGrant = (grantId: number): void => {
    setDismissedGrantIds((previous) => [...previous, grantId]);
  };

  const handleReviewQuest = (questId: number): void => {
    setDismissedGrantIds(grants.map((grant) => grant.id));
    setDismissedQuestIds(quests.map((quest) => quest.id).filter((entry) => entry !== questId));
  };

  const handleDismissQuest = (questId: number): void => {
    setDismissedQuestIds((previous) => [...previous, questId]);
  };

  const handleBackToCampaign = (): void => {
    navigate(`/campaigns/${campaignId}`);
  };

  const handleToggleMap = (): void => {
    setIsMapOpen((previous) => !previous);
  };

  const handleToggleCharacter = (): void => {
    setIsCharacterOpen((previous) => !previous);
  };

  const handleToggleJournal = (): void => {
    setIsJournalOpen((previous) => !previous);
  };

  const handleToggleQuestLog = (): void => {
    setIsQuestLogOpen((previous) => !previous);
  };

  const handleReviewQuestFromLog = (questId: number): void => {
    setIsQuestLogOpen(false);
    handleReviewQuest(questId);
  };

  const tokenKey = (token: SceneToken): string => `${token.type}-${token.id}`;

  const handleSelectTokens = (tokens: SceneToken[]): void => {
    setSelectedTokenKeys(tokens.map(tokenKey));
    setIsTokenPanelOpen(true);
  };

  // The keys stay, so the panel keeps its content while it slides away
  const handleCloseTokenPanel = (): void => {
    setIsTokenPanelOpen(false);
  };

  /** Attack from a token's panel: the fight begins with that creature and every monster in the place */
  const handleAttackToken = async (token: SceneToken): Promise<void> => {
    if (isStartingCombat || isTurnRunning) return;

    setIsStartingCombat(true);
    try {
      const kind = token.type === SceneTokenTypeEnum.NPC ? CombatantKindEnum.NPC : CombatantKindEnum.MONSTER;
      const [error, view] = await playApi.startCombat(campaignId, kind, token.id);
      if (error) {
        errorNotification(t('campaignPlay.combat.errorTitle'), errorText(error));
        return;
      }

      setIsTokenPanelOpen(false);
      setCombat(view);
      await refreshState();
    } finally {
      setIsStartingCombat(false);
    }
  };

  /** Each move in the fight; once it ends, HP and the map are fresh again */
  const handleCombatChange = (view: CombatView): void => {
    setCombat(view);
    if (view.status === CombatStatusEnum.ENDED) {
      refreshState();
      refreshScene();
    }
  };

  /** The DM told the aftermath: back to the story with the report and the answer in the chat */
  const handleCombatFinished = async (): Promise<void> => {
    setCombat(null);
    await Promise.all([refreshState(), refreshConversation(), refreshScene(), refreshOffers()]);
  };

  /** Equipment and spells changed in the character menu: show it in the chat and refresh HP/AC */
  const handleCharacterChanged = (action: PlayerAction): void => {
    setActions((previous) => [...previous, action]);
    refreshState();
    // Gear can change the bonus of a waiting check
    refreshOffers();
  };

  return {
    campaignId,
    pageLoad,
    campaign,
    playState,
    scene,
    messages,
    actions,
    hasOlderMessages,
    isLoadingOlder,
    isTurnRunning,
    pendingCheck,
    isRolling,
    handleRollCheck,
    handleDiceSettled,
    isMapOpen,
    isCharacterOpen,
    isJournalOpen,
    isQuestLogOpen,
    turnActivity: isWaitingForOtherTurn ? (playState?.turnActivity ?? null) : turnActivity,
    isAnswering,
    pendingGrantIds: grants.map((grant) => grant.id),
    openGrant,
    offeredQuestIds: quests.map((quest) => quest.id),
    openQuest,
    handleBackToCampaign,
    handleToggleMap,
    handleToggleCharacter,
    handleToggleJournal,
    handleToggleQuestLog,
    handleReviewQuestFromLog,
    handleCharacterChanged,
    handleOpeningReady,
    handleSendMessage,
    handleLoadOlder,
    handleReviewGrant,
    handleDismissGrant,
    handleAnswerGrant,
    handleReviewQuest,
    handleDismissQuest,
    handleAnswerQuest,
    isTokenPanelOpen,
    selectedTokens: scene?.tokens.filter((token) => selectedTokenKeys.includes(tokenKey(token))) ?? [],
    handleSelectTokens,
    handleCloseTokenPanel,
    combat,
    isStartingCombat,
    handleAttackToken,
    handleCombatChange,
    handleCombatFinished,
  };
}
