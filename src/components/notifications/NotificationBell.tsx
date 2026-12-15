// Header notification bell. Opens a submenu with saved notifications.

import { useEffect, useRef, useState } from 'react';
import {
  clearNotifications,
  markNotificationsRead,
  useNotifications,
} from '../../lib/notifications';
import { formatUtcTime } from '../../utils/time';

function formatNotificationTime(createdAt: number): string {
  return `${formatUtcTime(new Date(createdAt).toISOString())} UTC`;
}

export function NotificationBell() {
  const notifications = useNotifications();
  const unread = notifications.filter((item) => !item.read).length;
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const bellButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    markNotificationsRead();

    const onPointerDown = (event: PointerEvent) => {
      if (
        rootRef.current &&
        event.target instanceof Node &&
        !rootRef.current.contains(event.target)
      ) {
        setOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        bellButtonRef.current?.focus();
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  return (
    <div className="notification-bell" ref={rootRef}>
      <button
        ref={bellButtonRef}
        type="button"
        className="notification-bell__button"
        onClick={() => setOpen((value) => !value)}
        aria-label={
          unread > 0 ? `Notifications, ${unread} unread` : 'Notifications'
        }
        aria-haspopup="true"
        aria-expanded={open}
        aria-controls="notification-menu"
      >
        <svg
          width="16"
          height="16"
          viewBox="0 0 16 16"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M4 6.8a4 4 0 0 1 8 0c0 2.6.8 3.7 1.4 4.2H2.6C3.2 10.5 4 9.4 4 6.8Z" />
          <path d="M6.4 12.6a1.8 1.8 0 0 0 3.2 0" />
        </svg>
        {unread > 0 && (
          <span className="notification-bell__badge" aria-hidden="true">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>

      {open && (
        <div
          id="notification-menu"
          className="notification-bell__menu"
          role="region"
          aria-label="Notification history"
        >
          <div className="notification-bell__header">
            <span className="notification-bell__title">Notifications</span>
            {notifications.length > 0 && (
              <button
                type="button"
                className="notification-bell__clear"
                onClick={() => {
                  clearNotifications();
                  bellButtonRef.current?.focus();
                }}
              >
                Clear all
              </button>
            )}
          </div>

          {notifications.length === 0 ? (
            <p className="notification-bell__empty">No notifications yet.</p>
          ) : (
            <ul className="notification-bell__list">
              {notifications.map((item) => (
                <li key={item.id} className="notification-bell__item">
                  <span
                    className={`notification-bell__dot notification-bell__dot--${item.tone}`}
                    aria-hidden="true"
                  />
                  <div className="notification-bell__item-body">
                    <span className="notification-bell__item-title">
                      {item.title}
                    </span>
                    <span className="notification-bell__item-text">
                      {item.body}
                    </span>
                    <span className="notification-bell__item-time">
                      {formatNotificationTime(item.createdAt)}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
