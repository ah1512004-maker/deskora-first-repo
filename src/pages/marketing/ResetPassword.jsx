import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { resetPassword } from '../../data/api.js';
import { useAction, useDocumentTitle } from '../../lib/hooks.js';
import { useToast } from '../../lib/toast.jsx';
import { Alert, Field, PasswordInput } from '../../components/ui.jsx';

export default function ResetPassword() {
  useDocumentTitle('Reset password');
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const toast = useToast();
  const [form, setForm] = useState({ password: '', confirm: '' });
  const [mismatch, setMismatch] = useState(false);
  const token = params.get('token') ?? '';
  const action = useAction(async () => {
    await resetPassword(token, form.password);
    toast('Password changed. You can log in now.');
    navigate('/login');
  });

  const onSubmit = (e) => {
    e.preventDefault();
    const bad = form.password !== form.confirm;
    setMismatch(bad);
    if (!bad) action.run();
  };

  return (
    <section className="auth-page">
      <div className="auth-card">
        <form className="form" onSubmit={onSubmit}>
          <h1>Choose a new password</h1>
          <p className="muted">Use at least 8 characters.</p>
          {!token && <Alert>This page needs a reset link. <Link to="/forgot-password">Ask for one</Link>.</Alert>}
          <Field label="New password">
            {(id) => <PasswordInput id={id} autoComplete="new-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required minLength={8} />}
          </Field>
          <Field label="Repeat new password">
            {(id) => <PasswordInput id={id} autoComplete="new-password" value={form.confirm} onChange={(e) => setForm({ ...form, confirm: e.target.value })} required aria-invalid={mismatch} />}
          </Field>
          {mismatch && <p className="field-error">The passwords do not match.</p>}
          <Alert>{action.error}</Alert>
          <button className="btn btn-primary btn-block" disabled={action.busy || !token}>{action.busy ? 'Saving…' : 'Save new password'}</button>
        </form>
      </div>
    </section>
  );
}
