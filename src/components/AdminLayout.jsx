import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  LayoutDashboard, Building2, Layers, Users, Wallet, Settings, LogOut, Menu, X,
} from 'lucide-react';
import { Logo, Avatar } from './ui.jsx';
import { ThemeToggle } from '../lib/theme.jsx';
import { ADMIN_USER } from '../data/adminMock.js';
import '../pages/admin/admin.css';

// Side menu and top bar for the Super Admin dashboard (/admin).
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
  const location = useLocation();
  const [open, setOpen] = useState(false);
  useEffect(() => { setOpen(false); }, [location.pathname]);

  return (
    <div className="app-shell">
      <aside className={`sidebar${open ? ' open' : ''}`} aria-label="Admin navigation">
        <div className="sidebar-top">
          <Logo to="/admin" light />
          <button className="icon-btn sidebar-close" onClick={() => setOpen(false)} aria-label="Close menu"><X size={20} /></button>
        </div>
        <div className="workspace">
          <span className="workspace-name">Platform</span>
          <span className="plan-pill admin-pill">Super admin</span>
        </div>
        <nav className="side-nav">
          {links.map(({ to, label, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end}>
              <Icon size={18} aria-hidden="true" />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-user" style={{ marginTop: 'auto' }}>
          <Avatar name={ADMIN_USER.name} color={ADMIN_USER.color} />
          <div className="sidebar-user-text">
            <strong>{ADMIN_USER.name}</strong>
            <span>Super admin</span>
          </div>
          <ThemeToggle />
          <button type="button" className="icon-btn" aria-label="Log out" title="Log out"><LogOut size={18} /></button>
        </div>
      </aside>
      {open && <div className="sidebar-scrim" onClick={() => setOpen(false)} aria-hidden="true" />}

      <div className="app-main">
        <div className="app-topbar">
          <button className="icon-btn" onClick={() => setOpen(true)} aria-label="Open menu"><Menu size={22} /></button>
          <Logo to="/admin" />
          <ThemeToggle />
        </div>
        <div className="app-content">
          <Outlet />
        </div>
      </div>
    </div>
  );
}
