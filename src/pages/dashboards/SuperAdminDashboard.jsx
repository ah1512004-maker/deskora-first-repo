// TEAM: Super Admin dashboard. Temporary placeholder: replace this whole file.
// Route: /app/super-admin (only users with role 'super_admin'). See INTEGRATION_GUIDE.md.
import DashboardPlaceholder from '../../components/DashboardPlaceholder.jsx';
import { useDocumentTitle } from '../../lib/hooks.js';

export default function SuperAdminDashboard() {
  useDocumentTitle('Platform');
  return (
    <DashboardPlaceholder
      title="Super Admin"
      subtitle="Manage every company on the Deskora platform."
      file="src/pages/dashboards/SuperAdminDashboard.jsx"
      ready={['listPlatformCompanies()', 'listNotifications()', 'emitNotification({ type: "platform", … })']}
    />
  );
}
