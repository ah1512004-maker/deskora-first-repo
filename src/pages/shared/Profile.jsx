// Shared profile page for all four roles: /app/profile
// Reuses the profile and password cards from Settings.
import { useState } from 'react';
import { LogOut } from 'lucide-react';
import { updateProfile, updatePreferences } from '../../data/api.js';
import { NOTIFICATION_TYPES, defaultPrefs, ROLE_GROUPS, roleGroup } from '../../data/roles.js';
import { useAuth, useLogout } from '../../lib/auth.jsx';
import { useAction, useDocumentTitle } from '../../lib/hooks.js';
import { useTheme } from '../../lib/theme.jsx';
import { useToast } from '../../lib/toast.jsx';
import { formatDate, ROLE_LABELS } from '../../lib/format.js';
import { PageHeader, Avatar, Field, Alert } from '../../components/ui.jsx';
import { ProfileCard, PasswordCard } from '../app/Settings.jsx';

const AVATAR_COLORS = ['#7c3aed', '#4338ca', '#2f6f8f', '#0f766e', '#3d7a5c', '#b45309', '#be185d', '#5a6b7d'];

function AvatarCard({ user }) {
  const toast = useToast();
  const pick = useAction(async (color) => {
    await updateProfile({ name: user.name, email: user.email, color });
    toast('Avatar color updated');
  });
  return (
    <div className="card profile-hero">
      <Avatar name={user.name} color={user.color} size={72} />
      <div>
        <h2>{user.name}</h2>
        <p className="muted">{user.email}</p>
        <p className="muted small">{ROLE_GROUPS[roleGroup(user.role)].label} · {ROLE_LABELS[user.role]} · joined {formatDate(user.createdAt)}</p>
        <div className="swatches" role="radiogroup" aria-label="Avatar color">
          {AVATAR_COLORS.map((c) => (
            <button
              key={c}
              type="button"
              role="radio"
              aria-checked={user.color === c}
              aria-label={`Color ${c}`}
              className={`swatch${user.color === c ? ' active' : ''}`}
              style={{ background: c }}
              onClick={() => pick.run(c)}
            />
          ))}
        </div>
        <Alert>{pick.error}</Alert>
      </div>
    </div>
  );
}

function PreferencesCard({ user }) {
  const toast = useToast();
  const { pref, setPref } = useTheme();
  const [prefs, setPrefs] = useState({ ...defaultPrefs(), ...user.prefs, notifications: { ...defaultPrefs().notifications, ...user.prefs?.notifications } });
  const save = useAction(async () => {
    await updatePreferences(prefs);
    toast('Preferences saved');
  });
  const toggle = (type) => setPrefs({ ...prefs, notifications: { ...prefs.notifications, [type]: !prefs.notifications[type] } });

  return (
    <form className="card form" onSubmit={(e) => { e.preventDefault(); save.run(); }}>
      <h2 className="card-title">Preferences</h2>

      <Field label="Theme">
        {(id) => (
          <div className="segmented" id={id} role="radiogroup" aria-label="Theme">
            {['light', 'dark', 'system'].map((t) => (
              <button key={t} type="button" role="radio" aria-checked={pref === t} className={pref === t ? 'active' : ''} onClick={() => setPref(t)}>
                {t === 'system' ? 'System' : t[0].toUpperCase() + t.slice(1)}
              </button>
            ))}
          </div>
        )}
      </Field>

      <div className="form-grid-2">
        <Field label="Language">
          {(id) => (
            <select id={id} value={prefs.language} onChange={(e) => setPrefs({ ...prefs, language: e.target.value })}>
              <option value="en">English</option>
            </select>
          )}
        </Field>
        <Field label="Time zone">
          {(id) => <input id={id} value={prefs.timezone} onChange={(e) => setPrefs({ ...prefs, timezone: e.target.value })} />}
        </Field>
      </div>

      <fieldset className="plain">
        <legend className="field-legend">Notify me about</legend>
        <div className="check-list">
          {Object.entries(NOTIFICATION_TYPES).map(([type, label]) => (
            <label key={type} className="check">
              <input type="checkbox" checked={prefs.notifications[type] !== false} onChange={() => toggle(type)} />
              {label}
            </label>
          ))}
        </div>
      </fieldset>

      <Field label="Email summary" hint="Simulated: Deskora does not send emails yet.">
        {(id) => (
          <select id={id} value={prefs.emailDigest} onChange={(e) => setPrefs({ ...prefs, emailDigest: e.target.value })}>
            <option value="off">Off</option>
            <option value="daily">Daily</option>
            <option value="weekly">Weekly</option>
          </select>
        )}
      </Field>
      <Alert>{save.error}</Alert>
      <div className="form-row-end"><button className="btn btn-primary" disabled={save.busy}>Save preferences</button></div>
    </form>
  );
}

export default function Profile() {
  useDocumentTitle('My profile');
  const { me } = useAuth();
  const onLogout = useLogout();
  const { user } = me;

  return (
    <>
      <PageHeader
        title="My profile"
        subtitle="Your account details and preferences."
        actions={<button className="btn btn-outline" onClick={onLogout}><LogOut size={16} aria-hidden="true" /> Log out</button>}
      />
      <AvatarCard user={user} />
      <div className="settings-grid">
        <div className="stack">
          <ProfileCard key={user.email + user.name} user={user} />
          <PasswordCard />
        </div>
        <PreferencesCard user={user} />
      </div>
    </>
  );
}
