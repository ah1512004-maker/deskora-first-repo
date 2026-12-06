import { Link } from 'react-router-dom';
import { CircleCheck, Timer, Smile, Inbox } from 'lucide-react';
import { getMyPerformance } from '../../data/agentApi.js';
import { useQuery, useDocumentTitle } from '../../lib/hooks.js';
import { formatDuration, timeAgo } from '../../lib/format.js';
import { PageHeader, Loading, ErrorState } from '../../components/ui.jsx';
import { StatTile, Stars } from '../../components/roleUi.jsx';

export default function Performance() {
  useDocumentTitle('My performance');
  const { data, loading, error } = useQuery(getMyPerformance);

  if (loading && !data) return <Loading />;
  if (error) return <ErrorState error={error} />;

  const rating = data.rating == null ? '—' : `${data.rating.toFixed(1)} / 5`;
  return (
    <>
      <PageHeader title="My performance" subtitle="Your own numbers. Only you and your company admins see them." />
      <div className="rx-stats">
        <StatTile icon={CircleCheck} label="Resolved this week" value={data.resolvedThisWeek} note="Last 7 days" tone="good" />
        <StatTile
          icon={Timer}
          label="My average response time"
          value={formatDuration(data.avgResponseMs)}
          note={`Team: ${formatDuration(data.teamAvgResponseMs)} · last 30 days`}
        />
        <StatTile
          icon={Smile}
          label="My satisfaction rating"
          value={rating}
          note={data.ratingCount ? `${data.ratingCount} ratings · team ${data.teamRating?.toFixed(1) ?? '—'}` : 'No ratings yet'}
          tone="good"
        />
        <StatTile icon={Inbox} label="Open right now" value={data.openNow} note={<Link to="/app/agent/tickets">See my tickets</Link>} />
      </div>

      <div className="card">
        <h2 className="card-title rx-gap">Latest ratings from customers</h2>
        {data.recentRatings.length === 0 ? <p className="muted">When customers rate your solved tickets, their ratings appear here.</p> : (
          <ul className="mini-list">
            {data.recentRatings.map((r) => (
              <li key={r.id}>
                <span>
                  <Link to={`/app/agent/tickets/${r.id}`}>#{r.number} {r.subject}</Link>
                  {r.comment && <span className="sub">"{r.comment}"</span>}
                  <span className="sub">{timeAgo(r.createdAt)}</span>
                </span>
                <Stars value={r.score} size={14} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}
