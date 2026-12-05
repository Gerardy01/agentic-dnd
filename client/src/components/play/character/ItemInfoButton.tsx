import { Button, Popover } from 'antd';
import { InfoCircleOutlined } from '@ant-design/icons';

// hooks
import { useTranslation } from 'react-i18next';

// components
import ItemFacts from '@/components/play/character/ItemFacts';
import ItemStatLine from '@/components/play/character/ItemStatLine';

// constants
import { palette } from '@/constants/theme';

// interfaces
import type { EquipmentItem } from '@/models/playInterfaces';

interface Props {
  item: EquipmentItem;
  currencyName: string;
}

/** An info icon that shows everything about a carried item, on hover or click. */
export default function ItemInfoButton({ item, currencyName }: Props): React.JSX.Element {
  const { t } = useTranslation();

  const kind = [item.rarity, item.type].filter(Boolean).join(' · ').replaceAll('_', ' ');

  const content = (
    <div style={styles.content}>
      <div style={styles.kind}>{kind}</div>
      {item.description && <p style={styles.text}>{item.description}</p>}
      {item.appearance && <p style={{ ...styles.text, ...styles.appearance }}>{item.appearance}</p>}
      <ItemStatLine
        weaponProperties={item.weaponProperties}
        armorProperties={item.armorProperties}
        flatBonus={item.flatBonus}
        overrideBonus={item.overrideBonus}
      />
      <ItemFacts
        quantity={item.count}
        category={item.category}
        equipSlot={item.equipSlot}
        weight={item.weight}
        cost={item.cost}
        currencyName={currencyName}
      />
    </div>
  );

  // Focus rather than click: a click trigger would close what the hover had just opened
  return (
    <Popover title={item.name} content={content} trigger={['hover', 'focus']}>
      <Button
        type="text"
        size="small"
        shape="circle"
        icon={<InfoCircleOutlined />}
        style={styles.button}
        aria-label={t('campaignPlay.character.inventory.info', { name: item.name })}
      />
    </Popover>
  );
}

const styles: { [key: string]: React.CSSProperties } = {
  button: {
    marginLeft: '4px',
    color: palette.bronze,
    verticalAlign: 'middle',
  },
  content: {
    width: 'min(300px, 75vw)',
    maxHeight: '50vh',
    overflowY: 'auto',
    overflowWrap: 'anywhere',
  },
  kind: {
    fontSize: '12px',
    color: palette.inkSubtle,
    textTransform: 'capitalize',
    marginBottom: '6px',
  },
  text: {
    margin: '0 0 8px',
    color: palette.ink,
    whiteSpace: 'pre-wrap',
  },
  appearance: {
    fontStyle: 'italic',
    color: palette.inkMuted,
  },
};
