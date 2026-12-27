import { Form, Input, Select } from 'antd';

// hooks
import { useTranslation } from 'react-i18next';

// constants
import { CAMPAIGN_LANGUAGE_OPTIONS } from '@/constants/selections';

/** Name, language and theme: the same when creating a blueprint and editing it */
export default function BlueprintFields(): React.JSX.Element {
  const { t } = useTranslation();

  return (
    <>
      <Form.Item name="name" label={t('workshop.fields.name')} rules={[{ required: true, whitespace: true }]}>
        <Input maxLength={255} />
      </Form.Item>
      <Form.Item name="language" label={t('campaigns.languageLabel')} rules={[{ required: true }]}>
        <Select options={CAMPAIGN_LANGUAGE_OPTIONS} />
      </Form.Item>
      <Form.Item
        name="themePrompt"
        label={t('workshop.fields.themePrompt')}
        extra={t('workshop.fields.themeHint')}
        rules={[{ required: true, whitespace: true }]}
      >
        <Input.TextArea maxLength={5000} showCount autoSize={{ minRows: 4, maxRows: 14 }} />
      </Form.Item>
    </>
  );
}
