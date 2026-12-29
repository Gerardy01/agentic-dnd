import { SettingOutlined } from '@ant-design/icons';

// hooks
import { useTranslation } from 'react-i18next';

// components
import LanguageSettings from '@/components/settings/LanguageSettings';
import DeleteAccountSettings from '@/components/settings/DeleteAccountSettings';
import UsernameSettings from '@/components/settings/UsernameSettings';
import EmailSettings from '@/components/settings/EmailSettings';
import PasswordSettings from '@/components/settings/PasswordSettings';

// constants
import { palette } from '@/constants/theme';

export default function Settings(): React.JSX.Element {
  const { t } = useTranslation();

  return (
    <div style={styles.page}>
      <header style={styles.header}>
        <div style={styles.eyebrow}>
          <SettingOutlined />
          <span>{t('settings.badge')}</span>
        </div>
        <h1 style={styles.title}>{t('settings.title')}</h1>
        <p style={styles.subtitle}>{t('settings.subtitle')}</p>
      </header>

      <div style={styles.sections}>
        <UsernameSettings />
        <EmailSettings />
        <PasswordSettings />
        <LanguageSettings />
        <DeleteAccountSettings />
      </div>
    </div>
  );
}

const styles: { [key: string]: React.CSSProperties } = {
  page: { maxWidth: '760px' },
  header: { marginBottom: '36px' },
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
  subtitle: { color: palette.inkMuted, fontSize: '17px', margin: 0 },
  sections: { display: 'flex', flexDirection: 'column', gap: '24px' },
};
