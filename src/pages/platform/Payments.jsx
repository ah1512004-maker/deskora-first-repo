import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Wallet, CalendarDays, TriangleAlert, Receipt } from 'lucide-react';
import { getPayments } from '../../data/platformApi.js';
import { useQuery, useDocumentTitle } from '../../lib/hooks.js';
import { formatDate } from '../../lib/format.js';
import { PageHeader, Loading, ErrorState, EmptyState } from '../../components/ui.jsx';
import { InvoiceStatusBadge, StatTile, Bars, formatTL } from '../../components/roleUi.jsx';

export default function Payments() {
  useDocumentTitle('Payments & revenue');
  const [status, setStatus] = useState('all');
  const { data, loading, error } = useQuery(() => getPayments({ status }), [status]);

  if (loading && !data) return <Loading />;
  if (error) return <ErrorState error={error} />;

  return (
    <>
      <PageHeader title="Payments & revenue" subtitle="Invoices from every company. Revenue counts paid invoices only." />

      <div className="rx-stats">
        <StatTile icon={Wallet} label="Revenue this month" value={formatTL(data.thisMonth)} tone="good" />
        <StatTile icon={CalendarDays} label="Revenue last month" value={formatTL(data.lastMonth)} />
        <StatTile icon={TriangleAlert} label="Overdue or failed" value={formatTL(data.unpaid)} tone="critical" />
      </div>

      <div className="card rx-gap">
        <h2 className="card-title rx-gap">Revenue per plan</h2>
        <Bars label="Revenue per plan" rows={data.byPlan.map((p) => ({ key: p.id, label: p.name, value: p.amount, display: `${formatTL(p.amount)} · ${p.count} paid` }))} />
      </div>

      <div className="filters">
        <select aria-label="Invoice status" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="all">All invoices</option>
          <option value="paid">Paid</option>
          <option value="overdue">Overdue</option>
          <option value="failed">Failed</option>
        </select>
      </div>

      {data.invoices.length === 0 ? (
        <div className="card"><EmptyState icon={Receipt} title="No invoices with this status" /></div>
      ) : (
        <div className="card flush">
          <table className="table">
            <thead>
              <tr>
                <th scope="col">Invoice</th>
                <th scope="col">Company</th>
                <th scope="col">Plan</th>
                <th scope="col">Date</th>
                <th scope="col" className="num">Amount</th>
                <th scope="col">Status</th>
              </tr>
            </thead>
            <tbody>
              {data.invoices.map((i) => (
                <tr key={i.id}>
                  <td>{i.number}</td>
                  <td data-label="Company"><Link to={`/app/super-admin/companies/${i.companyId}`}>{i.companyName}</Link></td>
                  <td data-label="Plan">{i.planName}</td>
                  <td data-label="Date" className="nowrap">{formatDate(i.date)}</td>
                  <td data-label="Amount" className="num">{formatTL(i.amount)}</td>
                  <td data-label="Status"><InvoiceStatusBadge status={i.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
