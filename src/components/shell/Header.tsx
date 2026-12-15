import type { RefObject } from 'react';
import { ROUTES, RoutePath } from '../../lib/routes';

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
          ☰
        </span>
      </button>
      <span className="shell__title">{label}</span>
      <div className="shell__actions" aria-label="Contextual actions">
        {/* Reserved for page-level actions */}
      </div>
    </header>
  );
}
