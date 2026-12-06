import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard, Inbox, Users, UserCog, BookOpen, Settings, CreditCard, LogOut, Menu, X, ExternalLink, Lock,
} from 'lucide-react';
import { Logo, Avatar } from './ui.jsx';
import { useAuth } from '../lib/auth.jsx';
import { logout } from '../data/api.js';
import { ThemeToggle } from '../lib/theme.jsx';
import { getPlan, planAllows } from '../data/plans.js';
import { ROLE_LABELS, formatDate } from '../lib/format.js';
import { appRoleLinks } from './roleNav.js';

function SubscriptionBanner({ company, role }) {
  const isOwner = role === 'owner';
  const daysLeft = Math.ceil((new Date(company.trialEndsAt) - Date.now()) / 86_400_000);
  const action = isOwner && <Link to="/app/billing">Go to billing</Link>;

  if (company.status === 'canceled') {
    return (
      <div className="banner banner-warn">
        Your subscription is canceled and ends on {formatDate(company.currentPeriodEnd)}. {action}
      </div>
    );
  }
  if (company.status === 'trialing') {
    if (daysLeft <= 0) {
      return <div className="banner banner-warn">Your free trial has ended. Subscribe to keep using Deskora. {action}</div>;
    }
    return (
      <div className="banner">
        {daysLeft} {daysLeft === 1 ? 'day' : 'days'} left in your free trial of {getPlan(company.plan).name}. {action}
      </div>
    );
  }
  return null;
}

export default function AppLayout() {
  const { me } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  useEffect(() => { setOpen(false); }, [location.pathname]);

  if (!me) return null;
  const { user, company } = me;
  const canManage = user.role === 'owner' || user.role === 'admin';
  const kbLocked = !planAllows(company.plan, 'knowledgeBase');

  const links = [
    { to: '/app', label: 'Dashboard', icon: LayoutDashboard, end: true },
    { to: '/app/tickets', label: 'Tickets', icon: Inbox },
    { to: '/app/customers', label: 'Customers', icon: Users },
    { to: '/app/knowledge', label: 'Knowledge base', icon: BookOpen, locked: kbLocked },
    { to: '/app/team', label: 'Team', icon: UserCog },
    { to: '/app/settings', label: 'Settings', icon: Settings },
    canManage && { to: '/app/billing', label: 'Billing', icon: CreditCard },
  ].filter(Boolean);
  const roleNav = appRoleLinks(user.role);

  const onLogout = async () => {
    await logout();
    navigate('/');
  };

  return (
    <div className="app-shell">
      <aside className={`sidebar${open ? ' open' : ''}`} aria-label="App navigation">
        <div className="sidebar-top">
          <Logo to="/app" light />
          <button className="icon-btn sidebar-close" onClick={() => setOpen(false)} aria-label="Close menu"><X size={20} /></button>
        </div>
        <div className="workspace">
          <span className="workspace-name">{company.name}</span>
          <span className="plan-pill">{getPlan(company.plan).name}</span>
        </div>
        <nav className="side-nav">
          {links.map(({ to, label, icon: Icon, end, locked }) => (
            <NavLink key={to} to={to} end={end}>
              <Icon size={18} aria-hidden="true" />
              <span>{label}</span>
              {locked && <Lock size={14} className="nav-lock" aria-label="Upgrade needed" />}
            </NavLink>
          ))}
          {roleNav && (
            <>
              <p className="rx-nav-heading">{roleNav.heading}</p>
              {roleNav.links.map(({ to, label, icon: Icon, end }) => (
                <NavLink key={to} to={to} end={end}>
                  <Icon size={18} aria-hidden="true" />
                  <span>{label}</span>
                </NavLink>
              ))}
            </>
          )}
        </nav>
        <a className="side-help" href={`#/help/${company.slug}`} target="_blank" rel="noreferrer">
          <ExternalLink size={16} aria-hidden="true" /> Your help center
        </a>
        <div className="sidebar-user">
          <Avatar name={user.name} color={user.color} />
          <div className="sidebar-user-text">
            <strong>{user.name}</strong>
            <span>{ROLE_LABELS[user.role]}</span>
          </div>
          <ThemeToggle />
          <button className="icon-btn" onClick={onLogout} aria-label="Log out" title="Log out"><LogOut size={18} /></button>
        </div>
      </aside>
      {open && <div className="sidebar-scrim" onClick={() => setOpen(false)} aria-hidden="true" />}

      <div className="app-main">
        <div className="app-topbar">
          <button className="icon-btn" onClick={() => setOpen(true)} aria-label="Open menu"><Menu size={22} /></button>
          <Logo to="/app" />
          <ThemeToggle />
        </div>
        <SubscriptionBanner company={company} role={user.role} />
        <div className="app-content">
          <Outlet />
        </div>
      </div>
    </div>
  );
}
