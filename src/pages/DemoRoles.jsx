// Choose one of the 4 demo roles. Demo only: no password is asked for or stored.

import { useNavigate } from 'react-router-dom';
import { Building2, UserCog, Headset, User } from 'lucide-react';
import { getDemoPeople, enterDemoRole } from '../data/roleData.js';
import { useQuery, useAction, useDocumentTitle } from '../lib/hooks.js';
import { Logo, Loading, ErrorState, Alert } from '../components/ui.jsx';
import { ThemeToggle } from '../lib/theme.jsx';
import '../components/roleUi.jsx';

const ICONS = { superadmin: Building2, companyAdmin: UserCog, agent: Headset, customer: User };

export default function DemoRoles() {
  useDocumentTitle('Choose a demo role');
  const navigate = useNavigate();
  const { data, loading, error } = useQuery(getDemoPeople);
  const enter = useAction(async (key) => {
    const home = await enterDemoRole(key);
    // Let the logged-in user load before the next page checks it.
    await new Promise((resolve) => setTimeout(resolve, 0));
    navigate(home);
  });

  return (
    <main className="rx-roles">
      <div className="rx-roles-inner">
        <div className="rx-row" style={{ justifyContent: 'space-between' }}>
          <Logo to="/" />
          <ThemeToggle />
        </div>
        <div>
          <h1>Explore Deskora as any role</h1>
          <p className="muted">All 4 roles share the same demo data: the same companies, agents, customers and tickets. A reply sent as the agent shows up for the customer, and the other way round.</p>
        </div>
        <Alert>{enter.error}</Alert>
        {loading ? <Loading /> : error ? <ErrorState error={error} /> : (
          <div className="rx-role-grid">
            {data.map((r) => {
              const Icon = ICONS[r.key];
              return (
                <button key={r.key} type="button" className="card rx-role-card" onClick={() => enter.run(r.key)} disabled={enter.busy}>
                  <span className="stat-icon"><Icon size={18} aria-hidden="true" /></span>
                  <h2>{r.label}</h2>
                  <p className="muted">{r.text}</p>
                  <p className="small">You are <strong>{r.name}</strong>{r.company ? ` · ${r.company}` : ''}</p>
                </button>
              );
            })}
          </div>
        )}
        <p className="demo-note">Demo only. No password is needed and nothing is sent to a server. Everything is saved in this browser.</p>
      </div>
    </main>
  );
}
