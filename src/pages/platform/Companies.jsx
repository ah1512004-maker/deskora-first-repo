import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Plus, Search, Building2 } from 'lucide-react';
import { listCompanies, addCompany, setCompanySuspended, listPlans } from '../../data/platformApi.js';
import { useQuery, useAction, useDocumentTitle } from '../../lib/hooks.js';
import { formatDate } from '../../lib/format.js';
import { PageHeader, Loading, ErrorState, EmptyState, Modal, Field, Alert } from '../../components/ui.jsx';
import {
  CompanyStatusBadge, useConfirm, useForm, isEmail, invalid, ErrorFor,
} from '../../components/roleUi.jsx';

function AddCompanyModal({ onClose, onAdded }) {
  const { data: plans } = useQuery(listPlans);
  const form = useForm(
    { name: '', supportEmail: '', plan: 'starter', ownerName: '', ownerEmail: '', trial: true },
    (v) => ({
      name: !v.name.trim() && 'Enter the company name.',
      supportEmail: !v.supportEmail.trim() ? 'Enter the support email.' : !isEmail(v.supportEmail) && 'Enter a valid email, like support@company.com.',
      plan: !v.plan && 'Choose a plan.',
      ownerName: !v.ownerName.trim() && 'Enter the name of the company admin.',
      ownerEmail: !v.ownerEmail.trim() ? 'Enter the admin email.' : !isEmail(v.ownerEmail) && 'Enter a valid email, like name@company.com.',
    }),
  );
  const save = useAction(async () => {
    const company = await addCompany(form.values);
    onAdded(company);
  });
  const { values: v, errors: e, set } = form;

  return (
    <Modal
      title="Add a company"
      onClose={onClose}
      footer={(
        <>
          <button className="btn btn-text" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" form="add-company" disabled={save.busy}>Add company</button>
        </>
      )}
    >
      <form id="add-company" className="form" noValidate onSubmit={(ev) => { ev.preventDefault(); if (form.check()) save.run(); }}>
        <Field label="Company name">{(id) => <><input id={id} value={v.name} onChange={set('name')} autoFocus {...invalid(e.name, id)} /><ErrorFor id={id} error={e.name} /></>}</Field>
        <Field label="Support email">{(id) => <><input id={id} type="email" value={v.supportEmail} onChange={set('supportEmail')} {...invalid(e.supportEmail, id)} /><ErrorFor id={id} error={e.supportEmail} /></>}</Field>
        <Field label="Plan">
          {(id) => (
            <select id={id} value={v.plan} onChange={set('plan')} {...invalid(e.plan, id)}>
              {plans?.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          )}
        </Field>
        <div className="form-grid-2">
          <Field label="Company admin name">{(id) => <><input id={id} value={v.ownerName} onChange={set('ownerName')} {...invalid(e.ownerName, id)} /><ErrorFor id={id} error={e.ownerName} /></>}</Field>
          <Field label="Company admin email">{(id) => <><input id={id} type="email" value={v.ownerEmail} onChange={set('ownerEmail')} {...invalid(e.ownerEmail, id)} /><ErrorFor id={id} error={e.ownerEmail} /></>}</Field>
        </div>
        <label className="rx-check"><input type="checkbox" checked={v.trial} onChange={set('trial')} /> Start with a 14-day free trial</label>
        <p className="field-hint">The admin gets a demo invitation. No email is sent and no password is created.</p>
        <Alert>{save.error}</Alert>
      </form>
    </Modal>
  );
}

export default function Companies() {
  useDocumentTitle('Companies');
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const q = params.get('q') ?? '';
  const status = params.get('status') ?? 'all';
  const { data, loading, error } = useQuery(() => listCompanies({ q, status }), [q, status]);
  const [adding, setAdding] = useState(false);
  const [added, setAdded] = useState('');
  const [dialog, ask] = useConfirm();
  const reactivate = useAction((c) => setCompanySuspended(c.id, false));

  const setFilter = (key, value) => {
    const next = new URLSearchParams(params);
    if (!value || value === 'all') next.delete(key); else next.set(key, value);
    setParams(next, { replace: true });
  };

  const suspend = (c) => ask({
    title: `Suspend ${c.name}?`,
    message: `${c.name}'s team will lose access to their workspace until you reactivate it. Their data is kept.`,
    confirmLabel: 'Suspend company',
    onConfirm: () => setCompanySuspended(c.id, true),
  });

  return (
    <>
      <PageHeader
        title="Companies"
        subtitle="Every company that uses Deskora."
        actions={<button className="btn btn-primary" onClick={() => setAdding(true)}><Plus size={18} aria-hidden="true" /> Add company</button>}
      />
      <Alert kind="success">{added}</Alert>
      <Alert>{reactivate.error}</Alert>

      <div className="filters">
        <label className="search">
          <Search size={16} aria-hidden="true" />
          <input type="search" placeholder="Search by name, email or plan" aria-label="Search companies" value={q} onChange={(e) => setFilter('q', e.target.value)} />
        </label>
        <select aria-label="Status" value={status} onChange={(e) => setFilter('status', e.target.value)}>
          <option value="all">All statuses</option>
          <option value="active">Active</option>
          <option value="trial">Trial</option>
          <option value="suspended">Suspended</option>
        </select>
      </div>

      {loading ? <Loading /> : error ? <ErrorState error={error} /> : data.length === 0 ? (
        <div className="card"><EmptyState icon={Building2} title="No companies match">Try another status or clear the search.</EmptyState></div>
      ) : (
        <div className="card flush">
          <table className="table">
            <thead>
              <tr>
                <th scope="col">Company</th>
                <th scope="col">Plan</th>
                <th scope="col" className="num">Agents</th>
                <th scope="col" className="num">Tickets</th>
                <th scope="col">Joined</th>
                <th scope="col">Status</th>
                <th scope="col"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {data.map((c) => (
                <tr key={c.id} className="clickable" onClick={() => navigate(`/app/super-admin/companies/${c.id}`)}>
                  <td>
                    <Link to={`/app/super-admin/companies/${c.id}`} className="ticket-link" onClick={(e) => e.stopPropagation()}>{c.name}</Link>
                    <span className="sub">{c.supportEmail}</span>
                  </td>
                  <td data-label="Plan">{c.plan.name}</td>
                  <td data-label="Agents" className="num">{c.agents}</td>
                  <td data-label="Tickets" className="num">{c.tickets}</td>
                  <td data-label="Joined" className="nowrap">{formatDate(c.createdAt)}</td>
                  <td data-label="Status"><CompanyStatusBadge status={c.status} /></td>
                  <td className="num" onClick={(e) => e.stopPropagation()}>
                    {c.status === 'suspended' ? (
                      <button className="btn btn-outline btn-sm" onClick={() => reactivate.run(c)} disabled={reactivate.busy}>Reactivate</button>
                    ) : (
                      <button className="btn btn-danger-text btn-sm" onClick={() => suspend(c)}>Suspend</button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {adding && (
        <AddCompanyModal
          onClose={() => setAdding(false)}
          onAdded={(c) => { setAdding(false); setAdded(`${c.name} was added.`); }}
        />
      )}
      {dialog}
    </>
  );
}
