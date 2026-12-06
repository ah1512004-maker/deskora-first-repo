import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Plus, Search, Inbox } from 'lucide-react';
import { listTickets, listTeam } from '../../data/api.js';
import { useQuery, useDocumentTitle } from '../../lib/hooks.js';
import { timeAgo, CHANNEL_LABELS } from '../../lib/format.js';
import {
  PageHeader, Loading, ErrorState, StatusBadge, PriorityBadge, Avatar, EmptyState, Pagination, usePagination,
} from '../../components/ui.jsx';

const STATUS_TABS = [
  ['active', 'Open & pending'],
  ['open', 'Open'],
  ['pending', 'Pending'],
  ['resolved', 'Resolved'],
  ['closed', 'Closed'],
  ['all', 'All'],
];

export default function Tickets() {
  useDocumentTitle('Tickets');
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const filters = {
    status: params.get('status') ?? 'active',
    priority: params.get('priority') ?? 'all',
    assignee: params.get('assignee') ?? 'all',
    q: params.get('q') ?? '',
  };
  const { data: tickets, loading, error } = useQuery(() => listTickets(filters), [params.toString()]);
  const { data: team } = useQuery(listTeam);
  const pages = usePagination(tickets ?? [], 10);

  const setFilter = (key, value) => {
    const next = new URLSearchParams(params);
    const defaults = { status: 'active', priority: 'all', assignee: 'all', q: '' };
    if (value === defaults[key]) next.delete(key); else next.set(key, value);
    setParams(next, { replace: true });
  };

  return (
    <>
      <PageHeader
        title="Tickets"
        subtitle="Every customer request in one place."
        actions={<Link to="/app/tickets/new" className="btn btn-primary"><Plus size={18} aria-hidden="true" /> New ticket</Link>}
      />

      <div className="tabs" role="tablist" aria-label="Ticket status">
        {STATUS_TABS.map(([value, label]) => (
          <button key={value} role="tab" aria-selected={filters.status === value} className={filters.status === value ? 'active' : ''} onClick={() => setFilter('status', value)}>
            {label}
          </button>
        ))}
      </div>

      <div className="filters">
        <label className="search">
          <Search size={16} aria-hidden="true" />
          <input
            type="search"
            placeholder="Search subject, number, customer or tag"
            aria-label="Search tickets"
            value={filters.q}
            onChange={(e) => setFilter('q', e.target.value)}
          />
        </label>
        <select aria-label="Priority" value={filters.priority} onChange={(e) => setFilter('priority', e.target.value)}>
          <option value="all">Any priority</option>
          <option value="urgent">Urgent</option>
          <option value="high">High</option>
          <option value="medium">Medium</option>
          <option value="low">Low</option>
        </select>
        <select aria-label="Assignee" value={filters.assignee} onChange={(e) => setFilter('assignee', e.target.value)}>
          <option value="all">Anyone</option>
          <option value="me">Assigned to me</option>
          <option value="none">Unassigned</option>
          {team?.members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
        </select>
      </div>

      {loading ? <Loading /> : error ? <ErrorState error={error} /> : tickets.length === 0 ? (
        <div className="card">
          <EmptyState icon={Inbox} title="No tickets match">Try another status or clear the search.</EmptyState>
        </div>
      ) : (
        <div className="card flush">
          <table className="table ticket-table">
            <thead>
              <tr>
                <th scope="col">Subject</th>
                <th scope="col">Customer</th>
                <th scope="col">Priority</th>
                <th scope="col">Status</th>
                <th scope="col">Assignee</th>
                <th scope="col">Updated</th>
              </tr>
            </thead>
            <tbody>
              {pages.items.map((t) => (
                <tr key={t.id} className="clickable" onClick={() => navigate(`/app/tickets/${t.id}`)}>
                  <td>
                    <Link to={`/app/tickets/${t.id}`} className="ticket-link" onClick={(e) => e.stopPropagation()}>{t.subject}</Link>
                    <span className="sub">#{t.number} · {CHANNEL_LABELS[t.channel]}{t.tags.length ? ` · ${t.tags.join(', ')}` : ''}</span>
                  </td>
                  <td data-label="Customer">{t.customer?.name}<span className="sub">{t.customer?.org || t.customer?.email}</span></td>
                  <td data-label="Priority"><PriorityBadge priority={t.priority} /></td>
                  <td data-label="Status"><StatusBadge status={t.status} /></td>
                  <td data-label="Assignee">
                    {t.assignee ? <span className="who"><Avatar name={t.assignee.name} color={t.assignee.color} size={24} />{t.assignee.name.split(' ')[0]}</span> : <span className="muted">Unassigned</span>}
                  </td>
                  <td data-label="Updated" className="nowrap">{timeAgo(t.updatedAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="padded"><Pagination {...pages} /></div>
        </div>
      )}
    </>
  );
}
