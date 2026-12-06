import { getPlatformSettings, savePlatformSettings } from '../../data/platformApi.js';
import { LANGUAGES } from '../../data/roleData.js';
import { useQuery, useAction, useDocumentTitle } from '../../lib/hooks.js';
import { PageHeader, Loading, ErrorState, Field, Alert } from '../../components/ui.jsx';
import { useForm, isEmail, invalid, ErrorFor } from '../../components/roleUi.jsx';
import { useState } from 'react';

function SettingsForm({ initial }) {
  const [saved, setSaved] = useState(false);
  const form = useForm(initial, (v) => ({
    name: !v.name.trim() && 'Enter the platform name.',
    supportEmail: !v.supportEmail.trim() ? 'Enter the support email.' : !isEmail(v.supportEmail) && 'Enter a valid email, like help@deskora.app.',
  }));
  const save = useAction(async () => {
    await savePlatformSettings(form.values);
    setSaved(true);
  });
  const { values: v, errors: e } = form;
  const set = (k) => (ev) => { setSaved(false); form.set(k)(ev); };

  return (
    <form className="card form narrow" noValidate onSubmit={(ev) => { ev.preventDefault(); setSaved(false); if (form.check()) save.run(); }}>
      <Field label="Platform name">{(id) => <><input id={id} value={v.name} onChange={set('name')} {...invalid(e.name, id)} /><ErrorFor id={id} error={e.name} /></>}</Field>
      <Field label="Support email" hint="Companies write to this address when they need help from Deskora.">
        {(id) => <><input id={id} type="email" value={v.supportEmail} onChange={set('supportEmail')} {...invalid(e.supportEmail, id)} /><ErrorFor id={id} error={e.supportEmail} /></>}
      </Field>
      <Field label="Default language" hint="Used for new companies.">
        {(id) => (
          <select id={id} value={v.language} onChange={set('language')}>
            {LANGUAGES.map(([code, label]) => <option key={code} value={code}>{label}</option>)}
          </select>
        )}
      </Field>
      <Alert>{save.error}</Alert>
      {saved && <Alert kind="success">Settings saved</Alert>}
      <div className="form-row-end"><button className="btn btn-primary" disabled={save.busy}>Save</button></div>
    </form>
  );
}

export default function PlatformSettings() {
  useDocumentTitle('Platform settings');
  const { data, loading, error } = useQuery(getPlatformSettings);
  return (
    <>
      <PageHeader title="Platform settings" subtitle="Settings for the whole Deskora platform." />
      {loading && !data ? <Loading /> : error ? <ErrorState error={error} /> : <SettingsForm initial={data} />}
    </>
  );
}
