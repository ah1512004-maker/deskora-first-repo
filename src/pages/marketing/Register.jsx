// Customer sign-up: a customer creates a login for one company's help center.
// (Company registration is the 3-step flow in Signup.jsx.)
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { registerCustomer, listPublicCompanies } from '../../data/api.js';
import { dashboardPath } from '../../data/roles.js';
import { useAuth } from '../../lib/auth.jsx';
import AlreadyLoggedIn from '../../components/AlreadyLoggedIn.jsx';
import { useAction, useDocumentTitle, useQuery } from '../../lib/hooks.js';
import { useToast } from '../../lib/toast.jsx';
import { Alert, Field, PasswordInput } from '../../components/ui.jsx';

export default function Register() {
  useDocumentTitle('Create a customer account');
  const { me } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const { data: companies = [] } = useQuery(listPublicCompanies);
  const [form, setForm] = useState({ name: '', email: '', password: '', companySlug: '' });
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const action = useAction(async () => {
    const user = await registerCustomer({ ...form, companySlug: form.companySlug || companies[0]?.slug });
    toast('Your account is ready');
    navigate(dashboardPath(user.role), { replace: true });
  });

  if (me && !action.busy) return <AlreadyLoggedIn me={me} what="create a customer account" />;

  return (
    <section className="auth-page">
      <div className="auth-card">
        <form className="form" onSubmit={(e) => { e.preventDefault(); action.run(); }}>
          <h1>Create a customer account</h1>
          <p className="muted">Follow your support requests in one place.</p>
          <Field label="Company you need help from">
            {(id) => (
              <select id={id} value={form.companySlug || companies[0]?.slug || ''} onChange={set('companySlug')} required>
                {companies.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
              </select>
            )}
          </Field>
          <Field label="Your name">{(id) => <input id={id} autoComplete="name" value={form.name} onChange={set('name')} required />}</Field>
          <Field label="Email" hint="Use the email you contacted support with, so your past requests show up.">
            {(id) => <input id={id} type="email" autoComplete="email" value={form.email} onChange={set('email')} required />}
          </Field>
          <Field label="Password" hint="At least 8 characters.">
            {(id) => <PasswordInput id={id} autoComplete="new-password" value={form.password} onChange={set('password')} required minLength={8} />}
          </Field>
          <Alert>{action.error}</Alert>
          <button className="btn btn-primary btn-block" disabled={action.busy}>{action.busy ? 'Creating account…' : 'Create account'}</button>
          <p className="auth-switch">
            Already have an account? <Link to="/login">Log in</Link><br />
            Setting up support for your company? <Link to="/signup">Start a free trial</Link>
          </p>
        </form>
      </div>
    </section>
  );
}
