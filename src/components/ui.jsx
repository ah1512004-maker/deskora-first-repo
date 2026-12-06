import { useEffect, useId, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  X, CircleAlert, CircleCheck, Eye, EyeOff, Search, ChevronLeft, ChevronRight,
} from 'lucide-react';
import { initials, STATUS_LABELS, PRIORITY_LABELS } from '../lib/format.js';

export function Logo({ to = '/', light = false }) {
  return (
    <Link to={to} className={`logo${light ? ' logo-light' : ''}`} aria-label="Deskora home">
      <svg viewBox="0 0 32 32" width="28" height="28" aria-hidden="true">
        <rect width="32" height="32" rx="8" fill={light ? '#ffffff' : '#1e1b4b'} />
        <path d="M9 8h7a8 8 0 0 1 0 16H9z" fill="#a78bfa" />
      </svg>
      Deskora
    </Link>
  );
}

export function Avatar({ name, color = '#4a5668', size = 32 }) {
  return (
    <span className="avatar" style={{ background: color, width: size, height: size, fontSize: size * 0.38 }} aria-hidden="true">
      {initials(name)}
    </span>
  );
}

export function StatusBadge({ status }) {
  return <span className={`badge status-${status}`}>{STATUS_LABELS[status] ?? status}</span>;
}

export function PriorityBadge({ priority }) {
  return (
    <span className={`priority priority-${priority}`}>
      <span className="priority-dot" aria-hidden="true" />
      {PRIORITY_LABELS[priority] ?? priority}
    </span>
  );
}

export function Alert({ kind = 'error', children }) {
  if (!children) return null;
  const Icon = kind === 'success' ? CircleCheck : CircleAlert;
  return (
    <div className={`alert alert-${kind}`} role={kind === 'error' ? 'alert' : 'status'}>
      <Icon size={18} aria-hidden="true" />
      <div>{children}</div>
    </div>
  );
}

export function Field({ label, hint, children, id: givenId }) {
  const autoId = useId();
  const id = givenId ?? autoId;
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {typeof children === 'function' ? children(id) : children}
      {hint && <p className="field-hint">{hint}</p>}
    </div>
  );
}

export function Modal({ title, onClose, children, footer, wide = false }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`modal${wide ? ' modal-wide' : ''}`} role="dialog" aria-modal="true" aria-label={title}>
        <div className="modal-head">
          <h2>{title}</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Close"><X size={18} /></button>
        </div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-foot">{footer}</div>}
      </div>
    </div>
  );
}

export function EmptyState({ icon: Icon, title, children, action }) {
  return (
    <div className="empty">
      {Icon && <Icon size={36} strokeWidth={1.5} aria-hidden="true" />}
      <h3>{title}</h3>
      {children && <p>{children}</p>}
      {action}
    </div>
  );
}

export function PageHeader({ title, subtitle, actions }) {
  return (
    <div className="page-header">
      <div>
        <h1>{title}</h1>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {actions && <div className="page-actions">{actions}</div>}
    </div>
  );
}

/** Loading placeholder: grey skeleton lines that pulse. */
export function Loading({ label = 'Loading…', lines = 4 }) {
  return (
    <div className="skeleton-block" role="status" aria-label={label}>
      {Array.from({ length: lines }, (_, i) => <Skeleton key={i} width={`${90 - (i % 3) * 18}%`} />)}
    </div>
  );
}

export function Skeleton({ width = '100%', height = 14, round = false }) {
  return <span className={`skeleton${round ? ' round' : ''}`} style={{ width, height }} aria-hidden="true" />;
}

export function ErrorState({ error, onRetry }) {
  return (
    <div className="error-state">
      <Alert>{error?.message ?? 'Something went wrong.'}</Alert>
      {onRetry && <button className="btn btn-outline btn-sm" onClick={onRetry}>Try again</button>}
    </div>
  );
}

/** Password input with a show/hide button. Takes the same props as <input>. */
export function PasswordInput(props) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="password-input">
      <input {...props} type={visible ? 'text' : 'password'} />
      <button type="button" onClick={() => setVisible(!visible)} aria-label={visible ? 'Hide password' : 'Show password'} title={visible ? 'Hide password' : 'Show password'}>
        {visible ? <EyeOff size={17} /> : <Eye size={17} />}
      </button>
    </div>
  );
}

/** Search box with an icon. */
export function SearchInput({ value, onChange, placeholder = 'Search', label, className = '' }) {
  return (
    <label className={`search ${className}`}>
      <Search size={16} aria-hidden="true" />
      <input type="search" placeholder={placeholder} aria-label={label ?? placeholder} value={value} onChange={(e) => onChange(e.target.value)} />
    </label>
  );
}

/** "Are you sure?" dialog. */
export function ConfirmDialog({
  title = 'Are you sure?', message, confirmLabel = 'Confirm', danger = false, onConfirm, onCancel,
}) {
  return (
    <Modal
      title={title}
      onClose={onCancel}
      footer={(
        <>
          <button className="btn btn-text" onClick={onCancel}>Cancel</button>
          <button className={`btn ${danger ? 'btn-danger' : 'btn-primary'}`} onClick={onConfirm} autoFocus>{confirmLabel}</button>
        </>
      )}
    >
      <p>{message}</p>
    </Modal>
  );
}

/**
 * Dropdown menu. `trigger` is the button content; `children` are the menu items
 * (use <button className="menu-item"> or <Link className="menu-item">).
 */
export function Dropdown({ trigger, label, children, align = 'right', className = '' }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const onDoc = (e) => { if (!ref.current?.contains(e.target)) setOpen(false); };
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDoc); document.removeEventListener('keydown', onKey); };
  }, [open]);
  return (
    <div className={`dropdown ${className}`} ref={ref}>
      <button type="button" className="dropdown-trigger" aria-haspopup="menu" aria-expanded={open} aria-label={label} onClick={() => setOpen(!open)}>
        {trigger}
      </button>
      {open && (
        <div className={`dropdown-menu align-${align}`} role="menu" onClick={(e) => { if (e.target.closest('.menu-item')) setOpen(false); }}>
          {typeof children === 'function' ? children(() => setOpen(false)) : children}
        </div>
      )}
    </div>
  );
}

/** Splits a list into pages. Returns { page, setPage, pageCount, items }. */
export function usePagination(list = [], pageSize = 10) {
  const [page, setPage] = useState(1);
  const pageCount = Math.max(1, Math.ceil(list.length / pageSize));
  const current = Math.min(page, pageCount);
  return { page: current, setPage, pageCount, total: list.length, pageSize, items: list.slice((current - 1) * pageSize, current * pageSize) };
}

export function Pagination({ page, pageCount, total, pageSize, setPage }) {
  if (pageCount <= 1) return null;
  const from = (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total);
  return (
    <nav className="pagination" aria-label="Pages">
      <span className="muted small">{from}–{to} of {total}</span>
      <div className="pagination-buttons">
        <button className="icon-btn" onClick={() => setPage(page - 1)} disabled={page === 1} aria-label="Previous page"><ChevronLeft size={18} /></button>
        {Array.from({ length: pageCount }, (_, i) => i + 1).map((n) => (
          <button key={n} className={`page-btn${n === page ? ' active' : ''}`} onClick={() => setPage(n)} aria-current={n === page ? 'page' : undefined}>{n}</button>
        ))}
        <button className="icon-btn" onClick={() => setPage(page + 1)} disabled={page === pageCount} aria-label="Next page"><ChevronRight size={18} /></button>
      </div>
    </nav>
  );
}
