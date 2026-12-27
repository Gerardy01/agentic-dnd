import { Button, InputNumber, Select } from 'antd';
import { CloseOutlined, PlusOutlined } from '@ant-design/icons';

// hooks
import { useTranslation } from 'react-i18next';
import useStatBonusField from '@/hooks/workshop/useStatBonusField';
import useOptions from '@/hooks/workshop/useOptions';

// constants
import { STAT_MODIFIERS } from '@/constants/workshopRules';
import { formStyles } from '@/components/workshop/shared/formStyles';

// interfaces
import type { StatBonusBody } from '@/models/workshopInterfaces';

interface Props {
  value?: StatBonusBody[] | null;
  onChange?: (value: StatBonusBody[]) => void;
}

export default function StatBonusField({ value, onChange }: Props): React.JSX.Element {
  const rows = value ?? [];
  const { handleChangeAt, handleRemoveAt, handleAdd } = useStatBonusField(rows, onChange);
  const { toOptions } = useOptions();
  const { t } = useTranslation();

  return (
    <div style={formStyles.stack}>
      {rows.map((row, index) => (
        <div key={index} style={formStyles.line}>
          <Select
            value={row.modifier}
            style={styles.modifier}
            aria-label={t('workshop.fields.modifier')}
            options={toOptions(STAT_MODIFIERS)}
            onChange={(modifier) => handleChangeAt(index, { modifier })}
          />
          <InputNumber
            precision={0}
            value={row.value}
            aria-label={t('workshop.fields.value')}
            onChange={(next) => handleChangeAt(index, { value: next ?? 0 })}
          />
          <Button
            type="text"
            icon={<CloseOutlined />}
            aria-label={t('workshop.deleteAction')}
            onClick={() => handleRemoveAt(index)}
          />
        </div>
      ))}
      <Button type="dashed" icon={<PlusOutlined />} onClick={handleAdd}>
        {t('workshop.fields.addBonus')}
      </Button>
    </div>
  );
}

const styles: { [key: string]: React.CSSProperties } = {
  modifier: { width: 180 },
};
