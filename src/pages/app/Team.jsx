import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Copy, Check } from 'lucide-react';
import { listTeam, inviteMember, updateMemberRole, removeMember } from '../../data/api.js';
import { useAuth } from '../../lib/auth.jsx';
import { useQuery, useAction, useDocumentTitle } from '../../lib/hooks.js';
import { ROLE_LABELS, formatDate } from '../../lib/format.js';
import {
  PageHeader, Loading, ErrorState, Avatar, Modal, Field, Alert,
} from '../../components/ui.jsx';

function InviteModal({ onClose }) {
  const [form, setForm] = useState({ name: '', email: '', role: 'agent' });
  const [result, setResult] = useState(null);
  const [copied, setCopied] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const action = useAction(async () => setResult(await inviteMember(form)));

  if (result) {
    const text = `Log in at ${window.location.href.split('#')[0]}#/login\nEmail: ${result.member.email}\nTemporary password: ${result.tempPassword}`;
    return (
      <Modal title="Member added" onClose={onClose} footer={<button className="btn btn-primary" onClick={onClose}>Done</button>}>
        <p>{result.member.name} can now log in. Share these details with them. The password is only shown once.</p>
        <pre className="credentials">{text}</pre>
        <button
          className="btn btn-outline btn-sm"
          onClick={() => navigator.clipboard?.writeText(text).then(() => setCopied(true))}
        >
          {copied ? <><Check size={14} aria-hidden="true" /> Copied</> : <><Copy size={14} aria-hidden="true" /> Copy details</>}
        </button>
      </Modal>
    );
  }

  return (
    <Modal
      title="Invite a team member"
      onClose={onClose}
      footer={(
        <>
          <button className="btn btn-text" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" form="invite-form" disabled={action.busy}>Add member</button>
        </>
      )}
    >
      <form id="invite-form" className="form" onSubmit={(e) => { e.preventDefault(); action.run(); }}>
        <Field label="Name">{(id) => <input id={id} value={form.name} onChange={set('name')} required autoFocus />}</Field>
        <Field label="Email">{(id) => <input id={id} type="email" value={form.email} onChange={set('email')} required />}</Field>
        <Field label="Role" hint="Admins can manage the team, settings and see billing. Agents work on tickets.">
          {(id) => (
            <select id={id} value={form.role} onChange={set('role')}>
              <option value="agent">Agent</option>
              <option value="admin">Admin</option>
            </select>
          )}
        </Field>
        <Alert>{action.error}</Alert>
      </form>
    </Modal>
  );
}

export default function Team() {
  useDocumentTitle('Team');
  const { me } = useAuth();
  const { data, loading, error } = useQuery(listTeam);
  const [inviting, setInviting] = useState(false);
  const change = useAction((id, role) => updateMemberRole(id, role));
  const remove = useAction(async (m) => {
    if (window.confirm(`Remove ${m.name}? Their open tickets will become unassigned.`)) await removeMember(m.id);
  });
  const canManage = me.user.role === 'owner' || me.user.role === 'admin';

  if (loading) return <Loading />;
  if (error) return <ErrorState error={error} />;

  const full = data.seatsUsed >= data.maxAgents;
  const seatsText = Number.isFinite(data.maxAgents) ? `${data.seatsUsed} of ${data.maxAgents} seats used` : `${data.seatsUsed} seats used`;

  return (
    <>
      <PageHeader
        title="Team"
        subtitle={seatsText}
        actions={canManage && (
          <button className="btn btn-primary" onClick={() => setInviting(true)} disabled={full} title={full ? 'All seats on your plan are used' : undefined}>
            <Plus size={18} aria-hidden="true" /> Invite member
          </button>
        )}
      />
      {full && canManage && (
        <Alert kind="info">
          All seats on your plan are used. {me.user.role === 'owner' ? <Link to="/app/billing">Upgrade your plan</Link> : 'Ask the owner to upgrade the plan'} to add more people.
        </Alert>
      )}
      <Alert>{change.error || remove.error}</Alert>

      <div className="card flush">
        <table className="table">
          <thead>
            <tr>
              <th scope="col">Member</th>
              <th scope="col">Role</th>
              <th scope="col" className="num">Open tickets</th>
              <th scope="col">Joined</th>
              {canManage && <th scope="col"><span className="sr-only">Actions</span></th>}
            </tr>
          </thead>
          <tbody>
            {data.members.map((m) => (
              <tr key={m.id}>
                <td>
                  <span className="who">
                    <Avatar name={m.name} color={m.color} size={32} />
                    <span><strong>{m.name}{m.id === me.user.id ? ' (you)' : ''}</strong><span className="sub">{m.email}</span></span>
                  </span>
                </td>
                <td data-label="Role">
                  {canManage && m.role !== 'owner' && m.id !== me.user.id ? (
                    <select aria-label={`Role for ${m.name}`} value={m.role} onChange={(e) => change.run(m.id, e.target.value)}>
                      <option value="agent">Agent</option>
                      <option value="admin">Admin</option>
                    </select>
                  ) : ROLE_LABELS[m.role]}
                </td>
                <td data-label="Open tickets" className="num">{m.openTickets}</td>
                <td data-label="Joined" className="nowrap">{formatDate(m.createdAt)}</td>
                {canManage && (
                  <td className="num">
                    {m.role !== 'owner' && m.id !== me.user.id && (
                      <button className="btn btn-danger-text btn-sm" onClick={() => remove.run(m)}>Remove</button>
                    )}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {inviting && <InviteModal onClose={() => setInviting(false)} />}
    </>
  );
}
