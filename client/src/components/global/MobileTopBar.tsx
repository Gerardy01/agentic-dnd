import { Avatar, Button, Dropdown, type MenuProps } from 'antd';
import { MoonOutlined, SunOutlined, UserOutlined } from '@ant-design/icons';
import { Link } from 'react-router-dom';

// hooks
import { useTranslation } from 'react-i18next';
import useThemeToggle from '@/hooks/global/useThemeToggle';

// components
import D20Icon from '@/components/global/D20Icon';

// constants
import { palette } from '@/constants/theme';

interface Props {
  username: string;
  userMenuItems: MenuProps['items'];
}

export default function MobileTopBar({ username, userMenuItems = [] }: Props): React.JSX.Element {
  const { isDark, toggleMode } = useThemeToggle();
  const { t } = useTranslation();

  const themeItem = {
    key: 'theme',
    icon: isDark ? <SunOutlined /> : <MoonOutlined />,
    label: t(isDark ? 'theme.lightMode' : 'theme.darkMode'),
    onClick: toggleMode,
  };
  const [profileItem, ...otherItems] = userMenuItems;

  return (
    <header className="mobile-top-bar" style={styles.bar}>
      <Link to="/" style={styles.brand}>
        <span style={styles.mark}>
          <D20Icon />
        </span>
        <span style={styles.name}>Agentic D&amp;D</span>
      </Link>
      <Dropdown menu={{ items: [profileItem, themeItem, ...otherItems] }} placement="bottomRight" trigger={['click']}>
        <Button type="text" shape="circle" size="large" aria-label={username}>
          <Avatar size={32} icon={<UserOutlined />} style={styles.avatar} />
        </Button>
      </Dropdown>
    </header>
  );
}

const styles: { [key: string]: React.CSSProperties } = {
  bar: {
    position: 'sticky',
    top: 0,
    zIndex: 100,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    background: palette.sidebar,
  },
  brand: { display: 'flex', alignItems: 'center', gap: '10px', textDecoration: 'none' },
  mark: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: '34px',
    height: '34px',
    borderRadius: '9px',
    background: palette.crimson,
    color: '#F4EBD3',
    fontSize: '18px',
  },
  name: { fontFamily: 'var(--font-display)', fontSize: '20px', fontWeight: 700, color: '#F4EBD3' },
  avatar: { backgroundColor: palette.crimson, color: '#F4EBD3' },
};
