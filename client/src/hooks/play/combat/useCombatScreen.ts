import { useEffect, useMemo, useRef, useState } from 'react';

// hooks
import { useTranslation } from 'react-i18next';
import useNotification from '@/hooks/global/useNotification';

// api
import { playApi } from '@/api';

// utils
import {
  ActionCostEnum,
  CombatEffectKindEnum,
  CombatSideEnum,
  CombatStatusEnum,
  type ActionCostType,
} from '@/utils/enums';
import { FLOATER_DURATION_MS, type PoiFloater, type PoiMark, type PoiToken } from '@/utils/poiTileRenderer';

// interfaces
import type { ErrorResponse } from '@/models/globalInterfaces';
import type { Combatant, CombatAction, CombatEffect, CombatLogEntry, CombatView } from '@/models/combatInterfaces';

const FEET_PER_TILE = 5;
/** Log lines that arrive together (the enemies' turns) play one after another */
const FLOATER_STAGGER_MS = 700;
/** A second mark on the same creature in one line ("Down!" after the damage) follows a little later */
const FLOATER_FOLLOW_MS = 300;

const FLOATER_COLORS: Record<string, string> = {
  damage: '#ff6b5e',
  critical: '#ffb347',
  heal: '#6fdc8c',
  miss: '#d8d0c0',
  saved: '#9fc7ff',
  resisted: '#9fc7ff',
  down: '#ff3b30',
  fled: '#d8d0c0',
  surprised: '#ffd166',
  effect: '#c7a6ff',
  dodge: '#9fc7ff',
  dash: '#9fc7ff',
  disengage: '#9fc7ff',
};

const logKey = (entry: CombatLogEntry): string => `${entry.round}|${entry.actorKey}|${entry.text}`;
const MELEE_REACH_FEET = 5;

export const ACTION_TABS: ActionCostType[] = [ActionCostEnum.ACTION, ActionCostEnum.BONUS_ACTION, ActionCostEnum.REACTION];

interface UseCombatScreenReturn {
  player: Combatant | null;
  activeName: string | null;
  tokens: PoiToken[];
  marks: PoiMark[];
  floaters: PoiFloater[];
  actionsByCost: Record<ActionCostType, CombatAction[]>;
  /** The action waiting for a target */
  aimingAction: CombatAction | null;
  /** Enemies the aimed action can reach */
  targetsInRange: Combatant[];
  isBusy: boolean;
  isResolving: boolean;
  isEnemyTurn: boolean;
  isOver: boolean;
  getCombatantsAt: (x: number, y: number) => Combatant[];
  isTileClickable: (x: number, y: number) => boolean;
  handleClickTile: (x: number, y: number) => void;
  handleChooseAction: (action: CombatAction) => void;
  handleCancelAim: () => void;
  handleChooseTarget: (key: string) => void;
  handleEndTurn: () => void;
  handleFlee: () => void;
  handleContinue: () => void;
}

const distanceFeet = (from: { x: number; y: number }, to: { x: number; y: number }): number =>
  Math.max(Math.abs(from.x - to.x), Math.abs(from.y - to.y)) * FEET_PER_TILE;

export default function useCombatScreen(
  campaignId: number,
  combat: CombatView,
  onChange: (view: CombatView) => void,
  onFinished: () => Promise<void>
): UseCombatScreenReturn {
  const { t } = useTranslation();
  const { warningNotification } = useNotification();

  const [aimingId, setAimingId] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState<boolean>(false);
  const [isResolving, setIsResolving] = useState<boolean>(false);
  // An enemy turn that failed is not retried in a loop; the player can reload
  const advanceFailedRef = useRef<boolean>(false);
  // Set at once, unlike state: the effect may run twice before a render (React strict mode)
  const isAdvancingRef = useRef<boolean>(false);
  const [floaters, setFloaters] = useState<PoiFloater[]>([]);
  // The log lines already shown; null until the first view, whose history is not replayed
  const seenLogRef = useRef<Set<string> | null>(null);
  // Where each creature last stood, so one that fled still gets its mark
  const lastPositionsRef = useRef<Map<string, { x: number; y: number }>>(new Map());
  const floaterIdRef = useRef<number>(0);

  const isOver = combat.status === CombatStatusEnum.ENDED;
  const isEnemyTurn = !isOver && !combat.isPlayerTurn;
  const player = combat.combatants.find((combatant) => combatant.side === CombatSideEnum.PLAYER) ?? null;
  const activeName = combat.combatants.find((combatant) => combatant.key === combat.activeKey)?.name ?? null;
  const aimingAction = combat.actions.find((action) => action.id === aimingId && action.isAvailable) ?? null;

  const targetsInRange = useMemo<Combatant[]>(() => {
    if (!aimingAction || !player?.position) return [];
    const reach = Math.max(aimingAction.rangeFeet, MELEE_REACH_FEET);

    return combat.combatants.filter(
      (combatant) =>
        combatant.side === CombatSideEnum.ENEMY &&
        combatant.status === 'active' &&
        combatant.position !== null &&
        distanceFeet(player.position!, combatant.position) <= reach
    );
  }, [aimingAction, player, combat.combatants]);

  const tokens = useMemo<PoiToken[]>(
    () =>
      combat.combatants
        .filter((combatant) => combatant.position && combatant.status !== 'fled')
        .map((combatant) => {
          const isTarget = targetsInRange.some((target) => target.key === combatant.key);
          return {
            type: combatant.kind,
            x: combatant.position!.x,
            y: combatant.position!.y,
            label: combatant.side === CombatSideEnum.PLAYER ? '@' : combatant.name.charAt(0).toUpperCase(),
            ring:
              combatant.status === 'down'
                ? ('down' as const)
                : isTarget
                  ? ('target' as const)
                  : combatant.key === combat.activeKey
                    ? ('active' as const)
                    : undefined,
          };
        }),
    [combat.combatants, combat.activeKey, targetsInRange]
  );

  const marks = useMemo<PoiMark[]>(
    () => (combat.isPlayerTurn && !aimingAction ? combat.reachable.map((point) => ({ ...point, kind: 'move' as const })) : []),
    [combat.isPlayerTurn, combat.reachable, aimingAction]
  );

  const actionsByCost = useMemo<Record<ActionCostType, CombatAction[]>>(() => {
    const grouped: Record<ActionCostType, CombatAction[]> = { action: [], bonus_action: [], reaction: [], free: [] };
    combat.actions.forEach((action) => grouped[action.cost].push(action));
    // Free actions ride along with the bonus actions
    grouped.bonus_action.push(...grouped.free);
    return grouped;
  }, [combat.actions]);

  const errorText = (error: ErrorResponse): string => {
    const message = error.response?.data?.userMessage;
    return message && message !== '500' ? message : t('global.serverError');
  };

  const run = async (request: () => ReturnType<typeof playApi.combatAct>): Promise<void> => {
    if (isBusy) return;

    setIsBusy(true);
    try {
      const [error, view] = await request();
      if (error) {
        warningNotification(t('campaignPlay.combat.errorTitle'), errorText(error));
        return;
      }

      setAimingId(null);
      onChange(view);
    } finally {
      setIsBusy(false);
    }
  };

  // The enemies play on their own whenever the fight is waiting on them
  useEffect(() => {
    if (!isEnemyTurn || isBusy || advanceFailedRef.current || isAdvancingRef.current) return;

    const playEnemies = async (): Promise<void> => {
      isAdvancingRef.current = true;
      setIsBusy(true);
      try {
        const [error, view] = await playApi.advanceCombat(campaignId);
        if (error) {
          advanceFailedRef.current = true;
          warningNotification(t('campaignPlay.combat.errorTitle'), errorText(error));
          return;
        }
        onChange(view);
      } finally {
        isAdvancingRef.current = false;
        setIsBusy(false);
      }
    };

    playEnemies();
    // Runs when the turn passes to the enemies; the helpers are recreated every render
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isEnemyTurn, combat.activeKey, combat.round]);

  const floaterText = (effect: CombatEffect): string => {
    switch (effect.kind) {
      case CombatEffectKindEnum.DAMAGE:
        return `-${effect.amount ?? 0}`;
      case CombatEffectKindEnum.CRITICAL:
        return `-${effect.amount ?? 0}!`;
      case CombatEffectKindEnum.HEAL:
        return `+${effect.amount ?? 0}`;
      case CombatEffectKindEnum.EFFECT:
        return effect.label ?? '';
      default:
        return t(`campaignPlay.combat.float.${effect.kind}`);
    }
  };

  // New log lines become rising text over the creatures they touched, in the order they happened
  useEffect(() => {
    combat.combatants.forEach((combatant) => {
      if (combatant.position) lastPositionsRef.current.set(combatant.key, combatant.position);
    });

    const seen = seenLogRef.current;
    seenLogRef.current = new Set(combat.log.map(logKey));
    if (!seen) return;

    const fresh = combat.log.filter((entry) => !seen.has(logKey(entry)) && entry.effects?.length);
    if (fresh.length === 0) return;

    const now = performance.now();
    const created: PoiFloater[] = fresh.flatMap((entry, entryIndex) =>
      (entry.effects ?? []).flatMap((effect, effectIndex) => {
        const position = lastPositionsRef.current.get(effect.targetKey);
        const text = floaterText(effect);
        if (!position || !text) return [];

        floaterIdRef.current += 1;
        return [
          {
            id: floaterIdRef.current,
            x: position.x,
            y: position.y,
            text,
            color: FLOATER_COLORS[effect.kind] ?? '#ffffff',
            startsAt: now + entryIndex * FLOATER_STAGGER_MS + effectIndex * FLOATER_FOLLOW_MS,
            isBig: effect.kind === CombatEffectKindEnum.CRITICAL || effect.kind === CombatEffectKindEnum.DOWN,
          },
        ];
      })
    );
    if (created.length === 0) return;

    setFloaters((previous) => [...previous.filter((floater) => floater.startsAt + FLOATER_DURATION_MS > now), ...created]);
    const lastEnd = Math.max(...created.map((floater) => floater.startsAt)) + FLOATER_DURATION_MS - now;
    const timer = window.setTimeout(() => {
      const ids = new Set(created.map((floater) => floater.id));
      setFloaters((previous) => previous.filter((floater) => !ids.has(floater.id)));
    }, lastEnd + 100);

    return () => window.clearTimeout(timer);
    // Only a new log matters; the text helper is recreated every render
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [combat.log]);

  const getCombatantsAt = (x: number, y: number): Combatant[] =>
    combat.combatants.filter((combatant) => combatant.position?.x === x && combatant.position?.y === y && combatant.status !== 'fled');

  const isReachable = (x: number, y: number): boolean => combat.reachable.some((point) => point.x === x && point.y === y);

  const targetAt = (x: number, y: number): Combatant | undefined =>
    targetsInRange.find((target) => target.position?.x === x && target.position?.y === y);

  const isTileClickable = (x: number, y: number): boolean => {
    if (!combat.isPlayerTurn || isBusy) return false;
    return aimingAction ? Boolean(targetAt(x, y)) : isReachable(x, y);
  };

  const handleClickTile = (x: number, y: number): void => {
    if (aimingAction) {
      const target = targetAt(x, y);
      if (target) run(() => playApi.combatAct(campaignId, aimingAction.id, target.key));
      return;
    }
    if (isReachable(x, y)) run(() => playApi.combatMove(campaignId, x, y));
  };

  const handleChooseAction = (action: CombatAction): void => {
    if (!action.isAvailable || !combat.isPlayerTurn) return;

    if (action.target === 'enemy') {
      setAimingId((current) => (current === action.id ? null : action.id));
      return;
    }
    run(() => playApi.combatAct(campaignId, action.id));
  };

  const handleCancelAim = (): void => setAimingId(null);

  const handleChooseTarget = (key: string): void => {
    if (aimingAction) run(() => playApi.combatAct(campaignId, aimingAction.id, key));
  };

  const handleEndTurn = (): void => {
    run(() => playApi.endCombatTurn(campaignId));
  };

  const handleFlee = (): void => {
    run(() => playApi.fleeCombat(campaignId));
  };

  /** The DM tells what happened after the fight, then the story goes on */
  const handleContinue = async (): Promise<void> => {
    if (isResolving) return;

    setIsResolving(true);
    try {
      const [error] = await playApi.resolveCombat(campaignId);
      if (error) {
        warningNotification(t('campaignPlay.combat.errorTitle'), errorText(error));
        return;
      }
      await onFinished();
    } finally {
      setIsResolving(false);
    }
  };

  return {
    player,
    activeName,
    tokens,
    marks,
    floaters,
    actionsByCost,
    aimingAction,
    targetsInRange,
    isBusy,
    isResolving,
    isEnemyTurn,
    isOver,
    getCombatantsAt,
    isTileClickable,
    handleClickTile,
    handleChooseAction,
    handleCancelAim,
    handleChooseTarget,
    handleEndTurn,
    handleFlee,
    handleContinue: () => void handleContinue(),
  };
}
