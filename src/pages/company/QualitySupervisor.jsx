// Company Admin → Quality Supervisor (AI Quality Supervisor, simulated AI). Hassan.
import { Link } from 'react-router-dom';
import { Gauge, ClipboardCheck, ShieldAlert, Users, Download, Lock } from 'lucide-react';
import { getCompanyQuality, QUALITY_CRITERIA, QUALITY_FLAGS } from '../../data/qualityApi.js';
import { useQuery, useDocumentTitle } from '../../lib/hooks.js';
import { PageHeader, Loading, ErrorState, EmptyState, Avatar } from '../../components/ui.jsx';
import { StatTile } from '../../components/roleUi.jsx';
import { downloadCsv } from '../../components/DashboardUi.jsx';
import {
  SourceTag, ScoreBadge, LevelPill, CriteriaBars, TrendBars, ReviewTable,
} from '../../components/QualityUi.jsx';

export default function QualitySupervisor() {
  useDocumentTitle('Quality Supervisor');
  const { data, loading, error } = useQuery(getCompanyQuality);

  if (loading && !data) return <Loading />;
  if (error) return <ErrorState error={error} />;

  const exportCsv = () => downloadCsv('quality-reviews.csv', [
    ['Ticket', 'Subject', 'Agent', 'Score', 'Level', 'Source', ...QUALITY_CRITERIA.map((c) => c.label), 'Red flags', 'Solved'],
    ...data.all.map((r) => [
      `#${r.number}`, r.subject, r.agentName, r.score, r.level.label, r.engine === 'gemini' ? 'Gemini AI' : 'Simulated AI',
      ...QUALITY_CRITERIA.map((c) => r.criteria[c.key]),
      r.flags.map((f) => QUALITY_FLAGS[f]).join('; '), r.solvedAt?.slice(0, 10) ?? '',
    ]),
  ]);

  const header = (
    <PageHeader
      title="Quality Supervisor"
      subtitle="The AI Quality Supervisor scores every solved ticket on tone, empathy, clarity, solving the problem and speed."
      actions={(
        <div className="rx-row">
          <SourceTag source={data.source} />
          {!data.locked && <button type="button" className="btn btn-outline btn-sm" onClick={exportCsv} disabled={!data.all.length}><Download size={14} aria-hidden="true" /> Export CSV</button>}
        </div>
      )}
    />
  );

  if (data.locked) {
    return (
      <>
        {header}
        <EmptyState
          icon={Lock}
          title={data.reason === 'plan' ? 'Upgrade to use the Quality Supervisor' : 'You do not have access'}
          action={data.reason === 'plan' ? <Link className="btn btn-primary" to="/app/company-admin/subscription">See plans</Link> : null}
        >
          {data.message}
        </EmptyState>
      </>
    );
  }

  if (!data.reviewed) {
    return (
      <>
        {header}
        <EmptyState icon={ClipboardCheck} title="No reviews yet">When your team marks tickets Resolved or Closed, their quality scores appear here.</EmptyState>
      </>
    );
  }

  return (
    <>
      {header}

      <div className="rx-stats">
        <StatTile icon={Gauge} label="Team quality score" value={`${data.average} / 100`} note={data.level.label} tone="good" />
        <StatTile icon={ClipboardCheck} label="Tickets reviewed" value={data.reviewed} note="Resolved and closed tickets" />
        <StatTile icon={ShieldAlert} label="Below Good (under 70)" value={data.flaggedCount} note="Worth a look" tone="critical" />
        <StatTile icon={Users} label="Agents reviewed" value={data.agents.length} note="With at least 1 solved ticket" />
      </div>

      <div className="qa-grid">
        <div className="card">
          <h2 className="card-title">Team score by criterion</h2>
          <CriteriaBars criteria={data.criteria} />
        </div>
        <div className="card">
          <h2 className="card-title">Trend (team average per week)</h2>
          <TrendBars trend={data.trend} />
        </div>
      </div>

      <div className="qa-section">
        <div className="qa-section-head"><h2>Agents</h2></div>
        <div className="card flush">
          <table className="table">
            <thead><tr><th>Agent</th><th>Score</th><th>Reviewed</th><th>Below Good</th><th>Weakest criterion</th></tr></thead>
            <tbody>
              {data.agents.map((a) => (
                <tr key={a.agent.id}>
                  <td data-label="Agent"><span className="who"><Avatar name={a.agent.name} color={a.agent.color} size={28} /> {a.agent.name}</span></td>
                  <td data-label="Score"><span className="qa-inline-score"><ScoreBadge score={a.average} level={a.level} size="sm" /><LevelPill level={a.level} /></span></td>
                  <td data-label="Reviewed">{a.reviewed}</td>
                  <td data-label="Below Good">{a.flagged}</td>
                  <td data-label="Weakest criterion">{a.weakest ? `${a.weakest.label} (${a.weakest.value})` : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="qa-grid">
        <div className="card">
          <h2 className="card-title">Most common problems</h2>
          {data.commonFlags.length ? (
            <ul className="qa-common" style={{ listStyle: 'none', padding: 0, margin: 0 }}>
              {data.commonFlags.map((f) => <li key={f.key}><span>{f.label}</span><strong>{f.count}</strong></li>)}
            </ul>
          ) : <p className="muted">No red flags. Nice work, team.</p>}
        </div>
        <div className="card">
          <h2 className="card-title">How the score works</h2>
          <ul className="qa-tips">
            {QUALITY_CRITERIA.map((c) => <li key={c.key}>{c.label}: {Math.round(c.weight * 100)}% of the score</li>)}
            <li>With a Gemini key (npm run dev) Gemini reviews newly solved tickets; other tickets use the simulated rules in the browser. Each score shows its source.</li>
          </ul>
        </div>
      </div>

      <div className="qa-section">
        <div className="qa-section-head"><h2>Flagged tickets (score under 70)</h2></div>
        <ReviewTable rows={data.flagged} showAgent empty="No ticket scored under 70." />
      </div>
    </>
  );
}
