import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Ticket } from 'lucide-react';
import { listMyAssignedTickets } from '../../data/agentApi.js';
import { useQuery, useDocumentTitle } from '../../lib/hooks.js';
import { timeAgo } from '../../lib/format.js';
import { PageHeader, Loading, ErrorState, StatusBadge, PriorityBadge, EmptyState } from '../../components/ui.jsx';
import { AiTopicBadge } from '../../components/roleUi.jsx';
import { SentimentBadge, SentimentFilter, sentimentRowClass } from '../../components/Sentiment.jsx';
import { listTicketSentiments, filterBySentiment } from '../../data/sentimentApi.js';

const STATUS_TABS = [
  ['active', 'Open & pending'],
  ['open', 'Open'],
  ['pending', 'Pending'],
  ['resolved', 'Resolved'],
  ['closed', 'Closed'],
  ['all', 'All'],
];

export default function MyTickets() {
  useDocumentTitle('My assigned tickets');
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const status = params.get('status') ?? 'active';
  const priority = params.get('priority') ?? 'all';
  const sentiment = params.get('sentiment') ?? 'all';
  const { data: assigned, loading, error } = useQuery(() => listMyAssignedTickets({ status, priority }), [status, priority]);
  const { data: sentiments } = useQuery(listTicketSentiments);
  const data = assigned && filterBySentiment(assigned, sentiments, sentiment);

  const setFilter = (key, value, fallback) => {
    const next = new URLSearchParams(params);
    if (value === fallback) next.delete(key); else next.set(key, value);
    setParams(next, { replace: true });
  };

  return (
    <>
      <PageHeader title="My assigned tickets" subtitle="Tickets that are assigned to you." />
      <div className="tabs" role="tablist" aria-label="Ticket status">
        {STATUS_TABS.map(([value, label]) => (
          <button key={value} role="tab" aria-selected={status === value} className={status === value ? 'active' : ''} onClick={() => setFilter('status', value, 'active')}>{label}</button>
        ))}
      </div>
      <div className="filters">
        <select aria-label="Priority" value={priority} onChange={(e) => setFilter('priority', e.target.value, 'all')}>
          <option value="all">Any priority</option>
          <option value="urgent">Urgent</option>
          <option value="high">High</option>
          <option value="medium">Medium</option>
          <option value="low">Low</option>
        </select>
        <SentimentFilter value={sentiment} onChange={(v) => setFilter('sentiment', v, 'all')} />
      </div>

      {loading && !data ? <Loading /> : error ? <ErrorState error={error} /> : data.length === 0 ? (
        <div className="card"><EmptyState icon={Ticket} title="No tickets here">Nothing assigned to you matches these filters.</EmptyState></div>
      ) : (
        <div className="card flush">
          <table className="table ticket-table">
            <thead>
              <tr>
                <th scope="col">Subject</th>
                <th scope="col">Customer</th>
                <th scope="col">Priority</th>
                <th scope="col">Status</th>
                <th scope="col">Sentiment</th>
                <th scope="col">Updated</th>
              </tr>
            </thead>
            <tbody>
              {data.map((t) => (
                <tr key={t.id} className={`clickable${sentimentRowClass(sentiments?.[t.id])}`} onClick={() => navigate(`/app/tickets/${t.id}`)}>
                  <td>
                    <Link to={`/app/tickets/${t.id}`} className="ticket-link" onClick={(e) => e.stopPropagation()}>{t.subject}</Link>
                    <span className="sub">#{t.number} · {t.category}</span>
                    {t.ai && <span className="rx-badges"><AiTopicBadge ticket={t} /></span>}
                  </td>
                  <td data-label="Customer">{t.customer?.name}<span className="sub">{t.customer?.email}</span></td>
                  <td data-label="Priority"><PriorityBadge priority={t.priority} /></td>
                  <td data-label="Status"><StatusBadge status={t.status} /></td>
                  <td data-label="Sentiment"><SentimentBadge result={sentiments?.[t.id]} /></td>
                  <td data-label="Updated" className="nowrap">{timeAgo(t.updatedAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
