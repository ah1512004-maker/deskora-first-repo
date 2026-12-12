import { useState } from 'react';
import { Plus, Pencil, Trash2 } from 'lucide-react';
import { listPlans, savePlan, removePlan } from '../../data/platformApi.js';
import { useQuery, useAction, useDocumentTitle } from '../../lib/hooks.js';
import { PageHeader, Loading, ErrorState, Modal, Field, Alert } from '../../components/ui.jsx';
import { useConfirm, useForm, invalid, ErrorFor, formatTL } from '../../components/roleUi.jsx';

function PlanModal({ plan, onClose, onSaved }) {
  const form = useForm(
    {
      name: plan?.name ?? '',
      price: plan ? String(plan.price) : '',
      maxAgents: plan?.maxAgents == null ? '' : String(plan.maxAgents),
      features: plan?.features.join('\n') ?? '',
    },
    (v) => ({
      name: !v.name.trim() && 'Enter a plan name.',
      price: v.price.trim() === '' ? 'Enter the price per month.' : (Number.isNaN(Number(v.price)) || Number(v.price) < 0) && 'The price must be a number of 0 or more.',
      maxAgents: v.maxAgents.trim() !== '' && (!Number.isInteger(Number(v.maxAgents)) || Number(v.maxAgents) < 1) && 'Enter a whole number of 1 or more, or leave it empty for unlimited.',
    }),
  );
  const save = useAction(async () => {
    const { values: v } = form;
    await savePlan({ id: plan?.id, name: v.name, price: v.price, maxAgents: v.maxAgents, features: v.features.split('\n') });
    onSaved(v.name.trim());
  });
  const { values: v, errors: e, set } = form;

  return (
    <Modal
      title={plan ? `Edit ${plan.name}` : 'Create a plan'}
      onClose={onClose}
      footer={(
        <>
          <button className="btn btn-text" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" form="plan-form" disabled={save.busy}>{plan ? 'Save plan' : 'Create plan'}</button>
        </>
      )}
    >
      <form id="plan-form" className="form" noValidate onSubmit={(ev) => { ev.preventDefault(); if (form.check()) save.run(); }}>
        <Field label="Plan name">{(id) => <><input id={id} value={v.name} onChange={set('name')} autoFocus {...invalid(e.name, id)} /><ErrorFor id={id} error={e.name} /></>}</Field>
        <div className="form-grid-2">
          <Field label="Price per agent, per month (₺)">
            {(id) => <><input id={id} inputMode="decimal" value={v.price} onChange={set('price')} placeholder="1299" {...invalid(e.price, id)} /><ErrorFor id={id} error={e.price} /></>}
          </Field>
          <Field label="Max agents" hint="Leave empty for unlimited.">
            {(id) => <><input id={id} inputMode="numeric" value={v.maxAgents} onChange={set('maxAgents')} placeholder="Unlimited" {...invalid(e.maxAgents, id)} /><ErrorFor id={id} error={e.maxAgents} /></>}
          </Field>
        </div>
        <Field label="Included features" hint="One feature per line.">
          {(id) => <textarea id={id} rows={5} value={v.features} onChange={set('features')} placeholder={'Shared ticket inbox\nKnowledge base\nReports'} />}
        </Field>
        <Alert>{save.error}</Alert>
      </form>
    </Modal>
  );
}

export default function Plans() {
  useDocumentTitle('Subscription plans');
  const { data, loading, error } = useQuery(listPlans);
  const [editing, setEditing] = useState(null); // null, 'new' or a plan
  const [saved, setSaved] = useState('');
  const [dialog, ask] = useConfirm();

  const remove = (p) => ask({
    title: `Remove the ${p.name} plan?`,
    message: p.companies
      ? `${p.companies} ${p.companies === 1 ? 'company is' : 'companies are'} on this plan, so it cannot be removed yet. Move them to another plan first.`
      : 'New companies will not be able to choose this plan. This cannot be undone.',
    confirmLabel: 'Remove plan',
    onConfirm: async () => { await removePlan(p.id); setSaved(`${p.name} was removed.`); },
  });

  return (
    <>
      <PageHeader
        title="Subscription plans"
        subtitle="Prices are in Turkish lira, per agent, per month."
        actions={<button className="btn btn-primary" onClick={() => setEditing('new')}><Plus size={18} aria-hidden="true" /> Create plan</button>}
      />
      <Alert kind="success">{saved}</Alert>
      {loading ? <Loading /> : error ? <ErrorState error={error} /> : (
        <div className="rx-grid-3">
          {data.map((p) => (
            <div key={p.id} className="card rx-plan-card">
              <h3>{p.name}</h3>
              <div className="rx-price">{formatTL(p.price)} <span>/ agent / month</span></div>
              <p className="muted small">
                {p.maxAgents == null ? 'Unlimited agents' : `Up to ${p.maxAgents} agents`} · {p.companies} {p.companies === 1 ? 'company' : 'companies'}
              </p>
              {p.features.length ? <ul>{p.features.map((f) => <li key={f}>{f}</li>)}</ul> : <p className="muted small">No features listed.</p>}
              <div className="rx-row">
                <button className="btn btn-outline btn-sm" onClick={() => setEditing(p)}><Pencil size={14} aria-hidden="true" /> Edit</button>
                <button className="btn btn-danger-text btn-sm" onClick={() => remove(p)}><Trash2 size={14} aria-hidden="true" /> Remove</button>
              </div>
            </div>
          ))}
        </div>
      )}
      <p className="muted small" style={{ marginTop: '1rem' }}>Note: the public Pricing page still shows the built-in plans from plans.js.</p>
      {editing && (
        <PlanModal
          plan={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={(name) => { setEditing(null); setSaved(`${name} was saved.`); }}
        />
      )}
      {dialog}
    </>
  );
}
