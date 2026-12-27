import { Button } from 'antd';
import { CloseOutlined, PlusOutlined } from '@ant-design/icons';

// hooks
import { useTranslation } from 'react-i18next';
import useDamageListField from '@/hooks/workshop/useDamageListField';

// components
import DiceField from '@/components/workshop/fields/DiceField';
import { formStyles } from '@/components/workshop/shared/formStyles';

interface Props {
  value?: string[];
  onChange?: (value: string[]) => void;
}

export default function DamageListField({ value = [], onChange }: Props): React.JSX.Element {
  const { handleChangeAt, handleRemoveAt, handleAdd } = useDamageListField(value, onChange);
  const { t } = useTranslation();

  return (
    <div style={formStyles.stack}>
      {value.map((damage, index) => (
        // Rows have no identity of their own: the field is fully controlled
        <div key={index} style={formStyles.line}>
          <DiceField value={damage} onChange={(next) => handleChangeAt(index, next)} />
          <Button
            type="text"
            icon={<CloseOutlined />}
            aria-label={t('workshop.deleteAction')}
            onClick={() => handleRemoveAt(index)}
          />
        </div>
      ))}
      <Button type="dashed" icon={<PlusOutlined />} onClick={handleAdd}>
        {t('workshop.fields.addDamage')}
      </Button>
    </div>
  );
}
