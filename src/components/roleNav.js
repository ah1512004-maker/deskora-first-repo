// Side menu links for the feature pages of each role.
// The dashboards / Overview pages are built separately: their side menus can
// import these lists, so every feature page opens from the right dashboard.

import {
  Building2, Package, UsersRound, Receipt, Settings, Inbox, Shuffle, UserCog, Users, ShieldCheck,
  ChartColumn, CreditCard, Ticket, Gauge, CirclePlus, Sparkles,
} from 'lucide-react';

export const SUPER_ADMIN_LINKS = [
  { to: '/app/super-admin/companies', label: 'Companies', icon: Building2 },
  { to: '/app/super-admin/plans', label: 'Subscription plans', icon: Package },
  { to: '/app/super-admin/users', label: 'Platform users', icon: UsersRound },
  { to: '/app/super-admin/payments', label: 'Payments & revenue', icon: Receipt },
  { to: '/app/super-admin/quality', label: 'Quality overview', icon: Sparkles },
  { to: '/app/super-admin/settings', label: 'Platform settings', icon: Settings },
];

export const COMPANY_ADMIN_LINKS = [
  { to: '/app/company-admin/tickets', label: 'All tickets', icon: Inbox },
  { to: '/app/company-admin/assignment', label: 'Ticket assignment', icon: Shuffle },
  { to: '/app/company-admin/team', label: 'Team management', icon: UserCog },
  { to: '/app/company-admin/customers', label: 'Customers', icon: Users },
  { to: '/app/company-admin/roles', label: 'Roles & permissions', icon: ShieldCheck },
  { to: '/app/company-admin/analytics', label: 'Analytics & reports', icon: ChartColumn },
  { to: '/app/company-admin/quality', label: 'Quality Supervisor', icon: Sparkles },
  { to: '/app/company-admin/subscription', label: 'Subscription & billing', icon: CreditCard },
  { to: '/app/company-admin/settings', label: 'Company settings', icon: Settings },
];

export const AGENT_LINKS = [
  { to: '/app/agent/tickets', label: 'My assigned tickets', icon: Ticket },
  { to: '/app/agent/performance', label: 'My performance', icon: Gauge },
  { to: '/app/agent/quality', label: 'My quality', icon: Sparkles },
];

export const CUSTOMER_LINKS = [
  { to: '/app/customer/tickets', label: 'My tickets', icon: Ticket },
  { to: '/app/customer/tickets/new', label: 'Create ticket', icon: CirclePlus, end: true },
];

/** Extra links for the /app side menu, by company role. */
export function appRoleLinks(role) {
  if (role === 'owner' || role === 'admin') return { heading: 'Company admin', links: COMPANY_ADMIN_LINKS };
  if (role === 'agent') return { heading: 'Support agent', links: AGENT_LINKS };
  return null;
}
