import { Button, Card, Col, Empty, Row, Tag, Tooltip, Typography } from 'antd';
import { CopyOutlined, DeleteOutlined, EditOutlined, EyeOutlined, PlusOutlined } from '@ant-design/icons';

// hooks
import { useTranslation } from 'react-i18next';

// components
import CardGridSkeleton from '@/components/workshop/shared/CardGridSkeleton';

// constants
import { palette } from '@/constants/theme';

const { Paragraph } = Typography;

export interface ModuleCard {
  title: string;
  description: string | null;
  tags: { label: string; color?: string }[];
}

interface Props<R> {
  title: string;
  addLabel: string;
  rows: R[];
  loading: boolean;
  describe: (row: R) => ModuleCard;
  onAdd: () => void;
  onView?: (row: R) => void;
  onEdit: (row: R) => void;
  onDuplicate: (row: R) => void;
  onDelete: (row: R) => void;
}

export default function ModuleList<R extends { id: number }>({
  title,
  addLabel,
  rows,
  loading,
  describe,
  onAdd,
  onView,
  onEdit,
  onDuplicate,
  onDelete,
}: Props<R>): React.JSX.Element {
  const { t } = useTranslation();

  const action = (label: string, icon: React.ReactNode, onClick: () => void, danger = false): React.JSX.Element => (
    <Tooltip title={label}>
      <Button type="text" danger={danger} icon={icon} aria-label={label} onClick={onClick} />
    </Tooltip>
  );

  return (
    <div style={styles.container}>
      <div style={styles.header}>
        <h3 style={styles.title}>{title}</h3>
        <Button type="primary" icon={<PlusOutlined />} onClick={onAdd}>
          {addLabel}
        </Button>
      </div>

      {loading && <CardGridSkeleton gutter={16} />}
      {!loading && rows.length === 0 && <Empty description={t('workshop.empty')} />}

      <Row gutter={[16, 16]}>
        {rows.map((row) => {
          const card = describe(row);
          return (
            <Col xs={24} md={12} xl={8} key={row.id}>
              <Card style={styles.card} size="small">
                <h4 style={styles.name}>{card.title}</h4>
                <div style={styles.tags}>
                  {card.tags.map((tag) => (
                    <Tag key={tag.label} color={tag.color}>
                      {tag.label}
                    </Tag>
                  ))}
                </div>
                <Paragraph style={styles.description} ellipsis={{ rows: 3 }}>
                  {card.description}
                </Paragraph>
                <div style={styles.actions}>
                  {onView && action(t('workshop.view'), <EyeOutlined />, () => onView(row))}
                  {action(t('workshop.edit'), <EditOutlined />, () => onEdit(row))}
                  {action(t('workshop.duplicate'), <CopyOutlined />, () => onDuplicate(row))}
                  {action(t('workshop.deleteAction'), <DeleteOutlined />, () => onDelete(row), true)}
                </div>
              </Card>
            </Col>
          );
        })}
      </Row>
    </div>
  );
}

const styles: { [key: string]: React.CSSProperties } = {
  container: { padding: '8px 16px 16px' },
  header: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', marginBottom: '16px' },
  title: { fontSize: '24px', color: palette.ink },
  card: { height: '100%', border: `1px solid ${palette.border}` },
  name: { fontSize: '20px', color: palette.ink, overflowWrap: 'anywhere' },
  tags: { display: 'flex', flexWrap: 'wrap', gap: '4px', margin: '6px 0 10px' },
  description: { color: palette.inkMuted, fontSize: '14px', minHeight: '22px' },
  actions: { display: 'flex', justifyContent: 'flex-end', borderTop: `1px solid ${palette.border}`, paddingTop: '6px' },
};
