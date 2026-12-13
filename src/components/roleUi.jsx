// Small shared pieces for the 4 role areas: confirmation dialog, tone badges,
// form errors, demo file picker, attachment list, stars and number helpers.

import { useState } from 'react';
import { Paperclip, Star, X, Upload, Sparkles, Undo2 } from 'lucide-react';
import { Modal, Alert } from './ui.jsx';
import '../roles.css';

export { formatMoney as formatTL } from '../data/plans.js';

export const isEmail = (s) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(s ?? '').trim());

export function formatBytes(bytes = 0) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** "YYYY-MM-DD" for a date input. */
export function toDateInput(date) {
  const d = new Date(date);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/* ───────────── Badges ───────────── */

export function ToneBadge({ tone = 'neutral', children }) {
  return <span className={`badge rx-tone-${tone}`}>{children}</span>;
}

const COMPANY_STATUS = { active: ['good', 'Active'], trial: ['info', 'Trial'], suspended: ['critical', 'Suspended'] };
export function CompanyStatusBadge({ status }) {
  const [tone, label] = COMPANY_STATUS[status] ?? ['neutral', status];
  return <ToneBadge tone={tone}>{label}</ToneBadge>;
}

const USER_STATUS = { active: ['good', 'Active'], invited: ['info', 'Invited'], disabled: ['neutral', 'Disabled'] };
export function UserStatusBadge({ status, disabledLabel = 'Disabled' }) {
  const [tone, label] = USER_STATUS[status] ?? ['neutral', status];
  return <ToneBadge tone={tone}>{status === 'disabled' ? disabledLabel : label}</ToneBadge>;
}

const INVOICE_STATUS = { paid: ['good', 'Paid'], overdue: ['warn', 'Overdue'], failed: ['critical', 'Failed'] };
export function InvoiceStatusBadge({ status }) {
  const [tone, label] = INVOICE_STATUS[status] ?? ['neutral', status];
  return <ToneBadge tone={tone}>{label}</ToneBadge>;
}

export function UnassignedBadge() {
  return <span className="rx-unassigned">Unassigned</span>;
}

/** How the current agent got the ticket: 'ai' (still the AI's choice), 'manual' (a person assigned it) or 'unassigned'. */
export function assignmentMethod(ticket) {
  if (!ticket?.assigneeId) return 'unassigned';
  return ticket.ai?.agentId === ticket.assigneeId && !ticket.returned ? 'ai' : 'manual';
}

/** The topic the AI found (Gemini or the keyword rules), and whether the current agent is still the AI's choice. */
export function AiTopicBadge({ ticket }) {
  if (!ticket?.ai) return null;
  const byAi = assignmentMethod(ticket) === 'ai';
  const gemini = ticket.ai.source === 'gemini';
  return (
    <span className="rx-ai" title={gemini ? 'Topic found by Gemini' : 'Topic found by keyword rules (simulated AI)'}>
      <Sparkles size={12} aria-hidden="true" />
      {byAi ? 'Assigned by AI' : 'AI topic'} · {ticket.ai.topic ?? 'No topic'} <span className="rx-ai-sim">· {gemini ? 'Gemini' : 'keyword rules (simulated)'}</span>
    </span>
  );
}

/** Shown while a ticket an agent passed back is waiting for a new agent. */
export function PassedBackBadge({ ticket }) {
  if (!ticket?.returned || ticket.assigneeId) return null;
  return <span className="rx-passed-back"><Undo2 size={12} aria-hidden="true" /> Passed back by {ticket.returned.byName}</span>;
}

/* ───────────── Forms ───────────── */

export function FieldError({ children }) {
  if (!children) return null;
  return <p className="rx-field-error" role="alert">{children}</p>;
}

/**
 * Form state with per-field errors.
 * validate(values) returns { fieldName: 'message' } for every problem.
 */
export function useForm(initial, validate) {
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState({});
  const set = (key) => (e) => {
    const value = e?.target ? (e.target.type === 'checkbox' ? e.target.checked : e.target.value) : e;
    setValues((v) => ({ ...v, [key]: value }));
    setErrors((er) => (er[key] ? { ...er, [key]: undefined } : er));
  };
  const check = () => {
    const found = validate(values);
    const clean = Object.fromEntries(Object.entries(found).filter(([, v]) => v));
    setErrors(clean);
    return Object.keys(clean).length === 0;
  };
  return { values, setValues, errors, set, check, setErrors };
}

/** Props for an input that may have an error. */
export const invalid = (error, id) => (error ? { 'aria-invalid': true, 'aria-describedby': `${id}-err` } : {});

export function ErrorFor({ id, error }) {
  if (!error) return null;
  return <p className="rx-field-error" id={`${id}-err`}>{error}</p>;
}

/* ───────────── Confirmation ───────────── */

/**
 * Ask before anything that removes, disables, suspends or closes.
 *   const [dialog, ask] = useConfirm();
 *   ask({ title, message, confirmLabel, onConfirm: async () => {...} });
 *   return <>{...}{dialog}</>;
 */
export function useConfirm() {
  const [state, setState] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const ask = (opts) => { setError(''); setState(opts); };
  const close = () => { if (!busy) setState(null); };
  const confirm = async () => {
    setBusy(true);
    setError('');
    try {
      await state.onConfirm();
      setState(null);
    } catch (e) {
      setError(e.message || 'Something went wrong.');
    } finally {
      setBusy(false);
    }
  };

  const dialog = state && (
    <Modal
      title={state.title}
      onClose={close}
      footer={(
        <>
          <button type="button" className="btn btn-text" onClick={close} disabled={busy}>Cancel</button>
          <button type="button" className={`btn ${state.danger === false ? 'btn-primary' : 'btn-danger'}`} onClick={confirm} disabled={busy} autoFocus>
            {busy ? 'Working…' : state.confirmLabel ?? 'Confirm'}
          </button>
        </>
      )}
    >
      <p>{state.message}</p>
      <Alert>{error}</Alert>
    </Modal>
  );
  return [dialog, ask];
}

/* ───────────── Attachments (demo only) ───────────── */

const MAX_FILES = 5;
const MAX_BYTES = 10 * 1024 * 1024;

export function AttachmentList({ files, onRemove }) {
  if (!files?.length) return null;
  return (
    <ul className="rx-files" aria-label="Attachments">
      {files.map((f, i) => (
        <li key={f.id ?? `${f.name}-${i}`} className="rx-file">
          <Paperclip size={14} aria-hidden="true" />
          <span className="rx-file-name" title={f.name}>{f.name}</span>
          <span className="rx-file-size">{formatBytes(f.size)}</span>
          {onRemove && (
            <button type="button" onClick={() => onRemove(i)} aria-label={`Remove ${f.name}`}><X size={14} /></button>
          )}
        </li>
      ))}
    </ul>
  );
}

/**
 * Lets the user pick files. Only each file's name and size are kept.
 * The files are never read or sent anywhere.
 */
export function FilePicker({ files, onChange, label = 'Attach files', accept, max = MAX_FILES, maxBytes = MAX_BYTES }) {
  const [error, setError] = useState('');
  const onPick = (e) => {
    const picked = [...(e.target.files ?? [])];
    e.target.value = '';
    setError('');
    const tooBig = picked.filter((f) => f.size > maxBytes);
    const ok = picked.filter((f) => f.size <= maxBytes).map((f) => ({ name: f.name, size: f.size }));
    const next = [...files, ...ok];
    if (tooBig.length) setError(`${tooBig.map((f) => f.name).join(', ')} ${tooBig.length === 1 ? 'is' : 'are'} larger than ${formatBytes(maxBytes)} and ${tooBig.length === 1 ? 'was' : 'were'} not added.`);
    if (next.length > max) {
      setError(`You can attach up to ${max} ${max === 1 ? 'file' : 'files'}.`);
      onChange(next.slice(0, max));
      return;
    }
    onChange(next);
  };
  return (
    <div className="rx-picker">
      <span className="btn btn-outline btn-sm rx-picker-btn">
        <Upload size={14} aria-hidden="true" /> {label}
        <input type="file" multiple={max > 1} accept={accept} onChange={onPick} aria-label={label} />
      </span>
      <AttachmentList files={files} onRemove={(i) => onChange(files.filter((_, j) => j !== i))} />
      {error && <p className="rx-field-error" role="alert">{error}</p>}
      <p className="field-hint">Demo only: we show the file name and size. Files are not uploaded anywhere.</p>
    </div>
  );
}

/* ───────────── Stars ───────────── */

export function Stars({ value, size = 16 }) {
  const rounded = Math.round(value ?? 0);
  return (
    <span className="rx-stars" role="img" aria-label={`${value == null ? 'No' : (+value).toFixed(1)} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} size={size} className={n <= rounded ? '' : 'off'} fill={n <= rounded ? 'currentColor' : 'none'} aria-hidden="true" />
      ))}
    </span>
  );
}

export function StarInput({ value, onChange, name = 'rating' }) {
  const [hover, setHover] = useState(0);
  const shown = hover || value;
  const words = ['', 'Very poor', 'Poor', 'Okay', 'Good', 'Excellent'];
  return (
    <fieldset className="rx-star-input" onMouseLeave={() => setHover(0)}>
      <legend className="sr-only">Rating from 1 to 5 stars</legend>
      {[1, 2, 3, 4, 5].map((n) => (
        <label key={n} className={n <= shown ? 'on' : ''} onMouseEnter={() => setHover(n)} title={words[n]}>
          <input type="radio" name={name} value={n} checked={value === n} onChange={() => onChange(n)} aria-label={`${n} ${n === 1 ? 'star' : 'stars'}: ${words[n]}`} />
          <Star size={28} fill={n <= shown ? 'currentColor' : 'none'} aria-hidden="true" />
        </label>
      ))}
      <span className="muted small" style={{ alignSelf: 'center', marginLeft: '0.4rem' }}>{words[shown]}</span>
    </fieldset>
  );
}

/* ───────────── Stat tile and bars ───────────── */

export function StatTile({ icon: Icon, label, value, note, tone }) {
  return (
    <div className="stat">
      <span className={`stat-icon${tone ? ` tone-${tone}` : ''}`}><Icon size={18} aria-hidden="true" /></span>
      <span className="stat-label">{label}</span>
      <strong className="stat-value">{value}</strong>
      {note && <span className="rx-stat-note">{note}</span>}
    </div>
  );
}

/** rows: [{ key, label, value, display }] */
export function Bars({ rows, label }) {
  const max = Math.max(...rows.map((r) => r.value), 1);
  return (
    <div className="rx-bars" role="list" aria-label={label}>
      {rows.map((r) => (
        <div key={r.key} className="rx-bar-row" role="listitem">
          <span className="nowrap" title={r.label} style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{r.label}</span>
          <span className="rx-bar-track" aria-hidden="true"><span className="rx-bar-fill" style={{ width: `${(r.value / max) * 100}%`, display: 'block' }} /></span>
          <span className="rx-bar-value">{r.display ?? r.value}</span>
        </div>
      ))}
    </div>
  );
}
