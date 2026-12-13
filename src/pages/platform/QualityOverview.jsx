// Super Admin → Quality overview (AI Quality Supervisor, simulated AI). Hassan.
import { Link } from 'react-router-dom';
import { Gauge, ClipboardCheck, TrendingDown, ShieldAlert } from 'lucide-react';
import { getPlatformQuality } from '../../data/qualityApi.js';
import { useQuery, useDocumentTitle } from '../../lib/hooks.js';
import { PageHeader, Loading, ErrorState } from '../../components/ui.jsx';
import { StatTile, CompanyStatusBadge } from '../../components/roleUi.jsx';
import { SourceTag, ScoreBadge, LevelPill } from '../../components/QualityUi.jsx';

function Change({ value }) {
  if (value == null) return <span className="muted">—</span>;
  if (value <= -5) return <span className="qa-change-down">▼ {Math.abs(value)} falling</span>;
  if (value >= 5) return <span className="qa-change-up">▲ {value}</span>;
  return <span className="muted">{value > 0 ? '+' : ''}{value} steady</span>;
}

export default function QualityOverview() {
  useDocumentTitle('Quality overview');
  const { data, loading, error } = useQuery(getPlatformQuality);

  if (loading && !data) return <Loading />;
  if (error) return <ErrorState error={error} />;

  return (
    <>
      <PageHeader
        title="Quality overview"
        subtitle="Average support quality of every company, from the AI Quality Supervisor. Lowest scores first."
        actions={<SourceTag source={data?.source} />}
      />

      <div className="rx-stats">
        <StatTile icon={Gauge} label="Platform average" value={data.platformAverage == null ? '—' : `${data.platformAverage} / 100`} note="Average of all companies" tone="good" />
        <StatTile icon={ClipboardCheck} label="Tickets reviewed" value={data.reviewed} note="Resolved and closed, all companies" />
        <StatTile icon={TrendingDown} label="Falling quality" value={data.falling} note="5+ points down in the last 30 days" tone="critical" />
        <StatTile icon={ShieldAlert} label="Below Good" value={data.belowGood} note="Companies averaging under 70" tone="critical" />
      </div>

      <div className="card flush">
        <table className="table">
          <thead><tr><th>Company</th><th>Plan</th><th>Average score</th><th>Last 30 days</th><th>Change</th><th>Reviewed</th><th>Below Good</th></tr></thead>
          <tbody>
            {data.rows.map((r) => (
              <tr key={r.company.id} className={r.change != null && r.change <= -5 ? 'qa-falling' : ''}>
                <td data-label="Company">
                  <Link to={`/app/super-admin/companies/${r.company.id}`}>{r.company.name}</Link>{' '}
                  <CompanyStatusBadge status={r.company.status} />
                </td>
                <td data-label="Plan">{r.company.plan}</td>
                <td data-label="Average score">
                  {r.average == null ? <span className="muted">No reviews yet</span> : <span className="qa-inline-score"><ScoreBadge score={r.average} level={r.level} size="sm" /><LevelPill level={r.level} /></span>}
                </td>
                <td data-label="Last 30 days">{r.last30 ?? '—'}</td>
                <td data-label="Change"><Change value={r.change} /></td>
                <td data-label="Reviewed">{r.reviewed}</td>
                <td data-label="Below Good">{r.flagged}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
