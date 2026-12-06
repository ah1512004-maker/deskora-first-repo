import { useEffect, useState } from 'react';
import { Lock } from 'lucide-react';
import {
  getRolePermissions, saveRolePermissions, PERMISSIONS, ROLE_NAMES, LOCKED_PERMISSIONS,
} from '../../data/companyApi.js';
import { useQuery, useAction, useDocumentTitle } from '../../lib/hooks.js';
import { PageHeader, Loading, ErrorState, Alert } from '../../components/ui.jsx';
import '../../components/roleUi.jsx';

const ROLES = ['admin', 'agent'];

export default function RolesPermissions() {
  useDocumentTitle('Roles & permissions');
  const { data, loading, error } = useQuery(getRolePermissions);
  const [draft, setDraft] = useState(null);
  const [saved, setSaved] = useState(false);
  useEffect(() => { if (data && !draft) setDraft({ admin: new Set(data.admin), agent: new Set(data.agent) }); }, [data, draft]);
  const save = useAction(async () => {
    await saveRolePermissions({ admin: [...draft.admin], agent: [...draft.agent] });
    setSaved(true);
  });

  if (loading && !data) return <Loading />;
  if (error) return <ErrorState error={error} />;
  if (!draft) return <Loading />;

  const toggle = (role, key) => {
    setSaved(false);
    setDraft((d) => {
      const next = new Set(d[role]);
      if (next.has(key)) next.delete(key); else next.add(key);
      return { ...d, [role]: next };
    });
  };

  return (
    <>
      <PageHeader title="Roles & permissions" subtitle="Choose what each role in your company can do. The owner can always do everything." />
      <form onSubmit={(e) => { e.preventDefault(); save.run(); }}>
        <div className="card flush rx-gap">
          <table className="table rx-perm-table">
            <thead>
              <tr>
                <th scope="col">Permission</th>
                {ROLES.map((r) => <th key={r} scope="col">{ROLE_NAMES[r]}</th>)}
              </tr>
            </thead>
            <tbody>
              {PERMISSIONS.map(([key, label]) => (
                <tr key={key}>
                  <td>{label}</td>
                  {ROLES.map((r) => {
                    const locked = LOCKED_PERMISSIONS[r].includes(key);
                    return (
                      <td key={r} data-label={ROLE_NAMES[r]}>
                        <span className="rx-row" style={{ justifyContent: 'center', gap: '0.3rem' }}>
                          <input
                            type="checkbox"
                            checked={locked || draft[r].has(key)}
                            disabled={locked}
                            onChange={() => toggle(r, key)}
                            aria-label={`${ROLE_NAMES[r]}: ${label}`}
                          />
                          {locked && <Lock size={12} className="muted" aria-label="Always on" />}
                        </span>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Alert>{save.error}</Alert>
        {saved && <Alert kind="success">Permissions saved</Alert>}
        <div className="form-row-end" style={{ marginTop: '1rem' }}>
          <span className="muted small push-left">Locked permissions keep at least one role able to manage your team.</span>
          <button className="btn btn-primary" disabled={save.busy}>Save permissions</button>
        </div>
      </form>
    </>
  );
}
