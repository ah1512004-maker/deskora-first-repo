import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { login } from '../../data/api.js';
import { DEMO_LOGIN } from '../../data/seed.js';
import { useAuth } from '../../lib/auth.jsx';
import { useAction, useDocumentTitle } from '../../lib/hooks.js';
import { Alert, Field } from '../../components/ui.jsx';

export default function Login() {
  useDocumentTitle('Log in');
  const { me } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const action = useAction(async (e, p) => {
    await login(e, p);
    navigate(location.state?.from ?? '/app', { replace: true });
  });

  if (me && !action.busy) return <Navigate to="/app" replace />;

  const onSubmit = (ev) => {
    ev.preventDefault();
    action.run(email, password);
  };

  return (
    <section className="auth-page">
      <div className="auth-card">
        <h1>Welcome back</h1>
        <p className="muted">Log in to your Deskora workspace.</p>
        <form onSubmit={onSubmit} className="form">
          <Field label="Work email">
            {(id) => <input id={id} type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />}
          </Field>
          <Field label="Password">
            {(id) => <input id={id} type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />}
          </Field>
          <Alert>{action.error}</Alert>
          <button className="btn btn-primary btn-block" disabled={action.busy}>{action.busy ? 'Logging in…' : 'Log in'}</button>
        </form>
        <div className="demo-box">
          <strong>Demo account</strong>
          <span>{DEMO_LOGIN.email} · {DEMO_LOGIN.password}</span>
          <button type="button" className="btn btn-outline btn-sm" onClick={() => action.run(DEMO_LOGIN.email, DEMO_LOGIN.password)}>
            Use demo account
          </button>
        </div>
        <p className="auth-switch">New to Deskora? <Link to="/signup">Start a free trial</Link></p>
        <p className="auth-switch">Exploring the demo? <Link to="/roles">Try all 4 roles</Link></p>
      </div>
    </section>
  );
}
