import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Inbox } from 'lucide-react';
import { getCompanyCustomer } from '../../data/companyApi.js';
import { useQuery, useDocumentTitle } from '../../lib/hooks.js';
import { formatDate, timeAgo } from '../../lib/format.js';
import { Loading, ErrorState, Avatar, StatusBadge, PriorityBadge, EmptyState } from '../../components/ui.jsx';
import { Stars, UnassignedBadge } from '../../components/roleUi.jsx';

export default function CustomerTickets() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { data, loading, error } = useQuery(() => getCompanyCustomer(id), [id]);
  useDocumentTitle(data ? data.customer.name : 'Customer');

  const back = <Link to="/app/company/customers" className="back-link"><ArrowLeft size={16} aria-hidden="true" /> Customers</Link>;
  if (loading && !data) return <Loading />;
  if (error) return <>{back}<ErrorState error={error} /></>;

  const { customer: c, tickets, lastContact, averageRating } = data;
  return (
    <>
      {back}
      <div className="card rx-gap">
        <div className="who who-lg">
          <Avatar name={c.name} color="#5a6b7d" size={48} />
          <div>
            <strong>{c.name}</strong>
            <span className="sub">{c.email}{c.org ? ` · ${c.org}` : ''}</span>
            <span className="sub">Customer since {formatDate(c.createdAt)} · last contact {timeAgo(lastContact)}</span>
          </div>
        </div>
        {averageRating != null && <p className="rx-row" style={{ marginTop: '0.8rem' }}><Stars value={averageRating} /> <span className="muted small">Average rating {averageRating.toFixed(1)} / 5</span></p>}
      </div>

      <h2 className="card-title rx-gap">Tickets ({tickets.length})</h2>
      {tickets.length === 0 ? (
        <div className="card"><EmptyState icon={Inbox} title="No tickets yet" /></div>
      ) : (
        <div className="card flush">
          <table className="table">
            <thead>
              <tr>
                <th scope="col">Ticket</th>
                <th scope="col">Agent</th>
                <th scope="col">Priority</th>
                <th scope="col">Status</th>
                <th scope="col">Date</th>
              </tr>
            </thead>
            <tbody>
              {tickets.map((t) => (
                <tr key={t.id} className="clickable" onClick={() => navigate(`/app/agent/tickets/${t.id}`)}>
                  <td><Link to={`/app/agent/tickets/${t.id}`} className="ticket-link" onClick={(e) => e.stopPropagation()}>#{t.number} {t.subject}</Link></td>
                  <td data-label="Agent">{t.assignee?.name ?? <UnassignedBadge />}</td>
                  <td data-label="Priority"><PriorityBadge priority={t.priority} /></td>
                  <td data-label="Status"><StatusBadge status={t.status} /></td>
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
