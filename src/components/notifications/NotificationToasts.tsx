// Top-right notification toasts — macOS-style slide in and slide out.
// Toasts are transient; the same notification stays saved in the header bell.

import { useEffect, useState } from 'react';
import {
  dismissNotificationToast,
  useNotifications,
  type AppNotification,
} from '../../lib/notifications';

const TOAST_VISIBLE_MS = 5000;
const TOAST_EXIT_MS = 240;

function ToastIcon({ tone }: { tone: AppNotification['tone'] }) {
  if (tone === 'error') {
    return (
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
        <path d="M8 4.2v4.6M8 11.4v.2" />
        <circle cx="8" cy="8" r="6" />
      </svg>
    );
  }
  if (tone === 'success') {
    return (
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M3.4 8.3 6.5 11.3 12.6 4.9" />
      </svg>
    );
  }
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M8 2.4 13.6 12.6H2.4L8 2.4Z" />
      <path d="M8 6.2v2.8M8 10.9v.2" />
    </svg>
  );
}

function NotificationToast({ item }: { item: AppNotification }) {
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    if (leaving) {
      const timer = window.setTimeout(
        () => dismissNotificationToast(item.id),
        TOAST_EXIT_MS
      );
      return () => window.clearTimeout(timer);
    }
    const timer = window.setTimeout(
      () => setLeaving(true),
      TOAST_VISIBLE_MS
    );
    return () => window.clearTimeout(timer);
  }, [leaving, item.id]);

  return (
    <div
      className={`notification notification--${item.tone} ${
        leaving ? 'notification--leaving' : ''
      }`}
      role="status"
    >
      <span className="notification__icon" aria-hidden="true">
        <ToastIcon tone={item.tone} />
      </span>
      <div className="notification__content">
        <div className="notification__head">
          <span className="notification__title">{item.title}</span>
          <span className="notification__time">now</span>
        </div>
        <p className="notification__body">{item.body}</p>
      </div>
      <button
        type="button"
        className="notification__close"
        onClick={() => setLeaving(true)}
        aria-label="Dismiss notification"
      >
        ×
      </button>
    </div>
  );
}

export function NotificationToasts() {
  const notifications = useNotifications();
  const active = notifications.filter((item) => item.active);

  return (
    <div className="notifications" aria-live="polite" aria-atomic="false">
      {active.map((item) => (
        <NotificationToast key={item.id} item={item} />
      ))}
    </div>
  );
}
