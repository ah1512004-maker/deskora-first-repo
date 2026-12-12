import { useState } from 'react';
import { Link } from 'react-router-dom';
import { MailCheck } from 'lucide-react';
import { requestPasswordReset } from '../../data/api.js';
import { useAction, useDocumentTitle } from '../../lib/hooks.js';
import { Alert, Field } from '../../components/ui.jsx';

export default function ForgotPassword() {
  useDocumentTitle('Forgot password');
  const [email, setEmail] = useState('');
  const [result, setResult] = useState(null);
  const action = useAction(async () => setResult(await requestPasswordReset(email)));

  return (
    <section className="auth-page">
      <div className="auth-card">
        {result ? (
          <div className="form">
            <span className="feature-icon"><MailCheck size={22} aria-hidden="true" /></span>
            <h1>Check your email</h1>
            <p className="muted">If an account exists for <strong>{email}</strong>, we sent a link to reset the password.</p>
            <div className="demo-note">
              <span>
                <strong>Demo mode:</strong> no email is sent.{' '}
                {result.token
                  ? <>Use this link instead: <Link to={`/reset-password?token=${result.token}`}>Reset my password</Link></>
                  : 'No account uses this email, so there is no link to show.'}
              </span>
            </div>
            <Link to="/login" className="btn btn-outline btn-block">Back to log in</Link>
          </div>
        ) : (
          <form className="form" onSubmit={(e) => { e.preventDefault(); action.run(); }}>
            <h1>Forgot your password?</h1>
            <p className="muted">Enter your email and we will send you a link to reset it.</p>
            <Field label="Email">
              {(id) => <input id={id} type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus />}
            </Field>
            <Alert>{action.error}</Alert>
            <button className="btn btn-primary btn-block" disabled={action.busy}>{action.busy ? 'Sending…' : 'Send reset link'}</button>
            <p className="auth-switch"><Link to="/login">Back to log in</Link></p>
          </form>
        )}
      </div>
    </section>
  );
}
