import { Select } from 'antd';
import { GlobalOutlined } from '@ant-design/icons';

// hooks
import { useTranslation } from 'react-i18next';

// components
import SettingsSection from '@/components/settings/SettingsSection';

// stores
import useLanguageStore from '@/stores/useLanguageStore';

// constants
import { LANGUAGES } from '@/i18n';

export default function LanguageSettings(): React.JSX.Element {
  const { t } = useTranslation();
  const language = useLanguageStore((state) => state.language);
  const setLanguage = useLanguageStore((state) => state.setLanguage);

  return (
    <SettingsSection
      icon={<GlobalOutlined />}
      title={t('settings.language.title')}
      description={t('settings.language.description')}
    >
      <Select
        size="large"
        style={styles.select}
        aria-label={t('settings.language.title')}
        options={[...LANGUAGES]}
        value={language}
        onChange={setLanguage}
      />
    </SettingsSection>
  );
}

const styles: { [key: string]: React.CSSProperties } = {
  select: { width: '100%', maxWidth: '280px' },
};
