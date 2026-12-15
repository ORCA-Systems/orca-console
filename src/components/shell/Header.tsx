import type { RefObject } from 'react';
import { ROUTES, RoutePath } from '../../lib/routes';
import { getNode } from '../../lib/mock/access';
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
        <span className="shell__host-name data-mono">{node.name}</span>
        <span className="shell__host-state">{node.status}</span>
      </span>
      <NotificationBell />
      <div className="shell__actions" aria-label="Contextual actions">
        {/* Reserved for page-level actions */}
      </div>
    </header>
  );
}
