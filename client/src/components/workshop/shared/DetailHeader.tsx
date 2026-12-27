import { Button, Space } from 'antd';
import { DeleteOutlined, EditOutlined } from '@ant-design/icons';

// hooks
import { useTranslation } from 'react-i18next';

// components
import { formStyles } from '@/components/workshop/shared/formStyles';

interface Props {
  title: string;
  onEdit: () => void;
  onDelete?: () => void;
}

/** The title of what is being shown, with what can be done to it */
export default function DetailHeader({ title, onEdit, onDelete }: Props): React.JSX.Element {
  const { t } = useTranslation();

  return (
    <div style={formStyles.blockHeader}>
      <h3 style={{ ...formStyles.heading, ...styles.title }}>{title}</h3>
      <Space>
        {onDelete && (
          <Button danger type="text" icon={<DeleteOutlined />} onClick={onDelete}>
            {t('workshop.deleteAction')}
          </Button>
        )}
        <Button icon={<EditOutlined />} onClick={onEdit}>
          {t('workshop.edit')}
        </Button>
      </Space>
    </div>
  );
}

const styles: { [key: string]: React.CSSProperties } = {
  title: { minWidth: 0, overflowWrap: 'anywhere' },
};
