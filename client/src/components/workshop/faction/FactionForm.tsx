import { Form, Input, InputNumber, Select } from 'antd';

// hooks
import { useTranslation } from 'react-i18next';
import useOptions from '@/hooks/workshop/useOptions';

// constants
import { FACTION_REPUTATIONS, PROSE_MAX_LENGTH } from '@/constants/workshopRules';
import { formStyles } from '@/components/workshop/shared/formStyles';

export default function FactionForm(): React.JSX.Element {
  const { toOptions } = useOptions();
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
        <Input.TextArea maxLength={PROSE_MAX_LENGTH} showCount autoSize={{ minRows: 4, maxRows: 12 }} />
      </Form.Item>
      <div style={formStyles.grid}>
        <Form.Item name="reputation" label={t('workshop.fields.reputation')}>
          <Select options={toOptions(FACTION_REPUTATIONS)} />
        </Form.Item>
        <Form.Item name="influence" label={t('workshop.fields.influence')} rules={[{ required: true }]}>
          <InputNumber min={0} max={100} precision={0} style={styles.full} />
        </Form.Item>
      </div>
    </>
  );
}

const styles: { [key: string]: React.CSSProperties } = {
  full: { width: '100%' },
};
