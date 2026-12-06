import { UserPlus, Search, Pencil, Ban } from 'lucide-react';
import { PageHeader, Avatar } from '../../components/ui.jsx';
import { useDocumentTitle } from '../../lib/hooks.js';
import { PLATFORM_USERS } from '../../data/adminMock.js';
import { StatusPill } from '../../components/DashboardUi.jsx';

export default function PlatformUsers() {
  useDocumentTitle('Platform users');

  return (
    <>
      <PageHeader
        title="Platform users management"
        subtitle="All users across every company on Deskora."
        actions={<button type="button" className="btn btn-primary"><UserPlus size={18} aria-hidden="true" /> Invite admin</button>}
      />

      <div className="filters">
        <label className="search">
          <Search size={18} aria-hidden="true" />
          <span className="sr-only">Search users</span>
          <input type="search" placeholder="Search by name or email" />
        </label>
        <select aria-label="Filter by role" defaultValue="">
          <option value="">All roles</option><option>Owner</option><option>Admin</option><option>Agent</option>
        </select>
        <select aria-label="Filter by status" defaultValue="">
          <option value="">All statuses</option><option>Active</option><option>Invited</option><option>Suspended</option>
        </select>
      </div>

      <div className="card flush">
        <table className="table">
          <thead><tr><th>User</th><th>Company</th><th>Role</th><th>Status</th><th>Last active</th><th><span className="sr-only">Actions</span></th></tr></thead>
          <tbody>
            {PLATFORM_USERS.map((u) => (
              <tr key={u.id}>
                <td>
                  <span className="who">
                    <Avatar name={u.name} color={u.color} />
                    <span><strong>{u.name}</strong><span className="sub">{u.email}</span></span>
                  </span>
                </td>
                <td data-label="Company">{u.company}</td>
                <td data-label="Role">{u.role}</td>
                <td data-label="Status"><StatusPill status={u.status} /></td>
                <td data-label="Last active">{u.lastActive}</td>
                <td>
                  <div className="row-actions">
                    <button type="button" className="icon-btn" aria-label={`Edit ${u.name}`} title="Edit"><Pencil size={17} /></button>
                    <button type="button" className="icon-btn" aria-label={`Suspend ${u.name}`} title="Suspend"><Ban size={17} /></button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
