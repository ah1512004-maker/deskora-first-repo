// Side menu and top bar for the Super admin area (/platform) and the Customer area (/portal).
// It looks like AppLayout. The Overview / dashboard page of each area is built by a
// teammate. Until it is merged, the area opens on its first feature page.

import { useEffect, useState } from 'react';
import { Link, NavLink, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { LogOut, Menu, X, Repeat } from 'lucide-react';
import { Logo, Avatar, Loading } from './ui.jsx';
import { ThemeToggle } from '../lib/theme.jsx';
import { useQuery } from '../lib/hooks.js';
import { logout } from '../data/api.js';
import { getPlatformMe, STAFF_ROLES } from '../data/platformApi.js';
import { getCustomerMe } from '../data/customerApi.js';
import { SUPER_ADMIN_LINKS, CUSTOMER_LINKS } from './roleNav.js';
import './roleUi.jsx';

const AREAS = {
  platform: {
    load: getPlatformMe,
    links: SUPER_ADMIN_LINKS,
    home: '/platform',
    person: (me) => ({ name: me.name, color: me.color, sub: STAFF_ROLES[me.role] }),
    workspace: () => ['Deskora platform', 'Super admin'],
  },
  customer: {
    load: getCustomerMe,
    links: CUSTOMER_LINKS,
    home: '/portal',
    person: (me) => ({ name: me.customer.name, color: '#5a6b7d', sub: me.customer.email }),
    workspace: (me) => [me.company.name, 'Customer'],
  },
};

export default function RoleLayout({ area }) {
  const config = AREAS[area];
  const navigate = useNavigate();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const { data: me, loading } = useQuery(config.load, [area]);
  useEffect(() => { setOpen(false); }, [location.pathname]);

  if (loading) return <Loading />;
  if (!me) return <Navigate to="/roles" replace />;

  const person = config.person(me);
  const [workspaceName, pill] = config.workspace(me);
  const onLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div className="app-shell">
      <aside className={`sidebar${open ? ' open' : ''}`} aria-label={`${pill} navigation`}>
        <div className="sidebar-top">
          <Logo to={config.home} light />
          <button className="icon-btn sidebar-close" onClick={() => setOpen(false)} aria-label="Close menu"><X size={20} /></button>
        </div>
        <div className="workspace">
          <span className="workspace-name">{workspaceName}</span>
          <span className="plan-pill">{pill}</span>
        </div>
        <nav className="side-nav">
          {config.links.map(({ to, label, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end}>
              <Icon size={18} aria-hidden="true" />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>
        <Link className="side-help" to="/roles">
          <Repeat size={16} aria-hidden="true" /> Switch demo role
        </Link>
        <div className="sidebar-user">
          <Avatar name={person.name} color={person.color} />
          <div className="sidebar-user-text">
            <strong>{person.name}</strong>
            <span>{person.sub}</span>
          </div>
          <ThemeToggle />
          <button className="icon-btn" onClick={onLogout} aria-label="Log out" title="Log out"><LogOut size={18} /></button>
        </div>
      </aside>
      {open && <div className="sidebar-scrim" onClick={() => setOpen(false)} aria-hidden="true" />}

      <div className="app-main">
        <div className="app-topbar">
          <button className="icon-btn" onClick={() => setOpen(true)} aria-label="Open menu"><Menu size={22} /></button>
          <Logo to={config.home} />
          <ThemeToggle />
        </div>
        <div className="app-content">
          <Outlet context={me} />
        </div>
      </div>
    </div>
  );
}
