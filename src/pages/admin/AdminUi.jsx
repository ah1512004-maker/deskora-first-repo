import { Link } from 'react-router-dom';
import { STATUS_TONE, STATUS_TEXT } from '../../data/adminMock.js';

// Small pieces shared by the Super Admin pages.

export function StatusPill({ status }) {
  return <span className={`tone-badge tone-${STATUS_TONE[status] ?? 'neutral'}`}>{STATUS_TEXT[status] ?? status}</span>;
}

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

export const money = (n) => n.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
export const number = (n) => n.toLocaleString('en-US');
export const date = (iso) => new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
