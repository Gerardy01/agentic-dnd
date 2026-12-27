import { Form, Input } from 'antd';

// hooks
import { useTranslation } from 'react-i18next';

// constants
import { PROSE_MAX_LENGTH } from '@/constants/workshopRules';

const FIELDS = ['description', 'descriptiveOverview', 'descriptiveLocation'] as const;

/** The three descriptions every area and place has */
export default function TextFields(): React.JSX.Element {
  const { t } = useTranslation();

  return (
    <>
      {FIELDS.map((name) => (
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
