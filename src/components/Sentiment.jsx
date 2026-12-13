// Sentiment badge, filter and ticket panel for the AI Sentiment Analysis feature (staff only).

import { Smile, Meh, Frown, Loader2, Sparkles, RefreshCw } from 'lucide-react';
import { SENTIMENT_LABELS, getTicketSentiment, recheckTicketSentiment, getAiStatus } from '../data/sentimentApi.js';
import { useQuery, useAction } from '../lib/hooks.js';
import { formatDateTime } from '../lib/format.js';
import { Alert } from './ui.jsx';
import '../styles/sentiment.css';

const ICONS = { positive: Smile, neutral: Meh, negative: Frown };
const percent = (n) => `${Math.round((n ?? 0) * 100)}%`;
const sourceText = (r) => (r.source === 'ai' ? `Gemini AI${r.model ? ` (${r.model})` : ''}` : 'Keyword estimate (no AI)');

/** "Negative 92%" from Gemini; a keyword estimate shows "≈92%" with a dashed outline. Shows "Analyzing…" while the AI works. */
export function SentimentBadge({ result, compact = false }) {
  const waiting = result?.pending && result.pending.messageId !== result.messageId && Date.now() - result.pending.at < 60_000;
  if (waiting && !result.sentiment) {
    return <span className="badge sentiment sentiment-pending"><Loader2 size={12} className="sentiment-spin" aria-hidden="true" /> Analyzing…</span>;
  }
  if (!result?.sentiment) return <span className="muted small">—</span>;
  const Icon = ICONS[result.sentiment];
  const label = SENTIMENT_LABELS[result.sentiment];
  const title = `${label}, ${percent(result.confidence)} confidence · ${sourceText(result)}${result.explanation ? ` · ${result.explanation}` : ''}`;
  return (
    <span className={`badge sentiment sentiment-${result.sentiment}${result.source === 'ai' ? '' : ' sentiment-estimate'}`} title={title} aria-label={title}>
      <Icon size={12} aria-hidden="true" />
      {label}
      {!compact && <span className="sentiment-conf">{result.source === 'ai' ? '' : '≈'}{percent(result.confidence)}</span>}
      {waiting && <Loader2 size={11} className="sentiment-spin" aria-hidden="true" />}
    </span>
  );
}

/** The sentiment filter used above the ticket tables. */
export function SentimentFilter({ value, onChange }) {
  return (
    <select aria-label="Sentiment" value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="all">Any sentiment</option>
      <option value="negative">Negative</option>
      <option value="neutral">Neutral</option>
      <option value="positive">Positive</option>
    </select>
  );
}

/** Row class that highlights negative tickets in a table. */
export const sentimentRowClass = (result) => (result?.sentiment === 'negative' ? ' sentiment-row-negative' : '');

/** Side card on the staff ticket page. */
export function SentimentPanel({ ticketId }) {
  const { data } = useQuery(() => getTicketSentiment(ticketId), [ticketId]);
  const { data: ai } = useQuery(getAiStatus, []);
  const recheck = useAction(() => recheckTicketSentiment(ticketId));
  const r = data?.result;
  const busy = recheck.busy || (r?.pending && r.pending.messageId !== r.messageId && Date.now() - r.pending.at < 60_000);

  return (
    <div className={`card sentiment-card${r?.sentiment === 'negative' ? ' is-negative' : ''}`}>
      <h2 className="card-title rx-gap"><Sparkles size={16} aria-hidden="true" /> Customer sentiment</h2>
      {r?.sentiment ? (
        <>
          <div className="sentiment-head">
            <SentimentBadge result={r} compact />
            <span className="sentiment-big">{r.source === 'ai' ? '' : '≈'}{percent(r.confidence)}<span className="muted small"> confidence</span></span>
          </div>
          <div className="sentiment-meter" aria-hidden="true"><span className={`sentiment-${r.sentiment}`} style={{ width: percent(r.confidence) }} /></div>
          {r.explanation && <p className="small">{r.explanation}</p>}
          {r.emotion && r.emotion !== 'neutral' && <p className="muted small">Emotion: {r.emotion}</p>}
          {data.excerpt && <blockquote className="sentiment-quote">“{data.excerpt}{data.excerpt.length >= 160 ? '…' : ''}”</blockquote>}
          <p className="muted small">{sourceText(r)} · latest customer message · {formatDateTime(r.analyzedAt)}</p>
        </>
      ) : (
        <p className="muted small">{busy ? 'Analyzing the latest customer message…' : 'No customer message to analyze yet.'}</p>
      )}
      <Alert>{recheck.error}</Alert>
      <button type="button" className="btn btn-outline btn-sm" onClick={() => recheck.run()} disabled={busy || !ai?.ready}>
        {busy ? <Loader2 size={14} className="sentiment-spin" aria-hidden="true" /> : <RefreshCw size={14} aria-hidden="true" />}
        {busy ? 'Analyzing…' : 'Check with AI'}
      </button>
      {ai && !ai.ready && (
        <p className="muted small">{ai.running ? 'Add the Gemini API key to use AI (see AGENTS.md).' : 'AI is available when the app runs with npm run dev. Keyword estimates are shown here.'}</p>
      )}
    </div>
  );
}
