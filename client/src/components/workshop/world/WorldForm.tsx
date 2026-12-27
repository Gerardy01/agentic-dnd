import { Form, Input } from 'antd';

// hooks
import { useTranslation } from 'react-i18next';

// constants
import { PROSE_MAX_LENGTH } from '@/constants/workshopRules';

export default function WorldForm(): React.JSX.Element {
  const { t } = useTranslation();

  return (
    <>
      <Form.Item name="name" label={t('workshop.fields.name')} rules={[{ required: true, whitespace: true }]}>
        <Input maxLength={255} />
      </Form.Item>
      <Form.Item
        name="currencyName"
        label={t('workshop.fields.currencyName')}
        rules={[{ required: true, whitespace: true }]}
      >
        <Input maxLength={50} />
      </Form.Item>
      {(['description', 'descriptiveOverview'] as const).map((name) => (
        <Form.Item
          key={name}
          name={name}
          label={t(`workshop.fields.${name}`)}
          rules={name === 'description' ? [{ required: true, whitespace: true }] : []}
        >
          <Input.TextArea maxLength={PROSE_MAX_LENGTH} showCount autoSize={{ minRows: 3, maxRows: 10 }} />
        </Form.Item>
      ))}
    </>
  );
}
