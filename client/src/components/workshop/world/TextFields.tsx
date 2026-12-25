import { Form, Input } from 'antd';

// hooks
import { useTranslation } from 'react-i18next';

interface Props {
  /** descriptiveLocation is shorter for a place than for an area */
  locationMax: number;
}

/** The three descriptions every area and place has */
export default function TextFields({ locationMax }: Props): React.JSX.Element {
  const { t } = useTranslation();
  const fields = [
    { name: 'description', max: 1000 },
    { name: 'descriptiveOverview', max: 1500 },
    { name: 'descriptiveLocation', max: locationMax },
  ] as const;

  return (
    <>
      {fields.map(({ name, max }) => (
        <Form.Item
          key={name}
          name={name}
          label={t(`workshop.fields.${name}`)}
          rules={name === 'description' ? [{ required: true, whitespace: true }] : []}
        >
          <Input.TextArea maxLength={max} showCount autoSize={{ minRows: 3, maxRows: 10 }} />
        </Form.Item>
      ))}
    </>
  );
}
