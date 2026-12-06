// Shared notification center for all four roles: /app/notifications
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, Check, Trash2, CheckCheck } from 'lucide-react';
import {
  listNotifications, markNotificationRead, markAllNotificationsRead, deleteNotification, clearNotifications,
} from '../../data/api.js';
import { NOTIFICATION_TYPES } from '../../data/roles.js';
import { useQuery, useDocumentTitle } from '../../lib/hooks.js';
import { useToast } from '../../lib/toast.jsx';
import { timeAgo, formatDateTime } from '../../lib/format.js';
import {
  PageHeader, Loading, ErrorState, EmptyState, ConfirmDialog, Pagination, usePagination,
} from '../../components/ui.jsx';

export default function Notifications() {
  useDocumentTitle('Notifications');
  const toast = useToast();
  const [filter, setFilter] = useState('all');
  const [type, setType] = useState('all');
  const [confirming, setConfirming] = useState(false);
  const { data, loading, error } = useQuery(() => listNotifications({ unreadOnly: filter === 'unread' }), [filter]);
  const list = (data ?? []).filter((n) => type === 'all' || n.type === type);
  const pages = usePagination(list, 10);
  const unread = (data ?? []).filter((n) => !n.read).length;

  return (
    <>
      <PageHeader
        title="Notifications"
        subtitle={unread ? `${unread} unread` : 'You are all caught up.'}
        actions={(
          <>
            <button className="btn btn-outline" onClick={async () => { await markAllNotificationsRead(); toast('All marked as read'); }} disabled={!unread}>
              <CheckCheck size={16} aria-hidden="true" /> Mark all read
            </button>
            <button className="btn btn-danger-text" onClick={() => setConfirming(true)} disabled={!data?.length}>
              <Trash2 size={16} aria-hidden="true" /> Clear all
            </button>
          </>
        )}
      />

      <div className="filters">
        <div className="segmented" role="radiogroup" aria-label="Show">
          {[['all', 'All'], ['unread', 'Unread']].map(([v, l]) => (
            <button key={v} type="button" role="radio" aria-checked={filter === v} className={filter === v ? 'active' : ''} onClick={() => setFilter(v)}>{l}</button>
          ))}
        </div>
        <select aria-label="Type" value={type} onChange={(e) => setType(e.target.value)}>
          <option value="all">All types</option>
          {Object.entries(NOTIFICATION_TYPES).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
      </div>

      {loading ? <div className="card"><Loading /></div> : error ? <ErrorState error={error} /> : list.length === 0 ? (
        <div className="card"><EmptyState icon={Bell} title="No notifications">New tickets, replies and updates will show up here.</EmptyState></div>
      ) : (
        <div className="card flush">
          <ul className="notif-center">
            {pages.items.map((n) => (
              <li key={n.id} className={n.read ? '' : 'unread'}>
                <span className="notif-dot" aria-hidden="true" />
                <div className="notif-text">
                  {n.link ? <Link to={n.link} onClick={() => !n.read && markNotificationRead(n.id)}><strong>{n.title}</strong></Link> : <strong>{n.title}</strong>}
                  {n.body && <span>{n.body}</span>}
                  <small title={formatDateTime(n.createdAt)}>{NOTIFICATION_TYPES[n.type] ?? n.type} · {timeAgo(n.createdAt)}</small>
                </div>
                <div className="notif-actions">
                  <button className="icon-btn" onClick={() => markNotificationRead(n.id, !n.read)} aria-label={n.read ? 'Mark as unread' : 'Mark as read'} title={n.read ? 'Mark as unread' : 'Mark as read'}>
                    <Check size={17} />
                  </button>
                  <button className="icon-btn" onClick={() => deleteNotification(n.id)} aria-label="Delete" title="Delete"><Trash2 size={17} /></button>
                </div>
              </li>
            ))}
          </ul>
          <div className="padded"><Pagination {...pages} /></div>
        </div>
      )}

      {confirming && (
        <ConfirmDialog
          title="Clear all notifications?"
          message="This deletes all your notifications. It cannot be undone."
          confirmLabel="Clear all"
          danger
          onCancel={() => setConfirming(false)}
          onConfirm={async () => { await clearNotifications(); setConfirming(false); toast('Notifications cleared'); }}
        />
      )}
    </>
  );
}
