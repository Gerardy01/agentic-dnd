import { Form, Input, Select } from 'antd';

// hooks
import { useTranslation } from 'react-i18next';
import useOptions from '@/hooks/workshop/useOptions';

// constants
import { ABILITIES, COMMON_SAVES, HIT_DICE, PROSE_MAX_LENGTH } from '@/constants/workshopRules';
import { formStyles } from '@/components/workshop/shared/formStyles';

export default function ClassBasicsSection(): React.JSX.Element {
  const { labelOf } = useOptions();
  const { t } = useTranslation();

  return (
    <>
      <Form.Item name="name" label={t('workshop.fields.name')} rules={[{ required: true, whitespace: true }]}>
        <Input maxLength={100} />
      </Form.Item>
      <Form.Item
        name="description"
        label={t('workshop.fields.description')}
        rules={[{ required: true, whitespace: true }]}
      >
        <Input.TextArea maxLength={PROSE_MAX_LENGTH} showCount autoSize={{ minRows: 4, maxRows: 14 }} />
      </Form.Item>
      <div style={formStyles.grid}>
        <Form.Item name="hitDie" label={t('workshop.fields.hitDie')}>
          <Select options={HIT_DICE.map((die) => ({ value: die, label: `d${die}` }))} />
        </Form.Item>
        <Form.Item
          name="savingThrows"
          label={t('workshop.fields.savingThrows')}
          extra={t('workshop.fields.savingThrowsHint')}
          rules={[{ required: true, type: 'array', len: 2, message: t('workshop.fields.twoSavingThrows') }]}
        >
          <Select
            mode="multiple"
            maxCount={2}
            options={ABILITIES.map((ability) => ({
              value: ability,
              label: `${labelOf(ability)} · ${t(
                (COMMON_SAVES as readonly string[]).includes(ability)
                  ? 'workshop.fields.commonSave'
                  : 'workshop.fields.rareSave'
              )}`,
            }))}
          />
        </Form.Item>
      </div>
    </>
  );
}
