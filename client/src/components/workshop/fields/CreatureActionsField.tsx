import { Button, Form } from 'antd';
import { PlusOutlined } from '@ant-design/icons';

// hooks
import { useTranslation } from 'react-i18next';
import useCreatureActionsField from '@/hooks/workshop/useCreatureActionsField';

// components
import ActionRow from '@/components/workshop/fields/ActionRow';

// utils
import { newAction } from '@/utils/workshopMappers';

interface Props {
  name: string[];
  /** NPCs that fight need at least one attack */
  requireAttack?: boolean;
}

export default function CreatureActionsField({ name, requireAttack = false }: Props): React.JSX.Element {
  const { rules } = useCreatureActionsField(requireAttack);
  const { t } = useTranslation();

  return (
    <Form.List name={name} rules={rules}>
      {(fields, { add, remove }, { errors }) => (
        <div>
          {fields.map((field) => (
            <ActionRow key={field.key} listName={name} index={field.name} onRemove={() => remove(field.name)} />
          ))}
          <Button type="dashed" block icon={<PlusOutlined />} onClick={() => add(newAction())}>
            {t('workshop.fields.addAction')}
          </Button>
          <Form.ErrorList errors={errors} />
        </div>
      )}
    </Form.List>
  );
}
