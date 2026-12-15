// In-browser notification store for the Orca Console prototype.
//
// Toasts are transient, but every notification is kept in the header bell
// submenu and saved to localStorage so the history survives navigation and
// reloads. Nothing here contacts a real host.

import { useSyncExternalStore } from 'react';

export type NotificationTone = 'success' | 'info' | 'error';

export interface AppNotification {
  id: string;
  tone: NotificationTone;
  title: string;
  body: string;
  createdAt: number;
  read: boolean;
  /** True while the top-right toast is visible. Never persisted. */
  active: boolean;
}

export interface NotificationInput {
  tone: NotificationTone;
  title: string;
  body: string;
}

const STORAGE_KEY = 'orca-console.notifications.v1';
const MAX_NOTIFICATIONS = 40;

type StoredNotification = Omit<AppNotification, 'active'>;

function isStoredNotification(value: unknown): value is StoredNotification {
  if (typeof value !== 'object' || value === null) return false;
  const item = value as Record<string, unknown>;
  return (
    typeof item.id === 'string' &&
    (item.tone === 'success' || item.tone === 'info' || item.tone === 'error') &&
    typeof item.title === 'string' &&
    typeof item.body === 'string' &&
    typeof item.createdAt === 'number' &&
    Number.isFinite(item.createdAt) &&
    typeof item.read === 'boolean'
  );
}

function loadStored(): AppNotification[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(isStoredNotification)
      .slice(0, MAX_NOTIFICATIONS)
      .map((item) => ({ ...item, active: false }));
  } catch {
    return [];
  }
}

let notifications: AppNotification[] = loadStored();
let counter = 0;
const listeners = new Set<() => void>();

function persist() {
  if (typeof window === 'undefined') return;
  try {
    const stored: StoredNotification[] = notifications.map(
      ({ active: _active, ...rest }) => rest
    );
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(stored));
  } catch {
    // Storage can fail in private mode or when full; keep in-memory history.
  }
}

function emit() {
  listeners.forEach((listener) => listener());
}

function subscribeNotifications(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getNotificationsSnapshot(): AppNotification[] {
  return notifications;
}

/** React hook that re-renders when the notification history changes. */
export function useNotifications(): AppNotification[] {
  return useSyncExternalStore(
    subscribeNotifications,
    getNotificationsSnapshot,
    getNotificationsSnapshot
  );
}

/** Adds a notification and shows its top-right toast. */
export function pushNotification(input: NotificationInput): AppNotification {
  counter += 1;
  const item: AppNotification = {
    id: `ntf-${Date.now()}-${counter}`,
    tone: input.tone,
    title: input.title,
    body: input.body,
    createdAt: Date.now(),
    read: false,
    active: true,
  };
  notifications = [item, ...notifications].slice(0, MAX_NOTIFICATIONS);
  persist();
  emit();
  return item;
}

/** Hides one toast after its slide-out animation while keeping it in history. */
export function dismissNotificationToast(id: string): void {
  let changed = false;
  notifications = notifications.map((item) => {
    if (item.id !== id || !item.active) return item;
    changed = true;
    return { ...item, active: false };
  });
  if (changed) emit();
}

/** Marks every saved notification read when the bell menu opens. */
export function markNotificationsRead(): void {
  if (!notifications.some((item) => !item.read)) return;
  notifications = notifications.map((item) => ({ ...item, read: true }));
  persist();
  emit();
}

/** Clears the saved notification history and any visible toasts. */
export function clearNotifications(): void {
  if (notifications.length === 0) return;
  notifications = [];
  persist();
  emit();
}
