// Shared pieces for the AI Quality Supervisor on every role's pages. Results are labelled by their real
// source: "Gemini AI", "Simulated AI" or, for a set of reviews, "Mixed results".
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Sparkles, ShieldAlert, Wand2, CircleCheck, TriangleAlert, Bot } from 'lucide-react';
import {
  QUALITY_CRITERIA, QUALITY_FLAGS, checkReply, getTicketQuality,
} from '../data/qualityApi.js';
import { useQuery, useAction } from '../lib/hooks.js';
import { Alert } from './ui.jsx';
import '../styles/quality.css';

/** Small "Simulated AI" tag shown next to every quality result. */
export function SimulatedTag() {
  return <span className="qa-sim" title="Scores come from simple rules in the browser, not a real AI model."><Sparkles size={12} aria-hidden="true" /> Simulated AI</span>;
}

/** "Gemini AI" (real model) or "Simulated AI" (word rules), depending on what produced ONE result. */
export function EngineTag({ engine }) {
  if (engine !== 'gemini') return <SimulatedTag />;
  return <span className="qa-sim qa-real" title="Scored by Google Gemini through the shared AI proxy"><Bot size={12} aria-hidden="true" /> Gemini AI</span>;
}

/**
 * Where the results on a dashboard came from (integration fix): "Gemini AI", "Simulated AI" or
 * "Mixed results" with the counts. `source` is { kind, gemini, simulated } from qualityApi.resultSource().
 */
export function SourceTag({ source }) {
  if (!source || source.kind === 'none') return null;
  if (source.kind === 'gemini') return <span className="qa-sim qa-real" title={`All ${source.gemini} reviews were made by Google Gemini`}><Bot size={12} aria-hidden="true" /> Gemini AI</span>;
  if (source.kind === 'simulated') return <SimulatedTag />;
  return (
    <span className="qa-sim qa-mixed" title="Some reviews were made by Google Gemini, the others by the simulated word rules. Each review shows its own source.">
      <Sparkles size={12} aria-hidden="true" /> Mixed results · {source.gemini} Gemini, {source.simulated} simulated
    </span>
  );
}

/** Score in a colored circle, e.g. 82 / Good. */
export function ScoreBadge({ score, level, size = 'md' }) {
  return (
    <span className={`qa-score qa-score-${size} qa-${level?.tone ?? 'neutral'}`} aria-label={`Quality score ${score ?? 'none'}, ${level?.label ?? ''}`}>
      <strong>{score ?? '—'}</strong>
      {size !== 'sm' && <span>{level?.label}</span>}
    </span>
  );
}

export function LevelPill({ level }) {
  return <span className={`tone-badge tone-${level?.tone ?? 'neutral'}`}>{level?.label ?? 'No score'}</span>;
}

/** One bar per criterion. `criteria` is { tone: 80, … }; `only` limits which criteria are shown. */
export function CriteriaBars({ criteria, only }) {
  const list = QUALITY_CRITERIA.filter((c) => (only ? only.includes(c.key) : true));
  return (
    <div className="qa-bars">
      {list.map((c) => {
        const v = criteria?.[c.key];
        const tone = v == null ? 'neutral' : v >= 85 ? 'good' : v >= 70 ? 'info' : v >= 50 ? 'warn' : 'critical';
        return (
          <div key={c.key} className="qa-bar">
            <span className="qa-bar-label">{c.label}</span>
            <span className="qa-bar-track" aria-hidden="true"><span className={`qa-bar-fill qa-fill-${tone}`} style={{ width: `${v ?? 0}%` }} /></span>
            <strong className="qa-bar-value">{v ?? '—'}</strong>
          </div>
        );
      })}
    </div>
  );
}

export function FlagList({ flags }) {
  if (!flags?.length) return <p className="qa-ok"><CircleCheck size={14} aria-hidden="true" /> No red flags</p>;
  return (
    <ul className="qa-flags">
      {flags.map((f) => <li key={f}><ShieldAlert size={13} aria-hidden="true" /> {QUALITY_FLAGS[f] ?? f}</li>)}
    </ul>
  );
}

/** Simple line of weekly averages, oldest first. */
export function TrendBars({ trend }) {
  return (
    <div className="qa-trend" role="list" aria-label="Average quality per week">
      {trend.map((w) => (
        <div key={w.label} className="qa-trend-col" role="listitem" title={w.count ? `${w.count} reviewed` : 'No solved tickets'}>
          <span className="qa-trend-value">{w.score ?? '—'}</span>
          <span className="qa-trend-track"><span className="qa-trend-fill" style={{ height: `${w.score ?? 0}%` }} /></span>
          <span className="qa-trend-label">{w.label}</span>
        </div>
      ))}
    </div>
  );
}

/**
 * "Check reply" panel for the reply box on the staff ticket page.
 * Shows the score, warnings and a friendlier version the agent can use.
 */
export function ReplyCheck({ ticketId, body, onUse }) {
  const [result, setResult] = useState(null);
  const check = useAction(async () => setResult(await checkReply(ticketId, body)));
  return (
    <div className="qa-check">
      <button type="button" className="btn btn-outline btn-sm" onClick={() => check.run()} disabled={check.busy}>
        <Wand2 size={14} aria-hidden="true" /> {check.busy ? 'Checking…' : 'Check reply'}
      </button>
      <Alert>{check.error}</Alert>
      {result && (
        <div className="qa-check-result" role="status">
          <div className="qa-check-head">
            <ScoreBadge score={result.score} level={result.level} size="sm" />
            <strong>{result.ok ? 'Looks good to send' : 'This reply could be better'}</strong>
            <EngineTag engine={result.engine} />
            <button type="button" className="btn btn-text btn-sm qa-close" onClick={() => setResult(null)}>Hide</button>
          </div>
          <CriteriaBars criteria={result.criteria} only={['tone', 'empathy', 'clarity']} />
          {result.warnings.length > 0 && (
            <ul className="qa-warnings">
              {result.warnings.map((w) => <li key={w}><TriangleAlert size={13} aria-hidden="true" /> {w}</li>)}
            </ul>
          )}
          {result.suggestion && (
            <div className="qa-suggestion">
              <span className="qa-suggestion-label">Suggested friendlier reply</span>
              <p>{result.suggestion}</p>
              <button type="button" className="btn btn-primary btn-sm" onClick={() => { onUse(result.suggestion); setResult(null); }}>Use this reply</button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/** Quality review card in the side column of a ticket. Staff only; hidden from other agents' tickets. */
export function TicketQualityCard({ ticketId }) {
  const { data } = useQuery(() => getTicketQuality(ticketId), [ticketId]);
  if (!data || data.hidden) return null;
  const r = data.review;
  return (
    <div className="card qa-card">
      <div className="qa-card-head">
        <h2 className="card-title">Quality review</h2>
        <EngineTag engine={r?.engine} />
      </div>
      {!r ? (
        <p className="muted small">{data.solved ? 'Assign this ticket and reply to the customer to get a review.' : 'The AI Quality Supervisor reviews this ticket when it is marked Resolved or Closed.'}</p>
      ) : (
        <>
          <div className="qa-card-score">
            <ScoreBadge score={r.score} level={r.level} />
            <span className="muted small">Only staff see this. The customer never does.</span>
          </div>
          <CriteriaBars criteria={r.criteria} />
          <h3 className="side-sub">Red flags</h3>
          <FlagList flags={r.flags} />
          <h3 className="side-sub">Tips</h3>
          <ul className="qa-tips">{r.tips.map((t) => <li key={t}>{t}</li>)}</ul>
        </>
      )}
    </div>
  );
}

/** Table of reviewed tickets. */
export function ReviewTable({ rows, showAgent = false, empty = 'No solved tickets have been reviewed yet.' }) {
  if (!rows.length) return <p className="muted">{empty}</p>;
  return (
    <div className="card flush">
      <table className="table">
        <thead>
          <tr><th>Ticket</th>{showAgent && <th>Agent</th>}<th>Score</th><th>Red flags</th></tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.ticketId}>
              <td data-label="Ticket"><Link to={`/app/tickets/${r.ticketId}`}>#{r.number} {r.subject}</Link></td>
              {showAgent && <td data-label="Agent">{r.agentName}</td>}
              <td data-label="Score"><span className="qa-inline-score"><ScoreBadge score={r.score} level={r.level} size="sm" /><LevelPill level={r.level} /><EngineTag engine={r.engine} /></span></td>
              <td data-label="Red flags">{r.flags.length ? r.flags.map((f) => QUALITY_FLAGS[f]).join(', ') : <span className="muted">None</span>}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
