// Company Admin area: /app/company-admin/* (roles 'owner' and 'admin').
// Overview: Hassan (pages/company/CompanyDashboard.jsx). Feature pages: Anas (pages/company/*).
// A ticket opens on the shared staff ticket page /app/tickets/:id.
import { Routes, Route, Navigate, useParams } from 'react-router-dom';
import CompanyDashboard from '../company/CompanyDashboard.jsx';
import CompanyAllTickets from '../company/AllTickets.jsx';
import CompanyTicketAssignment from '../company/TicketAssignment.jsx';
import CompanyTeam from '../company/TeamManagement.jsx';
import CompanyCustomers from '../company/CustomersManagement.jsx';
import CompanyCustomerTickets from '../company/CustomerTickets.jsx';
import CompanyRoles from '../company/RolesPermissions.jsx';
import CompanyAnalytics from '../company/Analytics.jsx';
import CompanySubscription from '../company/Subscription.jsx';
import CompanySettings from '../company/CompanySettings.jsx';
import CompanyQuality from '../company/QualitySupervisor.jsx'; // AI Quality Supervisor (Hassan)

export default function CompanyAdminDashboard() {
  return (
    <Routes>
      <Route index element={<CompanyDashboard />} />
      <Route path="tickets" element={<CompanyAllTickets />} />
      <Route path="tickets/:id" element={<TicketRedirect />} />
      <Route path="assignment" element={<CompanyTicketAssignment />} />
      <Route path="team" element={<CompanyTeam />} />
      <Route path="customers" element={<CompanyCustomers />} />
      <Route path="customers/:id" element={<CompanyCustomerTickets />} />
      <Route path="roles" element={<CompanyRoles />} />
      <Route path="analytics" element={<CompanyAnalytics />} />
      <Route path="quality" element={<CompanyQuality />} />
      <Route path="subscription" element={<CompanySubscription />} />
      <Route path="settings" element={<CompanySettings />} />
      <Route path="*" element={<Navigate to="/app/company-admin" replace />} />
    </Routes>
  );
}

function TicketRedirect() {
  const { id } = useParams();
  return <Navigate to={`/app/tickets/${id}`} replace />;
}
