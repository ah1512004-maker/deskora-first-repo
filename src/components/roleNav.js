// Side menu links for the feature pages of each role.
// The dashboards / Overview pages are built separately: their side menus can
// import these lists, so every feature page opens from the right dashboard.

import {
  Building2, Package, UsersRound, Receipt, Settings, Inbox, Shuffle, UserCog, Users, ShieldCheck,
  ChartColumn, CreditCard, Ticket, Gauge, CirclePlus,
} from 'lucide-react';

export const SUPER_ADMIN_LINKS = [
  { to: '/platform/companies', label: 'Companies', icon: Building2 },
  { to: '/platform/plans', label: 'Subscription plans', icon: Package },
  { to: '/platform/users', label: 'Platform users', icon: UsersRound },
  { to: '/platform/payments', label: 'Payments & revenue', icon: Receipt },
  { to: '/platform/settings', label: 'Platform settings', icon: Settings },
];

export const COMPANY_ADMIN_LINKS = [
  { to: '/app/company/tickets', label: 'All tickets', icon: Inbox },
  { to: '/app/company/assignment', label: 'Ticket assignment', icon: Shuffle },
  { to: '/app/company/team', label: 'Team management', icon: UserCog },
  { to: '/app/company/customers', label: 'Customers', icon: Users },
  { to: '/app/company/roles', label: 'Roles & permissions', icon: ShieldCheck },
  { to: '/app/company/analytics', label: 'Analytics & reports', icon: ChartColumn },
  { to: '/app/company/subscription', label: 'Subscription & billing', icon: CreditCard },
  { to: '/app/company/settings', label: 'Company settings', icon: Settings },
];

export const AGENT_LINKS = [
  { to: '/app/agent/tickets', label: 'My assigned tickets', icon: Ticket },
  { to: '/app/agent/performance', label: 'My performance', icon: Gauge },
];

export const CUSTOMER_LINKS = [
  { to: '/portal/tickets', label: 'My tickets', icon: Ticket },
  { to: '/portal/tickets/new', label: 'Create ticket', icon: CirclePlus, end: true },
];

/** Extra links for the /app side menu, by company role. */
export function appRoleLinks(role) {
  if (role === 'owner' || role === 'admin') return { heading: 'Company admin', links: COMPANY_ADMIN_LINKS };
  if (role === 'agent') return { heading: 'Support agent', links: AGENT_LINKS };
  return null;
}
