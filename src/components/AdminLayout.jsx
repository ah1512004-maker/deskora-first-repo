import { LayoutDashboard, Building2, Layers, Users, Wallet, Settings } from 'lucide-react';
import RoleLayout from './DashboardRoleLayout.jsx';
import { ADMIN_USER } from '../data/adminMock.js';

// Side menu for the Super Admin dashboard (/admin).
// The Super Admin manages the whole Deskora platform, not one company.
const links = [
  { to: '/admin', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/admin/companies', label: 'Companies', icon: Building2 },
  { to: '/admin/plans', label: 'Subscription plans', icon: Layers },
  { to: '/admin/users', label: 'Platform users', icon: Users },
  { to: '/admin/payments', label: 'Payments & revenue', icon: Wallet },
  { to: '/admin/settings', label: 'Platform settings', icon: Settings },
];

export default function AdminLayout() {
  return (
    <RoleLayout
      home="/admin"
      workspace="Platform"
      pill="Super admin"
      pillClass="admin-pill"
      links={links}
      user={{ ...ADMIN_USER, role: 'Super admin' }}
    />
  );
}
