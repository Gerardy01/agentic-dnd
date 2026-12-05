import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { ConfigProvider, App as AntApp } from 'antd';
import useApp from '@/hooks/global/useApp';

// Layout route guards
import ProtectedRoutes from '@/components/global/ProtectedRoutes';
import GlobalLogic from '@/components/global/GlobalLogic';
import MainCommonWrap from '@/components/global/MainCommonWrap';
import FocusWrap from '@/components/global/FocusWrap';

// Pages
import Register from '@/pages/Register';
import Login from '@/pages/Login';
import Verification from '@/pages/Verification';
import Dashboard from '@/pages/Dashboard';
import Campaigns from '@/pages/Campaigns';
import CreateCampaign from '@/pages/CreateCampaign';
import CampaignDetail from '@/pages/CampaignDetail';
import CreateCharacter from '@/pages/CreateCharacter';
import CampaignPlay from '@/pages/CampaignPlay';
import NotFound from '@/pages/NotFound';

export default function App() {
  const { antdTheme } = useApp();

  return (
    <ConfigProvider theme={antdTheme}>
      <AntApp>
        <Router>
          <Routes>
            {/* Public routes */}
            <Route path="/register" element={<Register />} />
            <Route path="/login" element={<Login />} />
            <Route path="/verification" element={<Verification />} />

            {/* Protected routes */}
            <Route element={<ProtectedRoutes />}>
              <Route element={<GlobalLogic />}>
                <Route element={<FocusWrap />}>
                  <Route path="/campaigns/:id/play" element={<CampaignPlay />} />
                </Route>
                <Route element={<MainCommonWrap />}>
                  <Route path="/" element={<Dashboard />} />
                  <Route path="/campaigns" element={<Campaigns />} />
                  <Route path="/campaigns/new" element={<CreateCampaign />} />
                  <Route path="/campaigns/:id" element={<CampaignDetail />} />
                  <Route path="/campaigns/:id/character/new" element={<CreateCharacter />} />
                  <Route path="/workshop" element={<Dashboard />} />
                  <Route path="/settings" element={<Dashboard />} />
                </Route>
              </Route>
            </Route>

            {/* 404 */}
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Router>
      </AntApp>
    </ConfigProvider>
  );
}
