import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Inbox, StickyNote, BookOpen, Globe, UserCog, ChartColumn, ArrowRight, Sparkles, Mail, ShieldCheck, Headphones, User,
} from 'lucide-react';
import { login, submitContactMessage } from '../../data/api.js';
import { dashboardPath } from '../../data/roles.js';
import { useToast } from '../../lib/toast.jsx';
import PlanCards, { CycleToggle } from '../../components/PlanCards.jsx';
import { FAQ } from './Pricing.jsx';
import { DEMO_LOGIN } from '../../data/seed.js';
import { TRIAL_DAYS } from '../../data/plans.js';
import { useAction, useDocumentTitle } from '../../lib/hooks.js';
import { Alert, Field } from '../../components/ui.jsx';

const ROLES_INFO = [
  { icon: ShieldCheck, title: 'Super Admin', text: 'Runs the Deskora platform and looks after every company.' },
  { icon: UserCog, title: 'Company Admin', text: 'Sets up the workspace, invites the team and manages the plan.' },
  { icon: Headphones, title: 'Support Agent', text: 'Answers tickets, writes notes and keeps customers happy.' },
  { icon: User, title: 'Customer', text: 'Sends requests and follows their status in one place.' },
];

function ContactForm() {
  const toast = useToast();
  const [form, setForm] = useState({ name: '', email: '', company: '', message: '' });
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const send = useAction(async () => {
    await submitContactMessage(form);
    setForm({ name: '', email: '', company: '', message: '' });
    toast('Thanks! We will get back to you within one business day.');
  });
  return (
    <form className="card form contact-form" onSubmit={(e) => { e.preventDefault(); send.run(); }}>
      <div className="form-grid-2">
        <Field label="Name">{(id) => <input id={id} autoComplete="name" value={form.name} onChange={set('name')} required />}</Field>
        <Field label="Work email">{(id) => <input id={id} type="email" autoComplete="email" value={form.email} onChange={set('email')} required />}</Field>
      </div>
      <Field label="Company (optional)">{(id) => <input id={id} autoComplete="organization" value={form.company} onChange={set('company')} />}</Field>
      <Field label="How can we help?">{(id) => <textarea id={id} rows={4} value={form.message} onChange={set('message')} required />}</Field>
      <Alert>{send.error}</Alert>
      <button className="btn btn-primary" disabled={send.busy}>{send.busy ? 'Sending…' : 'Send message'}</button>
      <p className="muted small">Demo: the message is saved in this browser and shown to the super admin.</p>
    </form>
  );
}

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
  const [cycle, setCycle] = useState('monthly');
  const demo = useAction(async () => {
    const user = await login(DEMO_LOGIN.email, DEMO_LOGIN.password);
    navigate(dashboardPath(user.role));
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

      <section id="how" className="section section-alt">
        <div className="section-head">
          <h2>How Deskora works</h2>
          <p>Up and running in three steps.</p>
        </div>
        <ol className="steps">
          <li><strong>Create your workspace</strong>Sign up, name your company and pick a plan. Your help center goes live straight away.</li>
          <li><strong>Invite your team</strong>Add agents and admins. Each person gets a seat on your plan.</li>
          <li><strong>Answer customers</strong>Requests arrive in your inbox. Reply, add notes, assign and resolve.</li>
        </ol>
      </section>

      <section id="pricing" className="section">
        <div className="section-head">
          <h2>Simple pricing per agent</h2>
          <p>Every plan starts with a {TRIAL_DAYS}-day free trial. Customers are always free.</p>
          <CycleToggle cycle={cycle} onChange={setCycle} />
        </div>
        <PlanCards
          cycle={cycle}
          renderAction={(plan) => (
            <Link to={`/signup?plan=${plan.id}&cycle=${cycle}`} className={`btn ${plan.popular ? 'btn-primary' : 'btn-outline'} btn-block`}>
              Get started
            </Link>
          )}
        />
      </section>

      <section id="about" className="section section-alt">
        <div className="section-head">
          <h2>About Deskora</h2>
          <p>
            Deskora started as a university project with one idea: support work should feel calm. We bring a company&apos;s
            team, its customers and the people who run the platform together in one simple tool.
          </p>
        </div>
        <div className="feature-grid four">
          {ROLES_INFO.map(({ icon: Icon, title, text }) => (
            <article key={title} className="feature">
              <span className="feature-icon"><Icon size={22} aria-hidden="true" /></span>
              <h3>{title}</h3>
              <p>{text}</p>
            </article>
          ))}
        </div>
      </section>

      <section id="faq" className="section">
        <div className="section-head"><h2>Frequently asked questions</h2></div>
        <div className="faq">
          {FAQ.map(([q, a]) => (
            <details key={q}>
              <summary>{q}</summary>
              <p>{a}</p>
            </details>
          ))}
        </div>
      </section>

      <section id="contact" className="section section-alt">
        <div className="contact-grid">
          <div>
            <h2>Talk to us</h2>
            <p className="muted">Questions about plans, a demo for your team, or help getting started? Send us a message.</p>
            <ul className="contact-points">
              <li><Mail size={18} aria-hidden="true" /> hello@deskora.app</li>
              <li><Headphones size={18} aria-hidden="true" /> Sunday to Thursday, 9:00–17:00</li>
            </ul>
          </div>
          <ContactForm />
        </div>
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
