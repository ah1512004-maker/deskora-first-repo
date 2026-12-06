import { Link, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { getCompanyDetails, setCompanySuspended, decidePlanRequest, COMPANY_ADMIN_ROLES } from '../../data/platformApi.js';
import { useQuery, useAction, useDocumentTitle } from '../../lib/hooks.js';
import { formatDate } from '../../lib/format.js';
import { Loading, ErrorState, Avatar, Alert } from '../../components/ui.jsx';
import {
  CompanyStatusBadge, UserStatusBadge, InvoiceStatusBadge, ToneBadge, useConfirm, formatTL,
} from '../../components/roleUi.jsx';

export default function CompanyDetails() {
  const { id } = useParams();
  const { data, loading, error } = useQuery(() => getCompanyDetails(id), [id]);
  useDocumentTitle(data ? data.company.name : 'Company');
  const [dialog, ask] = useConfirm();
  const reactivate = useAction(() => setCompanySuspended(id, false));
  const decide = useAction((requestId, approve) => decidePlanRequest(requestId, approve));

  const back = <Link to="/app/super-admin/companies" className="back-link"><ArrowLeft size={16} aria-hidden="true" /> Companies</Link>;
  if (loading) return <Loading />;
  if (error) return <>{back}<ErrorState error={error} /></>;

  const { company: c, admins, ticketStats, invoices, planRequests } = data;
  const suspend = () => ask({
    title: `Suspend ${c.name}?`,
    message: `${c.name}'s team will lose access to their workspace until you reactivate it. Their data is kept.`,
    confirmLabel: 'Suspend company',
    onConfirm: () => setCompanySuspended(id, true),
  });

  return (
    <>
      {back}
      <div className="ticket-head">
        <div>
          <h1>{c.name}</h1>
          <p className="muted">Joined {formatDate(c.createdAt)} · {c.plan.name} plan</p>
        </div>
        <div className="rx-row">
          <CompanyStatusBadge status={c.status} />
          {c.status === 'suspended'
            ? <button className="btn btn-outline btn-sm" onClick={() => reactivate.run()} disabled={reactivate.busy}>Reactivate</button>
            : <button className="btn btn-danger-text btn-sm" onClick={suspend}>Suspend</button>}
        </div>
      </div>
      <Alert>{reactivate.error || decide.error}</Alert>

      <div className="rx-grid-2">
        <div className="card">
          <h2 className="card-title rx-gap">Details</h2>
          <dl className="rx-kv">
            <dt>Support email</dt><dd>{c.supportEmail}</dd>
            <dt>Help center</dt><dd>/help/{c.slug}</dd>
            <dt>Plan</dt><dd>{c.plan.name} · {formatTL(c.plan.price)} per agent / month</dd>
            <dt>Agents</dt><dd>{c.agents}{c.plan.maxAgents != null ? ` of ${c.plan.maxAgents}` : ' (unlimited plan)'}</dd>
            <dt>{c.status === 'trial' ? 'Trial ends' : 'Next payment'}</dt><dd>{formatDate(c.status === 'trial' ? c.trialEndsAt : c.currentPeriodEnd)}</dd>
            <dt>Tickets</dt><dd>{c.tickets} total · {ticketStats.open} open · {ticketStats.pending} pending · {ticketStats.solved} solved</dd>
          </dl>
        </div>

        <div className="card">
          <h2 className="card-title rx-gap">Company admins</h2>
          <ul className="mini-list">
            {admins.map((u) => (
              <li key={u.id}>
                <span className="who">
                  <Avatar name={u.name} color={u.color} size={28} />
                  <span><strong>{u.name}</strong><span className="sub">{u.email} · {COMPANY_ADMIN_ROLES[u.role]}</span></span>
                </span>
                <UserStatusBadge status={u.status} />
              </li>
            ))}
          </ul>
        </div>
      </div>

      {planRequests.length > 0 && (
        <div className="card rx-gap">
          <h2 className="card-title rx-gap">Plan change requests</h2>
          <ul className="mini-list">
            {planRequests.map((r) => (
              <li key={r.id}>
                <span>
                  <strong>{r.fromPlan.name} → {r.toPlan.name}</strong>
                  <span className="sub">Requested by {r.requestedBy} on {formatDate(r.createdAt)}{r.note ? ` · "${r.note}"` : ''}</span>
                </span>
                {r.status === 'pending' ? (
                  <span className="rx-row">
                    <button className="btn btn-primary btn-sm" onClick={() => decide.run(r.id, true)} disabled={decide.busy}>Approve</button>
                    <button className="btn btn-text btn-sm" onClick={() => decide.run(r.id, false)} disabled={decide.busy}>Decline</button>
                  </span>
                ) : (
                  <ToneBadge tone={r.status === 'approved' ? 'good' : 'neutral'}>{r.status === 'approved' ? 'Approved' : 'Declined'}</ToneBadge>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="card flush">
        <div className="card-head padded"><h2>Invoices</h2></div>
        {invoices.length === 0 ? <p className="padded muted">No invoices yet{c.status === 'trial' ? ' (the company is on a free trial)' : ''}.</p> : (
          <table className="table compact">
            <thead><tr><th scope="col">Invoice</th><th scope="col">Date</th><th scope="col" className="num">Amount</th><th scope="col">Status</th></tr></thead>
            <tbody>
              {invoices.map((i) => (
                <tr key={i.id}>
                  <td>{i.number}</td>
                  <td data-label="Date">{formatDate(i.date)}</td>
                  <td data-label="Amount" className="num">{formatTL(i.amount)}</td>
                  <td data-label="Status"><InvoiceStatusBadge status={i.status ?? 'paid'} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      {dialog}
    </>
  );
}
