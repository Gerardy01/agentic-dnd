import { Button, Form, Input, Select } from 'antd';
import { DeleteOutlined, PlusOutlined } from '@ant-design/icons';

// hooks
import { useTranslation } from 'react-i18next';
import useFeaturesSection from '@/hooks/workshop/class/useFeaturesSection';
import useOptions from '@/hooks/workshop/useOptions';

// components
import { formStyles } from '@/components/workshop/shared/formStyles';

// constants
import { ACTIVE_ACTIVATIONS, CLASS_LEVELS, TRAIT_TYPES, PROSE_MAX_LENGTH } from '@/constants/workshopRules';

export default function ClassFeaturesSection(): React.JSX.Element {
  const { rules, groupByLevel, typeOf, isReaction, newFeature, handleTypeChange, handleActivationChange } =
    useFeaturesSection();
  const { toOptions } = useOptions();
  const { t } = useTranslation();

  return (
    <Form.List name="features" rules={rules}>
      {(fields, { add, remove }, { errors }) => (
        <>
          {groupByLevel(fields).map((group) => (
            <section key={group.level}>
              <div style={formStyles.blockHeader}>
                <h4 style={formStyles.heading}>{t('workshop.fields.levelN', { level: group.level })}</h4>
                <Button size="small" icon={<PlusOutlined />} onClick={() => add(newFeature(group.level))}>
                  {t('workshop.fields.addFeature')}
                </Button>
              </div>
              {group.fields.map((field) => (
                <div key={field.key} style={formStyles.block}>
                  <div style={formStyles.grid}>
                    <Form.Item
                      name={[field.name, 'name']}
                      label={t('workshop.fields.name')}
                      rules={[{ required: true, whitespace: true }]}
                    >
                      <Input maxLength={100} />
                    </Form.Item>
                    <Form.Item name={[field.name, 'level']} label={t('workshop.fields.level')}>
                      <Select options={CLASS_LEVELS.map((level) => ({ value: level, label: level }))} />
                    </Form.Item>
                    <Form.Item name={[field.name, 'type']} label={t('workshop.fields.type')}>
                      <Select options={toOptions(TRAIT_TYPES)} onChange={(type) => handleTypeChange(field.name, type)} />
                    </Form.Item>
                    {typeOf(field.name) === 'active' && (
                      <Form.Item name={[field.name, 'activation']} label={t('workshop.fields.activation')}>
                        <Select
                          options={toOptions(ACTIVE_ACTIVATIONS)}
                          onChange={(activation) => handleActivationChange(field.name, activation)}
                        />
                      </Form.Item>
                    )}
                  </div>
                  {isReaction(field.name) && (
                    <Form.Item
                      name={[field.name, 'trigger']}
                      label={t('workshop.fields.reactionTrigger')}
                    >
                      <Input maxLength={200} />
                    </Form.Item>
                  )}
                  <Form.Item
                    name={[field.name, 'description']}
                    label={t('workshop.fields.description')}
                    rules={[{ required: true, whitespace: true }]}
                  >
                    <Input.TextArea maxLength={PROSE_MAX_LENGTH} autoSize={{ minRows: 2, maxRows: 10 }} />
                  </Form.Item>
                  <Form.Item>
                    <Button danger type="text" icon={<DeleteOutlined />} onClick={() => remove(field.name)}>
                      {t('workshop.deleteAction')}
                    </Button>
                  </Form.Item>
                </div>
              ))}
            </section>
          ))}
          <Button type="dashed" block icon={<PlusOutlined />} onClick={() => add(newFeature(1))}>
            {t('workshop.fields.addFeature')}
          </Button>
          <Form.ErrorList errors={errors} />
        </>
      )}
    </Form.List>
  );
}
