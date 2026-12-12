import { useEffect } from 'react';
import { Routes, Route, Navigate, useLocation, useParams } from 'react-router-dom';
import {
  RequireAuth, RequireRole, RequireGroup, DashboardRedirect, useAuth,
} from './lib/auth.jsx';
import { roleGroup } from './data/roles.js';

import MarketingLayout from './components/MarketingLayout.jsx';
import AppLayout from './components/AppLayout.jsx';

import Home from './pages/marketing/Home.jsx';
import Pricing from './pages/marketing/Pricing.jsx';
import Login from './pages/marketing/Login.jsx';
import Signup from './pages/marketing/Signup.jsx';
import NotFound from './pages/marketing/NotFound.jsx';
import ForgotPassword from './pages/marketing/ForgotPassword.jsx';
import ResetPassword from './pages/marketing/ResetPassword.jsx';
import Register from './pages/marketing/Register.jsx';

// The four role dashboards. Each teammate replaces only their own file.
import SuperAdminDashboard from './pages/dashboards/SuperAdminDashboard.jsx';
import CompanyAdminDashboard from './pages/dashboards/CompanyAdminDashboard.jsx';
import AgentDashboard from './pages/dashboards/AgentDashboard.jsx';
import CustomerDashboard from './pages/dashboards/CustomerDashboard.jsx';

// Shared pages for every role.
import Profile from './pages/shared/Profile.jsx';
import Notifications from './pages/shared/Notifications.jsx';

import NewTicket from './pages/app/NewTicket.jsx';
import KnowledgeBase from './pages/app/KnowledgeBase.jsx';
import ArticleEditor from './pages/app/ArticleEditor.jsx';
import Settings from './pages/app/Settings.jsx';
import Billing from './pages/app/Billing.jsx';
// The staff ticket page (Anas): conversation, replies, internal notes, status and priority.
import AgentTicket from './pages/agent/AgentTicket.jsx';
// Demo role picker (Anas): logs in as one of the 4 demo accounts.
import DemoRoles from './pages/DemoRoles.jsx';

import HelpCenter from './pages/portal/HelpCenter.jsx';
import HelpArticle from './pages/portal/HelpArticle.jsx';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return null;
}

/** Company workspace pages are for company admins and support agents. */
function Staff({ children }) {
  return <RequireGroup groups={['company-admin', 'agent']}>{children}</RequireGroup>;
}

/** Old shared addresses now open the right page for the user's role. */
function ByGroup({ to }) {
  const { me } = useAuth();
  const { id } = useParams();
  const target = to[roleGroup(me.user.role)] ?? '/app';
  return <Navigate to={id ? `${target}/${id}` : target} replace />;
}

// Addresses used by the team branches before integration (/admin, /company, /agent,
// /customer, /platform, /portal). They now redirect to the same page under /app.
const LEGACY = {
  admin: ['/app/super-admin', {}],
  platform: ['/app/super-admin', {}],
  company: ['/app/company-admin', { tickets: 'tickets', agents: 'team', customers: 'customers', reports: 'analytics', settings: 'settings' }],
  agent: ['/app/agent', { tickets: 'tickets', pending: 'tickets', resolved: 'tickets', performance: 'performance' }],
  customer: ['/app/customer', {}],
  portal: ['/app/customer', {}],
};

function Legacy({ area }) {
  const rest = useParams()['*'] ?? '';
  const [base, renames] = LEGACY[area];
  const [first, ...more] = rest.split('/').filter(Boolean);
  const keepAll = Object.keys(renames).length === 0;
  const path = !first ? '' : keepAll ? [first, ...more].join('/') : renames[first] ? [renames[first], ...more].join('/') : '';
  return <Navigate to={path ? `${base}/${path}` : base} replace />;
}

export default function App() {
  return (
    <>
      <ScrollToTop />
      <Routes>
        <Route element={<MarketingLayout />}>
          {/* The login page is the entry point; the landing page lives at /home */}
          <Route path="/" element={<Login />} />
          <Route path="/home" element={<Home />} />
          <Route path="/pricing" element={<Pricing />} />
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<Signup />} />
          <Route path="/register" element={<Register />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route path="*" element={<NotFound />} />
        </Route>

        <Route path="/app" element={<RequireAuth><AppLayout /></RequireAuth>}>
          {/* /app sends each user to their own dashboard */}
          <Route index element={<DashboardRedirect />} />

          {/* Role dashboards (integration points for the team) */}
          <Route path="super-admin/*" element={<RequireGroup groups={['super-admin']}><SuperAdminDashboard /></RequireGroup>} />
          <Route path="company-admin/*" element={<RequireGroup groups={['company-admin']}><CompanyAdminDashboard /></RequireGroup>} />
          <Route path="agent/*" element={<RequireGroup groups={['agent']}><AgentDashboard /></RequireGroup>} />
          <Route path="customer/*" element={<RequireGroup groups={['customer']}><CustomerDashboard /></RequireGroup>} />

          {/* Shared by every role */}
          <Route path="profile" element={<Profile />} />
          <Route path="notifications" element={<Notifications />} />

          {/* Shared staff pages: company admins and agents */}
          <Route path="tickets" element={<Staff><ByGroup to={{ 'company-admin': '/app/company-admin/tickets', agent: '/app/agent/tickets' }} /></Staff>} />
          <Route path="tickets/new" element={<Staff><NewTicket /></Staff>} />
          <Route path="tickets/:id" element={<Staff><AgentTicket /></Staff>} />
          <Route path="knowledge" element={<Staff><KnowledgeBase /></Staff>} />
          <Route path="knowledge/new" element={<Staff><ArticleEditor /></Staff>} />
          <Route path="knowledge/:id" element={<Staff><ArticleEditor /></Staff>} />

          {/* Company admin only: help center settings, demo data, payment method */}
          <Route path="settings" element={<RequireGroup groups={['company-admin']}><Settings /></RequireGroup>} />
          <Route path="billing" element={<RequireRole roles={['owner', 'admin']}><Billing /></RequireRole>} />
          <Route path="customers" element={<Staff><ByGroup to={{ 'company-admin': '/app/company-admin/customers' }} /></Staff>} />
          <Route path="customers/:id" element={<Staff><ByGroup to={{ 'company-admin': '/app/company-admin/customers' }} /></Staff>} />
          <Route path="team" element={<Staff><ByGroup to={{ 'company-admin': '/app/company-admin/team' }} /></Staff>} />
          <Route path="*" element={<DashboardRedirect />} />
        </Route>

        {/* Pick one of the 4 demo accounts without typing a password (demo only) */}
        <Route path="/roles" element={<DemoRoles />} />

        {/* Old team-branch addresses */}
        {Object.keys(LEGACY).map((area) => <Route key={area} path={`/${area}/*`} element={<Legacy area={area} />} />)}

        <Route path="/help/:slug" element={<HelpCenter />} />
        <Route path="/help/:slug/articles/:articleId" element={<HelpArticle />} />
      </Routes>
    </>
  );
}
