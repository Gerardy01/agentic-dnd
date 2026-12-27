import { Form, Input } from 'antd';

// hooks
import { useTranslation } from 'react-i18next';
import useLoreField from '@/hooks/workshop/useLoreField';

// components
import { formStyles } from '@/components/workshop/shared/formStyles';

// constants
import { PROSE_MAX_LENGTH } from '@/constants/workshopRules';

/** Optional lore of an area or a place; left empty, none is saved */
export default function LoreField(): React.JSX.Element {
  const { titleRules, contentRules } = useLoreField();
  const { t } = useTranslation();

  return (
    <div style={formStyles.block}>
      <h4 style={formStyles.heading}>{t('workshop.fields.lore')}</h4>
      <Form.Item
        name={['lore', 'title']}
        label={t('workshop.fields.loreTitle')}
        dependencies={[['lore', 'content']]}
        rules={titleRules}
      >
        <Input maxLength={150} />
      </Form.Item>
      <Form.Item
        name={['lore', 'content']}
        label={t('workshop.fields.loreContent')}
        dependencies={[['lore', 'title']]}
        rules={contentRules}
      >
        <Input.TextArea maxLength={PROSE_MAX_LENGTH} showCount autoSize={{ minRows: 3, maxRows: 12 }} />
      </Form.Item>
    </div>
  );
}
