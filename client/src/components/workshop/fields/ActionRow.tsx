import { Button, Form, Input, InputNumber, Select } from 'antd';
import { DeleteOutlined } from '@ant-design/icons';

// hooks
import { useTranslation } from 'react-i18next';
import useActionRow from '@/hooks/workshop/useActionRow';
import useOptions from '@/hooks/workshop/useOptions';

// components
import DiceField from '@/components/workshop/fields/DiceField';
import { formStyles } from '@/components/workshop/shared/formStyles';

// constants
import { ABILITIES, ACTION_COSTS, ACTION_KINDS, SAVE_SUCCESS_PERCENTS, PROSE_MAX_LENGTH } from '@/constants/workshopRules';

interface Props {
  listName: string[];
  index: number;
  onRemove: () => void;
}

export default function ActionRow({ listName, index, onRemove }: Props): React.JSX.Element {
  const { isAttack, isSave, isHeal, isMultiattack, attackNames, handleKindChange, handleDistanceChange } =
    useActionRow(listName, index);
  const { toOptions } = useOptions();
  const { t } = useTranslation();

  const feet = (key: 'reachFeet' | 'rangeFeet'): React.JSX.Element => (
    <Form.Item
      name={[index, key]}
      label={t(`workshop.fields.${key}`)}
      rules={isHeal ? [{ required: true }] : []}
    >
      <InputNumber
        min={0}
        precision={0}
        style={styles.full}
        onChange={(value) => handleDistanceChange(key, value as number | null)}
      />
    </Form.Item>
  );

  return (
    <div style={formStyles.block}>
      <div style={formStyles.blockHeader}>
        <h4 style={formStyles.heading}>{t('workshop.fields.action', { number: index + 1 })}</h4>
        <Button type="text" danger icon={<DeleteOutlined />} aria-label={t('workshop.deleteAction')} onClick={onRemove} />
      </div>
      <div style={formStyles.grid}>
        <Form.Item
          name={[index, 'name']}
          label={t('workshop.fields.name')}
          rules={[{ required: true, whitespace: true }]}
        >
          <Input maxLength={100} />
        </Form.Item>
        <Form.Item name={[index, 'cost']} label={t('workshop.fields.cost')}>
          <Select options={toOptions(ACTION_COSTS)} />
        </Form.Item>
        <Form.Item name={[index, 'kind']} label={t('workshop.fields.kind')}>
          <Select options={toOptions(ACTION_KINDS)} onChange={handleKindChange} />
        </Form.Item>
      </div>
      <Form.Item
        name={[index, 'description']}
        label={t('workshop.fields.description')}
        rules={[{ required: true, whitespace: true }]}
      >
        <Input.TextArea maxLength={PROSE_MAX_LENGTH} autoSize={{ minRows: 2, maxRows: 8 }} />
      </Form.Item>

      {(isAttack || isSave) && (
        <>
          <div style={formStyles.grid}>
            {isAttack && (
              <Form.Item
                name={[index, 'attackBonus']}
                label={t('workshop.fields.attackBonus')}
                rules={[{ required: true }]}
              >
                <InputNumber precision={0} style={styles.full} />
              </Form.Item>
            )}
            {isSave && (
              <>
                <Form.Item name={[index, 'saveAbility']} label={t('workshop.fields.saveAbility')}>
                  <Select options={toOptions(ABILITIES)} />
                </Form.Item>
                <Form.Item name={[index, 'saveDc']} label={t('workshop.fields.saveDc')} rules={[{ required: true }]}>
                  <InputNumber min={1} max={30} precision={0} style={styles.full} />
                </Form.Item>
                <Form.Item name={[index, 'saveSuccessPercent']} label={t('workshop.fields.saveSuccessPercent')}>
                  <Select options={SAVE_SUCCESS_PERCENTS.map((value) => ({ value, label: `${value}%` }))} />
                </Form.Item>
              </>
            )}
            {feet('reachFeet')}
            {feet('rangeFeet')}
          </div>
          <Form.Item
            name={[index, 'damage']}
            label={t('workshop.fields.damage')}
            rules={[{ required: true, message: t('global.fieldRequired') }]}
          >
            <DiceField />
          </Form.Item>
        </>
      )}

      {isHeal && (
        <>
          <Form.Item
            name={[index, 'healing']}
            label={t('workshop.fields.healing')}
            rules={[{ required: true, message: t('global.fieldRequired') }]}
          >
            <DiceField withType={false} />
          </Form.Item>
          <div style={formStyles.grid}>{feet('rangeFeet')}</div>
        </>
      )}

      {isMultiattack && (
        <Form.Item
          name={[index, 'attacks']}
          label={t('workshop.fields.attacks')}
          rules={[{ required: true, type: 'array', min: 1, message: t('workshop.fields.attacksRequired') }]}
        >
          <Select mode="multiple" options={attackNames.map((name) => ({ value: name, label: name }))} />
        </Form.Item>
      )}
    </div>
  );
}

const styles: { [key: string]: React.CSSProperties } = {
  full: { width: '100%' },
};
