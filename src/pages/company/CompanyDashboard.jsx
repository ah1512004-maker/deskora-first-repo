import { Link } from 'react-router-dom';
import { Inbox, UserCog, Smile, Timer, Download } from 'lucide-react';
import { PageHeader, Avatar, StatusBadge, PriorityBadge } from '../../components/ui.jsx';
import BarChart from '../../components/BarChart.jsx';
import { StatCard, Donut, number } from '../../components/DashboardUi.jsx';
import { useDocumentTitle } from '../../lib/hooks.js';
import { timeAgo } from '../../lib/format.js';
import { COMPANY_OVERVIEW as o, TICKETS_PER_DAY, AGENTS, COMPANY_RECENT } from '../../data/roleMock.js';

const PRESENCE = { online: 'tone-good', away: 'tone-warn', offline: 'tone-neutral' };

export default function CompanyDashboard() {
  useDocumentTitle('Company dashboard');

  return (
    <>
      <PageHeader
        title="Dashboard overview"
        subtitle="How your support team is doing this month."
        actions={<button type="button" className="btn btn-outline"><Download size={18} aria-hidden="true" /> Export report</button>}
      />

      <div className="stat-grid admin-stats">
        <StatCard icon={Inbox} label="Total tickets" value={number(o.totalTickets)} change={o.changes.tickets} tone="accent" />
        <StatCard icon={UserCog} label="Active support agents" value={`${o.activeAgents} / ${o.totalAgents}`} change={o.changes.agents} tone="info" />
        <StatCard icon={Smile} label="Customer satisfaction" value={`${o.csat}%`} change={o.changes.csat} tone="good" />
        <StatCard icon={Timer} label="Average response time" value={o.avgResponse} change={o.changes.response} />
      </div>

      <div className="admin-grid">
        <div className="card">
          <BarChart title="New tickets, last 7 days" data={TICKETS_PER_DAY} />
        </div>
        <div className="card">
          <div className="card-head"><h2>Open & resolved tickets</h2></div>
          <Donut
            centerValue={number(o.totalTickets)}
            centerLabel="tickets"
            parts={[
              { label: 'Open', value: o.open, color: '#3b82f6' },
              { label: 'Pending', value: o.pending, color: '#f59e0b' },
              { label: 'Resolved', value: o.resolved, color: '#10b981' },
            ]}
          />
        </div>
      </div>

      <div className="admin-grid">
        <div className="card flush">
          <div className="card-head padded"><h2>Agent performance</h2></div>
          <table className="table">
            <thead><tr><th>Agent</th><th>Status</th><th className="num">Open</th><th className="num">Solved</th><th className="num">CSAT</th><th className="num">Avg. reply</th></tr></thead>
            <tbody>
              {AGENTS.map((a) => (
                <tr key={a.name}>
                  <td><span className="who"><Avatar name={a.name} color={a.color} size={28} /> <strong>{a.name}</strong></span></td>
                  <td data-label="Status"><span className={`tone-badge ${PRESENCE[a.status]}`}>{a.status[0].toUpperCase() + a.status.slice(1)}</span></td>
                  <td data-label="Open" className="num">{a.open}</td>
                  <td data-label="Solved" className="num">{a.solved}</td>
                  <td data-label="CSAT" className="num">{a.csat}%</td>
                  <td data-label="Avg. reply" className="num">{a.response}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="card">
          <div className="card-head">
            <h2>Recent tickets</h2>
            <Link to="/company/tickets" className="link-sm">All tickets</Link>
          </div>
          <ul className="recent-list">
            {COMPANY_RECENT.map((t) => (
              <li key={t.number}>
                <Link to="/company/tickets">
                  <div className="recent-main">
                    <strong>{t.subject}</strong>
                    <span>#{t.number} · {t.customer} · {t.agent ?? 'Unassigned'} · {timeAgo(t.updatedAt)}</span>
                  </div>
                  <div className="recent-meta">
                    <PriorityBadge priority={t.priority} />
                    <StatusBadge status={t.status} />
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </>
  );
}
