// TEAM: Customer dashboard. Temporary placeholder: replace this whole file.
// Route: /app/customer (role 'customer'). See INTEGRATION_GUIDE.md.
import DashboardPlaceholder from '../../components/DashboardPlaceholder.jsx';
import { useDocumentTitle } from '../../lib/hooks.js';

export default function CustomerDashboard() {
  useDocumentTitle('My requests');
  return (
    <DashboardPlaceholder
      title="My requests"
      subtitle="Follow your support requests."
      file="src/pages/dashboards/CustomerDashboard.jsx"
      ready={['listMyTickets()', 'rateTicket(ticketId, score, comment)', 'submitHelpRequest(slug, …)', 'replyToHelpRequest(slug, number, email, body)']}
    />
  );
}
