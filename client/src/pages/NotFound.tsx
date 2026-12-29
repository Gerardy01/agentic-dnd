import { useTranslation } from 'react-i18next';
import { Button, Typography } from 'antd';
import { useNavigate } from 'react-router-dom';
import { CompassOutlined } from '@ant-design/icons';

const { Title, Paragraph } = Typography;

export default function NotFound() {
  const navigate = useNavigate();
  const { t } = useTranslation();

  return (
    <div style={styles.container}>
      <div style={styles.card}>
        <CompassOutlined style={styles.icon} />
        <Title level={1} style={styles.title}>
          404
        </Title>
        <Paragraph style={styles.subtitle}>
          {t('global.notFoundText')}
        </Paragraph>
        <Button
          type="primary"
          size="large"
          style={styles.btn}
          onClick={() => navigate('/')}
        >
          {t('global.notFoundAction')}
        </Button>
      </div>
    </div>
  );
}

const styles: { [key: string]: React.CSSProperties } = {
  container: {
    minHeight: '100vh',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    background: 'var(--color-page)',
    padding: '24px',
  },
  card: {
    textAlign: 'center',
    maxWidth: '440px',
    background: 'var(--color-surface)',
    border: '1px solid var(--color-border-strong)',
    borderRadius: '16px',
    padding: '40px 24px',
  },
  icon: {
    fontSize: '48px',
    color: 'var(--color-crimson)',
    marginBottom: '16px',
  },
  title: {
    color: 'var(--color-ink)',
    fontFamily: 'var(--font-heading)',
    margin: '0 0 12px',
  },
  subtitle: {
    color: 'var(--color-ink-muted)',
    marginBottom: '24px',
  },
  btn: {
    fontFamily: 'var(--font-body)',
  },
};
