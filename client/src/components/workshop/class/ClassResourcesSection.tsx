import { Button, Form, Input, InputNumber, Select } from 'antd';
import { DeleteOutlined, PlusOutlined } from '@ant-design/icons';

// hooks
import { useTranslation } from 'react-i18next';
import useResourcesSection from '@/hooks/workshop/class/useResourcesSection';
import useOptions from '@/hooks/workshop/useOptions';

// components
import LevelProgressionField from '@/components/workshop/fields/LevelProgressionField';
import { formStyles } from '@/components/workshop/shared/formStyles';

// constants
import { RECOVERY_TYPES, PROSE_MAX_LENGTH } from '@/constants/workshopRules';

// utils
import { newResource } from '@/utils/workshopMappers';

export default function ClassResourcesSection(): React.JSX.Element {
  const { featureOptions, recoveryValueRules } = useResourcesSection();
  const { toOptions } = useOptions();
  const { t } = useTranslation();

  return (
    <Form.List name="resources">
      {(fields, { add, remove }) => (
        <>
          {fields.map((field) => (
            <div key={field.key} style={formStyles.block}>
              <Form.Item
                name={[field.name, 'name']}
                label={t('workshop.fields.name')}
                rules={[{ required: true, whitespace: true }]}
              >
                <Input maxLength={100} />
              </Form.Item>
              <Form.Item name={[field.name, 'description']} label={t('workshop.fields.description')}>
                <Input.TextArea maxLength={PROSE_MAX_LENGTH} autoSize={{ minRows: 2, maxRows: 8 }} />
              </Form.Item>
              <Form.Item name={[field.name, 'maxPerLevel']} label={t('workshop.fields.maxPerLevel')}>
                <LevelProgressionField />
              </Form.Item>
              <div style={formStyles.grid}>
                {(['short', 'long'] as const).map((rest) => (
                  <div key={rest} style={formStyles.line}>
                    <Form.Item
                      name={[field.name, 'resourceRecovery', rest, 'value']}
                      label={t(`workshop.fields.${rest}Rest`)}
                      dependencies={[['resources', field.name, 'resourceRecovery', rest, 'type']]}
                      rules={recoveryValueRules(field.name, rest)}
                    >
                      <InputNumber min={0} precision={0} />
                    </Form.Item>
                    <Form.Item name={[field.name, 'resourceRecovery', rest, 'type']} label=" ">
                      <Select options={toOptions(RECOVERY_TYPES)} style={styles.recoveryType} />
                    </Form.Item>
                  </div>
                ))}
              </div>
              <div style={formStyles.grid}>
                <Form.Item name={[field.name, 'usage', 'usedBy']} label={t('workshop.fields.usedBy')}>
                  <Select mode="multiple" options={featureOptions} />
                </Form.Item>
                <Form.Item
                  name={[field.name, 'usage', 'costPerUse']}
                  label={t('workshop.fields.costPerUse')}
                  rules={[{ required: true }]}
                >
                  <InputNumber min={1} precision={0} />
                </Form.Item>
              </div>
              <Form.Item>
                <Button danger type="text" icon={<DeleteOutlined />} onClick={() => remove(field.name)}>
                  {t('workshop.deleteAction')}
                </Button>
              </Form.Item>
            </div>
          ))}
          <Button type="dashed" block icon={<PlusOutlined />} onClick={() => add(newResource())}>
            {t('workshop.fields.addResource')}
          </Button>
        </>
      )}
    </Form.List>
  );
}

const styles: { [key: string]: React.CSSProperties } = {
  recoveryType: { width: 140 },
};
