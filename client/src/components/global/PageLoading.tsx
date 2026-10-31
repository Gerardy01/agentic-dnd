import { Spin, Typography } from 'antd';
import { useTranslation } from 'react-i18next';

const { Text } = Typography;

export default function PageLoading() {
  const { t } = useTranslation();

  return (
    <div style={styles.container}>
      <div style={styles.content}>
        <div style={styles.runeSymbol}>⚔️</div>
        <Spin size="large" />
        <Text style={styles.text}>{t('global.loading')}</Text>
      </div>
    </div>
  );
}

const styles: { [key: string]: React.CSSProperties } = {
  container: {
    width: '100%',
    minHeight: '100vh',
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'var(--color-surface)',
  },
  content: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: '16px',
    padding: '32px',
    borderRadius: '16px',
    background: 'var(--color-surface)',
    border: '1px solid var(--color-border-strong)',
    boxShadow: '0 8px 32px rgba(var(--color-shadow-rgb), 0.23)',
  },
  runeSymbol: {
    fontSize: '36px',
    marginBottom: '8px',
    filter: 'drop-shadow(0 0 10px rgba(var(--color-crimson-rgb), 0.6))',
  },
  text: {
    color: 'var(--color-warning)',
    fontSize: '15px',
    letterSpacing: '1px',
    fontFamily: 'var(--font-heading)',
  },
};
