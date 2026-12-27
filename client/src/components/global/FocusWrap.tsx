import { Layout } from 'antd';
import { Outlet } from 'react-router-dom';

// components
import InitModal from '@/components/global/InitModal';

// constants
import { palette } from '@/constants/theme';

const { Content } = Layout;

/** App shell without the sidebar, for screens that want the player's whole attention */
export default function FocusWrap(): React.JSX.Element {
  return (
    <Layout style={styles.layout}>
      <Content style={styles.content} className="app-content">
        <div style={styles.contentInner}>
          <Outlet />
        </div>
      </Content>
      <InitModal />
    </Layout>
  );
}

const styles: { [key: string]: React.CSSProperties } = {
  layout: {
    minHeight: '100vh',
    background: palette.pageBg,
  },
  content: {
    padding: '40px 48px 56px',
    minHeight: '100vh',
  },
  contentInner: {
    maxWidth: '1240px',
    margin: '0 auto',
    width: '100%',
  },
};
