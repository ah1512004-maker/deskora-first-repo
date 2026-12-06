// Company Admin overview (Hassan's dashboard design), now on live data from dashboardApi.js.
import { Link } from 'react-router-dom';
import { Inbox, UserCog, Smile, Timer, Download } from 'lucide-react';
import { PageHeader, Avatar, StatusBadge, PriorityBadge, Loading, ErrorState } from '../../components/ui.jsx';
import BarChart from '../../components/BarChart.jsx';
import { StatCard, StatusPill, Donut, number, downloadCsv } from '../../components/DashboardUi.jsx';
import { useDocumentTitle, useQuery } from '../../lib/hooks.js';
import { timeAgo, formatDuration, ROLE_LABELS } from '../../lib/format.js';
import { getCompanyOverview } from '../../data/dashboardApi.js';

const duration = (ms) => (ms == null ? '—' : formatDuration(ms));

export default function CompanyDashboard() {
  useDocumentTitle('Company dashboard');
  const { data: o, loading, error } = useQuery(getCompanyOverview);
  if (loading) return <Loading />;
  if (error) return <ErrorState error={error} />;

  const exportReport = () => downloadCsv(`${o.companyName.toLowerCase().replace(/\W+/g, '-')}-support-report.csv`, [
    ['Agent', 'Role', 'Open', 'Solved', 'CSAT %', 'Avg. first reply'],
    ...o.agents.map((a) => [a.name, ROLE_LABELS[a.role], a.open, a.solved, a.csat ?? '', duration(a.avgResponseMs)]),
    [],
    ['Total tickets', o.totalTickets], ['Open', o.open], ['Pending', o.pending], ['Solved', o.solved],
    ['Customer satisfaction %', o.csat ?? ''], ['Ratings', o.ratingCount],
  ]);

  return (
    <>
      <PageHeader
        title="Dashboard overview"
        subtitle={`How the ${o.companyName} support team is doing.`}
        actions={<button type="button" className="btn btn-outline" onClick={exportReport}><Download size={18} aria-hidden="true" /> Export report</button>}
      />

      <div className="stat-grid admin-stats">
        <StatCard icon={Inbox} label="Total tickets" value={number(o.totalTickets)} change={`${o.newThisWeek} new this week · ${o.unassigned} unassigned`} tone="accent" to="/app/company-admin/tickets" />
        <StatCard icon={UserCog} label="Active support agents" value={`${o.activeAgents} / ${o.totalAgents}`} change={`${o.planName} plan · ${o.seats} seats used`} tone="info" to="/app/company-admin/team" />
        <StatCard icon={Smile} label="Customer satisfaction" value={o.csat == null ? '—' : `${o.csat}%`} change={o.ratingCount ? `${o.ratingCount} ratings · ${o.avgRating.toFixed(1)} ★ average` : 'No ratings yet'} tone="good" to="/app/company-admin/analytics" />
        <StatCard icon={Timer} label="Average response time" value={duration(o.avgResponseMs)} change="First reply, last 30 days" />
      </div>

      <div className="admin-grid">
        <div className="card">
          <BarChart title="New tickets, last 7 days" data={o.ticketsPerDay} />
        </div>
        <div className="card">
          <div className="card-head"><h2>Open & resolved tickets</h2></div>
          <Donut
            centerValue={number(o.totalTickets)}
            centerLabel="tickets"
            parts={[
              { label: 'Open', value: o.open, color: '#3b82f6' },
              { label: 'Pending', value: o.pending, color: '#f59e0b' },
              { label: 'Resolved', value: o.solved, color: '#10b981' },
            ]}
          />
        </div>
      </div>

      <div className="admin-grid">
        <div className="card flush">
          <div className="card-head padded">
            <h2>Agent performance</h2>
            <Link to="/app/company-admin/analytics" className="link-sm">Reports</Link>
          </div>
          <table className="table">
            <thead><tr><th>Agent</th><th>Status</th><th className="num">Open</th><th className="num">Solved</th><th className="num">CSAT</th><th className="num">Avg. reply</th></tr></thead>
            <tbody>
              {o.agents.map((a) => (
                <tr key={a.id}>
                  <td><span className="who"><Avatar name={a.name} color={a.color} size={28} /> <span><strong>{a.name}</strong><span className="sub">{ROLE_LABELS[a.role]}</span></span></span></td>
                  <td data-label="Status"><StatusPill status={a.status} /></td>
                  <td data-label="Open" className="num">{a.open}</td>
                  <td data-label="Solved" className="num">{a.solved}</td>
                  <td data-label="CSAT" className="num">{a.csat == null ? '—' : `${a.csat}%`}</td>
                  <td data-label="Avg. reply" className="num">{duration(a.avgResponseMs)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="card">
          <div className="card-head">
            <h2>Recent tickets</h2>
            <Link to="/app/company-admin/tickets" className="link-sm">All tickets</Link>
          </div>
          <ul className="recent-list">
            {o.recent.map((t) => (
              <li key={t.id}>
                <Link to={`/app/tickets/${t.id}`}>
                  <div className="recent-main">
                    <strong>{t.subject}</strong>
                    <span>#{t.number} · {t.customer?.name ?? 'Customer'} · {t.assignee?.name ?? 'Unassigned'} · {timeAgo(t.updatedAt)}</span>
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
