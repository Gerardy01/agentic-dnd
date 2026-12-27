import { useState } from 'react';

// hooks
import { useTranslation } from 'react-i18next';

// utils
import { RestTypeEnum, type RestType } from '@/utils/enums';
import { hitDiceRecoveredOnLongRest, recoveredAmount } from '@/utils/characterRules';

// interfaces
import type { CharacterResources, RestResult } from '@/models/playInterfaces';

interface UseCharacterRestSectionReturn {
  /** The rest being confirmed; null while the confirmation is closed */
  pendingRest: RestType | null;
  hitDiceToSpend: number;
  isResting: boolean;
  /** What the rest that was just taken gave back */
  lastRestType: RestType | null;
  lastRestLines: string[];
  /** What the rest being confirmed will give back */
  previewLines: string[];
  handleOpenRest: (type: RestType) => void;
  handleCloseRest: () => void;
  handleChangeHitDice: (value: number | null) => void;
  handleConfirmRest: () => Promise<void>;
  handleDismissLastRest: () => void;
}

export default function useCharacterRestSection(
  resources: CharacterResources,
  level: number,
  onRest: (type: RestType, hitDice: number) => Promise<RestResult | null>
): UseCharacterRestSectionReturn {
  const { t } = useTranslation();

  const [pendingRest, setPendingRest] = useState<RestType | null>(null);
  const [hitDiceToSpend, setHitDiceToSpend] = useState<number>(0);
  const [isResting, setIsResting] = useState<boolean>(false);
  const [lastRest, setLastRest] = useState<RestResult | null>(null);

  const resourceLines = (type: RestType): string[] =>
    resources.entries.flatMap((entry) => {
      if (entry.current >= entry.max) return [];

      const detail = entry.recovery ? (type === RestTypeEnum.LONG ? entry.recovery.long : entry.recovery.short) : null;
      const gain = detail ? recoveredAmount(detail, entry.max) : type === RestTypeEnum.LONG ? entry.max : 0;
      if (gain <= 0) return [];

      const after = Math.min(entry.max, entry.current + gain);
      return [t('campaignPlay.character.resources.previewResource', { name: entry.name, from: entry.current, to: after, max: entry.max })];
    });

  const buildPreview = (type: RestType): string[] => {
    const lines: string[] = [];

    if (type === RestTypeEnum.LONG) {
      lines.push(t('campaignPlay.character.resources.previewHp'));
      const used = resources.hitDiceTotal - resources.hitDiceRemaining;
      if (used > 0) {
        lines.push(t('campaignPlay.character.resources.previewHitDice', { count: Math.min(used, hitDiceRecoveredOnLongRest(level)) }));
      }
      if (resources.hasSpellSlots) lines.push(t('campaignPlay.character.resources.previewSlots'));
      lines.push(t('campaignPlay.character.resources.previewExhaustion'));
    } else if (resources.hasSpellSlots && resources.slotsReturnOnShortRest) {
      lines.push(t('campaignPlay.character.resources.previewSlots'));
    }

    return [...lines, ...resourceLines(type)];
  };

  const buildResult = (rest: RestResult): string[] => {
    const lines: string[] = [];

    if (rest.hp.after !== rest.hp.before) {
      lines.push(t('campaignPlay.character.resources.resultHp', { from: rest.hp.before, to: rest.hp.after, max: rest.hp.max }));
    }
    if (rest.hitDice.spent > 0) {
      lines.push(t('campaignPlay.character.resources.resultSpent', { count: rest.hitDice.spent, rolls: rest.hitDice.rolls.join(', ') }));
    }
    if (rest.hitDice.recovered > 0) {
      lines.push(t('campaignPlay.character.resources.resultHitDice', { count: rest.hitDice.recovered }));
    }
    if (rest.spellSlotsRestored) lines.push(t('campaignPlay.character.resources.previewSlots'));
    for (const resource of rest.resources) {
      lines.push(t('campaignPlay.character.resources.previewResource', { name: resource.name, from: resource.before, to: resource.after, max: resource.max }));
    }
    if (rest.exhaustion) {
      lines.push(t('campaignPlay.character.resources.resultExhaustion', { from: rest.exhaustion.from, to: rest.exhaustion.to }));
    }

    return lines.length > 0 ? lines : [t('campaignPlay.character.resources.resultNothing')];
  };

  const handleOpenRest = (type: RestType): void => {
    setHitDiceToSpend(0);
    setPendingRest(type);
  };

  const handleCloseRest = (): void => {
    if (!isResting) setPendingRest(null);
  };

  const handleChangeHitDice = (value: number | null): void => {
    setHitDiceToSpend(Math.max(0, Math.min(resources.hitDiceRemaining, value ?? 0)));
  };

  const handleConfirmRest = async (): Promise<void> => {
    if (!pendingRest) return;

    setIsResting(true);
    try {
      const rest = await onRest(pendingRest, pendingRest === RestTypeEnum.SHORT ? hitDiceToSpend : 0);
      if (!rest) return;

      setLastRest(rest);
      setPendingRest(null);
    } finally {
      setIsResting(false);
    }
  };

  const handleDismissLastRest = (): void => {
    setLastRest(null);
  };

  return {
    pendingRest,
    hitDiceToSpend,
    isResting,
    lastRestType: lastRest?.type ?? null,
    lastRestLines: lastRest ? buildResult(lastRest) : [],
    previewLines: pendingRest ? buildPreview(pendingRest) : [],
    handleOpenRest,
    handleCloseRest,
    handleChangeHitDice,
    handleConfirmRest,
    handleDismissLastRest,
  };
}
