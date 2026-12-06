import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { LogOut, Menu, X } from 'lucide-react';
import { Logo, Avatar } from './ui.jsx';
import { ThemeToggle } from '../lib/theme.jsx';
import { DashboardSwitcher } from './DashboardUi.jsx';
import '../styles/dashboards.css';

/**
 * Side menu + top bar shared by the Super Admin, Company Admin and Support Agent dashboards.
 * home: where the logo goes, workspace/pill: the box under the logo,
 * links: [{ to, label, icon, end }], user: { name, color, role }.
 */
export default function RoleLayout({ home, workspace, pill, pillClass = '', links, user }) {
  const location = useLocation();
  const [open, setOpen] = useState(false);
  useEffect(() => { setOpen(false); }, [location.pathname]);

  return (
    <div className="app-shell">
      <aside className={`sidebar${open ? ' open' : ''}`} aria-label="Dashboard navigation">
        <div className="sidebar-top">
          <Logo to={home} light />
          <button className="icon-btn sidebar-close" onClick={() => setOpen(false)} aria-label="Close menu"><X size={20} /></button>
        </div>
        <div className="workspace">
          <span className="workspace-name">{workspace}</span>
          <span className={`plan-pill ${pillClass}`}>{pill}</span>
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
          <Avatar name={user.name} color={user.color} />
          <div className="sidebar-user-text">
            <strong>{user.name}</strong>
            <span>{user.role}</span>
          </div>
          <ThemeToggle />
          <button type="button" className="icon-btn" aria-label="Log out" title="Log out"><LogOut size={18} /></button>
        </div>
      </aside>
      {open && <div className="sidebar-scrim" onClick={() => setOpen(false)} aria-hidden="true" />}

      <div className="app-main">
        <div className="app-topbar">
          <button className="icon-btn" onClick={() => setOpen(true)} aria-label="Open menu"><Menu size={22} /></button>
          <Logo to={home} />
          <ThemeToggle />
        </div>
        <DashboardSwitcher />
        <div className="app-content">
          <Outlet />
        </div>
      </div>
    </div>
  );
}
