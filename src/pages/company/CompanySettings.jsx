import { useState } from 'react';
import { getCompanySettings, saveCompanySettings, WORK_DAYS } from '../../data/companyApi.js';
import { LANGUAGES } from '../../data/roleData.js';
import { useQuery, useAction, useDocumentTitle } from '../../lib/hooks.js';
import { PageHeader, Loading, ErrorState, Field, Alert } from '../../components/ui.jsx';
import { useForm, isEmail, invalid, ErrorFor, FieldError, FilePicker } from '../../components/roleUi.jsx';

function SettingsForm({ initial }) {
  const [saved, setSaved] = useState(false);
  const form = useForm(
    {
      name: initial.name,
      supportEmail: initial.supportEmail,
      logo: initial.logo ? [initial.logo] : [],
      days: initial.workingHours.days,
      start: initial.workingHours.start,
      end: initial.workingHours.end,
      language: initial.language,
    },
    (v) => ({
      name: !v.name.trim() && 'Enter the company name.',
      supportEmail: !v.supportEmail.trim() ? 'Enter the support email.' : !isEmail(v.supportEmail) && 'Enter a valid email, like support@company.com.',
      logo: v.logo[0] && !/\.(png|jpe?g|svg|webp|gif)$/i.test(v.logo[0].name) && 'The logo must be an image (PNG, JPG, SVG, WEBP or GIF).',
      start: !v.start && 'Enter the opening time.',
      end: !v.end ? 'Enter the closing time.' : v.start && v.end <= v.start && 'The closing time must be after the opening time.',
    }),
  );
  const save = useAction(async () => {
    const v = form.values;
    await saveCompanySettings({
      name: v.name,
      supportEmail: v.supportEmail,
      logo: v.logo[0] ?? null,
      workingHours: { days: v.days, start: v.start, end: v.end },
      language: v.language,
    });
    setSaved(true);
  });
  const { values: v, errors: e } = form;
  const set = (k) => (ev) => { setSaved(false); form.set(k)(ev); };

  return (
    <form className="settings-grid" noValidate onSubmit={(ev) => { ev.preventDefault(); setSaved(false); if (form.check()) save.run(); }}>
      <div className="card form">
        <h2 className="card-title">Company</h2>
        <Field label="Company name">{(id) => <><input id={id} value={v.name} onChange={set('name')} {...invalid(e.name, id)} /><ErrorFor id={id} error={e.name} /></>}</Field>
        <Field label="Support email" hint="Customers see this address on replies.">
          {(id) => <><input id={id} type="email" value={v.supportEmail} onChange={set('supportEmail')} {...invalid(e.supportEmail, id)} /><ErrorFor id={id} error={e.supportEmail} /></>}
        </Field>
        <div className="field">
          <span className="field-label" style={{ fontWeight: 600, fontSize: '0.9rem' }}>Logo</span>
          <FilePicker files={v.logo} onChange={(files) => set('logo')(files)} label={v.logo.length ? 'Replace logo' : 'Choose logo'} accept="image/*" max={1} maxBytes={2 * 1024 * 1024} />
          <FieldError>{e.logo}</FieldError>
          <p className="field-hint">An image of up to 2 MB.</p>
        </div>
      </div>

      <div className="card form">
        <h2 className="card-title">Working hours and language</h2>
        <Field label="Working days">
          {(id) => (
            <select id={id} value={v.days} onChange={set('days')}>
              {Object.entries(WORK_DAYS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          )}
        </Field>
        <div className="form-grid-2">
          <Field label="Opens at">{(id) => <><input id={id} type="time" value={v.start} onChange={set('start')} {...invalid(e.start, id)} /><ErrorFor id={id} error={e.start} /></>}</Field>
          <Field label="Closes at">{(id) => <><input id={id} type="time" value={v.end} onChange={set('end')} {...invalid(e.end, id)} /><ErrorFor id={id} error={e.end} /></>}</Field>
        </div>
        <Field label="Default language" hint="Used for emails and the help center.">
          {(id) => (
            <select id={id} value={v.language} onChange={set('language')}>
              {LANGUAGES.map(([code, label]) => <option key={code} value={code}>{label}</option>)}
            </select>
          )}
        </Field>
        <Alert>{save.error}</Alert>
        {saved && <Alert kind="success">Settings saved</Alert>}
        <div className="form-row-end"><button className="btn btn-primary" disabled={save.busy}>Save settings</button></div>
      </div>
    </form>
  );
}

export default function CompanySettings() {
  useDocumentTitle('Company settings');
  const { data, loading, error } = useQuery(getCompanySettings);
  return (
    <>
      <PageHeader title="Company settings" subtitle="Your company's name, logo, contact email, hours and language." />
      {loading && !data ? <Loading /> : error ? <ErrorState error={error} /> : <SettingsForm initial={data} />}
    </>
  );
}
