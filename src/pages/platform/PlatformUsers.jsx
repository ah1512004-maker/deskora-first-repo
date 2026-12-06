import { useState } from 'react';
import { Plus, Search, UsersRound } from 'lucide-react';
import {
  listPlatformUsers, invitePlatformUser, changePlatformUserRole, setPlatformUserDisabled, listCompaniesForSelect,
  STAFF_ROLES, COMPANY_ADMIN_ROLES,
} from '../../data/platformApi.js';
import { useQuery, useAction, useDocumentTitle } from '../../lib/hooks.js';
import { PageHeader, Loading, ErrorState, EmptyState, Avatar, Modal, Field, Alert } from '../../components/ui.jsx';
import { UserStatusBadge, useConfirm, useForm, isEmail, invalid, ErrorFor } from '../../components/roleUi.jsx';

function InviteModal({ onClose, onDone }) {
  const { data: companies } = useQuery(listCompaniesForSelect);
  const form = useForm(
    { name: '', email: '', role: 'support', companyId: '' },
    (v) => ({
      name: !v.name.trim() && 'Enter a name.',
      email: !v.email.trim() ? 'Enter an email.' : !isEmail(v.email) && 'Enter a valid email, like name@company.com.',
      companyId: v.role in COMPANY_ADMIN_ROLES && !v.companyId && 'Choose the company this admin belongs to.',
    }),
  );
  const save = useAction(async () => {
    await invitePlatformUser(form.values);
    onDone(`An invitation was prepared for ${form.values.email.trim()} (demo: no email is sent).`);
  });
  const { values: v, errors: e, set } = form;
  const isCompanyRole = v.role in COMPANY_ADMIN_ROLES;

  return (
    <Modal
      title="Invite a user"
      onClose={onClose}
      footer={(
        <>
          <button className="btn btn-text" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" form="invite-user" disabled={save.busy}>Send invitation</button>
        </>
      )}
    >
      <form id="invite-user" className="form" noValidate onSubmit={(ev) => { ev.preventDefault(); if (form.check()) save.run(); }}>
        <Field label="Name">{(id) => <><input id={id} value={v.name} onChange={set('name')} autoFocus {...invalid(e.name, id)} /><ErrorFor id={id} error={e.name} /></>}</Field>
        <Field label="Email">{(id) => <><input id={id} type="email" value={v.email} onChange={set('email')} {...invalid(e.email, id)} /><ErrorFor id={id} error={e.email} /></>}</Field>
        <Field label="Role">
          {(id) => (
            <select id={id} value={v.role} onChange={set('role')}>
              <optgroup label="Deskora staff">
                {Object.entries(STAFF_ROLES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </optgroup>
              <optgroup label="A company's admin">
                {Object.entries(COMPANY_ADMIN_ROLES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </optgroup>
            </select>
          )}
        </Field>
        {isCompanyRole && (
          <Field label="Company">
            {(id) => (
              <>
                <select id={id} value={v.companyId} onChange={set('companyId')} {...invalid(e.companyId, id)}>
                  <option value="">Choose a company…</option>
                  {companies?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
                <ErrorFor id={id} error={e.companyId} />
              </>
            )}
          </Field>
        )}
        <Alert>{save.error}</Alert>
      </form>
    </Modal>
  );
}

export default function PlatformUsers() {
  useDocumentTitle('Platform users');
  const [q, setQ] = useState('');
  const [kind, setKind] = useState('all');
  const { data, loading, error } = useQuery(() => listPlatformUsers({ q, kind }), [q, kind]);
  const [inviting, setInviting] = useState(false);
  const [notice, setNotice] = useState('');
  const [dialog, ask] = useConfirm();
  const changeRole = useAction((u, role) => changePlatformUserRole(u.kind, u.id, role));
  const enable = useAction((u) => setPlatformUserDisabled(u.kind, u.id, false));

  const disable = (u) => ask({
    title: `Disable ${u.name}?`,
    message: `${u.name} will not be able to log in until you enable them again.`,
    confirmLabel: 'Disable user',
    onConfirm: () => setPlatformUserDisabled(u.kind, u.id, true),
  });

  return (
    <>
      <PageHeader
        title="Platform users"
        subtitle="Deskora staff and each company's admins. Agents and customers are managed by each company."
        actions={<button className="btn btn-primary" onClick={() => setInviting(true)}><Plus size={18} aria-hidden="true" /> Invite user</button>}
      />
      <Alert kind="success">{notice}</Alert>
      <Alert>{changeRole.error || enable.error}</Alert>

      <div className="filters">
        <label className="search">
          <Search size={16} aria-hidden="true" />
          <input type="search" placeholder="Search by name, email or company" aria-label="Search users" value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
        <select aria-label="Type of user" value={kind} onChange={(e) => setKind(e.target.value)}>
          <option value="all">Everyone</option>
          <option value="staff">Deskora staff</option>
          <option value="company">Company admins</option>
        </select>
      </div>

      {loading ? <Loading /> : error ? <ErrorState error={error} /> : data.length === 0 ? (
        <div className="card"><EmptyState icon={UsersRound} title="No users match">Clear the search to see everyone.</EmptyState></div>
      ) : (
        <div className="card flush">
          <table className="table">
            <thead>
              <tr>
                <th scope="col">User</th>
                <th scope="col">Role</th>
                <th scope="col">Company</th>
                <th scope="col">Status</th>
                <th scope="col"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {data.map((u) => {
                const roles = u.kind === 'staff' ? STAFF_ROLES : COMPANY_ADMIN_ROLES;
                return (
                  <tr key={u.key}>
                    <td>
                      <span className="who">
                        <Avatar name={u.name} color={u.color} size={30} />
                        <span><strong>{u.name}{u.isMe ? ' (you)' : ''}</strong><span className="sub">{u.email}</span></span>
                      </span>
                    </td>
                    <td data-label="Role">
                      {u.isMe ? u.roleLabel : (
                        <select aria-label={`Role for ${u.name}`} value={u.role} onChange={(e) => changeRole.run(u, e.target.value)} disabled={changeRole.busy}>
                          {Object.entries(roles).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                        </select>
                      )}
                    </td>
                    <td data-label="Company">{u.company}</td>
                    <td data-label="Status"><UserStatusBadge status={u.status} /></td>
                    <td className="num">
                      {!u.isMe && (u.status === 'disabled'
                        ? <button className="btn btn-outline btn-sm" onClick={() => enable.run(u)} disabled={enable.busy}>Enable</button>
                        : <button className="btn btn-danger-text btn-sm" onClick={() => disable(u)}>Disable</button>)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {inviting && <InviteModal onClose={() => setInviting(false)} onDone={(msg) => { setInviting(false); setNotice(msg); }} />}
      {dialog}
    </>
  );
}
