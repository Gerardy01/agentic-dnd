import type { ReactNode } from 'react';
import { Alert, Card } from 'antd';

// constants
import { palette } from '@/constants/theme';

interface Props {
  icon: ReactNode;
  title: string;
  description: string;
  errorMsg?: string;
  children: ReactNode;
}

export default function SettingsSection({
  icon,
  title,
  description,
  errorMsg,
  children,
}: Props): React.JSX.Element {
  return (
    <Card style={styles.card}>
      <h2 style={styles.title}>
        <span style={styles.icon}>{icon}</span>
        {title}
      </h2>
      <p style={styles.description}>{description}</p>
      {errorMsg && <Alert title={errorMsg} type="error" showIcon style={styles.alert} />}
      {children}
    </Card>
  );
}

const styles: { [key: string]: React.CSSProperties } = {
  card: { border: `1px solid ${palette.border}`, borderRadius: '20px' },
  title: { display: 'flex', alignItems: 'center', gap: '10px', fontSize: '26px', lineHeight: 1.2, color: palette.ink },
  icon: { color: palette.crimson, fontSize: '20px', display: 'inline-flex' },
  description: { color: palette.inkMuted, margin: '6px 0 20px' },
  alert: { marginBottom: '20px' },
};
