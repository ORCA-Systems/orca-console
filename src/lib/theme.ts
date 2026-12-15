// Browser-local theme preference for the Orca Console prototype.
//
// An explicit light/dark choice is stored in localStorage. When nothing is
// stored, the theme follows the operating system preference. The same key and
// fallback logic live in the inline script in index.html so the correct theme
// is applied before the first paint. Nothing here contacts a host.

import { useSyncExternalStore } from 'react';

export type Theme = 'light' | 'dark';

export const THEME_STORAGE_KEY = 'orca-console.theme.v1';

const DARK_MEDIA_QUERY = '(prefers-color-scheme: dark)';
const LIGHT_BACKGROUND = '#f5f4f0';
const DARK_BACKGROUND = '#1a1b18';

function isTheme(value: unknown): value is Theme {
  return value === 'light' || value === 'dark';
}

function getStoredTheme(): Theme | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(THEME_STORAGE_KEY);
    return isTheme(raw) ? raw : null;
  } catch {
    return null;
  }
}

function getSystemTheme(): Theme {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return 'light';
  }
  return window.matchMedia(DARK_MEDIA_QUERY).matches ? 'dark' : 'light';
}

export function resolveTheme(): Theme {
  return getStoredTheme() ?? getSystemTheme();
}

function applyTheme(theme: Theme): void {
  if (typeof document === 'undefined') return;
  document.documentElement.dataset.theme = theme;
  const meta = document.querySelector<HTMLMetaElement>(
    'meta[name="theme-color"]'
  );
  if (meta) {
    meta.content = theme === 'dark' ? DARK_BACKGROUND : LIGHT_BACKGROUND;
  }
}

let currentTheme: Theme = resolveTheme();
const listeners = new Set<() => void>();

function emit(): void {
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot(): Theme {
  return currentTheme;
}

/** Saves an explicit theme choice and applies it straight away. */
export function setTheme(theme: Theme): void {
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Storage can fail in private mode or when full; the theme still applies
    // for this page view.
  }
  currentTheme = theme;
  applyTheme(theme);
  emit();
}

export function toggleTheme(): void {
  setTheme(currentTheme === 'dark' ? 'light' : 'dark');
}

/** React hook that returns the active theme and re-renders when it changes. */
export function useTheme(): Theme {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

if (typeof window !== 'undefined') {
  applyTheme(currentTheme);

  // Keep tabs in sync when another tab saves or clears the preference.
  window.addEventListener('storage', (event) => {
    if (event.key !== null && event.key !== THEME_STORAGE_KEY) return;
    const next = resolveTheme();
    if (next === currentTheme) return;
    currentTheme = next;
    applyTheme(next);
    emit();
  });

  // Follow system changes only while the user has no explicit preference.
  if (typeof window.matchMedia === 'function') {
    const media = window.matchMedia(DARK_MEDIA_QUERY);
    media.addEventListener('change', () => {
      if (getStoredTheme() !== null) return;
      const next = getSystemTheme();
      if (next === currentTheme) return;
      currentTheme = next;
      applyTheme(next);
      emit();
    });
  }
}
