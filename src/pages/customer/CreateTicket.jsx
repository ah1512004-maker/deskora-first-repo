import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CircleCheck } from 'lucide-react';
import { createRequest } from '../../data/customerApi.js';
import { TICKET_CATEGORIES } from '../../data/roleData.js';
import { useAction, useDocumentTitle } from '../../lib/hooks.js';
import { PageHeader, Field, Alert } from '../../components/ui.jsx';
import { useForm, invalid, ErrorFor, FilePicker } from '../../components/roleUi.jsx';

export default function CreateTicket() {
  useDocumentTitle('Create ticket');
  const [created, setCreated] = useState(null);
  const form = useForm(
    { subject: '', category: '', description: '', files: [] },
    (v) => ({
      subject: !v.subject.trim() ? 'Add a subject.' : v.subject.trim().length > 120 && 'Keep the subject under 120 characters.',
      category: !v.category && 'Choose a category.',
      description: !v.description.trim() ? 'Describe the problem.' : v.description.trim().length < 10 && 'Please write at least 10 characters so the team understands the problem.',
    }),
  );
  const send = useAction(async () => {
    const v = form.values;
    setCreated(await createRequest({ subject: v.subject, category: v.category, description: v.description, attachments: v.files }));
  });
  const { values: v, errors: e, set } = form;

  if (created) {
    return (
      <div className="card rx-success" role="status">
        <CircleCheck size={40} className="muted" aria-hidden="true" />
        <h1>Your ticket was sent</h1>
        <p className="muted">Your ticket number is</p>
        <p className="rx-big-number">#{created.number}</p>
        <p className="muted">The support team will answer in your ticket. You can follow it in My tickets.</p>
        <div className="rx-row" style={{ justifyContent: 'center' }}>
          <Link to={`/app/customer/tickets/${created.id}`} className="btn btn-primary">Open ticket #{created.number}</Link>
          <button type="button" className="btn btn-outline" onClick={() => { setCreated(null); form.setValues({ subject: '', category: '', description: '', files: [] }); }}>Create another ticket</button>
        </div>
      </div>
    );
  }

  return (
    <>
      <PageHeader title="Create ticket" subtitle="Tell us what you need. The support team will reply here." />
      <form className="card form narrow" noValidate onSubmit={(ev) => { ev.preventDefault(); if (form.check()) send.run(); }}>
        <Field label="Subject">
          {(id) => <><input id={id} value={v.subject} onChange={set('subject')} placeholder="A short summary of the problem" maxLength={140} autoFocus {...invalid(e.subject, id)} /><ErrorFor id={id} error={e.subject} /></>}
        </Field>
        <Field label="Category">
          {(id) => (
            <>
              <select id={id} value={v.category} onChange={set('category')} {...invalid(e.category, id)}>
                <option value="">Choose a category…</option>
                {TICKET_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
              <ErrorFor id={id} error={e.category} />
            </>
          )}
        </Field>
        <Field label="Description">
          {(id) => <><textarea id={id} rows={6} value={v.description} onChange={set('description')} placeholder="What happened? What did you expect? Any error message?" {...invalid(e.description, id)} /><ErrorFor id={id} error={e.description} /></>}
        </Field>
        <div className="field">
          <span style={{ fontWeight: 600, fontSize: '0.9rem' }}>Attachment (optional)</span>
          <FilePicker files={v.files} onChange={(files) => set('files')(files)} label="Attach a file" />
        </div>
        <Alert>{send.error}</Alert>
        <div className="form-row-end"><button className="btn btn-primary" disabled={send.busy}>{send.busy ? 'Sending…' : 'Send ticket'}</button></div>
      </form>
    </>
  );
}
