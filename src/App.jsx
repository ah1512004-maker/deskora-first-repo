import { useEffect } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import {
  RequireAuth, RequireRole, RequireGroup, DashboardRedirect,
} from './lib/auth.jsx';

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
import AdminPlatformUsers from './pages/admin/PlatformUsers.jsx';
import PaymentsRevenue from './pages/admin/PaymentsRevenue.jsx';
import AdminPlatformSettings from './pages/admin/PlatformSettings.jsx';

import CompanyLayout, { COMPANY_LINKS } from './pages/company/CompanyLayout.jsx';
import CompanyDashboard from './pages/company/CompanyDashboard.jsx';
import AgentLayout, { AGENT_LINKS } from './pages/agent/AgentLayout.jsx';
import AgentOverview from './pages/agent/AgentDashboard.jsx';
import CustomerOverview from './pages/customer/CustomerDashboard.jsx';
import ComingSoon from './pages/shared/ComingSoon.jsx';

import HelpCenter from './pages/portal/HelpCenter.jsx';
import HelpArticle from './pages/portal/HelpArticle.jsx';

// Feature pages for the 4 roles (Super admin, Company admin, Support agent, Customer)
import RoleLayout from './components/RoleLayout.jsx';
import DemoRoles from './pages/DemoRoles.jsx';
import PlatformCompanies from './pages/platform/Companies.jsx';
import PlatformCompanyDetails from './pages/platform/CompanyDetails.jsx';
import PlatformPlans from './pages/platform/Plans.jsx';
import PlatformUsers from './pages/platform/PlatformUsers.jsx';
import PlatformPayments from './pages/platform/Payments.jsx';
import PlatformSettings from './pages/platform/PlatformSettings.jsx';
import CompanyAllTickets from './pages/company/AllTickets.jsx';
import CompanyTicketAssignment from './pages/company/TicketAssignment.jsx';
import CompanyTeam from './pages/company/TeamManagement.jsx';
import CompanyCustomers from './pages/company/CustomersManagement.jsx';
import CompanyCustomerTickets from './pages/company/CustomerTickets.jsx';
import CompanyRoles from './pages/company/RolesPermissions.jsx';
import CompanyAnalytics from './pages/company/Analytics.jsx';
import CompanySubscription from './pages/company/Subscription.jsx';
import CompanySettings from './pages/company/CompanySettings.jsx';
import AgentMyTickets from './pages/agent/MyTickets.jsx';
import AgentTicket from './pages/agent/AgentTicket.jsx';
import AgentPerformance from './pages/agent/Performance.jsx';
import CustomerMyTickets from './pages/customer/CustomerTickets.jsx';
import CustomerCreateTicket from './pages/customer/CreateTicket.jsx';
import CustomerTicket from './pages/customer/CustomerTicket.jsx';

const COMPANY_ADMIN = ['owner', 'admin'];

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return null;
}

/** Company workspace pages are for company admins and support agents. */
function Staff({ children }) {
  return <RequireGroup groups={['company-admin', 'agent']}>{children}</RequireGroup>;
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

          {/* Company workspace pages: company admins and agents */}
          <Route path="tickets" element={<Staff><Tickets /></Staff>} />
          <Route path="tickets/new" element={<Staff><NewTicket /></Staff>} />
          <Route path="tickets/:id" element={<Staff><TicketDetail /></Staff>} />
          <Route path="customers" element={<Staff><Customers /></Staff>} />
          <Route path="team" element={<Staff><Team /></Staff>} />
          <Route path="knowledge" element={<Staff><KnowledgeBase /></Staff>} />
          <Route path="knowledge/new" element={<Staff><ArticleEditor /></Staff>} />
          <Route path="knowledge/:id" element={<Staff><ArticleEditor /></Staff>} />
          <Route path="settings" element={<Staff><Settings /></Staff>} />
          <Route path="billing" element={<RequireRole roles={['owner', 'admin']}><Billing /></RequireRole>} />

          {/* Company admin feature pages */}
          <Route path="company/tickets" element={<RequireRole roles={COMPANY_ADMIN}><CompanyAllTickets /></RequireRole>} />
          <Route path="company/assignment" element={<RequireRole roles={COMPANY_ADMIN}><CompanyTicketAssignment /></RequireRole>} />
          <Route path="company/team" element={<RequireRole roles={COMPANY_ADMIN}><CompanyTeam /></RequireRole>} />
          <Route path="company/customers" element={<RequireRole roles={COMPANY_ADMIN}><CompanyCustomers /></RequireRole>} />
          <Route path="company/customers/:id" element={<RequireRole roles={COMPANY_ADMIN}><CompanyCustomerTickets /></RequireRole>} />
          <Route path="company/roles" element={<RequireRole roles={COMPANY_ADMIN}><CompanyRoles /></RequireRole>} />
          <Route path="company/analytics" element={<RequireRole roles={COMPANY_ADMIN}><CompanyAnalytics /></RequireRole>} />
          <Route path="company/subscription" element={<RequireRole roles={COMPANY_ADMIN}><CompanySubscription /></RequireRole>} />
          <Route path="company/settings" element={<RequireRole roles={COMPANY_ADMIN}><CompanySettings /></RequireRole>} />

          {/* Support agent feature pages (admins can open a ticket here too) */}
          <Route path="agent/tickets" element={<AgentMyTickets />} />
          <Route path="agent/tickets/:id" element={<AgentTicket />} />
          <Route path="agent/performance" element={<AgentPerformance />} />

          <Route path="*" element={<DashboardRedirect />} />
        </Route>

        {/* Super Admin dashboard (UI only for now, no login check yet) */}
        <Route path="/admin" element={<AdminLayout />}>
          <Route index element={<AdminDashboard />} />
          <Route path="companies" element={<CompaniesManagement />} />
          <Route path="plans" element={<SubscriptionPlans />} />
          <Route path="users" element={<AdminPlatformUsers />} />
          <Route path="payments" element={<PaymentsRevenue />} />
          <Route path="settings" element={<AdminPlatformSettings />} />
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
          <Route index element={<AgentOverview />} />
          {AGENT_LINKS.slice(1).map((l) => (
            <Route key={l.to} path={l.to.split('/').pop()} element={<ComingSoon title={l.title} back="/agent" />} />
          ))}
          <Route path="*" element={<Navigate to="/agent" replace />} />
        </Route>
        <Route path="/customer" element={<CustomerOverview />} />

        {/* Choose a demo role (Super admin, Company admin, Support agent, Customer) */}
        <Route path="/roles" element={<DemoRoles />} />

        {/* Super admin feature pages. The Overview page will be the index route. */}
        <Route path="/platform" element={<RoleLayout area="platform" />}>
          <Route index element={<Navigate to="/platform/companies" replace />} />
          <Route path="companies" element={<PlatformCompanies />} />
          <Route path="companies/:id" element={<PlatformCompanyDetails />} />
          <Route path="plans" element={<PlatformPlans />} />
          <Route path="users" element={<PlatformUsers />} />
          <Route path="payments" element={<PlatformPayments />} />
          <Route path="settings" element={<PlatformSettings />} />
          <Route path="*" element={<Navigate to="/platform" replace />} />
        </Route>

        {/* Customer feature pages. The Overview page will be the index route. */}
        <Route path="/portal" element={<RoleLayout area="customer" />}>
          <Route index element={<Navigate to="/portal/tickets" replace />} />
          <Route path="tickets" element={<CustomerMyTickets />} />
          <Route path="tickets/new" element={<CustomerCreateTicket />} />
          <Route path="tickets/:id" element={<CustomerTicket />} />
          <Route path="*" element={<Navigate to="/portal" replace />} />
        </Route>

        <Route path="/help/:slug" element={<HelpCenter />} />
        <Route path="/help/:slug/articles/:articleId" element={<HelpArticle />} />
      </Routes>
    </>
  );
}
