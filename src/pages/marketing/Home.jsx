import { useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Inbox, StickyNote, BookOpen, Globe, UserCog, ChartColumn, ArrowRight, Sparkles,
} from 'lucide-react';
import { login } from '../../data/api.js';
import { DEMO_LOGIN } from '../../data/seed.js';
import { TRIAL_DAYS } from '../../data/plans.js';
import { useAction, useDocumentTitle } from '../../lib/hooks.js';
import { Alert } from '../../components/ui.jsx';

const FEATURES = [
  { icon: Inbox, title: 'One shared inbox', text: 'Email, chat and help center requests land in one list. Filter by status, priority or owner and never lose a ticket.' },
  { icon: StickyNote, title: 'Internal notes', text: 'Talk it through with your team right inside the ticket. Customers never see notes.' },
  { icon: BookOpen, title: 'Knowledge base', text: 'Write answers once. Customers find them in your help center before they open a ticket.' },
  { icon: Globe, title: 'Your own help center', text: 'Every workspace gets a public page where customers search articles, send requests and check their status.' },
  { icon: UserCog, title: 'Roles and seats', text: 'Invite agents and admins, assign tickets and see who is working on what.' },
  { icon: ChartColumn, title: 'Clear reports', text: 'Open tickets, urgent work, first response time and daily volume on one calm dashboard.' },
];

function InboxPreview() {
  const rows = [
    ['#1007', 'Charged twice this month', 'Lucas Martin', 'urgent', 'Open'],
    ['#1001', 'Cannot log in after password reset', 'Jordan Blake', 'urgent', 'Open'],
    ['#1005', 'API rate limit too low for our sync job', 'Kenji Watanabe', 'high', 'Open'],
    ['#1003', 'Export to CSV is missing the date column', 'Sam Okafor', 'medium', 'Pending'],
  ];
  return (
    <div className="preview" aria-hidden="true">
      <div className="preview-bar"><span /><span /><span /></div>
      <div className="preview-body">
        <div className="preview-side">
          <i className="on" /><i /><i /><i /><i />
        </div>
        <div className="preview-list">
          <div className="preview-title">Tickets <em>4 open</em></div>
          {rows.map(([n, s, c, p, st]) => (
            <div key={n} className="preview-row">
              <span className={`priority-dot pd-${p}`} />
              <div>
                <strong>{s}</strong>
                <small>{n} · {c}</small>
              </div>
              <span className={`badge status-${st.toLowerCase()}`}>{st}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function Home() {
  useDocumentTitle('');
  const navigate = useNavigate();
  const { hash } = useLocation();
  const demo = useAction(async () => {
    await login(DEMO_LOGIN.email, DEMO_LOGIN.password);
    navigate('/app');
  });

  useEffect(() => {
    if (hash) setTimeout(() => document.querySelector(hash)?.scrollIntoView({ behavior: 'smooth' }), 0);
  }, [hash]);

  return (
    <>
      <section className="hero">
        <div className="hero-text">
          <span className="eyebrow"><Sparkles size={14} aria-hidden="true" /> Help desk software for growing teams</span>
          <h1>Customer support that feels calm.</h1>
          <p className="lead">
            Deskora gives your team one inbox for every customer request, a knowledge base that answers questions
            before they are asked, and a help center your customers will actually use.
          </p>
          <div className="hero-actions">
            <Link to="/signup" className="btn btn-primary btn-lg">Start {TRIAL_DAYS}-day free trial</Link>
            <button className="btn btn-ghost-light btn-lg" onClick={() => demo.run()} disabled={demo.busy}>
              {demo.busy ? 'Opening demo…' : 'Try the live demo'} <ArrowRight size={18} aria-hidden="true" />
            </button>
          </div>
          <Alert>{demo.error}</Alert>
          <p className="hero-note">No setup. Cancel any time.</p>
        </div>
        <InboxPreview />
      </section>

      <section id="features" className="section">
        <div className="section-head">
          <h2>Everything a support team needs, nothing it does not</h2>
          <p>Deskora keeps the tools small and the screen quiet so your agents can focus on the customer.</p>
        </div>
        <div className="feature-grid">
          {FEATURES.map(({ icon: Icon, title, text }) => (
            <article key={title} className="feature">
              <span className="feature-icon"><Icon size={22} aria-hidden="true" /></span>
              <h3>{title}</h3>
              <p>{text}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="section section-alt">
        <div className="section-head">
          <h2>Up and running in three steps</h2>
        </div>
        <ol className="steps">
          <li><strong>Create your workspace</strong>Sign up, name your company and pick a plan. Your help center goes live straight away.</li>
          <li><strong>Invite your team</strong>Add agents and admins. Each person gets a seat on your plan.</li>
          <li><strong>Answer customers</strong>Requests arrive in your inbox. Reply, add notes, assign and resolve.</li>
        </ol>
      </section>

      <section className="cta-band">
        <h2>Give your customers a calmer kind of support.</h2>
        <p>Try every feature free for {TRIAL_DAYS} days. Prices start at ₺499 per agent per month.</p>
        <div className="hero-actions center">
          <Link to="/signup" className="btn btn-primary btn-lg">Start free trial</Link>
          <Link to="/pricing" className="btn btn-ghost-light btn-lg">See pricing</Link>
        </div>
      </section>
    </>
  );
}
