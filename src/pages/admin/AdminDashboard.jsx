// Super Admin overview (Hassan's dashboard design), now on live data from dashboardApi.js.
import { Link } from 'react-router-dom';
import { Building2, BadgeCheck, Users, Wallet, Download } from 'lucide-react';
import { PageHeader, Loading, ErrorState } from '../../components/ui.jsx';
import BarChart from '../../components/BarChart.jsx';
import { useDocumentTitle, useQuery } from '../../lib/hooks.js';
import { formatDuration } from '../../lib/format.js';
import { getPlatformOverview } from '../../data/dashboardApi.js';
import { AdminStat, StatusPill, money, number, date, downloadCsv } from '../../components/DashboardUi.jsx';

// One hue, light to dark: plans are ordered from cheapest to most expensive.
const PLAN_COLORS = ['#c4b5fd', '#8b5cf6', '#5b21b6', '#3b0764'];

export default function AdminDashboard() {
  useDocumentTitle('Platform overview');
  const { data: o, loading, error } = useQuery(getPlatformOverview);
  if (loading) return <Loading />;
  if (error) return <ErrorState error={error} />;

  const totalPlans = o.planSplit.reduce((s, p) => s + p.companies, 0) || 1;
  const exportReport = () => downloadCsv('deskora-platform-report.csv', [
    ['Metric', 'Value'],
    ['Total companies', o.totalCompanies],
    ['Active subscriptions', o.activeSubscriptions],
    ['Trials', o.trials],
    ['Suspended', o.suspended],
    ['Team users', o.teamUsers],
    ['Customer logins', o.customerLogins],
    ['Revenue this month (TRY)', o.monthlyRevenue],
    ...o.revenueByMonth.map((m) => [`Revenue ${m.fullLabel} (TRY)`, m.value]),
  ]);

  return (
    <>
      <PageHeader
        title="Platform overview"
        subtitle="The whole Deskora platform at a glance."
        actions={<button type="button" className="btn btn-outline" onClick={exportReport}><Download size={18} aria-hidden="true" /> Export report</button>}
      />

      <div className="stat-grid admin-stats">
        <AdminStat icon={Building2} label="Total companies" value={number(o.totalCompanies)} change={`${o.newThisMonth} new this month`} tone="accent" to="/app/super-admin/companies" />
        <AdminStat icon={BadgeCheck} label="Active subscriptions" value={number(o.activeSubscriptions)} change={`${o.trials} on trial · ${o.suspended} suspended`} tone="good" to="/app/super-admin/plans" />
        <AdminStat icon={Users} label="Total users" value={number(o.teamUsers + o.customerLogins)} change={`${o.teamUsers} team · ${o.customerLogins} customer logins`} tone="info" to="/app/super-admin/users" />
        <AdminStat
          icon={Wallet} label="Revenue this month" value={money(o.monthlyRevenue)} tone="good" to="/app/super-admin/payments"
          change={o.revenueChange == null ? 'No payments last month' : `${o.revenueChange >= 0 ? '+' : ''}${o.revenueChange}% vs last month`}
        />
      </div>

      <div className="admin-grid">
        <div className="card">
          <BarChart title="Paid revenue, last 6 months" data={o.revenueByMonth} unit="TRY" />
        </div>
        <div className="card">
          <div className="card-head"><h2>Subscriptions by plan</h2></div>
          <div className="plan-split">
            <div className="plan-split-bar" aria-hidden="true">
              {o.planSplit.map((p, i) => <span key={p.id} style={{ width: `${(p.companies / totalPlans) * 100}%`, background: PLAN_COLORS[i % PLAN_COLORS.length] }} />)}
            </div>
            {o.planSplit.map((p, i) => (
              <div key={p.id} className="plan-split-row">
                <span className="swatch" style={{ background: PLAN_COLORS[i % PLAN_COLORS.length] }} aria-hidden="true" />
                {p.plan}
                <strong>{p.companies} <span className="muted small">({Math.round((p.companies / totalPlans) * 100)}%)</span></strong>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="card" style={{ marginBottom: '1.25rem' }}>
        <div className="card-head"><h2>Platform statistics</h2></div>
        <div className="mini-stats">
          <div className="mini-stat"><span>Tickets this month</span><strong>{number(o.stats.ticketsThisMonth)}</strong></div>
          <div className="mini-stat"><span>Avg. first response (30 days)</span><strong>{o.stats.avgFirstResponseMs == null ? '—' : formatDuration(o.stats.avgFirstResponseMs)}</strong></div>
          <div className="mini-stat"><span>Plan requests waiting</span><strong>{o.stats.pendingPlanRequests}</strong></div>
          <div className="mini-stat"><span>Unpaid invoices</span><strong>{o.stats.unpaidInvoices}</strong></div>
        </div>
      </div>

      <div className="card flush">
        <div className="card-head padded">
          <h2>Newest companies</h2>
          <Link to="/app/super-admin/companies" className="link-sm">All companies</Link>
        </div>
        <table className="table">
          <thead><tr><th>Company</th><th>Plan</th><th>Status</th><th>Joined</th></tr></thead>
          <tbody>
            {o.newest.map((c) => (
              <tr key={c.id}>
                <td><Link to={`/app/super-admin/companies/${c.id}`} className="ticket-link">{c.name}</Link><span className="sub">{c.owner}</span></td>
                <td data-label="Plan">{c.plan}</td>
                <td data-label="Status"><StatusPill status={c.status} /></td>
                <td data-label="Joined">{date(c.createdAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
