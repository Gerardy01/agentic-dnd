import { Button } from 'antd';

// hooks
import { useTranslation } from 'react-i18next';

// constants
import { palette } from '@/constants/theme';

// utils
import { TurnEventTypeEnum } from '@/utils/enums';

// interfaces
import type { TurnEvent } from '@/models/playInterfaces';

interface Props {
  event: TurnEvent;
  currencyName: string;
  /** Set while the offer behind this event still waits for an answer */
  onReview?: () => void;
}

const signed = (value: number): string => (value > 0 ? `+${value}` : String(value));

export default function PlayEventChip({ event, currencyName, onReview }: Props): React.JSX.Element | null {
  const { t } = useTranslation();

  const items = (event.items ?? []).map((item) => `${item.name} ×${item.count}`).join(', ');
  const conditionName = event.label ?? t(`campaignPlay.conditions.${(event.condition ?? 'custom') as 'poisoned'}`);

  const describe = (): string | null => {
    switch (event.type) {
      case TurnEventTypeEnum.MOVED:
        return t('campaignPlay.events.moved', { place: event.poiName });
      case TurnEventTypeEnum.NPC_MET:
        return t('campaignPlay.events.npcMet', { name: event.name });
      case TurnEventTypeEnum.ITEM_GRANT:
        return event.cost
          ? t('campaignPlay.events.itemSale', { items, cost: event.cost, currency: currencyName })
          : t('campaignPlay.events.itemOffer', { items });
      case TurnEventTypeEnum.ITEMS_RECEIVED:
        return t('campaignPlay.events.itemsReceived', { items });
      case TurnEventTypeEnum.ITEMS_REMOVED:
        return t('campaignPlay.events.itemsRemoved', { items });
      case TurnEventTypeEnum.BALANCE_CHANGED:
        return `${signed(event.amount ?? 0)} ${currencyName}`;
      case TurnEventTypeEnum.QUEST_OFFER:
        return t('campaignPlay.events.questOffer', { name: event.name });
      case TurnEventTypeEnum.QUEST_UPDATED:
        return event.status === 'complete'
          ? t('campaignPlay.events.questComplete', { name: event.name })
          : t('campaignPlay.events.questFailed', { name: event.name });
      case TurnEventTypeEnum.MODIFIER_ADDED: {
        const detail = event.modifier
          ? `${event.modifier.toUpperCase().replace('_', ' ')} ${
              event.modifierType === 'override' ? `= ${event.value}` : signed(event.value ?? 0)
            }`
          : t(`campaignPlay.effects.${(event.modifierType ?? 'resistances') as 'resistances'}`, {
              effect: event.effect,
            });
        return `${event.label} (${detail})`;
      }
      case TurnEventTypeEnum.MODIFIER_REMOVED:
        return t('campaignPlay.events.ended', { name: event.label });
      case TurnEventTypeEnum.CONDITION_ADDED:
        return conditionName;
      case TurnEventTypeEnum.CONDITION_REMOVED:
        return t('campaignPlay.events.ended', { name: conditionName });
      case TurnEventTypeEnum.HP_CHANGED:
        return t('campaignPlay.events.hp', { amount: signed(event.amount ?? 0), hp: event.hp, maxHp: event.maxHp });
      case TurnEventTypeEnum.RESOURCE_CHANGED:
        return `${event.name} ${event.current}/${event.max}`;
      case TurnEventTypeEnum.SPELL_SLOT_USED:
        return t(event.spellName ? 'campaignPlay.events.spellCast' : 'campaignPlay.events.slotUsed', {
          spell: event.spellName,
          level: event.level,
          remaining: event.remaining,
          available: event.available,
        });
      case TurnEventTypeEnum.SPELL_SLOTS_RESTORED:
        return event.level
          ? t('campaignPlay.events.slotsRestoredLevel', { level: event.level })
          : t('campaignPlay.events.slotsRestored');
      case TurnEventTypeEnum.PLACE_ADDED:
        return t(event.kind === 'area' ? 'campaignPlay.events.areaAdded' : 'campaignPlay.events.placeAdded', {
          name: event.name,
        });
      case TurnEventTypeEnum.TIME_CHANGED:
        return [event.time, event.weather].filter(Boolean).join(' · ');
      default:
        return null;
    }
  };

  const text = describe();
  if (!text) return null;

  return (
    <span style={styles.chip}>
      {text}
      {onReview && (
        <Button type="link" size="small" onClick={onReview} style={styles.review}>
          {t('campaignPlay.events.review')}
        </Button>
      )}
    </span>
  );
}

const styles: { [key: string]: React.CSSProperties } = {
  chip: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '6px',
    padding: '3px 12px',
    borderRadius: '999px',
    background: palette.chip,
    border: `1px solid ${palette.border}`,
    color: palette.ink,
    fontSize: '12.5px',
  },
  review: {
    padding: 0,
    height: 'auto',
    fontSize: '12.5px',
  },
};
