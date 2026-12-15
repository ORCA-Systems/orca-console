// Browser-local theme preference for the Orca Console prototype.
//
// An explicit light/dark choice is stored in localStorage. When nothing is
// stored, the theme follows the operating system preference. The same key and
// fallback logic live in the inline script in index.html so the correct theme
// is applied before the first paint. Nothing here contacts a host.

import { useSyncExternalStore } from 'react';
import { flushSync } from 'react-dom';

export type Theme = 'light' | 'dark';

export const THEME_STORAGE_KEY = 'orca-console.theme.v1';

const DARK_MEDIA_QUERY = '(prefers-color-scheme: dark)';
const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';
const LIGHT_BACKGROUND = '#f5f4f0';
const DARK_BACKGROUND = '#1a1b18';

type ViewTransitionDocument = Document & {
  startViewTransition?: (update: () => void) => unknown;
};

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

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia(REDUCED_MOTION_QUERY).matches
  );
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

/**
 * Applies a theme change. When the browser supports the View Transitions API,
 * the old and new pages cross-fade as two composited layers, so no element
 * repaints its colours frame by frame. Other browsers switch immediately.
 */
function commitTheme(theme: Theme, animate: boolean): void {
  const update = () => {
    currentTheme = theme;
    applyTheme(theme);
    emit();
  };

  if (typeof document === 'undefined' || !animate || prefersReducedMotion()) {
    update();
    return;
  }

  const doc = document as ViewTransitionDocument;
  if (typeof doc.startViewTransition === 'function') {
    doc.startViewTransition(() => {
      flushSync(update);
    });
    return;
  }

  update();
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
  commitTheme(theme, true);
}

export function toggleTheme(): void {
  commitTheme(currentTheme === 'dark' ? 'light' : 'dark', true);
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
    commitTheme(next, true);
  });

  // Follow system changes only while the user has no explicit preference.
  if (typeof window.matchMedia === 'function') {
    const media = window.matchMedia(DARK_MEDIA_QUERY);
    media.addEventListener('change', () => {
      if (getStoredTheme() !== null) return;
      const next = getSystemTheme();
      if (next === currentTheme) return;
      commitTheme(next, true);
    });
  }
}
