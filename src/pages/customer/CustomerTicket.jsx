// One ticket for the customer: details, the conversation (never internal notes),
// replying with files, and rating the support once the ticket is solved.

import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Send } from 'lucide-react';
import { getMyRequest, replyToMyRequest, rateMyRequest } from '../../data/customerApi.js';
import { useQuery, useAction, useDocumentTitle } from '../../lib/hooks.js';
import { formatDateTime } from '../../lib/format.js';
import { Loading, ErrorState, StatusBadge, Alert, Field } from '../../components/ui.jsx';
import TicketConversation from '../../components/TicketConversation.jsx';
import { FilePicker, Stars, StarInput, FieldError } from '../../components/roleUi.jsx';

const STATUS_TEXT = {
  open: 'The support team has your message and will reply soon.',
  pending: 'The support team replied and is waiting for your answer.',
  resolved: 'The team marked this as solved. Reply below if you still need help.',
  closed: 'This ticket is closed. Create a new ticket if you need more help.',
};

function ReplyBox({ ticketId }) {
  const [body, setBody] = useState('');
  const [files, setFiles] = useState([]);
  const [fieldError, setFieldError] = useState('');
  const [sent, setSent] = useState('');
  const send = useAction(async () => {
    await replyToMyRequest(ticketId, { body, attachments: files });
    setBody('');
    setFiles([]);
    setSent('Sent. The support team will see it in your ticket.');
  });
  const submit = (e) => {
    e?.preventDefault();
    setSent('');
    if (!body.trim() && files.length === 0) return setFieldError('Write a message or attach a file.');
    setFieldError('');
    send.run();
  };
  return (
    <form className="composer" onSubmit={submit} noValidate>
      <div className="composer-tabs"><span className="composer-tabs-label" style={{ padding: '0.55rem 0', fontWeight: 600, fontSize: '0.88rem' }}><Send size={14} aria-hidden="true" style={{ display: 'inline', verticalAlign: '-2px' }} /> Reply to support</span></div>
      <textarea
        aria-label="Your message"
        aria-invalid={fieldError ? true : undefined}
        rows={4}
        placeholder="Write your message…"
        value={body}
        onChange={(e) => { setBody(e.target.value); if (fieldError) setFieldError(''); }}
      />
      <FieldError>{fieldError}</FieldError>
      <FilePicker files={files} onChange={(f) => { setFiles(f); if (fieldError) setFieldError(''); }} label="Add files" />
      <Alert>{send.error}</Alert>
      <Alert kind="success">{sent}</Alert>
      <div className="composer-foot">
        <span className="muted small">The team sees your message and files right away.</span>
        <button className="btn btn-primary" disabled={send.busy}>Send</button>
      </div>
    </form>
  );
}

function RateBox({ ticketId }) {
  const [score, setScore] = useState(0);
  const [comment, setComment] = useState('');
  const [fieldError, setFieldError] = useState('');
  const rate = useAction(() => rateMyRequest(ticketId, { score, comment }));
  const submit = (e) => {
    e.preventDefault();
    if (!score) return setFieldError('Choose from 1 to 5 stars.');
    if (comment.length > 500) return setFieldError('Keep the comment under 500 characters.');
    setFieldError('');
    rate.run();
  };
  return (
    <form className="card form rx-gap" onSubmit={submit} noValidate>
      <h2 className="card-title">How was our support?</h2>
      <p className="muted small">Your rating helps the team improve.</p>
      <StarInput value={score} onChange={(n) => { setScore(n); setFieldError(''); }} name={`rate-${ticketId}`} />
      <Field label="Comment (optional)">
        {(id) => <textarea id={id} rows={3} value={comment} onChange={(e) => setComment(e.target.value)} placeholder="What went well? What could be better?" />}
      </Field>
      <FieldError>{fieldError}</FieldError>
      <Alert>{rate.error}</Alert>
      <div className="form-row-end"><button className="btn btn-primary" disabled={rate.busy}>Send rating</button></div>
    </form>
  );
}

export default function CustomerTicket() {
  const { id } = useParams();
  const { data, loading, error } = useQuery(() => getMyRequest(id), [id]);
  useDocumentTitle(data ? `#${data.ticket.number} ${data.ticket.subject}` : 'My ticket');

  const back = <Link to="/app/customer/tickets" className="back-link"><ArrowLeft size={16} aria-hidden="true" /> My tickets</Link>;
  if (loading && !data) return <Loading />;
  if (error) return <>{back}<ErrorState error={error} /></>;

  const { ticket: t, thread, canReply, canRate } = data;
  return (
    <>
      {back}
      <div className="ticket-head">
        <div>
          <h1>{t.subject}</h1>
          <p className="muted">Ticket #{t.number} · {t.category} · created {formatDateTime(t.createdAt)}</p>
        </div>
        <StatusBadge status={t.status} />
      </div>

      <div className="ticket-layout">
        <div className="ticket-thread">
          {canRate && <RateBox key={t.id} ticketId={t.id} />}
          <TicketConversation messages={thread} viewer="customer" />
          {canReply ? <ReplyBox key={t.id} ticketId={t.id} /> : (
            <div className="card"><p className="muted">This ticket is closed. <Link to="/app/customer/tickets/new">Create a new ticket</Link> if you need more help.</p></div>
          )}
        </div>

        <aside className="ticket-side">
          <div className="card">
            <h2 className="card-title rx-gap">Status</h2>
            <p><StatusBadge status={t.status} /></p>
            <p className="muted small" style={{ marginTop: '0.5rem' }}>{STATUS_TEXT[t.status]}</p>
          </div>
          <div className="card">
            <h2 className="card-title rx-gap">Details</h2>
            <dl className="rx-kv">
              <dt>Ticket</dt><dd>#{t.number}</dd>
              <dt>Category</dt><dd>{t.category}</dd>
              <dt>Support</dt><dd>{data.companyName}</dd>
              <dt>Agent</dt><dd>{t.agentName ?? 'Not assigned yet'}</dd>
            </dl>
          </div>
          {t.rating && (
            <div className="card">
              <h2 className="card-title rx-gap">Your rating</h2>
              <Stars value={t.rating.score} />
              {t.rating.comment && <p className="muted small" style={{ marginTop: '0.4rem' }}>"{t.rating.comment}"</p>}
              <p className="muted small" style={{ marginTop: '0.4rem' }}>Thank you for your feedback.</p>
            </div>
          )}
        </aside>
      </div>
    </>
  );
}
