import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Search, Users } from 'lucide-react';
import { listCompanyCustomers } from '../../data/companyApi.js';
import { useQuery, useDocumentTitle } from '../../lib/hooks.js';
import { timeAgo, formatDateTime } from '../../lib/format.js';
import { PageHeader, Loading, ErrorState, EmptyState, Avatar } from '../../components/ui.jsx';
import '../../components/roleUi.jsx';

export default function CustomersManagement() {
  useDocumentTitle('Customers');
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const { data, loading, error } = useQuery(() => listCompanyCustomers(q), [q]);

  return (
    <>
      <PageHeader title="Customers" subtitle="Everyone who has contacted your company." />
      <div className="filters">
        <label className="search">
          <Search size={16} aria-hidden="true" />
          <input type="search" placeholder="Search by name, email or organization" aria-label="Search customers" value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
      </div>

      {loading && !data ? <Loading /> : error ? <ErrorState error={error} /> : data.length === 0 ? (
        <div className="card"><EmptyState icon={Users} title="No customers match">Clear the search to see everyone.</EmptyState></div>
      ) : (
        <div className="card flush">
          <table className="table">
            <thead>
              <tr>
                <th scope="col">Name</th>
                <th scope="col">Email</th>
                <th scope="col" className="num">Tickets</th>
                <th scope="col">Last contact</th>
              </tr>
            </thead>
            <tbody>
              {data.map((c) => (
                <tr key={c.id} className="clickable" onClick={() => navigate(`/app/company-admin/customers/${c.id}`)}>
                  <td>
                    <span className="who">
                      <Avatar name={c.name} color="#5a6b7d" size={30} />
                      <span>
                        <Link to={`/app/company-admin/customers/${c.id}`} className="ticket-link" onClick={(e) => e.stopPropagation()}>{c.name}</Link>
                        {c.org && <span className="sub">{c.org}</span>}
                      </span>
                    </span>
                  </td>
                  <td data-label="Email">{c.email}</td>
                  <td data-label="Tickets" className="num">{c.ticketCount}{c.openCount ? <span className="sub">{c.openCount} open</span> : null}</td>
                  <td data-label="Last contact" className="nowrap" title={formatDateTime(c.lastContact)}>{timeAgo(c.lastContact)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
