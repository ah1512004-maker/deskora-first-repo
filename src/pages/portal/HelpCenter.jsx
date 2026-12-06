import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Search, BookOpen, Send, MessageSquare, ChevronRight } from 'lucide-react';
import {
  getHelpCenter, submitHelpRequest, lookupHelpRequest, replyToHelpRequest,
} from '../../data/api.js';
import { useQuery, useAction, useDocumentTitle } from '../../lib/hooks.js';
import { formatDateTime } from '../../lib/format.js';
import { Alert, Field, Loading, StatusBadge } from '../../components/ui.jsx';
import { ThemeToggle } from '../../lib/theme.jsx';

export function HelpShell({ company, children }) {
  return (
    <div className="help" style={{ '--brand': company?.brandColor ?? '#7c3aed' }}>
      <header className="help-header">
        <Link to={company ? `/help/${company.slug}` : '/'} className="help-brand">{company?.name ?? 'Help center'}</Link>
        <span className="help-sub">Help center</span>
        <ThemeToggle />
      </header>
      {children}
      <footer className="help-footer">
        Powered by <Link to="/">Deskora</Link>
      </footer>
    </div>
  );
}

function RequestForm({ slug }) {
  const [form, setForm] = useState({ name: '', email: '', subject: '', body: '' });
  const [done, setDone] = useState(null);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const action = useAction(async () => {
    const res = await submitHelpRequest(slug, form);
    setDone({ ...res, email: form.email });
    setForm({ name: '', email: '', subject: '', body: '' });
  });

  if (done) {
    return (
      <div className="help-card">
        <Alert kind="success">
          Thanks! Your request <strong>#{done.number}</strong> was sent. Keep this number to check its status with {done.email}.
        </Alert>
        <button className="btn btn-outline" onClick={() => setDone(null)}>Send another request</button>
      </div>
    );
  }

  return (
    <form className="help-card form" onSubmit={(e) => { e.preventDefault(); action.run(); }}>
      <h2><Send size={20} aria-hidden="true" /> Send us a request</h2>
      <div className="form-grid-2">
        <Field label="Your name">{(id) => <input id={id} autoComplete="name" value={form.name} onChange={set('name')} required />}</Field>
        <Field label="Your email">{(id) => <input id={id} type="email" autoComplete="email" value={form.email} onChange={set('email')} required />}</Field>
      </div>
      <Field label="Subject">{(id) => <input id={id} value={form.subject} onChange={set('subject')} required />}</Field>
      <Field label="How can we help?">{(id) => <textarea id={id} rows={5} value={form.body} onChange={set('body')} required />}</Field>
      <Alert>{action.error}</Alert>
      <button className="btn btn-brand" disabled={action.busy}>{action.busy ? 'Sending…' : 'Send request'}</button>
    </form>
  );
}

function RequestLookup({ slug }) {
  const [form, setForm] = useState({ number: '', email: '' });
  const [ticket, setTicket] = useState(null);
  const [reply, setReply] = useState('');
  const lookup = useAction(async () => setTicket(await lookupHelpRequest(slug, form.number, form.email)));
  const send = useAction(async () => {
    await replyToHelpRequest(slug, form.number, form.email, reply);
    setReply('');
    setTicket(await lookupHelpRequest(slug, form.number, form.email));
  });

  return (
    <div className="help-card">
      <h2><MessageSquare size={20} aria-hidden="true" /> Check a request</h2>
      <form className="form lookup-form" onSubmit={(e) => { e.preventDefault(); lookup.run(); }}>
        <Field label="Request number">{(id) => <input id={id} placeholder="e.g. 1003" value={form.number} onChange={(e) => setForm({ ...form, number: e.target.value })} required />}</Field>
        <Field label="Email">{(id) => <input id={id} type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />}</Field>
        <button className="btn btn-outline" disabled={lookup.busy}>Find</button>
      </form>
      <Alert>{lookup.error}</Alert>
      {ticket && (
        <div className="lookup-result">
          <div className="lookup-head">
            <strong>#{ticket.number} {ticket.subject}</strong>
            <StatusBadge status={ticket.status} />
          </div>
          <ul className="help-thread">
            {ticket.messages.map((m) => (
              <li key={m.id} className={m.fromCustomer ? 'mine' : ''}>
                <span className="help-thread-meta">{m.authorName} · {formatDateTime(m.createdAt)}</span>
                <p>{m.body}</p>
              </li>
            ))}
          </ul>
          <form className="form" onSubmit={(e) => { e.preventDefault(); send.run(); }}>
            <Field label="Add a reply">{(id) => <textarea id={id} rows={3} value={reply} onChange={(e) => setReply(e.target.value)} />}</Field>
            <Alert>{send.error}</Alert>
            <button className="btn btn-brand" disabled={send.busy || !reply.trim()}>Send reply</button>
          </form>
        </div>
      )}
    </div>
  );
}

export default function HelpCenter() {
  const { slug } = useParams();
  const [q, setQ] = useState('');
  const { data, loading, error } = useQuery(() => getHelpCenter(slug, q), [slug, q]);
  useDocumentTitle(data ? `${data.company.name} Help Center` : 'Help center');

  if (loading && !data) return <HelpShell><Loading /></HelpShell>;
  if (error) {
    return (
      <HelpShell>
        <main className="help-main"><div className="help-card"><h1>Help center not found</h1><p className="muted">Check the address and try again.</p></div></main>
      </HelpShell>
    );
  }

  const byCategory = data.articles.reduce((acc, a) => ({ ...acc, [a.category]: [...(acc[a.category] ?? []), a] }), {});

  return (
    <HelpShell company={data.company}>
      <section className="help-hero">
        <h1>How can we help?</h1>
        {data.hasKnowledgeBase && (
          <label className="search search-lg">
            <Search size={18} aria-hidden="true" />
            <input type="search" placeholder="Search for answers" aria-label="Search articles" value={q} onChange={(e) => setQ(e.target.value)} />
          </label>
        )}
      </section>

      <main className="help-main">
        {data.hasKnowledgeBase && (
          <section className="help-card">
            <h2><BookOpen size={20} aria-hidden="true" /> {q ? `Results for "${q}"` : 'Popular articles'}</h2>
            {data.articles.length === 0 ? <p className="muted">No articles found. Send us a request below and we will help.</p> : (
              <div className="help-cats">
                {Object.entries(byCategory).map(([cat, list]) => (
                  <div key={cat}>
                    <h3>{cat}</h3>
                    <ul className="help-articles">
                      {list.map((a) => (
                        <li key={a.id}>
                          <Link to={`/help/${slug}/articles/${a.id}`}>{a.title}<ChevronRight size={16} aria-hidden="true" /></Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}
        <div className="help-two">
          <RequestForm slug={slug} />
          <RequestLookup slug={slug} />
        </div>
        <p className="muted center small">You can also email us at {data.company.supportEmail}</p>
      </main>
    </HelpShell>
  );
}
