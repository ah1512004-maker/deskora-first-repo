import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Lock } from 'lucide-react';
import { signup } from '../../data/api.js';
import { getPlan, periodTotal, formatMoney, TRIAL_DAYS, PLANS } from '../../data/plans.js';
import { useAuth } from '../../lib/auth.jsx';
import AlreadyLoggedIn from '../../components/AlreadyLoggedIn.jsx';
import { useAction, useDocumentTitle } from '../../lib/hooks.js';
import { formatDate } from '../../lib/format.js';
import { Alert, Field, PasswordInput } from '../../components/ui.jsx';
import { dashboardPath } from '../../data/roles.js';
import PlanCards, { CycleToggle } from '../../components/PlanCards.jsx';

const STEPS = ['Your account', 'Choose a plan', 'Payment'];

function formatCardNumber(v) {
  return v.replace(/\D/g, '').slice(0, 19).replace(/(\d{4})(?=\d)/g, '$1 ');
}

function formatExpiry(v) {
  const d = v.replace(/\D/g, '').slice(0, 4);
  return d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d;
}

export default function Signup() {
  useDocumentTitle('Start your free trial');
  const { me } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [step, setStep] = useState(0);
  const [stepError, setStepError] = useState('');
  const [form, setForm] = useState({
    name: '', email: '', password: '', companyName: '',
    plan: PLANS.some((p) => p.id === params.get('plan')) ? params.get('plan') : 'growth',
    cycle: params.get('cycle') === 'annual' ? 'annual' : 'monthly',
  });
  const [card, setCard] = useState({ number: '', exp: '', cvc: '', name: '' });
  const action = useAction(async () => {
    await signup({ ...form, card });
    navigate('/app/company-admin', { replace: true });
  });

  if (me && !action.busy) return <AlreadyLoggedIn me={me} what="register a company" />;

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });
  const setC = (key, fmt = (v) => v) => (e) => setCard({ ...card, [key]: fmt(e.target.value) });

  const next = (e) => {
    e.preventDefault();
    setStepError('');
    if (step === 0) {
      if (form.password.length < 8) return setStepError('Use a password with at least 8 characters.');
      if (!card.name) setCard({ ...card, name: form.name });
    }
    setStep(step + 1);
  };

  const trialEnd = new Date(Date.now() + TRIAL_DAYS * 86_400_000).toISOString();
  const plan = getPlan(form.plan);
  const firstCharge = periodTotal(form.plan, form.cycle, 1);

  return (
    <section className="auth-page">
      <div className={`auth-card${step === 1 ? ' auth-card-wide' : ''}`}>
        <ol className="stepper" aria-label="Signup progress">
          {STEPS.map((s, i) => (
            <li key={s} className={i === step ? 'current' : i < step ? 'done' : ''} aria-current={i === step ? 'step' : undefined}>
              <span>{i + 1}</span>{s}
            </li>
          ))}
        </ol>

        {step === 0 && (
          <form onSubmit={next} className="form">
            <h1>Create your workspace</h1>
            <p className="muted">Free for {TRIAL_DAYS} days. You can cancel any time.</p>
            <Field label="Your name">
              {(id) => <input id={id} autoComplete="name" value={form.name} onChange={set('name')} required />}
            </Field>
            <Field label="Work email">
              {(id) => <input id={id} type="email" autoComplete="email" value={form.email} onChange={set('email')} required />}
            </Field>
            <Field label="Password" hint="At least 8 characters.">
              {(id) => <PasswordInput id={id} autoComplete="new-password" value={form.password} onChange={set('password')} required minLength={8} />}
            </Field>
            <Field label="Company name" hint="This becomes the name of your help center.">
              {(id) => <input id={id} autoComplete="organization" value={form.companyName} onChange={set('companyName')} required />}
            </Field>
            <Alert>{stepError}</Alert>
            <button className="btn btn-primary btn-block">Continue</button>
            <p className="auth-switch">
              Already have an account? <Link to="/login">Log in</Link><br />
              Looking for help from a company? <Link to="/register">Create a customer account</Link>
            </p>
          </form>
        )}

        {step === 1 && (
          <form onSubmit={next} className="form">
            <h1>Choose a plan</h1>
            <p className="muted">Every plan is free for {TRIAL_DAYS} days. You can switch later.</p>
            <CycleToggle cycle={form.cycle} onChange={(cycle) => setForm({ ...form, cycle })} />
            <PlanCards
              cycle={form.cycle}
              selected={form.plan}
              renderAction={(p) => (
                <button
                  type="button"
                  className={`btn btn-block ${form.plan === p.id ? 'btn-primary' : 'btn-outline'}`}
                  aria-pressed={form.plan === p.id}
                  onClick={() => setForm({ ...form, plan: p.id })}
                >
                  {form.plan === p.id ? 'Selected' : `Choose ${p.name}`}
                </button>
              )}
            />
            <div className="form-row-end">
              <button type="button" className="btn btn-text" onClick={() => setStep(0)}>Back</button>
              <button className="btn btn-primary">Continue with {plan.name}</button>
            </div>
          </form>
        )}

        {step === 2 && (
          <form onSubmit={(e) => { e.preventDefault(); action.run(); }} className="form">
            <h1>Add a payment method</h1>
            <div className="demo-note">
              <Lock size={16} aria-hidden="true" />
              <span><strong>Demo mode:</strong> no card is charged. Use the test number 4242 4242 4242 4242 with any future date. Only the last 4 digits are saved.</span>
            </div>
            <div className="summary">
              <div><span>{plan.name} plan · {form.cycle === 'annual' ? 'yearly' : 'monthly'}</span><strong>{formatMoney(firstCharge)} / {form.cycle === 'annual' ? 'year' : 'month'} per agent</strong></div>
              <div><span>Due today</span><strong>{formatMoney(0)}</strong></div>
              <p className="muted small">Your trial ends on {formatDate(trialEnd)}. After that you pay for each agent seat on your team.</p>
            </div>
            <Field label="Name on card">
              {(id) => <input id={id} autoComplete="cc-name" value={card.name} onChange={setC('name')} required />}
            </Field>
            <Field label="Card number">
              {(id) => <input id={id} inputMode="numeric" autoComplete="cc-number" placeholder="4242 4242 4242 4242" value={card.number} onChange={setC('number', formatCardNumber)} required />}
            </Field>
            <div className="form-grid-2">
              <Field label="Expiry">
                {(id) => <input id={id} inputMode="numeric" autoComplete="cc-exp" placeholder="MM/YY" value={card.exp} onChange={setC('exp', formatExpiry)} required />}
              </Field>
              <Field label="Security code">
                {(id) => <input id={id} inputMode="numeric" autoComplete="cc-csc" placeholder="123" value={card.cvc} onChange={setC('cvc', (v) => v.replace(/\D/g, '').slice(0, 4))} required />}
              </Field>
            </div>
            <Alert>{action.error}</Alert>
            <div className="form-row-end">
              <button type="button" className="btn btn-text" onClick={() => setStep(1)}>Back</button>
              <button className="btn btn-primary" disabled={action.busy}>{action.busy ? 'Creating workspace…' : 'Start free trial'}</button>
            </div>
          </form>
        )}
      </div>
    </section>
  );
}
