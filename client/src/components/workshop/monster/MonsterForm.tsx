import { Form, Input, InputNumber, Select } from 'antd';

// hooks
import { useTranslation } from 'react-i18next';
import useOptions from '@/hooks/workshop/useOptions';

// components
import AbilityScoresField from '@/components/workshop/fields/AbilityScoresField';
import CreatureActionsField from '@/components/workshop/fields/CreatureActionsField';
import { formStyles } from '@/components/workshop/shared/formStyles';

// constants
import { ALIGNMENTS } from '@/constants/dndRules';
import { CREATURE_SIZES, SPEED_KINDS } from '@/constants/workshopRules';

export default function MonsterForm(): React.JSX.Element {
  const { toOptions, labelOf } = useOptions();
  const { t } = useTranslation();

  return (
    <>
      <Form.Item name="name" label={t('workshop.fields.name')} rules={[{ required: true, whitespace: true }]}>
        <Input maxLength={100} />
      </Form.Item>
      {(['description', 'appearance'] as const).map((name) => (
        <Form.Item
          key={name}
          name={name}
          label={t(`workshop.fields.${name}`)}
          rules={name === 'description' ? [{ required: true, whitespace: true }] : []}
        >
          <Input.TextArea maxLength={name === 'description' ? 1000 : 500} showCount autoSize={{ minRows: 2, maxRows: 8 }} />
        </Form.Item>
      ))}

      <div style={formStyles.grid}>
        <Form.Item name="size" label={t('workshop.fields.size')}>
          <Select options={toOptions(CREATURE_SIZES)} />
        </Form.Item>
        <Form.Item name="type" label={t('workshop.fields.creatureType')} rules={[{ required: true, whitespace: true }]}>
          <Input maxLength={50} />
        </Form.Item>
        <Form.Item name="alignment" label={t('workshop.fields.alignment')}>
          <Select
            allowClear
            options={ALIGNMENTS.map(({ key, value }) => ({ value, label: t(`createCharacter.alignments.${key}`) }))}
          />
        </Form.Item>
        <Form.Item name="minHp" label={t('workshop.fields.minHp')} rules={[{ required: true }]}>
          <InputNumber min={1} precision={0} style={styles.full} />
        </Form.Item>
        <Form.Item
          name="maxHp"
          label={t('workshop.fields.maxHp')}
          dependencies={['minHp']}
          rules={[
            { required: true },
            ({ getFieldValue }) => ({
              validator: async (_, value: number | null) => {
                if (value != null && value < getFieldValue('minHp')) {
                  throw new Error(t('workshop.fields.maxHpBelowMin'));
                }
              },
            }),
          ]}
        >
          <InputNumber min={1} precision={0} style={styles.full} />
        </Form.Item>
        <Form.Item name="ac" label={t('workshop.fields.ac')} rules={[{ required: true }]}>
          <InputNumber min={1} max={30} precision={0} style={styles.full} />
        </Form.Item>
        <Form.Item name="cr" label={t('workshop.fields.cr')} rules={[{ required: true }]}>
          <InputNumber min={0} max={30} style={styles.full} />
        </Form.Item>
      </div>

      <AbilityScoresField name={['stat']} />

      <h4 style={formStyles.heading}>{t('workshop.fields.speed')}</h4>
      <div style={formStyles.grid}>
        {SPEED_KINDS.map((kind) => (
          <Form.Item key={kind} name={['speed', kind]} label={labelOf(kind)}>
            <InputNumber min={0} precision={0} style={styles.full} />
          </Form.Item>
        ))}
      </div>

      <CreatureActionsField name={['actions']} />
    </>
  );
}

const styles: { [key: string]: React.CSSProperties } = {
  full: { width: '100%' },
};
