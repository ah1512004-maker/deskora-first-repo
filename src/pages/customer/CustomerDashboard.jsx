import { Link } from 'react-router-dom';
import {
  Search, Send, MessageSquare, BookOpen, Inbox, CircleDot, Clock, CircleCheck, ChevronRight,
} from 'lucide-react';
import { Avatar, StatusBadge } from '../../components/ui.jsx';
import { StatCard, DashboardSwitcher } from '../../components/DashboardUi.jsx';
import { ThemeToggle } from '../../lib/theme.jsx';
import { useDocumentTitle } from '../../lib/hooks.js';
import { timeAgo } from '../../lib/format.js';
import { CUSTOMER, CUSTOMER_TICKETS, CUSTOMER_REPLIES, HELP_TOPICS } from '../../data/roleMock.js';
import '../../styles/dashboards.css';

// Customer dashboard (/customer): the person who has a problem and wants to contact the company.
// Same look as the public help center, plus the customer's own tickets.
export default function CustomerDashboard() {
  useDocumentTitle('My requests');
  const count = (s) => CUSTOMER_TICKETS.filter((t) => t.status === s).length;
  const firstName = CUSTOMER.name.split(' ')[0];

  return (
    <div className="help">
      <header className="help-header">
        <Link to="/customer" className="help-brand">{CUSTOMER.company}</Link>
        <span className="help-sub">Help center</span>
        <div className="customer-me">
          <Avatar name={CUSTOMER.name} color={CUSTOMER.color} size={30} />
          <span>{CUSTOMER.name}</span>
          <ThemeToggle />
        </div>
      </header>
      <DashboardSwitcher />

      <section className="help-hero customer-hero">
        <h1>How can we help you, {firstName}?</h1>
        <label className="search search-lg">
          <Search size={18} aria-hidden="true" />
          <input type="search" placeholder="Search for answers" aria-label="Search articles" />
        </label>
      </section>

      <main className="help-main">
        <div className="quick-actions">
          <button type="button" className="quick-action">
            <Send size={22} aria-hidden="true" />
            <span><strong>Submit a request</strong>Tell us about a new problem.</span>
          </button>
          <button type="button" className="quick-action">
            <MessageSquare size={22} aria-hidden="true" />
            <span><strong>Track a request</strong>See replies and updates.</span>
          </button>
          <button type="button" className="quick-action">
            <BookOpen size={22} aria-hidden="true" />
            <span><strong>Browse articles</strong>Find answers on your own.</span>
          </button>
        </div>

        <div className="stat-grid admin-stats">
          <StatCard icon={Inbox} label="My tickets" value={CUSTOMER_TICKETS.length} tone="accent" />
          <StatCard icon={CircleDot} label="Open requests" value={count('open')} tone="info" />
          <StatCard icon={Clock} label="Pending requests" value={count('pending')} change="We're waiting on you or a team" />
          <StatCard icon={CircleCheck} label="Resolved requests" value={count('resolved') + count('closed')} tone="good" />
        </div>

        <div className="help-two">
          <section className="help-card flush-card">
            <h2><Inbox size={20} aria-hidden="true" /> My tickets</h2>
            <table className="table">
              <thead><tr><th>Request</th><th>Status</th><th>Updated</th></tr></thead>
              <tbody>
                {CUSTOMER_TICKETS.map((t) => (
                  <tr key={t.number}>
                    <td><strong>{t.subject}</strong><span className="sub">#{t.number} · {t.agent}</span></td>
                    <td data-label="Status"><StatusBadge status={t.status} /></td>
                    <td data-label="Updated" className="nowrap">{timeAgo(t.updatedAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>

          <section className="help-card">
            <h2><MessageSquare size={20} aria-hidden="true" /> Recent replies</h2>
            <ul className="help-thread">
              {CUSTOMER_REPLIES.map((r) => (
                <li key={r.ticket + r.at}>
                  <span className="help-thread-meta">{r.from} on #{r.ticket} · {timeAgo(r.at)}</span>
                  <p>{r.body}</p>
                </li>
              ))}
            </ul>
          </section>
        </div>

        <section className="help-card">
          <h2><BookOpen size={20} aria-hidden="true" /> Popular topics</h2>
          <ul className="help-articles topic-list">
            {HELP_TOPICS.map((t) => (
              <li key={t.title}>
                <a href="#/customer" onClick={(e) => e.preventDefault()}>
                  <span><strong>{t.title}</strong><span className="sub">{t.text}</span></span>
                  <ChevronRight size={16} aria-hidden="true" />
                </a>
              </li>
            ))}
          </ul>
        </section>
      </main>

      <footer className="help-footer">Powered by <Link to="/">Deskora</Link></footer>
    </div>
  );
}
