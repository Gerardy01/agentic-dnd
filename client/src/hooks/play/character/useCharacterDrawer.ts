import { useEffect, useMemo, useState } from 'react';

// hooks
import { useTranslation } from 'react-i18next';
import useNotification from '@/hooks/global/useNotification';

// api
import { playApi } from '@/api';

// utils
import { EquipmentSlotEnum, TWO_HANDED_SLOT, type EquipmentSlot } from '@/utils/enums';

// interfaces
import type { ErrorResponse } from '@/models/globalInterfaces';
import type { CharacterPanel, CharacterPanelChange, EquipmentItem, PlayerAction } from '@/models/playInterfaces';

export interface EquipmentSlotRow {
  slot: EquipmentSlot;
  item: EquipmentItem | null;
}

interface UseCharacterDrawerReturn {
  panel: CharacterPanel | null;
  /** The inventory row or spell being changed */
  busyKey: string | null;
  slotRows: EquipmentSlotRow[];
  bagItems: EquipmentItem[];
  handleEquip: (inventoryId: number) => Promise<void>;
  handleUnequip: (inventoryId: number) => Promise<void>;
  handleTogglePrepared: (spellId: number, isPrepared: boolean) => Promise<void>;
}

const SLOT_ORDER = Object.values(EquipmentSlotEnum);

export default function useCharacterDrawer(
  campaignId: number,
  isOpen: boolean,
  onChanged: (action: PlayerAction) => void
): UseCharacterDrawerReturn {
  const { t } = useTranslation();
  const { warningNotification } = useNotification();

  const [panel, setPanel] = useState<CharacterPanel | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);

  // Fresh every time it opens: the DM may have changed things since
  useEffect(() => {
    if (!isOpen) return;

    let cancelled = false;
    const loadPanel = async (): Promise<void> => {
      const [error, data] = await playApi.getCharacterPanel(campaignId);
      if (!error && !cancelled) setPanel(data);
    };

    loadPanel();
    return () => {
      cancelled = true;
    };
  }, [isOpen, campaignId]);

  const slotRows = useMemo<EquipmentSlotRow[]>(() => {
    const worn = panel?.items.filter((item) => item.equippedSlot) ?? [];
    const twoHanded = worn.find((item) => item.equippedSlot === TWO_HANDED_SLOT) ?? null;

    return SLOT_ORDER.map((slot) => {
      const isHand = slot === EquipmentSlotEnum.RIGHT_HAND || slot === EquipmentSlotEnum.LEFT_HAND;
      return { slot, item: worn.find((item) => item.equippedSlot === slot) ?? (isHand ? twoHanded : null) };
    });
  }, [panel]);

  // Everything carried, worn or not, so an item stays in sight after it is equipped
  const bagItems = panel?.items ?? [];

  const errorText = (error: ErrorResponse): string => {
    const message = error.response?.data?.userMessage;
    return message && message !== '500' ? message : t('global.serverError');
  };

  const runChange = async (key: string, request: () => ReturnType<typeof playApi.unequipItem>): Promise<void> => {
    if (busyKey) return;

    setBusyKey(key);
    try {
      const [error, result] = await request();
      if (error) {
        warningNotification(t('campaignPlay.character.errorTitle'), errorText(error));
        return;
      }

      const change: CharacterPanelChange = result;
      setPanel(change.panel);
      onChanged(change.action);
    } finally {
      setBusyKey(null);
    }
  };

  const handleEquip = (inventoryId: number): Promise<void> =>
    runChange(`item-${inventoryId}`, () => playApi.equipItem(campaignId, inventoryId));

  const handleUnequip = (inventoryId: number): Promise<void> =>
    runChange(`item-${inventoryId}`, () => playApi.unequipItem(campaignId, inventoryId));

  const handleTogglePrepared = (spellId: number, isPrepared: boolean): Promise<void> =>
    runChange(`spell-${spellId}`, () => playApi.prepareSpell(campaignId, spellId, isPrepared));

  return { panel, busyKey, slotRows, bagItems, handleEquip, handleUnequip, handleTogglePrepared };
}
