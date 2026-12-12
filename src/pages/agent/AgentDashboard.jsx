// Support Agent overview (Hassan's dashboard design), now on live data from dashboardApi.js.
import { Link } from 'react-router-dom';
import { Inbox, Clock, CircleCheck, TriangleAlert, Trophy } from 'lucide-react';
import { PageHeader, StatusBadge, PriorityBadge, Loading, ErrorState, EmptyState } from '../../components/ui.jsx';
import BarChart from '../../components/BarChart.jsx';
import { StatCard, Meter } from '../../components/DashboardUi.jsx';
import { useDocumentTitle, useQuery } from '../../lib/hooks.js';
import { timeAgo, formatDuration } from '../../lib/format.js';
import { getAgentOverview } from '../../data/dashboardApi.js';

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
}

export default function AgentDashboard() {
  useDocumentTitle('My dashboard');
  const { data: o, loading, error } = useQuery(getAgentOverview);
  if (loading) return <Loading />;
  if (error) return <ErrorState error={error} />;
  const p = o.performance;

  return (
    <>
      <PageHeader
        title={`${greeting()}, ${o.firstName}`}
        subtitle="Your tickets and how you're doing."
        actions={<Link to="/app/agent/tickets" className="btn btn-primary"><Inbox size={18} aria-hidden="true" /> Open my inbox</Link>}
      />

      <div className="stat-grid admin-stats">
        <StatCard icon={Inbox} label="Assigned tickets" value={o.assigned} change={`${o.newToday} new today`} tone="accent" to="/app/agent/tickets" />
        <StatCard icon={Clock} label="Pending tickets" value={o.pending} change="Waiting on the customer" tone="info" />
        <StatCard icon={CircleCheck} label="Resolved tickets" value={o.resolved} change="Last 30 days" tone="good" to="/app/agent/performance" />
        <StatCard icon={TriangleAlert} label="Urgent tickets" value={o.urgent} change={o.urgent ? 'Reply to these first' : 'Nothing urgent'} tone="critical" />
      </div>

      <div className="admin-grid">
        <div className="card flush">
          <div className="card-head padded">
            <h2>My queue</h2>
            <Link to="/app/agent/tickets" className="link-sm">See all</Link>
          </div>
          {o.queue.length === 0 ? (
            <EmptyState icon={CircleCheck} title="Your queue is empty">New tickets assigned to you will show up here.</EmptyState>
          ) : (
            <table className="table">
              <thead><tr><th>Ticket</th><th>Priority</th><th>Status</th><th>Updated</th></tr></thead>
              <tbody>
                {o.queue.map((t) => (
                  <tr key={t.id}>
                    <td>
                      <Link to={`/app/tickets/${t.id}`} className="ticket-link">{t.subject}</Link>
                      <span className="sub">#{t.number} · {t.customer?.name ?? 'Customer'}</span>
                    </td>
                    <td data-label="Priority"><PriorityBadge priority={t.priority} /></td>
                    <td data-label="Status"><StatusBadge status={t.status} /></td>
                    <td data-label="Updated" className={t.priority === 'urgent' ? 'due-urgent' : 'muted'}>{timeAgo(t.updatedAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div className="card">
          <div className="card-head"><h2>Personal performance</h2></div>
          <div className="perf-rank">
            <span className="stat-icon tone-accent"><Trophy size={18} aria-hidden="true" /></span>
            <div><strong>{p.rank}</strong><span className="sub">By tickets solved in the last 30 days</span></div>
          </div>
          <div className="meters">
            <Meter label={`Customer satisfaction${p.ratingCount ? ` (${p.ratingCount} ratings)` : ''}`} value={p.csat ?? 0} />
            <Meter label="Resolution rate" value={p.resolutionRate ?? 0} />
            <Meter label="First reply within 4 hours" value={p.slaMet ?? 0} />
          </div>
          <p className="chart-foot">Average first response: <strong>{p.firstResponseMs == null ? '—' : formatDuration(p.firstResponseMs)}</strong></p>
        </div>
      </div>

      <div className="card">
        <BarChart title="Tickets I solved, last 7 days" data={o.solvedWeek} />
      </div>
    </>
  );
}
