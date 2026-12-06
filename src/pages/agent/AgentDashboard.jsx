import { Link } from 'react-router-dom';
import { Inbox, Clock, CircleCheck, TriangleAlert, Trophy } from 'lucide-react';
import { PageHeader, StatusBadge, PriorityBadge } from '../../components/ui.jsx';
import BarChart from '../../components/BarChart.jsx';
import { StatCard, Meter } from '../../components/DashboardUi.jsx';
import { useDocumentTitle } from '../../lib/hooks.js';
import { timeAgo } from '../../lib/format.js';
import { AGENT, AGENT_OVERVIEW as o, AGENT_QUEUE, AGENT_SOLVED_WEEK, AGENT_PERFORMANCE as p } from '../../data/roleMock.js';

export default function AgentDashboard() {
  useDocumentTitle('My dashboard');
  const firstName = AGENT.name.split(' ')[0];

  return (
    <>
      <PageHeader
        title={`Good morning, ${firstName}`}
        subtitle="Your tickets and how you're doing this week."
        actions={<Link to="/agent/tickets" className="btn btn-primary"><Inbox size={18} aria-hidden="true" /> Open my inbox</Link>}
      />

      <div className="stat-grid admin-stats">
        <StatCard icon={Inbox} label="Assigned tickets" value={o.assigned} change={o.changes.assigned} tone="accent" />
        <StatCard icon={Clock} label="Pending tickets" value={o.pending} change={o.changes.pending} tone="info" />
        <StatCard icon={CircleCheck} label="Resolved tickets" value={o.resolved} change={o.changes.resolved} tone="good" />
        <StatCard icon={TriangleAlert} label="Urgent tickets" value={o.urgent} change={o.changes.urgent} tone="critical" />
      </div>

      <div className="admin-grid">
        <div className="card flush">
          <div className="card-head padded">
            <h2>My queue</h2>
            <Link to="/agent/tickets" className="link-sm">See all</Link>
          </div>
          <table className="table">
            <thead><tr><th>Ticket</th><th>Priority</th><th>Status</th><th>Due</th></tr></thead>
            <tbody>
              {AGENT_QUEUE.map((t) => (
                <tr key={t.number}>
                  <td>
                    <Link to="/agent/tickets" className="ticket-link">{t.subject}</Link>
                    <span className="sub">#{t.number} · {t.customer} · {timeAgo(t.updatedAt)}</span>
                  </td>
                  <td data-label="Priority"><PriorityBadge priority={t.priority} /></td>
                  <td data-label="Status"><StatusBadge status={t.status} /></td>
                  <td data-label="Due" className={t.priority === 'urgent' ? 'due-urgent' : 'muted'}>{t.due}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="card">
          <div className="card-head"><h2>Personal performance</h2></div>
          <div className="perf-rank">
            <span className="stat-icon tone-accent"><Trophy size={18} aria-hidden="true" /></span>
            <div><strong>{p.rank}</strong><span className="sub">Based on customer satisfaction this month</span></div>
          </div>
          <div className="meters">
            <Meter label="Customer satisfaction" value={p.csat} />
            <Meter label="Resolution rate" value={p.resolutionRate} />
            <Meter label="Replies on time (SLA)" value={p.slaMet} />
          </div>
          <p className="chart-foot">Average first response: <strong>{p.firstResponse}</strong></p>
        </div>
      </div>

      <div className="card">
        <BarChart title="Tickets I solved this week" data={AGENT_SOLVED_WEEK} />
      </div>
    </>
  );
}
