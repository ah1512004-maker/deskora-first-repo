import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { login } from '../../data/api.js';
import { DEMO_ACCOUNTS } from '../../data/seed.js';
import { dashboardPath } from '../../data/roles.js';
import { useAuth } from '../../lib/auth.jsx';
import AlreadyLoggedIn from '../../components/AlreadyLoggedIn.jsx';
import { useAction, useDocumentTitle } from '../../lib/hooks.js';
import { useToast } from '../../lib/toast.jsx';
import { Alert, Field, PasswordInput } from '../../components/ui.jsx';

export default function Login() {
  useDocumentTitle('Log in');
  const { me } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [touched, setTouched] = useState(false);
  const action = useAction(async (e, p) => {
    const user = await login(e, p);
    toast(`Welcome back, ${user.name.split(' ')[0]}!`);
    // Go back to the page that asked for login, or to the user's own dashboard.
    const from = location.state?.from;
    navigate(from && from !== '/app' ? from : dashboardPath(user.role), { replace: true });
  });

  if (me && !action.busy) return <AlreadyLoggedIn me={me} what="log in" />;

  const emailError = touched && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? 'Enter a valid email.' : '';

  const onSubmit = (ev) => {
    ev.preventDefault();
    setTouched(true);
    if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) action.run(email, password);
  };

  return (
    <section className="auth-page">
      <div className="auth-card">
        <h1>Welcome back</h1>
        <p className="muted">Log in to Deskora.</p>
        <form onSubmit={onSubmit} className="form" noValidate>
          <Field label="Email">
            {(id) => (
              <input
                id={id} type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} onBlur={() => setTouched(true)}
                aria-invalid={Boolean(emailError)} required
              />
            )}
          </Field>
          {emailError && <p className="field-error">{emailError}</p>}
          <Field label="Password">
            {(id) => <PasswordInput id={id} autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />}
          </Field>
          <div className="form-row-between">
            <Link to="/forgot-password" className="link-sm">Forgot password?</Link>
          </div>
          <Alert>{action.error}</Alert>
          <button className="btn btn-primary btn-block" disabled={action.busy}>{action.busy ? 'Logging in…' : 'Log in'}</button>
        </form>

        <div className="demo-box">
          <strong>Demo accounts</strong>
          <span>Password for all: demo1234</span>
          <div className="demo-grid">
            {DEMO_ACCOUNTS.map((a) => (
              <button key={a.email} type="button" className="demo-account" onClick={() => action.run(a.email, a.password)} disabled={action.busy}>
                <strong>{a.label}</strong>
                <span>{a.email}</span>
              </button>
            ))}
          </div>
        </div>
        <p className="auth-switch">
          New company? <Link to="/signup">Start a free trial</Link><br />
          Customer of a company on Deskora? <Link to="/register">Create a customer account</Link>
        </p>
        <p className="auth-switch">Exploring the demo? <Link to="/roles">Try all 4 roles</Link></p>
        <p className="auth-switch">New to Deskora? <Link to="/home">See what Deskora does</Link></p>
      </div>
    </section>
  );
}
