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

          <Route path="*" element={<Navigate to="/app" replace />} />
        </Route>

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
