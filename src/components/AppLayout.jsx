import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  LayoutDashboard, BookOpen, Settings, LogOut, Menu, X, ExternalLink, Lock, Bell, CircleUser, Globe,
} from 'lucide-react';
import { Logo, Avatar, Dropdown } from './ui.jsx';
import NotificationBell from './NotificationBell.jsx';
import { roleGroup, dashboardPath, ROLE_GROUPS } from '../data/roles.js';
import { useAuth, useLogout } from '../lib/auth.jsx';
import { ThemeToggle } from '../lib/theme.jsx';
import { getPlan, planAllows } from '../data/plans.js';
import { ROLE_LABELS, formatDate } from '../lib/format.js';
import { SUPER_ADMIN_LINKS, COMPANY_ADMIN_LINKS, AGENT_LINKS, CUSTOMER_LINKS } from './roleNav.js';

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

/**
 * Side menu for each role group: the overview dashboard (Hassan), the feature
 * pages (Anas, links in roleNav.js) and the shared pages (Ahmed).
 * `end: true` means the link is only active on that exact address.
 */
function navFor(group, user, company) {
  const kbLocked = company ? !planAllows(company.plan, 'knowledgeBase') : false;
  const knowledge = { to: '/app/knowledge', label: 'Knowledge base', icon: BookOpen, locked: kbLocked };
  const common = [
    { to: '/app/notifications', label: 'Notifications', icon: Bell },
    { to: '/app/profile', label: 'My profile', icon: CircleUser },
  ];
  const companyLinks = [...COMPANY_ADMIN_LINKS];
  companyLinks.splice(4, 0, knowledge);
  const nav = {
    'super-admin': [{ to: '/app/super-admin', label: 'Overview', icon: LayoutDashboard, end: true }, ...SUPER_ADMIN_LINKS, ...common],
    'company-admin': [
      { to: '/app/company-admin', label: 'Dashboard', icon: LayoutDashboard, end: true },
      ...companyLinks,
      { to: '/app/settings', label: 'Help center', icon: Globe },
      ...common,
    ],
    agent: [{ to: '/app/agent', label: 'Dashboard', icon: LayoutDashboard, end: true }, ...AGENT_LINKS, knowledge, ...common],
    customer: [{ to: '/app/customer', label: 'Dashboard', icon: LayoutDashboard, end: true }, ...CUSTOMER_LINKS, ...common],
  };
  return nav[group].filter(Boolean);
}

export default function AppLayout() {
  const { me } = useAuth();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  useEffect(() => { setOpen(false); }, [location.pathname]);

  if (!me) return null;
  const { user, company } = me;
  const group = roleGroup(user.role);
  const links = navFor(group, user, company);
  const home = dashboardPath(user.role);

  const onLogout = useLogout();

  return (
    <div className="app-shell">
      <aside className={`sidebar${open ? ' open' : ''}`} aria-label="App navigation">
        <div className="sidebar-top">
          <Logo to={home} light />
          <button className="icon-btn sidebar-close" onClick={() => setOpen(false)} aria-label="Close menu"><X size={20} /></button>
        </div>
        <div className="workspace">
          <span className="workspace-name">{company?.name ?? 'Deskora Platform'}</span>
          <span className="plan-pill">{group === 'super-admin' ? 'Admin' : group === 'customer' ? 'Customer' : getPlan(company.plan).name}</span>
        </div>
        <nav className="side-nav">
          {links.map(({ to, label, icon: Icon, end, locked }) => (
            <NavLink key={to} to={to} end={end}>
              <Icon size={18} aria-hidden="true" />
              <span>{label}</span>
              {locked && <Lock size={14} className="nav-lock" aria-label="Upgrade needed" />}
            </NavLink>
          ))}
        </nav>
        {company && (
          <a className="side-help" href={`#/help/${company.slug}`} target="_blank" rel="noreferrer">
            <ExternalLink size={16} aria-hidden="true" /> {group === 'customer' ? 'Help center' : 'Your help center'}
          </a>
        )}
        <div className="sidebar-user">
          <Avatar name={user.name} color={user.color} />
          <div className="sidebar-user-text">
            <strong>{user.name}</strong>
            <span>{ROLE_LABELS[user.role]}</span>
          </div>
          <button className="icon-btn" onClick={onLogout} aria-label="Log out" title="Log out"><LogOut size={18} /></button>
        </div>
      </aside>
      {open && <div className="sidebar-scrim" onClick={() => setOpen(false)} aria-hidden="true" />}

      <div className="app-main">
        <header className="app-topbar">
          <button className="icon-btn topbar-menu" onClick={() => setOpen(true)} aria-label="Open menu"><Menu size={22} /></button>
          <span className="topbar-logo"><Logo to={home} /></span>
          <span className="topbar-role">{ROLE_GROUPS[group].label}</span>
          <div className="topbar-tools">
            <ThemeToggle />
            <NotificationBell />
            <Dropdown
              label="Account menu"
              trigger={<Avatar name={user.name} color={user.color} size={34} />}
            >
              <div className="menu-head">
                <strong>{user.name}</strong>
                <span>{user.email}</span>
              </div>
              <Link to="/app/profile" className="menu-item"><CircleUser size={16} aria-hidden="true" /> My profile</Link>
              <Link to="/app/notifications" className="menu-item"><Bell size={16} aria-hidden="true" /> Notifications</Link>
              {group === 'company-admin' && <Link to="/app/settings" className="menu-item"><Settings size={16} aria-hidden="true" /> Workspace settings</Link>}
              <button type="button" className="menu-item danger" onClick={onLogout}><LogOut size={16} aria-hidden="true" /> Log out</button>
            </Dropdown>
          </div>
        </header>
        {company && (group === 'company-admin' || group === 'agent') && <SubscriptionBanner company={company} role={user.role} />}
        <div className="app-content">
          <Outlet />
        </div>
      </div>
    </div>
  );
}
