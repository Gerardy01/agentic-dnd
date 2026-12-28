import { Layout } from 'antd';
import { Outlet } from 'react-router-dom';
import useIsMobile from '@/hooks/global/useIsMobile';
import useMainCommonWrap from '@/hooks/global/useMainCommonWrap';
import DesktopSidebar from '@/components/global/DesktopSidebar';
import InitModal from '@/components/global/InitModal';
import MobileTabBar from '@/components/global/MobileTabBar';
import MobileTopBar from '@/components/global/MobileTopBar';
import { palette } from '@/constants/theme';

const { Content } = Layout;

export default function MainCommonWrap() {
  const {
    collapsed,
    setCollapsed,
    selectedKey,
    navItems,
    userMenuItems,
    username,
  } = useMainCommonWrap();
  const isMobile = useIsMobile();

  // The page keeps its place in the tree in both views, so turning a phone does not empty a half-filled form
  return (
    <Layout style={styles.layout} hasSider={!isMobile}>
      {!isMobile && (
        <DesktopSidebar
          collapsed={collapsed}
          setCollapsed={setCollapsed}
          selectedKey={selectedKey}
          navItems={navItems}
          userMenuItems={userMenuItems}
          username={username}
        />
      )}

      <Layout style={styles.innerLayout}>
        {isMobile && <MobileTopBar username={username} userMenuItems={userMenuItems} />}
        <Content style={styles.content} className="app-content">
          <div style={styles.contentInner}>
            <Outlet />
          </div>
        </Content>
        {isMobile && <MobileTabBar items={navItems} selectedKey={selectedKey} />}
      </Layout>
      <InitModal />
    </Layout>
  );
}

const styles: { [key: string]: React.CSSProperties } = {
  layout: {
    minHeight: '100vh',
    background: palette.pageBg,
  },
  innerLayout: {
    background: palette.pageBg,
    minWidth: 0,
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
