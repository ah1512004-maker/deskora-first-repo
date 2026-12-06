import { DollarSign, TrendingUp, CircleAlert, RotateCcw, Download } from 'lucide-react';
import { PageHeader } from '../../components/ui.jsx';
import BarChart from '../../components/BarChart.jsx';
import { useDocumentTitle } from '../../lib/hooks.js';
import { OVERVIEW, REVENUE_BY_MONTH, PAYMENTS } from '../../data/adminMock.js';
import { AdminStat, StatusPill, money, date } from '../../components/DashboardUi.jsx';

export default function PaymentsRevenue() {
  useDocumentTitle('Payments & revenue');
  const failed = PAYMENTS.filter((p) => p.status === 'failed');
  const refunded = PAYMENTS.filter((p) => p.status === 'refunded');
  const sum = (list) => list.reduce((s, p) => s + p.amount, 0);

  return (
    <>
      <PageHeader
        title="Payments & revenue"
        subtitle="Money coming in from every company's subscription."
        actions={<button type="button" className="btn btn-outline"><Download size={18} aria-hidden="true" /> Export CSV</button>}
      />

      <div className="stat-grid admin-stats">
        <AdminStat icon={DollarSign} label="Monthly revenue" value={money(OVERVIEW.monthlyRevenue)} change={OVERVIEW.changes.revenue} tone="good" />
        <AdminStat icon={TrendingUp} label="Annual run rate" value={money(OVERVIEW.monthlyRevenue * 12)} change="Based on this month" tone="accent" />
        <AdminStat icon={CircleAlert} label="Failed payments" value={failed.length} change={`${money(sum(failed))} at risk`} tone="critical" />
        <AdminStat icon={RotateCcw} label="Refunds" value={refunded.length} change={`${money(sum(refunded))} this month`} />
      </div>

      <div className="card" style={{ marginBottom: '1.25rem' }}>
        <BarChart title="Revenue by month" data={REVENUE_BY_MONTH} unit="USD" />
      </div>

      <div className="card flush">
        <div className="card-head padded"><h2>Recent payments</h2></div>
        <table className="table">
          <thead><tr><th>Invoice</th><th>Company</th><th>Plan</th><th>Method</th><th>Status</th><th>Date</th><th className="num">Amount</th></tr></thead>
          <tbody>
            {PAYMENTS.map((p) => (
              <tr key={p.id}>
                <td><strong>{p.id}</strong></td>
                <td data-label="Company">{p.company}</td>
                <td data-label="Plan">{p.plan}</td>
                <td data-label="Method">{p.method}</td>
                <td data-label="Status"><StatusPill status={p.status} /></td>
                <td data-label="Date">{date(p.date)}</td>
                <td data-label="Amount" className="num">{money(p.amount)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
