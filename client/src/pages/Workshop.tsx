import { Button, Card, Col, Empty, Row, Tag, Typography } from 'antd';
import { DeleteOutlined, EditOutlined, PlusOutlined, ToolOutlined } from '@ant-design/icons';

// hooks
import { useTranslation } from 'react-i18next';
import useWorkshop from '@/hooks/workshop/useWorkshop';

// components
import CardGridSkeleton from '@/components/workshop/shared/CardGridSkeleton';

// constants
import { palette } from '@/constants/theme';

const { Paragraph } = Typography;

export default function Workshop(): React.JSX.Element {
  const { blueprints, loading, handleCreate, handleOpen, handleDelete } = useWorkshop();
  const { t } = useTranslation();

  return (
    <div>
      <header style={styles.header}>
        <div style={styles.headerText}>
          <div style={styles.eyebrow}>
            <ToolOutlined />
            <span>{t('workshop.badge')}</span>
          </div>
          <h1 style={styles.title}>{t('workshop.title')}</h1>
          <p style={styles.subtitle}>{t('workshop.subtitle')}</p>
        </div>
        <Button type="primary" size="large" icon={<PlusOutlined />} onClick={handleCreate}>
          {t('workshop.newBlueprint')}
        </Button>
      </header>

      {loading && <CardGridSkeleton gutter={24} />}
      {!loading && blueprints.length === 0 && <Empty description={t('workshop.noBlueprints')} />}

      <Row gutter={[24, 24]}>
        {blueprints.map((blueprint) => (
          <Col xs={24} md={12} xl={8} key={blueprint.id}>
            <Card style={styles.card}>
              <Tag color={blueprint.isReady ? 'success' : 'gold'}>
                {t(blueprint.isReady ? 'workshop.ready' : 'workshop.notReady')}
              </Tag>
              <Tag>{blueprint.language.toUpperCase()}</Tag>
              <h3 style={styles.name}>{blueprint.name}</h3>
              <Paragraph style={styles.description} ellipsis={{ rows: 3 }}>
                {blueprint.worldDescription || blueprint.themePrompt}
              </Paragraph>
              <div style={styles.actions}>
                <Button
                  danger
                  type="text"
                  icon={<DeleteOutlined />}
                  aria-label={t('workshop.deleteAction')}
                  onClick={() => handleDelete(blueprint)}
                />
                <Button type="primary" icon={<EditOutlined />} onClick={() => handleOpen(blueprint)}>
                  {t('workshop.open')}
                </Button>
              </div>
            </Card>
          </Col>
        ))}
      </Row>
    </div>
  );
}

const styles: { [key: string]: React.CSSProperties } = {
  header: {
    display: 'flex',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: '20px',
    marginBottom: '36px',
  },
  headerText: { flex: 1, minWidth: '280px' },
  eyebrow: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    color: palette.bronze,
    fontSize: '13px',
    letterSpacing: '2px',
    textTransform: 'uppercase',
    marginBottom: '6px',
  },
  title: {
    fontFamily: 'var(--font-display)',
    fontSize: 'clamp(36px, 5vw, 52px)',
    lineHeight: 1.1,
    color: palette.ink,
    margin: '0 0 12px',
  },
  subtitle: { color: palette.inkMuted, fontSize: '17px', maxWidth: '680px', margin: 0 },
  card: { height: '100%', border: `1px solid ${palette.border}`, borderRadius: '20px' },
  name: { fontSize: '26px', color: palette.ink, margin: '10px 0 8px', overflowWrap: 'anywhere' },
  description: { color: palette.inkMuted, minHeight: '48px' },
  actions: { display: 'flex', justifyContent: 'space-between', alignItems: 'center' },
};
