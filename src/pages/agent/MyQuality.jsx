// Support Agent → My quality (AI Quality Supervisor, simulated AI). Hassan.
import { Award, Target, ClipboardCheck, CalendarDays } from 'lucide-react';
import { getMyQuality } from '../../data/qualityApi.js';
import { useQuery, useDocumentTitle } from '../../lib/hooks.js';
import { PageHeader, Loading, ErrorState, EmptyState } from '../../components/ui.jsx';
import { StatTile } from '../../components/roleUi.jsx';
import {
  SourceTag, ScoreBadge, CriteriaBars, TrendBars, ReviewTable,
} from '../../components/QualityUi.jsx';

export default function MyQuality() {
  useDocumentTitle('My quality');
  const { data, loading, error } = useQuery(getMyQuality);

  if (loading && !data) return <Loading />;
  if (error) return <ErrorState error={error} />;

  const header = (
    <PageHeader
      title="My quality"
      subtitle="How the AI Quality Supervisor scored your solved tickets. Only you and your company admins see this."
      actions={<SourceTag source={data?.source} />}
    />
  );

  if (!data.reviewed) {
    return (
      <>
        {header}
        <EmptyState icon={ClipboardCheck} title="No reviews yet">
          When you mark one of your tickets Resolved or Closed, it is scored here on tone, empathy, clarity, solving the problem and speed.
        </EmptyState>
      </>
    );
  }

  const w = data.weekly;
  return (
    <>
      {header}

      <div className="card qa-section qa-hero">
        <ScoreBadge score={data.average} level={data.level} size="lg" />
        <div className="qa-hero-text">
          <h2>Your average quality score is {data.average} / 100</h2>
          <p className="muted">Based on {data.reviewed} solved tickets. 85+ is Excellent, 70–84 Good, 50–69 Needs work, under 50 Poor.</p>
        </div>
      </div>

      <div className="rx-stats">
        <StatTile icon={Award} label="Best at" value={data.best?.label ?? '—'} note={data.best ? `${data.criteria[data.best.key]} / 100` : ''} tone="good" />
        <StatTile icon={Target} label="Work on" value={data.weakest?.label ?? '—'} note={data.weakest ? `${data.criteria[data.weakest.key]} / 100` : ''} tone="critical" />
        <StatTile icon={ClipboardCheck} label="Tickets reviewed" value={data.reviewed} note="All time" />
        <StatTile
          icon={CalendarDays}
          label="This week"
          value={w.count ? `${w.average} / 100` : '—'}
          note={w.count ? `${w.count} solved · ${w.flagged} below Good` : 'No solved tickets in the last 7 days'}
        />
      </div>

      <div className="qa-grid">
        <div className="card">
          <h2 className="card-title">Score by criterion</h2>
          <CriteriaBars criteria={data.criteria} />
        </div>
        <div className="card">
          <h2 className="card-title">Trend (average per week)</h2>
          <TrendBars trend={data.trend} />
        </div>
      </div>

      <div className="card qa-section">
        <h2 className="card-title rx-gap">Coaching tips</h2>
        <ul className="qa-tips">{data.tips.map((t) => <li key={t}>{t}</li>)}</ul>
      </div>

      <div className="qa-section">
        <div className="qa-section-head"><h2>Latest reviewed tickets</h2></div>
        <ReviewTable rows={data.recent} />
      </div>
    </>
  );
}
