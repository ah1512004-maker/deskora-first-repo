// The conversation of a ticket, used by both the agent and the customer pages.
// The customer page passes messages WITHOUT internal notes (the API never sends them),
// and this component never renders a note for viewer="customer" as a second safety net.

import { Lock } from 'lucide-react';
import { Avatar } from './ui.jsx';
import { AttachmentList } from './roleUi.jsx';
import { formatDateTime, timeAgo } from '../lib/format.js';

export default function TicketConversation({ messages, viewer }) {
  const visible = viewer === 'customer' ? messages.filter((m) => !m.internal) : messages;
  return (
    <div className="rx-thread" aria-label="Conversation">
      {visible.map((m) => {
        const mine = viewer === 'customer' ? m.fromCustomer : !m.fromCustomer;
        const name = viewer === 'customer' && m.fromCustomer ? `${m.authorName} (you)` : m.authorName;
        return (
          <article key={m.id} className={`message${m.fromCustomer ? ' from-customer' : ' from-team'}${m.internal ? ' internal' : ''}`} data-mine={mine}>
            <Avatar name={m.authorName} color={m.authorColor} size={34} />
            <div className="message-body">
              <header>
                <strong>{name}</strong>
                {!m.fromCustomer && !m.internal && viewer === 'customer' && <span className="muted small">Support team</span>}
                {m.internal && (
                  <span className="rx-note-label"><Lock size={11} aria-hidden="true" /> Internal note · only the team can see this</span>
                )}
                <time dateTime={m.createdAt} title={formatDateTime(m.createdAt)}>{timeAgo(m.createdAt)}</time>
              </header>
              {m.body && <p>{m.body}</p>}
              <AttachmentList files={m.attachments} />
            </div>
          </article>
        );
      })}
    </div>
  );
}
