import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Search, Inbox } from 'lucide-react';
import { listCompanyTickets, listAssignableAgents } from '../../data/companyApi.js';
import { useQuery, useDocumentTitle } from '../../lib/hooks.js';
import { formatDate } from '../../lib/format.js';
import {
  PageHeader, Loading, ErrorState, StatusBadge, PriorityBadge, Avatar, EmptyState,
} from '../../components/ui.jsx';
import { UnassignedBadge, AiTopicBadge, PassedBackBadge } from '../../components/roleUi.jsx';
import { SentimentBadge, SentimentFilter, sentimentRowClass } from '../../components/Sentiment.jsx';
import { listTicketSentiments, filterBySentiment } from '../../data/sentimentApi.js';

const DEFAULTS = { q: '', status: 'all', priority: 'all', agent: 'all', sentiment: 'all' };

export default function AllTickets() {
  useDocumentTitle('All tickets');
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const filters = Object.fromEntries(Object.entries(DEFAULTS).map(([k, d]) => [k, params.get(k) ?? d]));
  const { data: allTickets, loading, error } = useQuery(() => listCompanyTickets(filters), [params.toString()]);
  const { data: sentiments } = useQuery(listTicketSentiments);
  const tickets = allTickets && filterBySentiment(allTickets, sentiments, filters.sentiment);
  const { data: agents } = useQuery(listAssignableAgents);

  const setFilter = (key, value) => {
    const next = new URLSearchParams(params);
    if (value === DEFAULTS[key]) next.delete(key); else next.set(key, value);
    setParams(next, { replace: true });
  };
  const open = (t) => navigate(`/app/tickets/${t.id}`, { state: { from: '/app/company-admin/tickets' } });

  return (
    <>
      <PageHeader
        title="All tickets"
        subtitle={tickets ? `${tickets.length} ${tickets.length === 1 ? 'ticket' : 'tickets'} in your company` : 'Every ticket in your company.'}
        actions={<Link to="/app/company-admin/assignment" className="btn btn-outline">Assign tickets</Link>}
      />

      <div className="filters">
        <label className="search">
          <Search size={16} aria-hidden="true" />
          <input type="search" placeholder="Search by ID, subject or customer" aria-label="Search tickets" value={filters.q} onChange={(e) => setFilter('q', e.target.value)} />
        </label>
        <select aria-label="Status" value={filters.status} onChange={(e) => setFilter('status', e.target.value)}>
          <option value="all">Any status</option>
          <option value="open">Open</option>
          <option value="pending">Pending</option>
          <option value="resolved">Resolved</option>
          <option value="closed">Closed</option>
        </select>
        <select aria-label="Priority" value={filters.priority} onChange={(e) => setFilter('priority', e.target.value)}>
          <option value="all">Any priority</option>
          <option value="urgent">Urgent</option>
          <option value="high">High</option>
          <option value="medium">Medium</option>
          <option value="low">Low</option>
        </select>
        <select aria-label="Agent" value={filters.agent} onChange={(e) => setFilter('agent', e.target.value)}>
          <option value="all">Any agent</option>
          <option value="none">Unassigned</option>
          {agents?.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
        </select>
        <SentimentFilter value={filters.sentiment} onChange={(v) => setFilter('sentiment', v)} />
      </div>

      {loading && !tickets ? <Loading /> : error ? <ErrorState error={error} /> : tickets.length === 0 ? (
        <div className="card"><EmptyState icon={Inbox} title="No tickets match">Try other filters or clear the search.</EmptyState></div>
      ) : (
        <div className="card flush">
          <table className="table ticket-table">
            <thead>
              <tr>
                <th scope="col">ID</th>
                <th scope="col">Subject</th>
                <th scope="col">Customer</th>
                <th scope="col">Assigned agent</th>
                <th scope="col">Priority</th>
                <th scope="col">Status</th>
                <th scope="col">Sentiment</th>
                <th scope="col">Date</th>
              </tr>
            </thead>
            <tbody>
              {tickets.map((t) => (
                <tr key={t.id} className={`clickable${t.assigneeId ? '' : ' rx-row-unassigned'}${sentimentRowClass(sentiments?.[t.id])}`} onClick={() => open(t)}>
                  <td className="nowrap">#{t.number}</td>
                  <td data-label="Subject">
                    <Link to={`/app/tickets/${t.id}`} className="ticket-link" onClick={(e) => e.stopPropagation()}>{t.subject}</Link>
                    <span className="sub">{t.category}</span>
                    {t.ai && <span className="rx-badges"><AiTopicBadge ticket={t} /></span>}
                  </td>
                  <td data-label="Customer">{t.customer?.name}<span className="sub">{t.customer?.email}</span></td>
                  <td data-label="Assigned agent">
                    {t.assignee
                      ? <span className="who"><Avatar name={t.assignee.name} color={t.assignee.color} size={24} />{t.assignee.name}</span>
                      : t.returned ? <PassedBackBadge ticket={t} /> : <UnassignedBadge />}
                  </td>
                  <td data-label="Priority"><PriorityBadge priority={t.priority} /></td>
                  <td data-label="Status"><StatusBadge status={t.status} /></td>
                  <td data-label="Sentiment"><SentimentBadge result={sentiments?.[t.id]} /></td>
                  <td data-label="Date" className="nowrap">{formatDate(t.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
