import { Button } from 'antd';
import { MoonOutlined, SunOutlined } from '@ant-design/icons';

// hooks
import { useTranslation } from 'react-i18next';
import useThemeToggle from '@/hooks/global/useThemeToggle';

// constants
import { palette } from '@/constants/theme';

interface Props {
  collapsed?: boolean;
}

export default function ThemeToggle({ collapsed = false }: Props): React.JSX.Element {

  const { isDark, toggleMode } = useThemeToggle();

  const { t } = useTranslation();

  const label = isDark ? t('theme.lightMode') : t('theme.darkMode');

  return (
    <Button
      type="text"
      icon={isDark ? <SunOutlined /> : <MoonOutlined />}
      onClick={toggleMode}
      style={{ ...styles.button, ...(collapsed ? styles.buttonCollapsed : {}) }}
      aria-label={label}
      title={label}
    >
      {!collapsed && label}
    </Button>
  );
}

const styles: { [key: string]: React.CSSProperties } = {
  button: {
    color: palette.sidebarText,
    height: '36px',
    width: '100%',
    justifyContent: 'flex-start',
    padding: '0 8px',
  },
  buttonCollapsed: {
    justifyContent: 'center',
    padding: 0,
  },
};
