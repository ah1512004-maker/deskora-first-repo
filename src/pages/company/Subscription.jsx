import { useState } from 'react';
import { getSubscription, requestPlanChange } from '../../data/companyApi.js';
import { useQuery, useAction, useDocumentTitle } from '../../lib/hooks.js';
import { formatDate } from '../../lib/format.js';
import { PageHeader, Loading, ErrorState, Modal, Field, Alert } from '../../components/ui.jsx';
import {
  CompanyStatusBadge, InvoiceStatusBadge, ToneBadge, useForm, invalid, ErrorFor, formatTL,
} from '../../components/roleUi.jsx';

function RequestModal({ current, plans, seats, onClose, onDone }) {
  const choices = plans.filter((p) => p.id !== current.id);
  const form = useForm({ planId: '', note: '' }, (v) => {
    const plan = plans.find((p) => p.id === v.planId);
    return {
      planId: !plan ? 'Choose the plan you want.' : plan.maxAgents != null && seats > plan.maxAgents && `${plan.name} allows ${plan.maxAgents} agents and you use ${seats}.`,
      note: v.note.length > 500 && 'Keep the note under 500 characters.',
    };
  });
  const save = useAction(async () => {
    await requestPlanChange(form.values);
    onDone();
  });
  const { values: v, errors: e, set } = form;

  return (
    <Modal
      title="Request a plan change"
      onClose={onClose}
      footer={(
        <>
          <button className="btn btn-text" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" form="plan-request" disabled={save.busy}>Send request</button>
        </>
      )}
    >
      <form id="plan-request" className="form" noValidate onSubmit={(ev) => { ev.preventDefault(); if (form.check()) save.run(); }}>
        <p className="muted">You are on <strong>{current.name}</strong>. Deskora reviews the request and changes your plan. No payment is taken now.</p>
        <Field label="New plan">
          {(id) => (
            <>
              <select id={id} value={v.planId} onChange={set('planId')} {...invalid(e.planId, id)}>
                <option value="">Choose a plan…</option>
                {choices.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}: {formatTL(p.price)} per agent / month · {p.maxAgents == null ? 'unlimited agents' : `up to ${p.maxAgents} agents`}
                  </option>
                ))}
              </select>
              <ErrorFor id={id} error={e.planId} />
            </>
          )}
        </Field>
        <Field label="Note (optional)">
          {(id) => <><textarea id={id} rows={3} value={v.note} onChange={set('note')} placeholder="Why do you want to change?" {...invalid(e.note, id)} /><ErrorFor id={id} error={e.note} /></>}
        </Field>
        <Alert>{save.error}</Alert>
      </form>
    </Modal>
  );
}

export default function Subscription() {
  useDocumentTitle('Subscription & billing');
  const { data, loading, error } = useQuery(getSubscription);
  const [requesting, setRequesting] = useState(false);
  const [sent, setSent] = useState(false);

  if (loading && !data) return <Loading />;
  if (error) return <ErrorState error={error} />;

  const { plan, seats } = data;
  const limit = plan.maxAgents;
  const percent = limit == null ? 10 : Math.min(100, Math.round((seats / limit) * 100));
  const last = data.lastRequest;

  return (
    <>
      <PageHeader
        title="Subscription & billing"
        subtitle="Your plan, seats and invoices. Amounts are in Turkish lira."
        actions={(
          <button className="btn btn-primary" onClick={() => { setSent(false); setRequesting(true); }} disabled={Boolean(data.pendingRequest)} title={data.pendingRequest ? 'A request is already waiting' : undefined}>
            Request plan change
          </button>
        )}
      />
      {sent && <Alert kind="success">Your request was sent to Deskora. You will see the answer here.</Alert>}
      {data.pendingRequest && !sent && (
        <Alert kind="info">
          You asked to move to <strong>{data.plans.find((p) => p.id === data.pendingRequest.toPlan)?.name ?? data.pendingRequest.toPlan}</strong> on {formatDate(data.pendingRequest.createdAt)}. Deskora is reviewing it.
        </Alert>
      )}
      {!data.pendingRequest && last && last.status !== 'pending' && (
        <Alert kind={last.status === 'approved' ? 'success' : 'info'}>
          Your last request to move to {data.plans.find((p) => p.id === last.toPlan)?.name ?? last.toPlan} was {last.status}.
        </Alert>
      )}

      <div className="rx-grid-3 rx-gap">
        <div className="card">
          <p className="muted small">Current plan</p>
          <div className="rx-price">{plan.name}</div>
          <p className="muted">{formatTL(plan.price)} per agent / month</p>
          <p style={{ marginTop: '0.6rem' }}><CompanyStatusBadge status={data.status} /></p>
        </div>
        <div className="card">
          <p className="muted small">Agents used</p>
          <div className="rx-price">{seats} <span>of {limit ?? 'unlimited'}</span></div>
          <div className={`rx-meter${limit != null && seats >= limit ? ' full' : ''}`} role="progressbar" aria-valuemin={0} aria-valuemax={limit ?? seats} aria-valuenow={seats} aria-label="Agents used">
            <span style={{ width: `${percent}%` }} />
          </div>
          <p className="muted small">{limit != null && seats >= limit ? 'All seats are used.' : 'Active and invited people count as seats.'}</p>
        </div>
        <div className="card">
          <p className="muted small">{data.status === 'trial' ? 'Trial ends' : 'Next payment'}</p>
          <div className="rx-price">{formatDate(data.status === 'trial' ? data.trialEndsAt : data.nextPaymentDate)}</div>
          <p className="muted">{data.status === 'trial' ? 'Then ' : ''}{formatTL(data.nextAmount)} for {seats} {seats === 1 ? 'agent' : 'agents'}</p>
        </div>
      </div>

      {plan.features.length > 0 && (
        <div className="card rx-gap rx-plan-card">
          <h2 className="card-title">Included in {plan.name}</h2>
          <ul>{plan.features.map((f) => <li key={f}>{f}</li>)}</ul>
        </div>
      )}

      <div className="card flush">
        <div className="card-head padded"><h2>Past invoices</h2></div>
        {data.invoices.length === 0 ? <p className="padded muted">No invoices yet.</p> : (
          <table className="table">
            <thead><tr><th scope="col">Invoice</th><th scope="col">Date</th><th scope="col">Plan</th><th scope="col" className="num">Amount</th><th scope="col">Status</th></tr></thead>
            <tbody>
              {data.invoices.map((i) => (
                <tr key={i.id}>
                  <td>{i.number}</td>
                  <td data-label="Date" className="nowrap">{formatDate(i.date)}</td>
                  <td data-label="Plan">{i.planName} · {i.seats} {i.seats === 1 ? 'seat' : 'seats'}</td>
                  <td data-label="Amount" className="num">{formatTL(i.amount)}</td>
                  <td data-label="Status"><InvoiceStatusBadge status={i.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      {data.pendingRequest && <p className="muted small" style={{ marginTop: '0.8rem' }}><ToneBadge tone="info">Pending</ToneBadge> One plan change request at a time.</p>}

      {requesting && (
        <RequestModal
          current={plan}
          plans={data.plans}
          seats={seats}
          onClose={() => setRequesting(false)}
          onDone={() => { setRequesting(false); setSent(true); }}
        />
      )}
    </>
  );
}
