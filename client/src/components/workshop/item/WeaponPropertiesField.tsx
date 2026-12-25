import { InputNumber, Select } from 'antd';

// hooks
import { useTranslation } from 'react-i18next';
import useWeaponPropertiesField from '@/hooks/workshop/item/useWeaponPropertiesField';
import useOptions from '@/hooks/workshop/useOptions';

// components
import DiceField from '@/components/workshop/fields/DiceField';
import { formStyles } from '@/components/workshop/shared/formStyles';

// constants
import { WEAPON_PROPERTIES } from '@/constants/workshopRules';

interface Props {
  value?: string[];
  onChange?: (value: string[]) => void;
}

export default function WeaponPropertiesField({ value = [], onChange }: Props): React.JSX.Element {
  const { selected, ranges, versatileDamage, handleSelect, handleRange, handleVersatile } =
    useWeaponPropertiesField(value, onChange);
  const { toOptions, labelOf } = useOptions();
  const { t } = useTranslation();

  return (
    <div style={formStyles.stack}>
      <Select mode="multiple" value={selected} options={toOptions(WEAPON_PROPERTIES)} onChange={handleSelect} />
      {ranges.map(({ property, normal, long }) => (
        <div key={property} style={formStyles.line}>
          <span style={styles.label}>{labelOf(property)}</span>
          <InputNumber
            min={0}
            precision={0}
            value={normal}
            prefix={t('workshop.fields.rangeNormal')}
            onChange={(next) => handleRange(property, next ?? 0, long)}
          />
          <InputNumber
            min={0}
            precision={0}
            value={long}
            prefix={t('workshop.fields.rangeLong')}
            onChange={(next) => handleRange(property, normal, next ?? 0)}
          />
        </div>
      ))}
      {versatileDamage && (
        <div style={formStyles.line}>
          <span style={styles.label}>{labelOf('Versatile')}</span>
          <DiceField value={versatileDamage} onChange={handleVersatile} withType={false} />
        </div>
      )}
    </div>
  );
}

const styles: { [key: string]: React.CSSProperties } = {
  label: { minWidth: 100, lineHeight: '40px' },
};
