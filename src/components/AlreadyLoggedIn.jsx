import { Link } from 'react-router-dom';
import { logout } from '../data/api.js';
import { dashboardPath, ROLE_GROUPS, roleGroup } from '../data/roles.js';
import { Avatar } from './ui.jsx';

/** Shown on Login / Sign up / Register when someone is already logged in, instead of silently redirecting. */
export default function AlreadyLoggedIn({ me, what = 'log in' }) {
  const { user } = me;
  return (
    <section className="auth-page">
      <div className="auth-card">
        <h1>You are already logged in</h1>
        <div className="who who-lg" style={{ marginTop: '1.2rem' }}>
          <Avatar name={user.name} color={user.color} size={48} />
          <div>
            <strong>{user.name}</strong>
            <span className="sub">{user.email} · {ROLE_GROUPS[roleGroup(user.role)].label}</span>
          </div>
        </div>
        <p className="muted" style={{ margin: '1.2rem 0' }}>To {what} with a different account, log out first.</p>
        <div className="form">
          <Link to={dashboardPath(user.role)} className="btn btn-primary btn-block">Go to my dashboard</Link>
          <button type="button" className="btn btn-outline btn-block" onClick={() => logout()}>Log out and use another account</button>
        </div>
      </div>
    </section>
  );
}
