import { useEffect, useRef } from 'react';
import { Wordmark } from './Wordmark';
import { ROUTES, RoutePath } from '../../lib/routes';

interface SidebarProps {
  currentPath: RoutePath;
  navigate: (path: RoutePath) => void;
  isOpen: boolean;
  onClose?: () => void;
  onNavigate?: () => void;
}

export function Sidebar({
  currentPath,
  navigate,
  isOpen,
  onClose,
  onNavigate,
}: SidebarProps) {
  const navRef = useRef<HTMLElement>(null);

  // Move focus into the drawer when it opens on small screens.
  useEffect(() => {
    if (!isOpen) return;
    const target =
      navRef.current?.querySelector<HTMLElement>('[aria-current="page"]') ??
      navRef.current?.querySelector<HTMLElement>('a');
    target?.focus({ preventScroll: true });
  }, [isOpen]);

  return (
    <aside
      id="main-navigation"
      className={`sidebar ${isOpen ? 'sidebar--open' : ''}`}
    >
      <div className="sidebar__brand">
        <Wordmark className="wordmark--sidebar" />
        <button
          type="button"
          className="sidebar__close"
          onClick={() => onClose?.()}
          aria-label="Close navigation"
        >
          <span aria-hidden="true">×</span>
        </button>
      </div>
      <nav aria-label="Main navigation" ref={navRef}>
        <ul className="sidebar__nav">
          {ROUTES.map((route) => {
            const isActive = currentPath === route.path;
            return (
              <li key={route.path} className="sidebar__item">
                <a
                  href={route.path}
                  onClick={(e) => {
                    e.preventDefault();
                    navigate(route.path);
                    onNavigate?.();
                  }}
                  className={`sidebar__link ${isActive ? 'sidebar__link--active' : ''}`}
                  aria-current={isActive ? 'page' : undefined}
                >
                  {route.label}
                </a>
              </li>
            );
          })}
        </ul>
      </nav>
      <div className="sidebar__footer">
        <span className="prototype-badge">Prototype · Simulated data</span>
      </div>
    </aside>
  );
}
