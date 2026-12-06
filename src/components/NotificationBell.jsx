import { Link, useNavigate } from 'react-router-dom';
import { Bell, CheckCheck } from 'lucide-react';
import { listNotifications, markNotificationRead, markAllNotificationsRead } from '../data/api.js';
import { useQuery } from '../lib/hooks.js';
import { timeAgo } from '../lib/format.js';
import { Dropdown } from './ui.jsx';

/** Bell with unread counter and a dropdown of the latest notifications. Works for every role. */
export default function NotificationBell() {
  const navigate = useNavigate();
  const { data = [] } = useQuery(() => listNotifications());
  const unread = data.filter((n) => !n.read).length;

  const open = async (n) => {
    if (!n.read) await markNotificationRead(n.id);
    if (n.link) navigate(n.link);
  };

  return (
    <Dropdown
      className="notif-dropdown"
      label={unread ? `Notifications, ${unread} unread` : 'Notifications'}
      trigger={(
        <span className="bell">
          <Bell size={19} aria-hidden="true" />
          {unread > 0 && <span className="bell-count">{unread > 9 ? '9+' : unread}</span>}
        </span>
      )}
    >
      <div className="notif-head">
        <strong>Notifications</strong>
        {unread > 0 && (
          <button type="button" className="btn btn-text btn-sm" onClick={() => markAllNotificationsRead()}>
            <CheckCheck size={15} aria-hidden="true" /> Mark all read
          </button>
        )}
      </div>
      {data.length === 0 ? <p className="notif-empty">You are all caught up.</p> : (
        <ul className="notif-list">
          {data.slice(0, 6).map((n) => (
            <li key={n.id}>
              <button type="button" className={`menu-item notif-item${n.read ? '' : ' unread'}`} onClick={() => open(n)}>
                <span className="notif-dot" aria-hidden="true" />
                <span className="notif-text">
                  <strong>{n.title}</strong>
                  {n.body && <span>{n.body}</span>}
                  <small>{timeAgo(n.createdAt)}</small>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <Link to="/app/notifications" className="menu-item notif-all">See all notifications</Link>
    </Dropdown>
  );
}
