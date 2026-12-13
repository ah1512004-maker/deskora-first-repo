// Support Agent area: /app/agent/* (role 'agent').
// Overview: Hassan (pages/agent/AgentDashboard.jsx). Feature pages: Anas (pages/agent/*).
// A ticket opens on the shared staff ticket page /app/tickets/:id.
import { Routes, Route, Navigate, useParams } from 'react-router-dom';
import AgentOverview from '../agent/AgentDashboard.jsx';
import AgentMyTickets from '../agent/MyTickets.jsx';
import AgentPerformance from '../agent/Performance.jsx';
import AgentMyQuality from '../agent/MyQuality.jsx'; // AI Quality Supervisor (Hassan)

function TicketRedirect() {
  const { id } = useParams();
  return <Navigate to={`/app/tickets/${id}`} replace />;
}

export default function AgentDashboard() {
  return (
    <Routes>
      <Route index element={<AgentOverview />} />
      <Route path="tickets" element={<AgentMyTickets />} />
      <Route path="tickets/:id" element={<TicketRedirect />} />
      <Route path="performance" element={<AgentPerformance />} />
      <Route path="quality" element={<AgentMyQuality />} />
      <Route path="*" element={<Navigate to="/app/agent" replace />} />
    </Routes>
  );
}
