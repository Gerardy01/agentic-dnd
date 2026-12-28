import { Card, Row, Col, Typography, Button, Space, Tag } from 'antd';
import { useTranslation } from 'react-i18next';
import {
  CompassOutlined,
  ToolOutlined,
  UserOutlined,
  FireOutlined,
  CrownOutlined,
  SafetyCertificateOutlined,
} from '@ant-design/icons';
import useDashboard from '@/hooks/dashboard/useDashboard';

const { Title, Text, Paragraph } = Typography;

export default function Dashboard() {
  const {
    username,
    email,
    accountId,
    handleGoToCampaigns,
    handleGoToWorkshop,
  } = useDashboard();

  const { t } = useTranslation();

  return (
    <div style={styles.container}>
      {/* Welcome Banner */}
      <div className="dashboard-banner" style={styles.banner}>
        <div style={styles.bannerContent}>
          <Space orientation="vertical" size={4}>
            <div style={styles.tagWrapper}>
              <Tag color="gold" style={styles.tag}>
                <CrownOutlined /> {t('global.appName')}
              </Tag>
              <Tag color="orange" style={styles.tag}>
                <SafetyCertificateOutlined /> Inscribed Adventurer
              </Tag>
            </div>
            <Title level={1} style={styles.bannerTitle}>
              {t('dashboard.welcome')}, {username}
            </Title>
            <Paragraph style={styles.bannerSubtitle}>
              {t('dashboard.subtitle')}
            </Paragraph>
          </Space>
        </div>
      </div>

      <Row gutter={[24, 24]} style={styles.row}>
        {/* Campaign Card */}
        <Col xs={24} md={12}>
          <Card style={styles.actionCard} hoverable onClick={handleGoToCampaigns}>
            <div style={styles.cardHeader}>
              <div style={styles.cardIconWrapper}>
                <CompassOutlined style={styles.cardIcon} />
              </div>
              <div>
                <Title level={3} style={styles.cardTitle}>
                  {t('dashboard.activeCampaigns')}
                </Title>
                <Text style={styles.cardCategory}>AI Dungeon Master Experience</Text>
              </div>
            </div>
            <Paragraph style={styles.cardDesc}>
              {t('dashboard.activeCampaignsDesc')}
            </Paragraph>
            <Button
              type="primary"
              icon={<FireOutlined />}
              style={styles.cardBtn}
              onClick={handleGoToCampaigns}
            >
              {t('dashboard.newCampaign')}
            </Button>
          </Card>
        </Col>

        {/* Workshop Card */}
        <Col xs={24} md={12}>
          <Card style={styles.actionCard} hoverable onClick={handleGoToWorkshop}>
            <div style={styles.cardHeader}>
              <div style={styles.workshopIconWrapper}>
                <ToolOutlined style={styles.workshopIcon} />
              </div>
              <div>
                <Title level={3} style={styles.cardTitle}>
                  {t('dashboard.workshop')}
                </Title>
                <Text style={styles.cardCategory}>Creator Forge</Text>
              </div>
            </div>
            <Paragraph style={styles.cardDesc}>
              {t('dashboard.workshopDesc')}
            </Paragraph>
            <Button
              style={styles.secondaryBtn}
              icon={<ToolOutlined />}
              onClick={handleGoToWorkshop}
            >
              {t('dashboard.enterWorkshop')}
            </Button>
          </Card>
        </Col>

        {/* Adventurer Codex Card */}
        <Col xs={24}>
          <Card style={styles.profileCard}>
            <Title level={4} style={styles.profileTitle}>
              <UserOutlined style={{ color: 'var(--color-crimson)', marginRight: '8px' }} />
              {t('dashboard.accountDetails')}
            </Title>
            <div style={styles.profileGrid}>
              <div style={styles.profileItem}>
                <Text style={styles.profileLabel}>{t('dashboard.email')}</Text>
                <Text style={styles.profileValue}>{email || 'N/A'}</Text>
              </div>
              <div style={styles.profileItem}>
                <Text style={styles.profileLabel}>{t('auth.usernameLabel')}</Text>
                <Text style={styles.profileValue}>{username || 'N/A'}</Text>
              </div>
              <div style={styles.profileItem}>
                <Text style={styles.profileLabel}>{t('dashboard.adventurerId')}</Text>
                <Text style={styles.profileValueMono}>{accountId || 'N/A'}</Text>
              </div>
            </div>
          </Card>
        </Col>
      </Row>
    </div>
  );
}

const styles: { [key: string]: React.CSSProperties } = {
  container: {
    padding: '8px 0',
  },
  banner: {
    padding: '32px',
    borderRadius: '24px',
    background: 'var(--color-surface)',
    border: '1px solid var(--color-border)',
    boxShadow: 'none',
    marginBottom: '28px',
    position: 'relative',
    overflow: 'hidden',
  },
  bannerContent: {
    position: 'relative',
    zIndex: 1,
  },
  tagWrapper: {
    marginBottom: '8px',
  },
  tag: {
    fontFamily: 'var(--font-body)',
    letterSpacing: '0.5px',
    borderRadius: '4px',
    padding: '2px 8px',
  },
  bannerTitle: {
    margin: '8px 0',
    color: 'var(--color-ink)',
    fontFamily: 'var(--font-display)',
    fontWeight: 700,
    lineHeight: 1.1,
    fontSize: 'clamp(34px, 4.5vw, 48px)',
  },
  bannerSubtitle: {
    color: 'var(--color-ink-muted)',
    fontSize: '17px',
    maxWidth: '650px',
    margin: 0,
  },
  row: {
    marginTop: '4px',
  },
  actionCard: {
    background: 'var(--color-surface)',
    border: '1px solid var(--color-border)',
    borderRadius: '14px',
    height: '100%',
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'space-between',
    padding: '12px',
  },
  cardHeader: {
    display: 'flex',
    alignItems: 'center',
    gap: '16px',
    marginBottom: '16px',
  },
  cardIconWrapper: {
    flexShrink: 0,
    width: '52px',
    height: '52px',
    borderRadius: '12px',
    background: 'rgba(var(--color-crimson-rgb), 0.15)',
    border: '1px solid rgba(var(--color-crimson-rgb), 0.3)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardIcon: {
    fontSize: '24px',
    color: 'var(--color-crimson)',
  },
  workshopIconWrapper: {
    flexShrink: 0,
    width: '52px',
    height: '52px',
    borderRadius: '12px',
    background: 'rgba(var(--color-bronze-rgb), 0.15)',
    border: '1px solid rgba(var(--color-bronze-rgb), 0.3)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  workshopIcon: {
    fontSize: '24px',
    color: 'var(--color-bronze)',
  },
  cardTitle: {
    margin: 0,
    color: 'var(--color-ink)',
    fontFamily: 'var(--font-heading)',
    fontSize: '28px',
    fontWeight: 700,
    lineHeight: 1.1,
  },
  cardCategory: {
    color: 'var(--color-ink-subtle)',
    fontSize: '13px',
  },
  cardDesc: {
    color: 'var(--color-ink-soft)',
    fontSize: '15px',
    lineHeight: 1.6,
    minHeight: '44px',
    marginBottom: '20px',
  },
  cardBtn: {
    fontFamily: 'var(--font-body)',
    letterSpacing: '0.5px',
    height: '40px',
    fontWeight: 600,
  },
  secondaryBtn: {
    fontFamily: 'var(--font-body)',
    letterSpacing: '0.5px',
    height: '40px',
    fontWeight: 600,
    background: 'var(--color-surface-alt)',
    borderColor: 'var(--color-border-strong)',
    color: 'var(--color-ink)',
  },
  profileCard: {
    background: 'var(--color-surface)',
    border: '1px solid var(--color-border)',
    borderRadius: '14px',
    padding: '12px',
  },
  profileTitle: {
    margin: '0 0 20px',
    color: 'var(--color-ink)',
    fontFamily: 'var(--font-heading)',
    fontSize: '24px',
    fontWeight: 700,
  },
  profileGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(min(240px, 100%), 1fr))',
    gap: '16px',
  },
  profileItem: {
    display: 'flex',
    flexDirection: 'column',
    gap: '4px',
    background: 'var(--color-surface-alt)',
    padding: '14px 18px',
    borderRadius: '10px',
    border: '1px solid var(--color-border)',
  },
  profileLabel: {
    fontSize: '11px',
    color: 'var(--color-ink-subtle)',
    letterSpacing: '1px',
    textTransform: 'uppercase',
    fontFamily: 'var(--font-body)',
  },
  profileValue: {
    color: 'var(--color-ink)',
    fontSize: '16px',
    fontWeight: 500,
  },
  profileValueMono: {
    color: 'var(--color-bronze)',
    fontSize: '12px',
    fontFamily: 'monospace',
  },
};
