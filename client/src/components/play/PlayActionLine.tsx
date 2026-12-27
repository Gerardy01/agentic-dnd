// hooks
import { useTranslation } from 'react-i18next';

// constants
import { palette } from '@/constants/theme';

// utils
import { PlayerActionTypeEnum } from '@/utils/enums';

// interfaces
import type { PlayerAction } from '@/models/playInterfaces';

interface Props {
  action: PlayerAction;
}

export default function PlayActionLine({ action }: Props): React.JSX.Element {
  const { t } = useTranslation();
  const { payload } = action;

  const describe = (): string | null => {
    switch (action.type) {
      case PlayerActionTypeEnum.ACCEPT_ITEMS:
        return t('campaignPlay.actions.acceptItems', { subject: payload.subject });
      case PlayerActionTypeEnum.DECLINE_ITEMS:
        return t('campaignPlay.actions.declineItems', { subject: payload.subject });
      case PlayerActionTypeEnum.ACCEPT_QUEST:
        return t('campaignPlay.actions.acceptQuest', { subject: payload.subject });
      case PlayerActionTypeEnum.DECLINE_QUEST:
        return t('campaignPlay.actions.declineQuest', { subject: payload.subject });
      case PlayerActionTypeEnum.EQUIP_ITEM:
        return payload.replaced?.length
          ? t('campaignPlay.actions.equipReplace', { subject: payload.subject, replaced: payload.replaced.join(', ') })
          : t('campaignPlay.actions.equipItem', { subject: payload.subject });
      case PlayerActionTypeEnum.UNEQUIP_ITEM:
        return t('campaignPlay.actions.unequipItem', { subject: payload.subject });
      case PlayerActionTypeEnum.PREPARE_SPELL:
        return t('campaignPlay.actions.prepareSpell', { subject: payload.subject });
      case PlayerActionTypeEnum.UNPREPARE_SPELL:
        return t('campaignPlay.actions.unprepareSpell', { subject: payload.subject });
      case PlayerActionTypeEnum.SHORT_REST:
        return t('campaignPlay.actions.shortRest');
      case PlayerActionTypeEnum.LONG_REST:
        return t('campaignPlay.actions.longRest');
      // Older campaigns may still hold action types that no longer exist
      default:
        return null;
    }
  };

  const text = describe();

  return text ? <div style={styles.line}>{text}</div> : <></>;
}

const styles: { [key: string]: React.CSSProperties } = {
  line: {
    textAlign: 'center',
    fontSize: '13px',
    fontStyle: 'italic',
    color: palette.inkSubtle,
  },
};
