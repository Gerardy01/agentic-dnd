import { Button, Tag } from 'antd';

// hooks
import { useTranslation } from 'react-i18next';

// components
import CharacterSection from '@/components/play/character/CharacterSection';
import ItemInfoButton from '@/components/play/character/ItemInfoButton';
import ItemStatLine from '@/components/play/character/ItemStatLine';
import { RARITY_COLOR_MAP } from '@/components/campaign/detail/CampaignItemsTab';

// constants
import { palette } from '@/constants/theme';

// interfaces
import type { EquipmentSlotRow } from '@/hooks/play/character/useCharacterDrawer';
import type { EquipmentItem } from '@/models/playInterfaces';

interface Props {
  currencyName: string;
  slotRows: EquipmentSlotRow[];
  bagItems: EquipmentItem[];
  busyKey: string | null;
  isLocked: boolean;
  onEquip: (inventoryId: number) => void;
  onUnequip: (inventoryId: number) => void;
}

interface ItemDetailsProps {
  item: EquipmentItem;
  currencyName: string;
}

function ItemDetails({ item, currencyName }: ItemDetailsProps): React.JSX.Element {
  return (
    <div>
      <div style={styles.itemName}>
        {item.name}
        {item.count > 1 && <span style={styles.subtle}> ×{item.count}</span>}
        {item.rarity && (
          <span style={{ ...styles.rarity, color: RARITY_COLOR_MAP[item.rarity] ?? palette.inkMuted }}>
            {item.rarity.replace('_', ' ')}
          </span>
        )}
        <ItemInfoButton item={item} currencyName={currencyName} />
      </div>
      <ItemStatLine
        weaponProperties={item.weaponProperties}
        armorProperties={item.armorProperties}
        flatBonus={item.flatBonus}
        overrideBonus={item.overrideBonus}
      />
    </div>
  );
}

export default function CharacterInventoryTab({
  currencyName,
  slotRows,
  bagItems,
  busyKey,
  isLocked,
  onEquip,
  onUnequip,
}: Props): React.JSX.Element {
  const { t } = useTranslation();

  return (
    <div>
      {isLocked && <div style={styles.notice}>{t('campaignPlay.character.inventory.locked')}</div>}

      <CharacterSection title={t('campaignPlay.character.inventory.equipped')}>
        {slotRows.map(({ slot, item }) => (
          <div key={slot} style={styles.row}>
            <div style={styles.slot}>{t(`campaignPlay.character.inventory.slots.${slot}`)}</div>
            <div style={styles.rowBody}>
              {item ? <ItemDetails item={item} currencyName={currencyName} /> : <span style={styles.subtle}>{t('campaignPlay.character.inventory.emptySlot')}</span>}
            </div>
            {item && (
              <Button
                size="small"
                loading={busyKey === `item-${item.inventoryId}`}
                disabled={isLocked || (busyKey !== null && busyKey !== `item-${item.inventoryId}`)}
                onClick={() => onUnequip(item.inventoryId)}
              >
                {t('campaignPlay.character.inventory.unequip')}
              </Button>
            )}
          </div>
        ))}
      </CharacterSection>

      <CharacterSection title={t('campaignPlay.character.inventory.bag')}>
        {bagItems.length === 0 && <div style={styles.subtle}>{t('campaignPlay.character.inventory.emptyBag')}</div>}
        {bagItems.map((item) => (
          <div key={item.inventoryId} style={styles.row}>
            <div style={styles.rowBody}>
              <ItemDetails item={item} currencyName={currencyName} />
              {item.equippedSlot && (
                <Tag color="green" style={styles.equippedTag}>
                  {t('campaignPlay.character.inventory.equippedIn', {
                    slot: t(`campaignPlay.character.inventory.slots.${item.equippedSlot as 'ring'}`, {
                      defaultValue: t(`campaignPlay.tokenPanel.slots.${item.equippedSlot as 'two_handed'}`),
                    }),
                  })}
                </Tag>
              )}
              {item.description && <div style={styles.description}>{item.description}</div>}
            </div>
            {item.equippedSlot || item.equipSlot ? (
              <Button
                size="small"
                type={item.equippedSlot ? 'default' : 'primary'}
                ghost={!item.equippedSlot}
                loading={busyKey === `item-${item.inventoryId}`}
                disabled={isLocked || (busyKey !== null && busyKey !== `item-${item.inventoryId}`)}
                onClick={() => (item.equippedSlot ? onUnequip(item.inventoryId) : onEquip(item.inventoryId))}
              >
                {t(`campaignPlay.character.inventory.${item.equippedSlot ? 'unequip' : 'equip'}`)}
              </Button>
            ) : (
              <Tag>{item.type}</Tag>
            )}
          </div>
        ))}
      </CharacterSection>
    </div>
  );
}

const styles: { [key: string]: React.CSSProperties } = {
  notice: {
    padding: '8px 12px',
    borderRadius: '8px',
    background: palette.surfaceInset,
    color: palette.inkMuted,
    marginBottom: '14px',
    fontSize: '13px',
  },
  row: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    padding: '8px 0',
    borderBottom: `1px solid ${palette.border}`,
  },
  slot: {
    width: '92px',
    flexShrink: 0,
    fontSize: '12px',
    color: palette.inkSubtle,
    textTransform: 'uppercase',
    letterSpacing: '0.5px',
  },
  rowBody: {
    flex: 1,
    minWidth: 0,
  },
  itemName: {
    color: palette.ink,
    fontWeight: 600,
  },
  rarity: {
    marginLeft: '8px',
    fontSize: '11.5px',
    fontWeight: 500,
    textTransform: 'capitalize',
  },
  equippedTag: {
    marginTop: '2px',
  },
  description: {
    fontSize: '12.5px',
    color: palette.inkSubtle,
    marginTop: '2px',
  },
  subtle: {
    color: palette.inkSubtle,
    fontWeight: 400,
  },
};
