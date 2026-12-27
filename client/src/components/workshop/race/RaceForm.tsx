import { Button, Form, Input, InputNumber, Select } from 'antd';
import { DeleteOutlined, PlusOutlined } from '@ant-design/icons';

// hooks
import { useTranslation } from 'react-i18next';
import useOptions from '@/hooks/workshop/useOptions';

// constants
import { TRAIT_TYPES, PROSE_MAX_LENGTH } from '@/constants/workshopRules';
import { formStyles } from '@/components/workshop/shared/formStyles';

export default function RaceForm(): React.JSX.Element {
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
        <Form.Item name="speed" label={t('workshop.fields.speed')} rules={[{ required: true }]}>
          <InputNumber min={1} precision={0} style={styles.full} />
        </Form.Item>
        <Form.Item name="languages" label={t('workshop.fields.languages')}>
          <Select mode="tags" open={false} suffixIcon={null} placeholder={t('workshop.fields.typeAndEnter')} />
        </Form.Item>
      </div>

      <h4 style={formStyles.heading}>{t('workshop.fields.traits')}</h4>
      <Form.List name="traits">
        {(fields, { add, remove }) => (
          <>
            {fields.map((field) => (
              <div key={field.key} style={formStyles.block}>
                <div style={formStyles.grid}>
                  <Form.Item
                    name={[field.name, 'name']}
                    label={t('workshop.fields.name')}
                    rules={[{ required: true, whitespace: true }]}
                  >
                    <Input maxLength={100} />
                  </Form.Item>
                  <Form.Item name={[field.name, 'type']} label={t('workshop.fields.type')}>
                    <Select options={toOptions(TRAIT_TYPES)} />
                  </Form.Item>
                </div>
                <Form.Item
                  name={[field.name, 'description']}
                  label={t('workshop.fields.description')}
                  rules={[{ required: true, whitespace: true }]}
                >
                  <Input.TextArea maxLength={PROSE_MAX_LENGTH} autoSize={{ minRows: 2, maxRows: 8 }} />
                </Form.Item>
                <Form.Item>
                  <Button danger type="text" icon={<DeleteOutlined />} onClick={() => remove(field.name)}>
                    {t('workshop.deleteAction')}
                  </Button>
                </Form.Item>
              </div>
            ))}
            <Button type="dashed" block icon={<PlusOutlined />} onClick={() => add({ type: 'passive' })}>
              {t('workshop.fields.addTrait')}
            </Button>
          </>
        )}
      </Form.List>
    </>
  );
}

const styles: { [key: string]: React.CSSProperties } = {
  full: { width: '100%' },
};
