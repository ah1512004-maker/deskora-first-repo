// Customer dashboard (Hassan's design), now on live data from dashboardApi.js.
// It opens inside the shared app layout; the ticket pages are Anas's customer pages.
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Search, Send, MessageSquare, BookOpen, Inbox, CircleDot, Clock, CircleCheck, ChevronRight, Star,
} from 'lucide-react';
import { StatusBadge, Loading, ErrorState, EmptyState } from '../../components/ui.jsx';
import { StatCard } from '../../components/DashboardUi.jsx';
import { useDocumentTitle, useQuery } from '../../lib/hooks.js';
import { timeAgo } from '../../lib/format.js';
import { getCustomerOverview } from '../../data/dashboardApi.js';

export default function CustomerDashboard() {
  useDocumentTitle('My support');
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const { data: o, loading, error } = useQuery(getCustomerOverview);
  if (loading) return <Loading />;
  if (error) return <ErrorState error={error} />;

  const helpUrl = `#/help/${o.companySlug}`;
  const search = (e) => {
    e.preventDefault();
    window.open(`${helpUrl}${q.trim() ? `?q=${encodeURIComponent(q.trim())}` : ''}`, '_blank', 'noopener');
  };

  return (
    <div className="customer-home">
      <section className="help-hero customer-hero">
        <p className="help-sub">{o.companyName} support</p>
        <h1>How can we help you, {o.firstName}?</h1>
        <form className="search search-lg" onSubmit={search} role="search">
          <Search size={18} aria-hidden="true" />
          <input type="search" placeholder="Search help articles" aria-label="Search help articles" value={q} onChange={(e) => setQ(e.target.value)} />
        </form>
      </section>

      <div className="quick-actions">
        <button type="button" className="quick-action" onClick={() => navigate('/app/customer/tickets/new')}>
          <Send size={22} aria-hidden="true" />
          <span><strong>Submit a request</strong>Tell us about a new problem.</span>
        </button>
        <button type="button" className="quick-action" onClick={() => navigate('/app/customer/tickets')}>
          <MessageSquare size={22} aria-hidden="true" />
          <span><strong>Track a request</strong>See replies and updates.</span>
        </button>
        <a className="quick-action" href={helpUrl} target="_blank" rel="noreferrer">
          <BookOpen size={22} aria-hidden="true" />
          <span><strong>Browse articles</strong>Find answers on your own.</span>
        </a>
      </div>

      <div className="stat-grid admin-stats">
        <StatCard icon={Inbox} label="My tickets" value={o.total} tone="accent" to="/app/customer/tickets" />
        <StatCard icon={CircleDot} label="Open requests" value={o.open} tone="info" />
        <StatCard icon={Clock} label="Pending requests" value={o.pending} change="The team replied: your turn" />
        <StatCard icon={CircleCheck} label="Resolved requests" value={o.solved} change={o.toRate ? `${o.toRate} waiting for your rating` : 'All rated, thank you'} tone="good" />
      </div>

      <div className="help-two">
        <section className="help-card flush-card">
          <h2><Inbox size={20} aria-hidden="true" /> My tickets</h2>
          {o.tickets.length === 0 ? (
            <EmptyState icon={Inbox} title="No requests yet" action={<Link to="/app/customer/tickets/new" className="btn btn-primary btn-sm">Submit a request</Link>}>
              When you contact {o.companyName}, your requests show up here.
            </EmptyState>
          ) : (
            <table className="table">
              <thead><tr><th>Request</th><th>Status</th><th>Updated</th></tr></thead>
              <tbody>
                {o.tickets.map((t) => (
                  <tr key={t.id}>
                    <td>
                      <Link to={`/app/customer/tickets/${t.id}`} className="ticket-link">{t.subject}</Link>
                      <span className="sub">#{t.number} · {t.agent ?? 'Not assigned yet'}{t.rating ? ` · rated ${t.rating.score}★` : ''}</span>
                    </td>
                    <td data-label="Status"><StatusBadge status={t.status} /></td>
                    <td data-label="Updated" className="nowrap">{timeAgo(t.updatedAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>

        <section className="help-card">
          <h2><MessageSquare size={20} aria-hidden="true" /> Recent replies</h2>
          {o.replies.length === 0 ? <p className="muted">Replies from the support team will appear here.</p> : (
            <ul className="help-thread">
              {o.replies.map((r) => (
                <li key={r.id}>
                  <span className="help-thread-meta">{r.authorName} on <Link to={`/app/customer/tickets/${r.ticketId}`}>#{r.ticketNumber}</Link> · {timeAgo(r.createdAt)}</span>
                  <p>{r.body}</p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="help-card">
        <h2><BookOpen size={20} aria-hidden="true" /> Popular articles</h2>
        {o.articles.length === 0 ? <p className="muted">{o.companyName} has no help articles yet.</p> : (
          <ul className="help-articles topic-list">
            {o.articles.map((a) => (
              <li key={a.id}>
                <a href={`${helpUrl}/articles/${a.id}`} target="_blank" rel="noreferrer">
                  <span><strong>{a.title}</strong><span className="sub">{a.category}</span></span>
                  <ChevronRight size={16} aria-hidden="true" />
                </a>
              </li>
            ))}
          </ul>
        )}
      </section>
      {o.toRate > 0 && (
        <p className="muted small customer-rate-hint"><Star size={14} aria-hidden="true" /> Open a resolved request to rate the help you got.</p>
      )}
    </div>
  );
}
