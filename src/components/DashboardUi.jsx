import { Link, NavLink } from 'react-router-dom';
import '../styles/dashboards.css';
import { formatMoney } from '../data/plans.js';

// Small pieces shared by the four role dashboards
// (Super Admin, Company Admin, Support Agent, Customer).

const STATUS_TONE = {
  active: 'good', paid: 'good',
  trial: 'info', trialing: 'info', invited: 'info',
  past_due: 'warn', overdue: 'warn', refunded: 'neutral', disabled: 'neutral',
  canceled: 'neutral', suspended: 'critical', failed: 'critical',
};

const STATUS_TEXT = {
  active: 'Active', paid: 'Paid', trial: 'Trial', trialing: 'Trial', invited: 'Invited', past_due: 'Past due', overdue: 'Overdue',
  refunded: 'Refunded', canceled: 'Canceled', suspended: 'Suspended', failed: 'Failed', disabled: 'Deactivated',
};

export function StatusPill({ status }) {
  return <span className={`tone-badge tone-${STATUS_TONE[status] ?? 'neutral'}`}>{STATUS_TEXT[status] ?? status}</span>;
}

/** A number card: icon, label, big value and an optional small line under it. */
export function AdminStat({ icon: Icon, label, value, change, tone, to }) {
  const body = (
    <>
      <span className={`stat-icon${tone ? ` tone-${tone}` : ''}`}><Icon size={18} aria-hidden="true" /></span>
      <span className="stat-label">{label}</span>
      <strong className="stat-value">{value}</strong>
      {change && <span className="stat-change">{change}</span>}
    </>
  );
  return to ? <Link to={to} className="stat">{body}</Link> : <div className="stat">{body}</div>;
}
export const StatCard = AdminStat;

/** Ring chart. parts: [{ label, value, color }] */
export function Donut({ parts, centerValue, centerLabel, size = 150 }) {
  const total = parts.reduce((s, p) => s + p.value, 0) || 1;
  const r = 52;
  const c = 2 * Math.PI * r;
  let offset = 0;
  return (
    <div className="donut">
      <svg viewBox="0 0 140 140" width={size} height={size} role="img" aria-label={parts.map((p) => `${p.label}: ${p.value}`).join(', ')}>
        <circle cx="70" cy="70" r={r} fill="none" stroke="var(--line-soft)" strokeWidth="16" />
        {parts.map((p) => {
          const len = (p.value / total) * c;
          const el = (
            <circle key={p.label} cx="70" cy="70" r={r} fill="none" stroke={p.color} strokeWidth="16"
              strokeDasharray={`${len} ${c - len}`} strokeDashoffset={-offset} transform="rotate(-90 70 70)" />
          );
          offset += len;
          return el;
        })}
        <text x="70" y="68" textAnchor="middle" className="donut-value">{centerValue}</text>
        <text x="70" y="88" textAnchor="middle" className="donut-label">{centerLabel}</text>
      </svg>
      <ul className="donut-legend">
        {parts.map((p) => (
          <li key={p.label}>
            <span className="swatch" style={{ background: p.color }} aria-hidden="true" />
            {p.label}
            <strong>{p.value.toLocaleString('en-US')}</strong>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Thin progress bar with a label and value, for performance numbers. */
export function Meter({ label, value, max = 100, suffix = '%' }) {
  return (
    <div className="meter">
      <div className="meter-head"><span>{label}</span><strong>{value}{suffix}</strong></div>
      <div className="meter-track"><span style={{ width: `${Math.min(100, (value / max) * 100)}%` }} /></div>
    </div>
  );
}

/** Links between the four demo dashboards, so reviewers can jump between roles. */
export const DASHBOARDS = [
  { to: '/app/super-admin', label: 'Super admin' },
  { to: '/app/company-admin', label: 'Company admin' },
  { to: '/app/agent', label: 'Support agent' },
  { to: '/app/customer', label: 'Customer' },
];

export function DashboardSwitcher({ className = '' }) {
  return (
    <nav className={`dash-switch ${className}`} aria-label="Switch dashboard">
      <span>View as</span>
      {DASHBOARDS.map((d) => <NavLink key={d.to} to={d.to}>{d.label}</NavLink>)}
    </nav>
  );
}

// Prices are in Turkish lira (plans.js), so money uses the same formatter as the rest of the app.
export const money = (n) => formatMoney(Math.round(n));

/** Downloads rows as a CSV file. Made in the browser: nothing is sent anywhere. */
export function downloadCsv(filename, rows) {
  const cell = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const blob = new Blob([rows.map((r) => r.map(cell).join(',')).join('\n')], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement('a'), { href: url, download: filename });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export const number = (n) => n.toLocaleString('en-US');
export const date = (iso) => new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
