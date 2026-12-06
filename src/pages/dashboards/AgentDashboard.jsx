// TEAM: Support Agent dashboard. Temporary placeholder: replace this whole file.
// Route: /app/agent (role 'agent'). See INTEGRATION_GUIDE.md.
// For now it reuses the existing workspace overview so the demo stays useful.
import DashboardPlaceholder from '../../components/DashboardPlaceholder.jsx';
import Dashboard from '../app/Dashboard.jsx';

export default function AgentDashboard() {
  return (
    <DashboardPlaceholder
      title="Support Agent"
      subtitle="Your queue and recent activity."
      file="src/pages/dashboards/AgentDashboard.jsx"
      ready={["listTickets({ assignee: 'me' })", 'getTicket(id)', 'replyToTicket(id, …)', 'updateTicket(id, …)']}
    >
      <Dashboard />
    </DashboardPlaceholder>
  );
}
