import { Construction } from 'lucide-react';
import { PageHeader } from './ui.jsx';

/**
 * Temporary page used until a teammate's dashboard is merged.
 * `ready` lists shared API functions and pages they can already use.
 */
export default function DashboardPlaceholder({ title, subtitle, file, ready = [], children }) {
  return (
    <>
      <PageHeader title={title} subtitle={subtitle} />
      <div className="card placeholder-card">
        <span className="placeholder-icon"><Construction size={22} aria-hidden="true" /></span>
        <div>
          <h2 className="card-title">This dashboard is being built by the team</h2>
          <p className="muted">
            This is a temporary page. Replace the file <code>{file}</code> with the real dashboard.
            The route, the role guard, the side menu, notifications and the profile already work.
          </p>
          {ready.length > 0 && (
            <>
              <h3 className="side-sub">Ready to use</h3>
              <ul className="placeholder-list">{ready.map((r) => <li key={r}><code>{r}</code></li>)}</ul>
            </>
          )}
        </div>
      </div>
      {children}
    </>
  );
}
