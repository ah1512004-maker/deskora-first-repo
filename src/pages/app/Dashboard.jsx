import { Link } from 'react-router-dom';
import { Inbox, Clock, TriangleAlert, UserCog, CircleCheck, Lock, Plus } from 'lucide-react';
import { getDashboard } from '../../data/api.js';
import { planAllows } from '../../data/plans.js';
import { useAuth } from '../../lib/auth.jsx';
import { useQuery, useDocumentTitle } from '../../lib/hooks.js';
import { formatDuration, timeAgo } from '../../lib/format.js';
import { PageHeader, Loading, ErrorState, StatusBadge, PriorityBadge, EmptyState } from '../../components/ui.jsx';
import BarChart from '../../components/BarChart.jsx';

function Stat({ icon: Icon, label, value, to, tone }) {
  const body = (
    <>
      <span className={`stat-icon${tone ? ` tone-${tone}` : ''}`}><Icon size={18} aria-hidden="true" /></span>
      <span className="stat-label">{label}</span>
      <strong className="stat-value">{value}</strong>
    </>
  );
  return to ? <Link to={to} className="stat">{body}</Link> : <div className="stat">{body}</div>;
}

export default function Dashboard() {
  useDocumentTitle('Dashboard');
  const { me } = useAuth();
  const { data, loading, error } = useQuery(getDashboard);

  if (loading) return <Loading />;
  if (error) return <ErrorState error={error} />;

  const firstName = me.user.name.split(' ')[0];
  const reports = planAllows(me.company.plan, 'reports');
  const chartData = data.days.map((d) => {
    const date = new Date(d.date);
    return {
      label: date.toLocaleDateString('en-US', { weekday: 'short' }),
      fullLabel: date.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' }),
      value: d.created,
    };
  });

  return (
    <>
      <PageHeader
        title={`Hello, ${firstName}`}
        subtitle="Here is what is happening in your support inbox."
        actions={<Link to="/app/tickets/new" className="btn btn-primary"><Plus size={18} aria-hidden="true" /> New ticket</Link>}
      />

      <div className="stat-grid">
        <Stat icon={Inbox} label="Open" value={data.open} to="/app/tickets?status=open" />
        <Stat icon={Clock} label="Pending" value={data.pending} to="/app/tickets?status=pending" />
        <Stat icon={TriangleAlert} label="Urgent" value={data.urgent} to="/app/tickets?status=active&priority=urgent" tone="critical" />
        <Stat icon={UserCog} label="Unassigned" value={data.unassigned} to="/app/tickets?status=active&assignee=none" />
        <Stat icon={CircleCheck} label="Solved" value={data.solved} to="/app/tickets?status=resolved" tone="good" />
      </div>

      <div className="dash-grid">
        <div className="card">
          {reports ? (
            <>
              <BarChart title="New tickets, last 7 days" data={chartData} />
              <p className="chart-foot">Average first response time: <strong>{formatDuration(data.avgFirstResponseMs)}</strong></p>
            </>
          ) : (
            <EmptyState icon={Lock} title="Reports are on Growth and Business" action={me.user.role === 'owner' && <Link to="/app/billing" className="btn btn-outline btn-sm">See plans</Link>}>
              See daily ticket volume and first response time.
            </EmptyState>
          )}
        </div>

        <div className="card">
          <div className="card-head">
            <h2>Recent activity</h2>
            <Link to="/app/tickets" className="link-sm">All tickets</Link>
          </div>
          {data.recent.length === 0 ? (
            <EmptyState icon={Inbox} title="No tickets yet">New requests from your help center will appear here.</EmptyState>
          ) : (
            <ul className="recent-list">
              {data.recent.map((t) => (
                <li key={t.id}>
                  <Link to={`/app/tickets/${t.id}`}>
                    <div className="recent-main">
                      <strong>{t.subject}</strong>
                      <span>#{t.number} · {t.customer?.name} · {timeAgo(t.updatedAt)}</span>
                    </div>
                    <div className="recent-meta">
                      <PriorityBadge priority={t.priority} />
                      <StatusBadge status={t.status} />
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </>
  );
}
