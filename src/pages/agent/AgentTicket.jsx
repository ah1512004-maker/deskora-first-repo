import { useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../../lib/auth.jsx';
import { useToast } from '../../lib/toast.jsx';
import { roleGroup } from '../../data/roles.js';
import { ArrowLeft, Send, StickyNote, Lock, Undo2 } from 'lucide-react';
import {
  getAgentTicket, sendAgentReply, addInternalNote, setTicketStatus, setTicketPriority, passBackTicket,
} from '../../data/agentApi.js';
import { useQuery, useAction, useDocumentTitle } from '../../lib/hooks.js';
import { formatDateTime, CHANNEL_LABELS, STATUS_LABELS, PRIORITY_LABELS } from '../../lib/format.js';
import { Loading, ErrorState, StatusBadge, PriorityBadge, Avatar, Alert } from '../../components/ui.jsx';
import TicketConversation from '../../components/TicketConversation.jsx';
import { SentimentPanel } from '../../components/Sentiment.jsx';
import {
  FilePicker, AttachmentList, UnassignedBadge, Stars, useConfirm, FieldError, AiTopicBadge, PassedBackBadge, assignmentMethod,
} from '../../components/roleUi.jsx';
// AI Quality Supervisor (Hassan): pre-send reply check and the ticket's quality review.
import { ReplyCheck, TicketQualityCard } from '../../components/QualityUi.jsx';
import { alertIfPoorQuality, reviewSolvedTicketWithAi } from '../../data/qualityApi.js';

/** Marks the ticket solved, then lets the simulated quality reviewer alert admins about a Poor score. */
async function setStatusAndReview(id, s) {
  await setTicketStatus(id, s);
  if (s === 'resolved' || s === 'closed') {
    await reviewSolvedTicketWithAi(id); // real AI when available; keeps the simulated review otherwise
    await alertIfPoorQuality(id);
  }
}

const METHOD_LABELS = { ai: 'AI (the recommended agent)', manual: 'Manual (assigned by a person)', unassigned: 'Unassigned (waiting for the company admin)' };

function aiReason(ai) {
  if (!ai.agentName) return 'No active agent was available, so the ticket waits for the company admin.';
  if (ai.method === 'expert') return `${ai.agentName} has answered the most ${ai.topic} tickets (${ai.answered}). Ties go to the agent with fewer open tickets.`;
  return `${ai.topic ? `No agent has answered ${ai.topic} tickets yet` : 'No clear topic was found'}, so it went to the agent with the fewest open tickets: ${ai.agentName} (${ai.openTickets}).`;
}

function Composer({ ticket }) {
  const [mode, setMode] = useState('reply');
  const [body, setBody] = useState('');
  const [files, setFiles] = useState([]);
  const [fieldError, setFieldError] = useState('');
  const [sentNote, setSentNote] = useState('');
  const isNote = mode === 'note';

  const send = useAction(async () => {
    if (isNote) await addInternalNote(ticket.id, { body });
    else await sendAgentReply(ticket.id, { body, attachments: files });
    setBody('');
    setFiles([]);
    setSentNote(isNote ? 'Internal note added. The customer cannot see it.' : 'Reply sent. The customer can see it in their ticket.');
  });
  const submit = (e) => {
    e?.preventDefault();
    setSentNote('');
    if (!body.trim()) return setFieldError(isNote ? 'Write the note first.' : 'Write a reply first.');
    setFieldError('');
    send.run();
  };

  if (ticket.status === 'closed' && !isNote) {
    return (
      <div className="composer">
        <div className="composer-tabs" role="tablist">
          <button type="button" role="tab" aria-selected="true" className="active"><Send size={14} aria-hidden="true" /> Reply to customer</button>
          <button type="button" role="tab" aria-selected="false" onClick={() => setMode('note')}><StickyNote size={14} aria-hidden="true" /> Internal note</button>
        </div>
        <p className="muted">This ticket is closed. Change the status to Open to reply again.</p>
      </div>
    );
  }

  return (
    <form className={`composer${isNote ? ' rx-composer-note' : ''}`} onSubmit={submit} noValidate>
      <div className="composer-tabs" role="tablist">
        <button type="button" role="tab" aria-selected={!isNote} className={!isNote ? 'active' : ''} onClick={() => { setMode('reply'); setFieldError(''); }}>
          <Send size={14} aria-hidden="true" /> Reply to customer
        </button>
        <button type="button" role="tab" aria-selected={isNote} className={isNote ? 'active' : ''} onClick={() => { setMode('note'); setFieldError(''); }}>
          <StickyNote size={14} aria-hidden="true" /> Internal note
        </button>
      </div>
      {isNote && <p className="rx-note-label" style={{ width: 'fit-content' }}><Lock size={11} aria-hidden="true" /> Only your team will see this note</p>}
      <textarea
        aria-label={isNote ? 'Internal note' : 'Reply to the customer'}
        aria-invalid={fieldError ? true : undefined}
        rows={5}
        placeholder={isNote ? 'Write a note for your team…' : `Write to ${ticket.customer?.name ?? 'the customer'}…`}
        value={body}
        onChange={(e) => { setBody(e.target.value); if (fieldError) setFieldError(''); }}
        onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) submit(e); }}
      />
      <FieldError>{fieldError}</FieldError>
      {!isNote && <FilePicker files={files} onChange={setFiles} />}
      {!isNote && <ReplyCheck ticketId={ticket.id} body={body} onUse={(text) => { setBody(text); setFieldError(''); }} />}
      <Alert>{send.error}</Alert>
      <Alert kind="success">{sentNote}</Alert>
      <div className="composer-foot">
        <span className="muted small">Ctrl + Enter to send</span>
        <button className="btn btn-primary" disabled={send.busy}>{isNote ? 'Add note' : 'Send reply'}</button>
      </div>
    </form>
  );
}

function Segment({ label, options, value, onChange, labels, prefix, busy }) {
  return (
    <div className="field">
      <span style={{ fontWeight: 600, fontSize: '0.9rem' }} id={`${prefix}-label`}>{label}</span>
      <div className="rx-segment" role="group" aria-labelledby={`${prefix}-label`}>
        {options.map((o) => (
          <button key={o} type="button" className={`rx-seg-${o}`} aria-pressed={value === o} disabled={busy || value === o} onClick={() => onChange(o)}>
            {prefix === 'priority' && <span className={`pd-${o}`} aria-hidden="true" />}
            {labels[o]}
          </button>
        ))}
      </div>
    </div>
  );
}

export default function AgentTicket() {
  const { id } = useParams();
  const location = useLocation();
  const { data, loading, error } = useQuery(() => getAgentTicket(id), [id]);
  useDocumentTitle(data ? `#${data.ticket.number} ${data.ticket.subject}` : 'Ticket');
  const [dialog, ask] = useConfirm();
  const status = useAction((s) => setStatusAndReview(id, s));
  const priority = useAction((p) => setTicketPriority(id, p));

  const { me } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  // Company admins open tickets from "All tickets", agents from "My tickets".
  const backTo = location.state?.from ?? (roleGroup(me.user.role) === 'company-admin' ? '/app/company-admin/tickets' : '/app/agent/tickets');
  const back = <Link to={backTo} className="back-link"><ArrowLeft size={16} aria-hidden="true" /> Back to tickets</Link>;
  if (loading && !data) return <Loading />;
  if (error) return <>{back}<ErrorState error={error} /></>;

  const { ticket: t, description, thread, attachments, otherTickets } = data;
  const changeStatus = (s) => {
    if (s === 'closed') {
      ask({
        title: `Close ticket #${t.number}?`,
        message: 'A closed ticket is finished. The customer can no longer reply to it and must open a new ticket. You can reopen it later.',
        confirmLabel: 'Close ticket',
        onConfirm: () => setStatusAndReview(id, 'closed'),
      });
    } else {
      status.run(s);
    }
  };
  const canPassBack = roleGroup(me.user.role) === 'agent' && t.assigneeId === me.user.id && (t.status === 'open' || t.status === 'pending');
  const passBack = () => ask({
    title: `Pass back ticket #${t.number}?`,
    message: 'The ticket leaves your list and goes back to the company admin, who will assign it to another agent.',
    confirmLabel: 'Pass back',
    danger: false,
    onConfirm: async () => {
      await passBackTicket(id);
      toast(`Ticket #${t.number} was passed back to the company admin.`);
      navigate('/app/agent/tickets');
    },
  });

  return (
    <>
      {back}
      <div className="ticket-head">
        <div>
          <h1>{t.subject}</h1>
          <p className="muted">#{t.number} · {t.category} · via {CHANNEL_LABELS[t.channel] ?? t.channel} · opened {formatDateTime(t.createdAt)}</p>
        </div>
        <div className="rx-row"><PriorityBadge priority={t.priority} /><StatusBadge status={t.status} /></div>
      </div>

      <div className="ticket-layout">
        <div className="ticket-thread">
          <div className="card rx-gap">
            <h2 className="card-title rx-gap">Description</h2>
            <p className="rx-desc">{description || 'No description.'}</p>
          </div>
          <h2 className="card-title rx-gap">Conversation</h2>
          <TicketConversation messages={thread} viewer="team" />
          <Composer key={t.id} ticket={t} />
        </div>

        <aside className="ticket-side">
          <div className="card form">
            <Segment label="Status" prefix="status" options={['open', 'pending', 'resolved', 'closed']} labels={STATUS_LABELS} value={t.status} onChange={changeStatus} busy={status.busy} />
            <Segment label="Priority" prefix="priority" options={['low', 'medium', 'high', 'urgent']} labels={PRIORITY_LABELS} value={t.priority} onChange={(p) => priority.run(p)} busy={priority.busy} />
            <Alert>{status.error || priority.error}</Alert>
            <dl className="rx-kv">
              <dt>Assigned to</dt><dd>{t.assignee ? t.assignee.name : t.returned ? <PassedBackBadge ticket={t} /> : <UnassignedBadge />}</dd>
              <dt>Category</dt><dd>{t.category}</dd>
              {t.rating && <><dt>Rating</dt><dd><Stars value={t.rating.score} size={14} />{t.rating.comment && <span className="sub">"{t.rating.comment}"</span>}</dd></>}
            </dl>
            {canPassBack && (
              <div>
                <button type="button" className="btn btn-outline btn-sm" onClick={passBack}><Undo2 size={15} aria-hidden="true" /> Pass back</button>
                <p className="muted small" style={{ marginTop: '0.35rem' }}>Not your topic? The company admin will assign it to another agent.</p>
              </div>
            )}
          </div>

          <SentimentPanel ticketId={t.id} />

          <TicketQualityCard ticketId={t.id} />

          {t.ai && (
            <div className="card">
              <h2 className="card-title rx-gap">AI routing</h2>
              <p className="rx-gap"><AiTopicBadge ticket={t} /></p>
              <dl className="rx-kv">
                <dt>Source</dt>
                <dd>{t.ai.source === 'gemini' ? `Gemini${t.ai.model ? ` (${t.ai.model})` : ''}` : 'Keyword rules (simulated)'}</dd>
                <dt>Topic</dt>
                <dd>{t.ai.topic ?? 'No clear topic'}{t.ai.source !== 'gemini' && t.ai.keywords.length > 0 && <span className="sub">Matched words: {t.ai.keywords.join(', ')}</span>}</dd>
                <dt>AI recommended</dt><dd>{t.ai.agentName ?? 'No agent'}<span className="sub">{formatDateTime(t.ai.at ?? t.createdAt)}</span></dd>
                <dt>Why (AI)</dt><dd>{aiReason(t.ai)}</dd>
                <dt>Assigned now</dt><dd>{t.assignee ? t.assignee.name : 'Nobody'}</dd>
                <dt>Assignment</dt><dd>{METHOD_LABELS[assignmentMethod(t)]}</dd>
                {t.returned && <><dt>Passed back</dt><dd>by {t.returned.byName}<span className="sub">{formatDateTime(t.returned.at)}</span></dd></>}
              </dl>
              {t.ai.source !== 'gemini' && <p className="muted small" style={{ marginTop: '0.6rem' }}>Gemini was not used, so keyword rules found the topic.</p>}
            </div>
          )}

          <div className="card">
            <h2 className="card-title">Customer</h2>
            <div className="who who-lg">
              <Avatar name={t.customer?.name} color="#5a6b7d" size={40} />
              <div>
                <strong>{t.customer?.name}</strong>
                <span className="sub">{t.customer?.email}</span>
                {t.customer?.org && <span className="sub">{t.customer.org}</span>}
              </div>
            </div>
            {otherTickets.length > 0 && (
              <>
                <h3 className="side-sub">Other tickets</h3>
                <ul className="mini-list">
                  {otherTickets.map((o) => (
                    <li key={o.id}><Link to={`/app/tickets/${o.id}`}>#{o.number} {o.subject}</Link><StatusBadge status={o.status} /></li>
                  ))}
                </ul>
              </>
            )}
          </div>

          <div className="card">
            <h2 className="card-title rx-gap">Attachments</h2>
            {attachments.length ? <AttachmentList files={attachments} /> : <p className="muted small">No files on this ticket.</p>}
          </div>
        </aside>
      </div>
      {dialog}
    </>
  );
}
