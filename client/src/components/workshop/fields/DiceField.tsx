import { Button, InputNumber, Select } from 'antd';
import { CloseOutlined, PlusOutlined } from '@ant-design/icons';

// hooks
import { useTranslation } from 'react-i18next';
import useDiceField from '@/hooks/workshop/useDiceField';
import useOptions from '@/hooks/workshop/useOptions';

// constants
import { DAMAGE_TYPES, DIE_SIDES } from '@/constants/workshopRules';
import { formStyles } from '@/components/workshop/shared/formStyles';

interface Props {
  value?: string | null;
  onChange?: (value: string | null) => void;
  /** Healing has no damage type */
  withType?: boolean;
  clearable?: boolean;
}

/** Builds dice text from its parts, so combat can always read it */
export default function DiceField({ value, onChange, withType = true, clearable = false }: Props): React.JSX.Element {
  const { parts, handleChange, handleAdd, handleClear } = useDiceField(value, onChange);
  const { toOptions } = useOptions();
  const { t } = useTranslation();

  if (!parts) {
    return (
      <Button icon={<PlusOutlined />} onClick={handleAdd}>
        {t('workshop.fields.addDice')}
      </Button>
    );
  }

  return (
    <div style={formStyles.line}>
      <InputNumber
        min={1}
        max={99}
        precision={0}
        value={parts.count}
        aria-label={t('workshop.fields.diceCount')}
        style={styles.number}
        onChange={(count) => count && handleChange({ count })}
      />
      <Select
        value={parts.sides}
        aria-label={t('workshop.fields.die')}
        style={styles.number}
        options={DIE_SIDES.map((sides) => ({ value: sides, label: `d${sides}` }))}
        onChange={(sides) => handleChange({ sides })}
      />
      <InputNumber
        min={-99}
        max={999}
        precision={0}
        value={parts.bonus}
        prefix="+"
        aria-label={t('workshop.fields.bonus')}
        style={styles.number}
        onChange={(bonus) => handleChange({ bonus: bonus ?? 0 })}
      />
      {withType && (
        <Select
          allowClear
          value={parts.damageType}
          placeholder={t('workshop.fields.damageType')}
          style={styles.type}
          options={toOptions(DAMAGE_TYPES)}
          onChange={(damageType) => handleChange({ damageType: damageType ?? null })}
        />
      )}
      {clearable && (
        <Button type="text" icon={<CloseOutlined />} aria-label={t('workshop.deleteAction')} onClick={handleClear} />
      )}
    </div>
  );
}

const styles: { [key: string]: React.CSSProperties } = {
  number: { width: 92 },
  type: { width: 160 },
};
