import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Send, StickyNote, Trash2 } from 'lucide-react';
import { getTicket, listTeam, updateTicket, replyToTicket, deleteTicket } from '../../data/api.js';
import { useAuth } from '../../lib/auth.jsx';
import { useQuery, useAction, useDocumentTitle } from '../../lib/hooks.js';
import { formatDateTime, timeAgo, CHANNEL_LABELS, STATUS_LABELS } from '../../lib/format.js';
import {
  Loading, ErrorState, StatusBadge, Avatar, Alert, Field,
} from '../../components/ui.jsx';

function Message({ m }) {
  const fromCustomer = m.authorType === 'customer';
  const name = m.author?.name ?? 'Unknown';
  return (
    <article className={`message${fromCustomer ? ' from-customer' : ''}${m.internal ? ' internal' : ''}`}>
      <Avatar name={name} color={fromCustomer ? '#5a6b7d' : m.author?.color} size={34} />
      <div className="message-body">
        <header>
          <strong>{name}</strong>
          {m.internal && <span className="note-tag"><StickyNote size={12} aria-hidden="true" /> Internal note</span>}
          <time dateTime={m.createdAt} title={formatDateTime(m.createdAt)}>{timeAgo(m.createdAt)}</time>
        </header>
        <p>{m.body}</p>
      </div>
    </article>
  );
}

export default function TicketDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { me } = useAuth();
  const { data, loading, error } = useQuery(() => getTicket(id), [id]);
  const { data: team } = useQuery(listTeam);
  const [mode, setMode] = useState('reply');
  const [body, setBody] = useState('');
  const [sendStatus, setSendStatus] = useState('');
  useDocumentTitle(data ? `#${data.ticket.number} ${data.ticket.subject}` : 'Ticket');

  const send = useAction(async () => {
    await replyToTicket(id, { body, internal: mode === 'note', status: sendStatus || undefined });
    setBody('');
    setSendStatus('');
  });
  const update = useAction((patch) => updateTicket(id, patch));
  const remove = useAction(async () => {
    if (!window.confirm('Delete this ticket and its conversation? This cannot be undone.')) return;
    await deleteTicket(id);
    navigate('/app/tickets');
  });

  if (loading) return <Loading />;
  if (error) return <><Link to="/app/tickets" className="back-link"><ArrowLeft size={16} /> Tickets</Link><ErrorState error={error} /></>;

  const { ticket, messages, otherTickets } = data;
  const canDelete = me.user.role === 'owner' || me.user.role === 'admin';

  return (
    <>
      <Link to="/app/tickets" className="back-link"><ArrowLeft size={16} aria-hidden="true" /> Tickets</Link>
      <div className="ticket-head">
        <div>
          <h1>{ticket.subject}</h1>
          <p className="muted">#{ticket.number} · via {CHANNEL_LABELS[ticket.channel]} · opened {formatDateTime(ticket.createdAt)}</p>
        </div>
        <StatusBadge status={ticket.status} />
      </div>

      <div className="ticket-layout">
        <div className="ticket-thread">
          <div className="messages">
            {messages.map((m) => <Message key={m.id} m={m} />)}
          </div>

          <form className={`composer${mode === 'note' ? ' composer-note' : ''}`} onSubmit={(e) => { e.preventDefault(); send.run(); }}>
            <div className="composer-tabs" role="tablist">
              <button type="button" role="tab" aria-selected={mode === 'reply'} className={mode === 'reply' ? 'active' : ''} onClick={() => setMode('reply')}>
                <Send size={14} aria-hidden="true" /> Reply to customer
              </button>
              <button type="button" role="tab" aria-selected={mode === 'note'} className={mode === 'note' ? 'active' : ''} onClick={() => setMode('note')}>
                <StickyNote size={14} aria-hidden="true" /> Internal note
              </button>
            </div>
            <textarea
              aria-label={mode === 'note' ? 'Internal note' : 'Reply'}
              rows={5}
              placeholder={mode === 'note' ? 'Only your team can see this note.' : `Write to ${ticket.customer?.name ?? 'the customer'}…`}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) send.run(); }}
            />
            <Alert>{send.error}</Alert>
            <div className="composer-foot">
              <span className="muted small">Ctrl + Enter to send</span>
              <div className="composer-actions">
                {mode === 'reply' && (
                  <select aria-label="Status after sending" value={sendStatus} onChange={(e) => setSendStatus(e.target.value)}>
                    <option value="">Send (set to Pending)</option>
                    <option value="resolved">Send and resolve</option>
                    <option value="open">Send and keep open</option>
                  </select>
                )}
                <button className="btn btn-primary" disabled={send.busy || !body.trim()}>
                  {mode === 'note' ? 'Add note' : 'Send'}
                </button>
              </div>
            </div>
          </form>
        </div>

        <aside className="ticket-side">
          <div className="card">
            <h2 className="card-title">Details</h2>
            <div className="form">
              <Field label="Status">
                {(fid) => (
                  <select id={fid} value={ticket.status} onChange={(e) => update.run({ status: e.target.value })}>
                    {Object.entries(STATUS_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                  </select>
                )}
              </Field>
              <Field label="Priority">
                {(fid) => (
                  <select id={fid} value={ticket.priority} onChange={(e) => update.run({ priority: e.target.value })}>
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                    <option value="urgent">Urgent</option>
                  </select>
                )}
              </Field>
              <Field label="Assignee">
                {(fid) => (
                  <select id={fid} value={ticket.assigneeId ?? ''} onChange={(e) => update.run({ assigneeId: e.target.value || null })}>
                    <option value="">Unassigned</option>
                    {team?.members.map((m) => <option key={m.id} value={m.id}>{m.name}{m.id === me.user.id ? ' (you)' : ''}</option>)}
                  </select>
                )}
              </Field>
              <TagEditor tags={ticket.tags} onChange={(tags) => update.run({ tags })} />
              <Alert>{update.error}</Alert>
            </div>
          </div>

          <div className="card">
            <h2 className="card-title">Customer</h2>
            <div className="who who-lg">
              <Avatar name={ticket.customer?.name} color="#5a6b7d" size={40} />
              <div>
                <strong>{ticket.customer?.name}</strong>
                <span className="sub">{ticket.customer?.email}</span>
                {ticket.customer?.org && <span className="sub">{ticket.customer.org}</span>}
              </div>
            </div>
            {otherTickets.length > 0 && (
              <>
                <h3 className="side-sub">Other tickets</h3>
                <ul className="mini-list">
                  {otherTickets.map((t) => (
                    <li key={t.id}>
                      <Link to={`/app/tickets/${t.id}`}>#{t.number} {t.subject}</Link>
                      <StatusBadge status={t.status} />
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>

          {canDelete && (
            <button className="btn btn-danger-text" onClick={() => remove.run()} disabled={remove.busy}>
              <Trash2 size={16} aria-hidden="true" /> Delete ticket
            </button>
          )}
        </aside>
      </div>
    </>
  );
}

function TagEditor({ tags, onChange }) {
  const [value, setValue] = useState('');
  const add = () => {
    const tag = value.trim().toLowerCase().replace(/\s+/g, '-');
    if (tag && !tags.includes(tag)) onChange([...tags, tag]);
    setValue('');
  };
  return (
    <Field label="Tags">
      {(id) => (
        <div className="tag-editor">
          {tags.map((t) => (
            <span key={t} className="tag">
              {t}
              <button type="button" aria-label={`Remove tag ${t}`} onClick={() => onChange(tags.filter((x) => x !== t))}>×</button>
            </span>
          ))}
          <input
            id={id}
            value={value}
            placeholder="Add tag"
            onChange={(e) => setValue(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); add(); } }}
            onBlur={add}
          />
        </div>
      )}
    </Field>
  );
}
