import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Search, Users, Pencil } from 'lucide-react';
import { listCustomers, getCustomer, saveCustomer } from '../../data/api.js';
import { useQuery, useAction, useDocumentTitle } from '../../lib/hooks.js';
import { timeAgo, formatDate } from '../../lib/format.js';
import {
  PageHeader, Loading, ErrorState, Avatar, EmptyState, Modal, Field, Alert, StatusBadge,
} from '../../components/ui.jsx';

function CustomerForm({ customer, onClose }) {
  const [form, setForm] = useState({ name: customer?.name ?? '', email: customer?.email ?? '', org: customer?.org ?? '' });
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const action = useAction(async () => {
    await saveCustomer({ id: customer?.id, ...form });
    onClose();
  });
  return (
    <Modal
      title={customer ? 'Edit customer' : 'Add customer'}
      onClose={onClose}
      footer={(
        <>
          <button className="btn btn-text" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" form="customer-form" disabled={action.busy}>Save</button>
        </>
      )}
    >
      <form id="customer-form" className="form" onSubmit={(e) => { e.preventDefault(); action.run(); }}>
        <Field label="Name">{(id) => <input id={id} value={form.name} onChange={set('name')} required autoFocus />}</Field>
        <Field label="Email">{(id) => <input id={id} type="email" value={form.email} onChange={set('email')} required />}</Field>
        <Field label="Company">{(id) => <input id={id} value={form.org} onChange={set('org')} />}</Field>
        <Alert>{action.error}</Alert>
      </form>
    </Modal>
  );
}

function CustomerDetail({ id, onClose, onEdit }) {
  const { data, loading, error } = useQuery(() => getCustomer(id), [id]);
  return (
    <Modal title="Customer" onClose={onClose} wide>
      {loading ? <Loading /> : error ? <ErrorState error={error} /> : (
        <>
          <div className="who who-lg">
            <Avatar name={data.customer.name} color="#5a6b7d" size={48} />
            <div>
              <strong>{data.customer.name}</strong>
              <span className="sub">{data.customer.email}{data.customer.org ? ` · ${data.customer.org}` : ''}</span>
              <span className="sub">Customer since {formatDate(data.customer.createdAt)}</span>
            </div>
            <button className="btn btn-outline btn-sm push-right" onClick={onEdit}><Pencil size={14} aria-hidden="true" /> Edit</button>
          </div>
          <h3 className="side-sub">Tickets ({data.tickets.length})</h3>
          {data.tickets.length === 0 ? <p className="muted">No tickets yet.</p> : (
            <ul className="mini-list">
              {data.tickets.map((t) => (
                <li key={t.id}>
                  <Link to={`/app/tickets/${t.id}`}>#{t.number} {t.subject}</Link>
                  <StatusBadge status={t.status} />
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </Modal>
  );
}

export default function Customers() {
  useDocumentTitle('Customers');
  const [q, setQ] = useState('');
  const [editing, setEditing] = useState(null); // null | 'new' | customer
  const [viewing, setViewing] = useState(null);
  const { data, loading, error } = useQuery(() => listCustomers(q), [q]);

  return (
    <>
      <PageHeader
        title="Customers"
        subtitle="People who have contacted your team."
        actions={<button className="btn btn-primary" onClick={() => setEditing('new')}><Plus size={18} aria-hidden="true" /> Add customer</button>}
      />
      <div className="filters">
        <label className="search">
          <Search size={16} aria-hidden="true" />
          <input type="search" placeholder="Search name, email or company" aria-label="Search customers" value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
      </div>

      {loading ? <Loading /> : error ? <ErrorState error={error} /> : data.length === 0 ? (
        <div className="card"><EmptyState icon={Users} title={q ? 'No customers match' : 'No customers yet'}>Customers are added automatically when they send a request.</EmptyState></div>
      ) : (
        <div className="card flush">
          <table className="table">
            <thead>
              <tr>
                <th scope="col">Name</th>
                <th scope="col">Company</th>
                <th scope="col" className="num">Tickets</th>
                <th scope="col" className="num">Open</th>
                <th scope="col">Last activity</th>
              </tr>
            </thead>
            <tbody>
              {data.map((c) => (
                <tr key={c.id} className="clickable" onClick={() => setViewing(c.id)}>
                  <td>
                    <span className="who">
                      <Avatar name={c.name} color="#5a6b7d" size={28} />
                      <span>
                        <button className="ticket-link as-link" onClick={(e) => { e.stopPropagation(); setViewing(c.id); }}>{c.name}</button>
                        <span className="sub">{c.email}</span>
                      </span>
                    </span>
                  </td>
                  <td data-label="Company">{c.org || <span className="muted">—</span>}</td>
                  <td data-label="Tickets" className="num">{c.ticketCount}</td>
                  <td data-label="Open" className="num">{c.openCount}</td>
                  <td data-label="Last activity" className="nowrap">{timeAgo(c.lastActivity)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {viewing && !editing && (
        <CustomerDetail
          id={viewing}
          onClose={() => setViewing(null)}
          onEdit={() => setEditing(data.find((c) => c.id === viewing))}
        />
      )}
      {editing && <CustomerForm customer={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
    </>
  );
}
