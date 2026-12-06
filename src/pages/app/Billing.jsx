import { useState } from 'react';
import { CreditCard, Lock } from 'lucide-react';
import {
  getBilling, changePlan, updateCard, payNow, cancelSubscription, resumeSubscription,
} from '../../data/api.js';
import { getPlan, formatMoney, seatPrice } from '../../data/plans.js';
import { useAuth } from '../../lib/auth.jsx';
import { useQuery, useAction, useDocumentTitle } from '../../lib/hooks.js';
import { formatDate } from '../../lib/format.js';
import {
  PageHeader, Loading, ErrorState, Alert, Modal, Field,
} from '../../components/ui.jsx';
import PlanCards, { CycleToggle } from '../../components/PlanCards.jsx';

const STATUS_TEXT = { trialing: 'Free trial', active: 'Active', canceled: 'Canceled' };

function CardModal({ onClose }) {
  const [card, setCard] = useState({ number: '', exp: '', cvc: '', name: '' });
  const action = useAction(async () => { await updateCard(card); onClose(); });
  const set = (k, fmt = (v) => v) => (e) => setCard({ ...card, [k]: fmt(e.target.value) });
  return (
    <Modal
      title="Update payment method"
      onClose={onClose}
      footer={<><button className="btn btn-text" onClick={onClose}>Cancel</button><button className="btn btn-primary" form="card-form" disabled={action.busy}>Save card</button></>}
    >
      <form id="card-form" className="form" onSubmit={(e) => { e.preventDefault(); action.run(); }}>
        <div className="demo-note"><Lock size={16} aria-hidden="true" /><span><strong>Demo mode:</strong> no card is charged. Try 4242 4242 4242 4242.</span></div>
        <Field label="Name on card">{(id) => <input id={id} value={card.name} onChange={set('name')} required autoFocus />}</Field>
        <Field label="Card number">{(id) => <input id={id} inputMode="numeric" value={card.number} onChange={set('number', (v) => v.replace(/\D/g, '').slice(0, 19).replace(/(\d{4})(?=\d)/g, '$1 '))} required />}</Field>
        <div className="form-grid-2">
          <Field label="Expiry">{(id) => <input id={id} placeholder="MM/YY" value={card.exp} onChange={set('exp', (v) => { const d = v.replace(/\D/g, '').slice(0, 4); return d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d; })} required />}</Field>
          <Field label="Security code">{(id) => <input id={id} inputMode="numeric" value={card.cvc} onChange={set('cvc', (v) => v.replace(/\D/g, '').slice(0, 4))} required />}</Field>
        </div>
        <Alert>{action.error}</Alert>
      </form>
    </Modal>
  );
}

function InvoiceModal({ invoice, company, onClose }) {
  return (
    <Modal title={`Invoice ${invoice.number}`} onClose={onClose} footer={<><button className="btn btn-text" onClick={onClose}>Close</button><button className="btn btn-outline" onClick={() => window.print()}>Print</button></>}>
      <div className="invoice">
        <div className="invoice-row"><span>Billed to</span><strong>{company.name}</strong></div>
        <div className="invoice-row"><span>Date</span><strong>{formatDate(invoice.date)}</strong></div>
        <div className="invoice-row"><span>Plan</span><strong>{getPlan(invoice.plan).name} · {invoice.cycle === 'annual' ? 'yearly' : 'monthly'}</strong></div>
        <div className="invoice-row"><span>Seats</span><strong>{invoice.seats} × {formatMoney(seatPrice(invoice.plan, invoice.cycle))}{invoice.cycle === 'annual' ? ' × 12 months' : ''}</strong></div>
        <div className="invoice-row total"><span>Total paid</span><strong>{formatMoney(invoice.amount)}</strong></div>
        <p className="muted small">Demo invoice. No real payment was taken.</p>
      </div>
    </Modal>
  );
}

export default function Billing() {
  useDocumentTitle('Billing');
  const { me } = useAuth();
  const { data, loading, error } = useQuery(getBilling);
  const [cycle, setCycle] = useState(me.company.cycle);
  const [cardOpen, setCardOpen] = useState(false);
  const [invoice, setInvoice] = useState(null);
  const [notice, setNotice] = useState('');
  const isOwner = me.user.role === 'owner';

  const plan = useAction(async (planId) => {
    await changePlan(planId, cycle);
    setNotice(`You are now on ${getPlan(planId).name}, billed ${cycle === 'annual' ? 'yearly' : 'monthly'}.`);
  });
  const pay = useAction(async () => {
    const inv = await payNow();
    setNotice(`Payment of ${formatMoney(inv.amount)} received. Thank you!`);
  });
  const cancel = useAction(async () => {
    if (window.confirm('Cancel your subscription? You keep access until the end of the current period.')) {
      await cancelSubscription();
      setNotice('Your subscription is canceled.');
    }
  });
  const resume = useAction(async () => { await resumeSubscription(); setNotice('Welcome back! Your subscription is active again.'); });

  if (loading) return <Loading />;
  if (error) return <ErrorState error={error} />;

  const { company, seats, nextAmount, invoices } = data;
  const current = getPlan(company.plan);
  const trialOver = company.status === 'trialing' && new Date(company.trialEndsAt) < new Date();
  const anyError = plan.error || pay.error || cancel.error || resume.error;

  let nextLine;
  if (company.status === 'trialing') {
    nextLine = trialOver
      ? <>Your trial ended on {formatDate(company.trialEndsAt)}. Pay now to keep your workspace.</>
      : <>Your trial ends on <strong>{formatDate(company.trialEndsAt)}</strong>. Then you pay <strong>{formatMoney(nextAmount)}</strong> per {company.cycle === 'annual' ? 'year' : 'month'}.</>;
  } else if (company.status === 'active') {
    nextLine = <>Next payment of <strong>{formatMoney(nextAmount)}</strong> on <strong>{formatDate(company.currentPeriodEnd)}</strong>.</>;
  } else {
    nextLine = <>Access ends on <strong>{formatDate(company.currentPeriodEnd)}</strong>. Resume any time before then to keep your data.</>;
  }

  return (
    <>
      <PageHeader title="Billing" subtitle={isOwner ? 'Manage your plan, payment method and invoices.' : 'Only the workspace owner can change billing.'} />
      <Alert kind="success">{notice}</Alert>
      <Alert>{anyError}</Alert>

      <div className="billing-top">
        <div className="card">
          <div className="card-head">
            <h2>Current plan</h2>
            <span className={`badge ${company.status === 'canceled' ? 'status-open' : company.status === 'active' ? 'status-resolved' : 'status-pending'}`}>
              {trialOver ? 'Trial ended' : STATUS_TEXT[company.status]}
            </span>
          </div>
          <p className="big-plan">{current.name} <span>· {company.cycle === 'annual' ? 'yearly' : 'monthly'}</span></p>
          <p className="muted">{seats} {seats === 1 ? 'seat' : 'seats'} × {formatMoney(seatPrice(company.plan, company.cycle))} per month</p>
          <p className="billing-next">{nextLine}</p>
          {isOwner && (
            <div className="btn-row">
              {(company.status === 'trialing') && <button className="btn btn-primary" onClick={() => pay.run()} disabled={pay.busy}>Pay {formatMoney(nextAmount)} now</button>}
              {company.status === 'canceled' && <button className="btn btn-primary" onClick={() => resume.run()} disabled={resume.busy}>Resume subscription</button>}
              {company.status !== 'canceled' && <button className="btn btn-danger-text" onClick={() => cancel.run()}>Cancel subscription</button>}
            </div>
          )}
        </div>

        <div className="card">
          <div className="card-head"><h2>Payment method</h2></div>
          {company.card ? (
            <div className="card-on-file">
              <CreditCard size={28} aria-hidden="true" />
              <div>
                <strong>{company.card.brand} ending in {company.card.last4}</strong>
                <span className="sub">Expires {company.card.exp} · {company.card.name}</span>
              </div>
            </div>
          ) : <p className="muted">No card on file.</p>}
          {isOwner && <button className="btn btn-outline btn-sm" onClick={() => setCardOpen(true)}>Update card</button>}
        </div>
      </div>

      <section className="billing-plans">
        <div className="card-head">
          <h2>Change plan</h2>
          <CycleToggle cycle={cycle} onChange={setCycle} />
        </div>
        <PlanCards
          cycle={cycle}
          selected={company.plan}
          renderAction={(p) => {
            const isCurrent = p.id === company.plan && cycle === company.cycle;
            return (
              <button
                className={`btn btn-block ${isCurrent ? 'btn-outline' : 'btn-primary'}`}
                disabled={!isOwner || isCurrent || plan.busy}
                onClick={() => plan.run(p.id)}
              >
                {isCurrent ? 'Current plan' : p.id === company.plan ? `Switch to ${cycle === 'annual' ? 'yearly' : 'monthly'}` : `Switch to ${p.name}`}
              </button>
            );
          }}
        />
      </section>

      <div className="card flush">
        <div className="card-head padded"><h2>Invoices</h2></div>
        {invoices.length === 0 ? <p className="muted padded">No invoices yet. Your first invoice is created when your trial ends.</p> : (
          <table className="table">
            <thead>
              <tr>
                <th scope="col">Invoice</th>
                <th scope="col">Date</th>
                <th scope="col">Plan</th>
                <th scope="col" className="num">Amount</th>
                <th scope="col">Status</th>
              </tr>
            </thead>
            <tbody>
              {invoices.map((inv) => (
                <tr key={inv.id}>
                  <td><button className="ticket-link as-link" onClick={() => setInvoice(inv)}>{inv.number}</button></td>
                  <td data-label="Date">{formatDate(inv.date)}</td>
                  <td data-label="Plan">{getPlan(inv.plan).name} · {inv.seats} seats</td>
                  <td data-label="Amount" className="num">{formatMoney(inv.amount)}</td>
                  <td data-label="Status"><span className="badge status-resolved">Paid</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {cardOpen && <CardModal onClose={() => setCardOpen(false)} />}
      {invoice && <InvoiceModal invoice={invoice} company={company} onClose={() => setInvoice(null)} />}
    </>
  );
}
