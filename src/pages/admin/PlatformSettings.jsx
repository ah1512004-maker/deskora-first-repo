import { PageHeader, Field } from '../../components/ui.jsx';
import { useDocumentTitle } from '../../lib/hooks.js';
import { TRIAL_DAYS, ANNUAL_DISCOUNT } from '../../data/plans.js';

export default function PlatformSettings() {
  useDocumentTitle('Platform settings');

  return (
    <>
      <PageHeader title="Platform settings" subtitle="Settings that apply to the whole Deskora platform." />

      <div className="settings-grid">
        <div className="card">
          <h2 className="card-title">General</h2>
          <p className="muted small" style={{ marginBottom: '1rem' }}>Name and contact details shown to every company.</p>
          <div className="form">
            <Field label="Platform name">{(id) => <input id={id} defaultValue="Deskora" />}</Field>
            <Field label="Support email">{(id) => <input id={id} type="email" defaultValue="support@deskora.app" />}</Field>
            <Field label="Default language">
              {(id) => <select id={id} defaultValue="en"><option value="en">English</option><option value="ar">العربية</option></select>}
            </Field>
          </div>
        </div>

        <div className="card">
          <h2 className="card-title">Billing</h2>
          <p className="muted small" style={{ marginBottom: '1rem' }}>Rules for trials and subscriptions.</p>
          <div className="form">
            <Field label="Free trial length (days)">{(id) => <input id={id} type="number" defaultValue={TRIAL_DAYS} />}</Field>
            <Field label="Annual discount (%)">{(id) => <input id={id} type="number" defaultValue={ANNUAL_DISCOUNT * 100} />}</Field>
            <Field label="Currency">
              {(id) => <select id={id} defaultValue="USD"><option>USD</option><option>EUR</option><option>JOD</option></select>}
            </Field>
          </div>
        </div>

        <div className="card">
          <h2 className="card-title">Sign-ups</h2>
          <p className="muted small" style={{ marginBottom: '1rem' }}>Control how new companies join.</p>
          <div className="form">
            <label className="who"><input type="checkbox" defaultChecked /> Allow new companies to sign up</label>
            <label className="who"><input type="checkbox" defaultChecked /> Require email verification</label>
            <label className="who"><input type="checkbox" /> Maintenance mode (hide the app for everyone)</label>
          </div>
        </div>

        <div className="card">
          <h2 className="card-title">Notifications</h2>
          <p className="muted small" style={{ marginBottom: '1rem' }}>Emails sent to super admins.</p>
          <div className="form">
            <label className="who"><input type="checkbox" defaultChecked /> New company signs up</label>
            <label className="who"><input type="checkbox" defaultChecked /> A payment fails</label>
            <label className="who"><input type="checkbox" /> Weekly revenue summary</label>
          </div>
        </div>
      </div>

      <div className="form-row-end">
        <button type="button" className="btn btn-text">Cancel</button>
        <button type="button" className="btn btn-primary">Save changes</button>
      </div>
    </>
  );
}
