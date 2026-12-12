import { LayoutDashboard, Inbox, Clock, CircleCheck, BookOpen, User } from 'lucide-react';
import RoleLayout from '../../components/DashboardRoleLayout.jsx';
import { AGENT } from '../../data/roleMock.js';

// Side menu for the Support Agent dashboard (/agent):
// the employee who answers customers and solves their problems.
export const AGENT_LINKS = [
  { to: '/agent', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/agent/tickets', label: 'My tickets', icon: Inbox, title: 'My tickets' },
  { to: '/agent/pending', label: 'Pending', icon: Clock, title: 'Pending tickets' },
  { to: '/agent/resolved', label: 'Resolved', icon: CircleCheck, title: 'Resolved tickets' },
  { to: '/agent/knowledge', label: 'Knowledge base', icon: BookOpen, title: 'Knowledge base' },
  { to: '/agent/profile', label: 'My profile', icon: User, title: 'My profile' },
];

export default function AgentLayout() {
  return <RoleLayout home="/agent" workspace={AGENT.company} pill="Agent" links={AGENT_LINKS} user={AGENT} />;
}
