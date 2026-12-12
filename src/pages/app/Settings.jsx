import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ExternalLink, RotateCcw } from 'lucide-react';
import { updateProfile, changePassword, updateCompany } from '../../data/api.js';
import { resetDb } from '../../data/store.js';
import { useAuth } from '../../lib/auth.jsx';
import { useAction, useDocumentTitle } from '../../lib/hooks.js';
import { PageHeader, Field, Alert, PasswordInput } from '../../components/ui.jsx';

function Saved({ show }) {
  return show ? <Alert kind="success">Saved.</Alert> : null;
}

export function ProfileCard({ user }) {
  const [form, setForm] = useState({ name: user.name, email: user.email });
  const [saved, setSaved] = useState(false);
  const action = useAction(async () => { await updateProfile(form); setSaved(true); });
  return (
    <form className="card form" onSubmit={(e) => { e.preventDefault(); setSaved(false); action.run(); }}>
      <h2 className="card-title">Your profile</h2>
      <Field label="Name">{(id) => <input id={id} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />}</Field>
      <Field label="Email">{(id) => <input id={id} type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />}</Field>
      <Alert>{action.error}</Alert>
      <Saved show={saved} />
      <div className="form-row-end"><button className="btn btn-primary" disabled={action.busy}>Save profile</button></div>
    </form>
  );
}

export function PasswordCard() {
  const [form, setForm] = useState({ current: '', next: '' });
  const [saved, setSaved] = useState(false);
  const action = useAction(async () => {
    await changePassword(form.current, form.next);
    setForm({ current: '', next: '' });
    setSaved(true);
  });
  return (
    <form className="card form" onSubmit={(e) => { e.preventDefault(); setSaved(false); action.run(); }}>
      <h2 className="card-title">Password</h2>
      <Field label="Current password">{(id) => <PasswordInput id={id} autoComplete="current-password" value={form.current} onChange={(e) => setForm({ ...form, current: e.target.value })} required />}</Field>
      <Field label="New password" hint="At least 8 characters.">{(id) => <PasswordInput id={id} autoComplete="new-password" value={form.next} onChange={(e) => setForm({ ...form, next: e.target.value })} required minLength={8} />}</Field>
      <Alert>{action.error}</Alert>
      <Saved show={saved} />
      <div className="form-row-end"><button className="btn btn-primary" disabled={action.busy}>Change password</button></div>
    </form>
  );
}

function CompanyCard({ company, canEdit }) {
  const [form, setForm] = useState({ name: company.name, slug: company.slug, supportEmail: company.supportEmail, brandColor: company.brandColor });
  const [saved, setSaved] = useState(false);
  const action = useAction(async () => { await updateCompany(form); setSaved(true); });
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const isBusiness = company.plan === 'business';
  return (
    <form className="card form" onSubmit={(e) => { e.preventDefault(); setSaved(false); action.run(); }}>
      <h2 className="card-title">Workspace and help center</h2>
      <fieldset disabled={!canEdit} className="plain">
        <Field label="Company name">{(id) => <input id={id} value={form.name} onChange={set('name')} required />}</Field>
        <Field label="Help center address" hint={`Your customers visit ${window.location.href.split('#')[0]}#/help/${form.slug || '…'}`}>
          {(id) => (
            <div className="input-prefix">
              <span>/help/</span>
              <input id={id} value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '') })} required />
            </div>
          )}
        </Field>
        <Field label="Support email" hint="Shown in your help center.">{(id) => <input id={id} type="email" value={form.supportEmail} onChange={set('supportEmail')} required />}</Field>
        <Field label="Help center color" hint={isBusiness ? 'Used for buttons and headers in your help center.' : 'Custom colors are part of the Business plan.'}>
          {(id) => <input id={id} type="color" value={form.brandColor} onChange={set('brandColor')} disabled={!isBusiness} className="color-input" />}
        </Field>
      </fieldset>
      {!canEdit && <p className="muted small">Only owners and admins can change workspace settings.</p>}
      <Alert>{action.error}</Alert>
      <Saved show={saved} />
      <div className="form-row-end">
        <a href={`#/help/${company.slug}`} target="_blank" rel="noreferrer" className="btn btn-text push-left"><ExternalLink size={16} aria-hidden="true" /> Open help center</a>
        {canEdit && <button className="btn btn-primary" disabled={action.busy}>Save workspace</button>}
      </div>
    </form>
  );
}

export default function Settings() {
  useDocumentTitle('Settings');
  const { me } = useAuth();
  const navigate = useNavigate();
  const canEdit = me.user.role === 'owner' || me.user.role === 'admin';

  const reset = async () => {
    if (!window.confirm('Reset all Deskora data in this browser? Every workspace, ticket and account created here will be deleted and the demo data restored.')) return;
    await resetDb();
    navigate('/');
  };

  return (
    <>
      <PageHeader title="Settings" />
      <div className="settings-grid">
        <CompanyCard key={me.company.id + me.company.slug} company={me.company} canEdit={canEdit} />
        <div className="stack">
          <ProfileCard user={me.user} />
          <PasswordCard />
        </div>
      </div>
      <div className="card danger-zone">
        <div>
          <h2 className="card-title">Demo data</h2>
          <p className="muted">Deskora has no server yet. All data is saved in this browser only. Resetting restores the demo workspace.</p>
        </div>
        <button className="btn btn-danger" onClick={reset}><RotateCcw size={16} aria-hidden="true" /> Reset all data</button>
      </div>
    </>
  );
}
