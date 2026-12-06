import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { createTicket, listTeam, listCustomers } from '../../data/api.js';
import { useQuery, useAction, useDocumentTitle } from '../../lib/hooks.js';
import { PageHeader, Field, Alert } from '../../components/ui.jsx';

export default function NewTicket() {
  useDocumentTitle('New ticket');
  const navigate = useNavigate();
  const { data: team } = useQuery(listTeam);
  const { data: customers } = useQuery(() => listCustomers());
  const [form, setForm] = useState({ customerEmail: '', customerName: '', subject: '', body: '', priority: 'medium', assigneeId: '' });
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const action = useAction(async () => {
    const t = await createTicket(form);
    navigate(`/app/tickets/${t.id}`);
  });

  const onEmail = (e) => {
    const email = e.target.value;
    const known = customers?.find((c) => c.email.toLowerCase() === email.toLowerCase());
    setForm({ ...form, customerEmail: email, customerName: known ? known.name : form.customerName });
  };

  return (
    <>
      <Link to="/app/tickets" className="back-link"><ArrowLeft size={16} aria-hidden="true" /> Tickets</Link>
      <PageHeader title="New ticket" subtitle="Log a request you received by phone, chat or email." />
      <form className="card form narrow" onSubmit={(e) => { e.preventDefault(); action.run(); }}>
        <div className="form-grid-2">
          <Field label="Customer email" hint="Existing customers are matched by email.">
            {(id) => (
              <>
                <input id={id} type="email" list="customer-emails" value={form.customerEmail} onChange={onEmail} required />
                <datalist id="customer-emails">
                  {customers?.map((c) => <option key={c.id} value={c.email}>{c.name}</option>)}
                </datalist>
              </>
            )}
          </Field>
          <Field label="Customer name">
            {(id) => <input id={id} value={form.customerName} onChange={set('customerName')} />}
          </Field>
        </div>
        <Field label="Subject">
          {(id) => <input id={id} value={form.subject} onChange={set('subject')} required />}
        </Field>
        <Field label="What did the customer ask?">
          {(id) => <textarea id={id} rows={6} value={form.body} onChange={set('body')} required />}
        </Field>
        <div className="form-grid-2">
          <Field label="Priority">
            {(id) => (
              <select id={id} value={form.priority} onChange={set('priority')}>
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="urgent">Urgent</option>
              </select>
            )}
          </Field>
          <Field label="Assignee">
            {(id) => (
              <select id={id} value={form.assigneeId} onChange={set('assigneeId')}>
                <option value="">Unassigned</option>
                {team?.members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
              </select>
            )}
          </Field>
        </div>
        <Alert>{action.error}</Alert>
        <div className="form-row-end">
          <Link to="/app/tickets" className="btn btn-text">Cancel</Link>
          <button className="btn btn-primary" disabled={action.busy}>Create ticket</button>
        </div>
      </form>
    </>
  );
}
