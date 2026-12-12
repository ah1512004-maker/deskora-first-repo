// "My tickets" for the logged-in customer, with a clear status label on each ticket.

import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Plus, Ticket, Star } from 'lucide-react';
import { listMyRequests } from '../../data/customerApi.js';
import { useQuery, useDocumentTitle } from '../../lib/hooks.js';
import { timeAgo, formatDateTime } from '../../lib/format.js';
import { PageHeader, Loading, ErrorState, StatusBadge, EmptyState } from '../../components/ui.jsx';
import { ToneBadge } from '../../components/roleUi.jsx';

const STATUS_HELP = {
  open: 'Waiting for the support team',
  pending: 'The team replied. Waiting for you',
  resolved: 'Solved. Reply if you still need help',
  closed: 'Finished',
};

export default function CustomerTickets() {
  useDocumentTitle('My tickets');
  const navigate = useNavigate();
  const [status, setStatus] = useState('all');
  const { data, loading, error } = useQuery(() => listMyRequests({ status }), [status]);

  return (
    <>
      <PageHeader
        title="My tickets"
        subtitle="Follow your requests and talk to the support team."
        actions={<Link to="/app/customer/tickets/new" className="btn btn-primary"><Plus size={18} aria-hidden="true" /> Create ticket</Link>}
      />
      <div className="tabs" role="tablist" aria-label="Ticket status">
        {[['all', 'All'], ['open', 'Open'], ['pending', 'Pending'], ['resolved', 'Resolved'], ['closed', 'Closed']].map(([value, label]) => (
          <button key={value} role="tab" aria-selected={status === value} className={status === value ? 'active' : ''} onClick={() => setStatus(value)}>{label}</button>
        ))}
      </div>

      {loading && !data ? <Loading /> : error ? <ErrorState error={error} /> : data.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={Ticket}
            title={status === 'all' ? 'You have no tickets yet' : 'No tickets with this status'}
            action={status === 'all' && <Link to="/app/customer/tickets/new" className="btn btn-primary btn-sm">Create your first ticket</Link>}
          >
            {status === 'all' ? 'When you need help, create a ticket and the team will answer here.' : null}
          </EmptyState>
        </div>
      ) : (
        <div className="card flush">
          <table className="table ticket-table">
            <thead>
              <tr>
                <th scope="col">ID</th>
                <th scope="col">Subject</th>
                <th scope="col">Status</th>
                <th scope="col">Last update</th>
              </tr>
            </thead>
            <tbody>
              {data.map((t) => (
                <tr key={t.id} className="clickable" onClick={() => navigate(`/app/customer/tickets/${t.id}`)}>
                  <td className="nowrap">#{t.number}</td>
                  <td data-label="Subject">
                    <Link to={`/app/customer/tickets/${t.id}`} className="ticket-link" onClick={(e) => e.stopPropagation()}>{t.subject}</Link>
                    <span className="sub">{t.category}</span>
                    {t.needsRating && <span style={{ display: 'block', marginTop: '0.3rem' }}><ToneBadge tone="accent"><Star size={11} aria-hidden="true" style={{ display: 'inline', verticalAlign: '-1px' }} /> Rate this ticket</ToneBadge></span>}
                  </td>
                  <td data-label="Status">
                    <StatusBadge status={t.status} />
                    <span className="sub">{STATUS_HELP[t.status]}</span>
                  </td>
                  <td data-label="Last update" className="nowrap" title={formatDateTime(t.lastUpdate)}>
                    {timeAgo(t.lastUpdate)}
                    <span className="sub">{t.lastFromTeam ? 'by support' : 'by you'}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
