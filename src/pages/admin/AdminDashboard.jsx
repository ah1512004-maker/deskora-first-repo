import { Link } from 'react-router-dom';
import { Building2, BadgeCheck, Users, DollarSign, Download } from 'lucide-react';
import { PageHeader } from '../../components/ui.jsx';
import BarChart from '../../components/BarChart.jsx';
import { useDocumentTitle } from '../../lib/hooks.js';
import { OVERVIEW, REVENUE_BY_MONTH, PLAN_SPLIT, PLATFORM_STATS, COMPANIES } from '../../data/adminMock.js';
import { AdminStat, StatusPill, money, number, date } from '../../components/DashboardUi.jsx';

export default function AdminDashboard() {
  useDocumentTitle('Super admin');
  const totalPlans = PLAN_SPLIT.reduce((s, p) => s + p.companies, 0);
  const newest = [...COMPANIES].sort((a, b) => b.joined.localeCompare(a.joined)).slice(0, 5);

  return (
    <>
      <PageHeader
        title="Dashboard overview"
        subtitle="The whole Deskora platform at a glance."
        actions={<button type="button" className="btn btn-outline"><Download size={18} aria-hidden="true" /> Export report</button>}
      />

      <div className="stat-grid admin-stats">
        <AdminStat icon={Building2} label="Total companies" value={number(OVERVIEW.totalCompanies)} change={OVERVIEW.changes.companies} tone="accent" to="/admin/companies" />
        <AdminStat icon={BadgeCheck} label="Active subscriptions" value={number(OVERVIEW.activeSubscriptions)} change={OVERVIEW.changes.subscriptions} tone="good" to="/admin/plans" />
        <AdminStat icon={Users} label="Total users" value={number(OVERVIEW.totalUsers)} change={OVERVIEW.changes.users} tone="info" to="/admin/users" />
        <AdminStat icon={DollarSign} label="Monthly revenue" value={money(OVERVIEW.monthlyRevenue)} change={OVERVIEW.changes.revenue} tone="good" to="/admin/payments" />
      </div>

      <div className="admin-grid">
        <div className="card">
          <BarChart title="Monthly revenue, last 6 months" data={REVENUE_BY_MONTH} unit="USD" />
        </div>
        <div className="card">
          <div className="card-head"><h2>Subscriptions by plan</h2></div>
          <div className="plan-split">
            <div className="plan-split-bar" aria-hidden="true">
              {PLAN_SPLIT.map((p) => <span key={p.plan} style={{ width: `${(p.companies / totalPlans) * 100}%`, background: p.color }} />)}
            </div>
            {PLAN_SPLIT.map((p) => (
              <div key={p.plan} className="plan-split-row">
                <span className="swatch" style={{ background: p.color }} aria-hidden="true" />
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
          {PLATFORM_STATS.map((s) => (
            <div key={s.label} className="mini-stat"><span>{s.label}</span><strong>{s.value}</strong></div>
          ))}
        </div>
      </div>

      <div className="card flush">
        <div className="card-head padded">
          <h2>Newest companies</h2>
          <Link to="/admin/companies" className="link-sm">All companies</Link>
        </div>
        <table className="table">
          <thead><tr><th>Company</th><th>Plan</th><th>Status</th><th>Joined</th></tr></thead>
          <tbody>
            {newest.map((c) => (
              <tr key={c.id}>
                <td><strong>{c.name}</strong><span className="sub">{c.owner}</span></td>
                <td data-label="Plan">{c.plan}</td>
                <td data-label="Status"><StatusPill status={c.status} /></td>
                <td data-label="Joined">{date(c.joined)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
