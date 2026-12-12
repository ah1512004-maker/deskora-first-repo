import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Pencil } from 'lucide-react';
import { listTeamMembers, inviteAgent, editAgent, setAgentActive } from '../../data/companyApi.js';
import { useQuery, useAction, useDocumentTitle } from '../../lib/hooks.js';
import { ROLE_LABELS } from '../../lib/format.js';
import { PageHeader, Loading, ErrorState, Avatar, Modal, Field, Alert } from '../../components/ui.jsx';
import { UserStatusBadge, useConfirm, useForm, isEmail, invalid, ErrorFor } from '../../components/roleUi.jsx';

const ROLE_NAMES = { ...ROLE_LABELS, admin: 'Company admin', agent: 'Support agent' };

function MemberModal({ member, onClose, onDone }) {
  const editing = Boolean(member);
  const form = useForm(
    { name: member?.name ?? '', email: member?.email ?? '', role: member?.role ?? 'agent' },
    (v) => ({
      name: !v.name.trim() && 'Enter a name.',
      email: !v.email.trim() ? 'Enter an email.' : !isEmail(v.email) && 'Enter a valid email, like name@company.com.',
    }),
  );
  const save = useAction(async () => {
    if (editing) {
      await editAgent(member.id, form.values);
      onDone(`${form.values.name.trim()} was updated.`);
    } else {
      await inviteAgent(form.values);
      onDone(`An invitation was prepared for ${form.values.email.trim()} (demo: no email is sent).`);
    }
  });
  const { values: v, errors: e, set } = form;
  const roleLocked = member?.role === 'owner' || member?.isMe;

  return (
    <Modal
      title={editing ? `Edit ${member.name}` : 'Invite an agent'}
      onClose={onClose}
      footer={(
        <>
          <button className="btn btn-text" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" form="member-form" disabled={save.busy}>{editing ? 'Save changes' : 'Send invitation'}</button>
        </>
      )}
    >
      <form id="member-form" className="form" noValidate onSubmit={(ev) => { ev.preventDefault(); if (form.check()) save.run(); }}>
        <Field label="Name">{(id) => <><input id={id} value={v.name} onChange={set('name')} autoFocus {...invalid(e.name, id)} /><ErrorFor id={id} error={e.name} /></>}</Field>
        <Field label="Email">{(id) => <><input id={id} type="email" value={v.email} onChange={set('email')} {...invalid(e.email, id)} /><ErrorFor id={id} error={e.email} /></>}</Field>
        <Field label="Role" hint={roleLocked ? 'This role cannot be changed here.' : 'Company admins manage the team, settings and billing. Support agents answer tickets.'}>
          {(id) => (
            <select id={id} value={v.role} onChange={set('role')} disabled={roleLocked}>
              {member?.role === 'owner' && <option value="owner">Owner</option>}
              <option value="agent">Support agent</option>
              <option value="admin">Company admin</option>
            </select>
          )}
        </Field>
        <Alert>{save.error}</Alert>
      </form>
    </Modal>
  );
}

export default function TeamManagement() {
  useDocumentTitle('Team management');
  const { data, loading, error } = useQuery(listTeamMembers);
  const [modal, setModal] = useState(null); // 'new' or a member
  const [notice, setNotice] = useState('');
  const [dialog, ask] = useConfirm();
  const reactivate = useAction(async (m) => {
    await setAgentActive(m.id, true);
    setNotice(`${m.name} is active again.`);
  });

  if (loading && !data) return <Loading />;
  if (error) return <ErrorState error={error} />;

  const full = data.maxAgents != null && data.seatsUsed >= data.maxAgents;
  const deactivate = (m) => ask({
    title: `Deactivate ${m.name}?`,
    message: `${m.name} will not be able to log in.${m.openTickets ? ` Their ${m.openTickets} open ${m.openTickets === 1 ? 'ticket' : 'tickets'} will become unassigned.` : ''} You can reactivate them later.`,
    confirmLabel: 'Deactivate',
    onConfirm: async () => { await setAgentActive(m.id, false); setNotice(`${m.name} was deactivated.`); },
  });

  return (
    <>
      <PageHeader
        title="Team management"
        subtitle={`${data.seatsUsed} of ${data.maxAgents ?? 'unlimited'} seats used on the ${data.planName} plan`}
        actions={(
          <button className="btn btn-primary" onClick={() => setModal('new')} disabled={full} title={full ? 'All seats on your plan are used' : undefined}>
            <Plus size={18} aria-hidden="true" /> Invite agent
          </button>
        )}
      />
      {full && <Alert kind="info">All seats on your plan are used. <Link to="/app/company-admin/subscription">Request a bigger plan</Link> to invite more people.</Alert>}
      <Alert kind="success">{notice}</Alert>
      <Alert>{reactivate.error}</Alert>

      <div className="card flush">
        <table className="table">
          <thead>
            <tr>
              <th scope="col">Name</th>
              <th scope="col">Role</th>
              <th scope="col">Status</th>
              <th scope="col" className="num">Open tickets</th>
              <th scope="col"><span className="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody>
            {data.members.map((m) => (
              <tr key={m.id}>
                <td>
                  <span className="who">
                    <Avatar name={m.name} color={m.color} size={32} />
                    <span><strong>{m.name}{m.isMe ? ' (you)' : ''}</strong><span className="sub">{m.email}</span></span>
                  </span>
                </td>
                <td data-label="Role">{ROLE_NAMES[m.role]}</td>
                <td data-label="Status"><UserStatusBadge status={m.status} disabledLabel="Deactivated" /></td>
                <td data-label="Open tickets" className="num">{m.openTickets}</td>
                <td className="num nowrap">
                  <button className="btn btn-text btn-sm" onClick={() => setModal(m)} aria-label={`Edit ${m.name}`}><Pencil size={14} aria-hidden="true" /> Edit</button>
                  {!m.isMe && m.role !== 'owner' && (m.status === 'disabled'
                    ? <button className="btn btn-outline btn-sm" onClick={() => reactivate.run(m)} disabled={reactivate.busy}>Reactivate</button>
                    : <button className="btn btn-danger-text btn-sm" onClick={() => deactivate(m)}>Deactivate</button>)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {modal && (
        <MemberModal
          member={modal === 'new' ? null : modal}
          onClose={() => setModal(null)}
          onDone={(msg) => { setModal(null); setNotice(msg); }}
        />
      )}
      {dialog}
    </>
  );
}
