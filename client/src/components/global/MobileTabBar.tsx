import { Link } from 'react-router-dom';

// constants
import { palette } from '@/constants/theme';

// interfaces
import type { NavItem } from '@/hooks/global/useMainCommonWrap';

interface Props {
  items: NavItem[];
  selectedKey: string;
}

export default function MobileTabBar({ items, selectedKey }: Props): React.JSX.Element {
  return (
    <nav className="mobile-tab-bar" style={styles.bar}>
      {items.map((item) => {
        const isSelected = item.key === selectedKey;

        return (
          <Link
            key={item.key}
            to={item.path}
            aria-current={isSelected ? 'page' : undefined}
            style={{ ...styles.item, ...(isSelected ? styles.itemSelected : {}) }}
          >
            <span style={styles.icon}>{item.icon}</span>
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

const styles: { [key: string]: React.CSSProperties } = {
  bar: {
    position: 'fixed',
    insetInline: 0,
    bottom: 0,
    zIndex: 100,
    display: 'flex',
    background: palette.sidebar,
  },
  item: {
    flex: 1,
    minWidth: 0,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '2px',
    color: palette.sidebarText,
    fontSize: '12px',
    fontWeight: 500,
    lineHeight: 1.3,
    textDecoration: 'none',
    // Keeps its room when the item is not selected, so the icons do not move
    borderTop: '3px solid transparent',
  },
  itemSelected: { color: '#F4EBD3', borderTopColor: palette.bronze },
  icon: { fontSize: '20px', lineHeight: 1 },
};
