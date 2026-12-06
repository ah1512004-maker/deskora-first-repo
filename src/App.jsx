import { useEffect } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { RequireAuth, RequireRole } from './lib/auth.jsx';

import MarketingLayout from './components/MarketingLayout.jsx';
import AppLayout from './components/AppLayout.jsx';

import Home from './pages/marketing/Home.jsx';
import Pricing from './pages/marketing/Pricing.jsx';
import Login from './pages/marketing/Login.jsx';
import Signup from './pages/marketing/Signup.jsx';
import NotFound from './pages/marketing/NotFound.jsx';

import Dashboard from './pages/app/Dashboard.jsx';
import Tickets from './pages/app/Tickets.jsx';
import TicketDetail from './pages/app/TicketDetail.jsx';
import NewTicket from './pages/app/NewTicket.jsx';
import Customers from './pages/app/Customers.jsx';
import Team from './pages/app/Team.jsx';
import KnowledgeBase from './pages/app/KnowledgeBase.jsx';
import ArticleEditor from './pages/app/ArticleEditor.jsx';
import Settings from './pages/app/Settings.jsx';
import Billing from './pages/app/Billing.jsx';

import AdminLayout from './components/AdminLayout.jsx';
import AdminDashboard from './pages/admin/AdminDashboard.jsx';
import CompaniesManagement from './pages/admin/CompaniesManagement.jsx';
import SubscriptionPlans from './pages/admin/SubscriptionPlans.jsx';
import PlatformUsers from './pages/admin/PlatformUsers.jsx';
import PaymentsRevenue from './pages/admin/PaymentsRevenue.jsx';
import PlatformSettings from './pages/admin/PlatformSettings.jsx';

import CompanyLayout, { COMPANY_LINKS } from './pages/company/CompanyLayout.jsx';
import CompanyDashboard from './pages/company/CompanyDashboard.jsx';
import AgentLayout, { AGENT_LINKS } from './pages/agent/AgentLayout.jsx';
import AgentDashboard from './pages/agent/AgentDashboard.jsx';
import CustomerDashboard from './pages/customer/CustomerDashboard.jsx';
import ComingSoon from './pages/shared/ComingSoon.jsx';

import HelpCenter from './pages/portal/HelpCenter.jsx';
import HelpArticle from './pages/portal/HelpArticle.jsx';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return null;
}

export default function App() {
  return (
    <>
      <ScrollToTop />
      <Routes>
        <Route element={<MarketingLayout />}>
          <Route path="/" element={<Home />} />
          <Route path="/pricing" element={<Pricing />} />
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<Signup />} />
          <Route path="*" element={<NotFound />} />
        </Route>

        <Route path="/app" element={<RequireAuth><AppLayout /></RequireAuth>}>
          <Route index element={<Dashboard />} />
          <Route path="tickets" element={<Tickets />} />
          <Route path="tickets/new" element={<NewTicket />} />
          <Route path="tickets/:id" element={<TicketDetail />} />
          <Route path="customers" element={<Customers />} />
          <Route path="team" element={<Team />} />
          <Route path="knowledge" element={<KnowledgeBase />} />
          <Route path="knowledge/new" element={<ArticleEditor />} />
          <Route path="knowledge/:id" element={<ArticleEditor />} />
          <Route path="settings" element={<Settings />} />
          <Route path="billing" element={<RequireRole roles={['owner', 'admin']}><Billing /></RequireRole>} />
          <Route path="*" element={<Navigate to="/app" replace />} />
        </Route>

        {/* Super Admin dashboard (UI only for now, no login check yet) */}
        <Route path="/admin" element={<AdminLayout />}>
          <Route index element={<AdminDashboard />} />
          <Route path="companies" element={<CompaniesManagement />} />
          <Route path="plans" element={<SubscriptionPlans />} />
          <Route path="users" element={<PlatformUsers />} />
          <Route path="payments" element={<PaymentsRevenue />} />
          <Route path="settings" element={<PlatformSettings />} />
          <Route path="*" element={<Navigate to="/admin" replace />} />
        </Route>

        {/* Company Admin, Support Agent and Customer dashboards (UI only, overview pages built so far) */}
        <Route path="/company" element={<CompanyLayout />}>
          <Route index element={<CompanyDashboard />} />
          {COMPANY_LINKS.slice(1).map((l) => (
            <Route key={l.to} path={l.to.split('/').pop()} element={<ComingSoon title={l.title} back="/company" />} />
          ))}
          <Route path="*" element={<Navigate to="/company" replace />} />
        </Route>
        <Route path="/agent" element={<AgentLayout />}>
          <Route index element={<AgentDashboard />} />
          {AGENT_LINKS.slice(1).map((l) => (
            <Route key={l.to} path={l.to.split('/').pop()} element={<ComingSoon title={l.title} back="/agent" />} />
          ))}
          <Route path="*" element={<Navigate to="/agent" replace />} />
        </Route>
        <Route path="/customer" element={<CustomerDashboard />} />

        <Route path="/help/:slug" element={<HelpCenter />} />
        <Route path="/help/:slug/articles/:articleId" element={<HelpArticle />} />
      </Routes>
    </>
  );
}
