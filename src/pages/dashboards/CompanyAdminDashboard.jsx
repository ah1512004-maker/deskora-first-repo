// TEAM: Company Admin dashboard. Temporary placeholder: replace this whole file.
// Route: /app/company-admin (roles 'owner' and 'admin'). See INTEGRATION_GUIDE.md.
// For now it reuses the existing workspace overview so the demo stays useful.
import DashboardPlaceholder from '../../components/DashboardPlaceholder.jsx';
import Dashboard from '../app/Dashboard.jsx';

export default function CompanyAdminDashboard() {
  return (
    <DashboardPlaceholder
      title="Company Admin"
      subtitle="Your workspace overview."
      file="src/pages/dashboards/CompanyAdminDashboard.jsx"
      ready={['getDashboard()', 'listTickets()', 'listTeam()', 'listRatings()', 'getBilling()']}
    >
      <Dashboard />
    </DashboardPlaceholder>
  );
}
