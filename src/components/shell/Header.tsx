import type { RefObject } from 'react';
import { ROUTES, RoutePath } from '../../lib/routes';
import { getNode } from '../../lib/mock/access';
import { toggleTheme, useTheme } from '../../lib/theme';
import { NotificationBell } from '../notifications/NotificationBell';

interface HeaderProps {
  currentPath: RoutePath;
  sidebarOpen: boolean;
  setSidebarOpen: (open: boolean) => void;
  menuButtonRef: RefObject<HTMLButtonElement | null>;
}

export function Header({
  currentPath,
  sidebarOpen,
  setSidebarOpen,
  menuButtonRef,
}: HeaderProps) {
  const label = ROUTES.find((r) => r.path === currentPath)?.label || 'Overview';
  const theme = useTheme();
  const nextThemeLabel =
    theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme';
  const node = getNode();
  const tone =
    node.status === 'operational'
      ? 'ok'
      : node.status === 'degraded'
        ? 'warn'
        : node.status === 'maintenance'
          ? 'info'
          : 'error';

  return (
    <header className="shell__header">
      <button
        ref={menuButtonRef}
        type="button"
        className="shell__menu-button"
        onClick={() => setSidebarOpen(!sidebarOpen)}
        aria-expanded={sidebarOpen}
        aria-label={sidebarOpen ? 'Close navigation' : 'Open navigation'}
        aria-controls="main-navigation"
      >
        <span className="menu-icon" aria-hidden="true">
          <svg
            width="16"
            height="16"
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
          >
            <path d="M2.5 4.5h11M2.5 8h11M2.5 11.5h11" />
          </svg>
        </span>
      </button>
      <span className="shell__title">{label}</span>
      <span className="shell__host" title="Simulated node">
        <span
          className={`shell__host-dot shell__host-dot--${tone}`}
          aria-hidden="true"
        />
        <span className="shell__host-name">{node.name}</span>
        <span className="shell__host-state">{node.status}</span>
      </span>
      <NotificationBell />
      <button
        type="button"
        className="shell__theme-toggle"
        onClick={toggleTheme}
        aria-label={nextThemeLabel}
        title={nextThemeLabel}
      >
        {theme === 'dark' ? (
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
            focusable="false"
          >
            <circle cx="8" cy="8" r="3" />
            <path d="M8 1.5v1.6M8 12.9v1.6M1.5 8h1.6M12.9 8h1.6M3.4 3.4l1.1 1.1M11.5 11.5l1.1 1.1M12.6 3.4l-1.1 1.1M4.5 11.5l-1.1 1.1" />
          </svg>
        ) : (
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
            focusable="false"
          >
            <path d="M13.2 9.5A5.4 5.4 0 0 1 6.5 2.8a5.5 5.5 0 1 0 6.7 6.7Z" />
          </svg>
        )}
      </button>
    </header>
  );
}
