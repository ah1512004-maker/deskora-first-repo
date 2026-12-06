import { LayoutDashboard, Inbox, UserCog, Users, ChartColumn, Settings } from 'lucide-react';
import RoleLayout from '../../components/DashboardRoleLayout.jsx';
import { COMPANY, COMPANY_ADMIN } from '../../data/roleMock.js';

// Side menu for the Company Admin dashboard (/company):
// the owner of a company that subscribes to Deskora and uses it for customer support.
export const COMPANY_LINKS = [
  { to: '/company', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/company/tickets', label: 'Tickets', icon: Inbox, title: 'All tickets' },
  { to: '/company/agents', label: 'Support agents', icon: UserCog, title: 'Support agents' },
  { to: '/company/customers', label: 'Customers', icon: Users, title: 'Customers' },
  { to: '/company/reports', label: 'Reports', icon: ChartColumn, title: 'Reports' },
  { to: '/company/settings', label: 'Company settings', icon: Settings, title: 'Company settings' },
];

export default function CompanyLayout() {
  return <RoleLayout home="/company" workspace={COMPANY.name} pill={COMPANY.plan} links={COMPANY_LINKS} user={COMPANY_ADMIN} />;
}
