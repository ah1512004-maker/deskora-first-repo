import { Plus, Search, Eye, Pencil, Ban } from 'lucide-react';
import { PageHeader } from '../../components/ui.jsx';
import { useDocumentTitle } from '../../lib/hooks.js';
import { COMPANIES } from '../../data/adminMock.js';
import { StatusPill, money, date } from '../../components/DashboardUi.jsx';

export default function CompaniesManagement() {
  useDocumentTitle('Companies');

  return (
    <>
      <PageHeader
        title="Companies management"
        subtitle="Every company using Deskora, their plan and their status."
        actions={<button type="button" className="btn btn-primary"><Plus size={18} aria-hidden="true" /> Add company</button>}
      />

      <div className="filters">
        <label className="search">
          <Search size={18} aria-hidden="true" />
          <span className="sr-only">Search companies</span>
          <input type="search" placeholder="Search by company or owner" />
        </label>
        <select aria-label="Filter by plan" defaultValue="">
          <option value="">All plans</option><option>Starter</option><option>Growth</option><option>Business</option>
        </select>
        <select aria-label="Filter by status" defaultValue="">
          <option value="">All statuses</option><option>Active</option><option>Trial</option><option>Past due</option><option>Canceled</option>
        </select>
      </div>

      <div className="card flush">
        <table className="table">
          <thead>
            <tr><th>Company</th><th>Plan</th><th className="num">Users</th><th>Status</th><th className="num">MRR</th><th>Joined</th><th><span className="sr-only">Actions</span></th></tr>
          </thead>
          <tbody>
            {COMPANIES.map((c) => (
              <tr key={c.id}>
                <td><strong>{c.name}</strong><span className="sub">{c.owner} · {c.email}</span></td>
                <td data-label="Plan">{c.plan}</td>
                <td data-label="Users" className="num">{c.users}</td>
                <td data-label="Status"><StatusPill status={c.status} /></td>
                <td data-label="MRR" className="num">{money(c.mrr)}</td>
                <td data-label="Joined">{date(c.joined)}</td>
                <td>
                  <div className="row-actions">
                    <button type="button" className="icon-btn" aria-label={`View ${c.name}`} title="View"><Eye size={17} /></button>
                    <button type="button" className="icon-btn" aria-label={`Edit ${c.name}`} title="Edit"><Pencil size={17} /></button>
                    <button type="button" className="icon-btn" aria-label={`Suspend ${c.name}`} title="Suspend"><Ban size={17} /></button>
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
