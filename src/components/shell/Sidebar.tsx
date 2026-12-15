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

function NavIcon({ path }: { path: RoutePath }) {
  const common = {
    className: 'sidebar__link-icon',
    viewBox: '0 0 16 16',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.5,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true,
    focusable: false,
  };

  switch (path) {
    case '#/overview':
      return (
        <svg {...common}>
          <rect x="2" y="2" width="5" height="5" rx="1" />
          <rect x="9" y="2" width="5" height="5" rx="1" />
          <rect x="2" y="9" width="5" height="5" rx="1" />
          <rect x="9" y="9" width="5" height="5" rx="1" />
        </svg>
      );
    case '#/compute':
      return (
        <svg {...common}>
          <rect x="4" y="4" width="8" height="8" rx="1.5" />
          <path d="M6 1.5V4M10 1.5V4M6 12v2.5M10 12v2.5M1.5 6H4M1.5 10H4M12 6h2.5M12 10h2.5" />
        </svg>
      );
    case '#/applications':
      return (
        <svg {...common}>
          <rect x="2" y="2.5" width="12" height="11" rx="1.5" />
          <path d="M2 5.5h12" />
          <rect x="4.5" y="8" width="2.5" height="3" rx="0.5" />
          <path d="M9.5 8.5H11.5M9.5 10.5H11.5" />
        </svg>
      );
    case '#/models':
      return (
        <svg {...common}>
          <path d="M8 1.8 13.5 4.8v6.4L8 14.2 2.5 11.2V4.8L8 1.8Z" />
          <path d="M2.5 4.8 8 7.8l5.5-3" />
          <path d="M8 7.8v6.4" />
        </svg>
      );
    case '#/activity':
      return (
        <svg {...common}>
          <path d="M1.5 8h3l1.5-4 4 8 1.5-4h3" />
        </svg>
      );
    case '#/settings':
      return (
        <svg {...common}>
          <path d="M2 4h6.5M11.5 4H14M2 8h2.5M7.5 8H14M2 12h7.5M12.5 12H14" />
          <circle cx="10" cy="4" r="1.5" />
          <circle cx="6" cy="8" r="1.5" />
          <circle cx="11" cy="12" r="1.5" />
        </svg>
      );
  }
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
        <Wordmark className="wordmark--sidebar" onClick={onNavigate} />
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
                    if (
                      e.metaKey ||
                      e.ctrlKey ||
                      e.shiftKey ||
                      e.altKey ||
                      e.button !== 0
                    ) {
                      return;
                    }
                    e.preventDefault();
                    navigate(route.path);
                    onNavigate?.();
                  }}
                  className={`sidebar__link ${isActive ? 'sidebar__link--active' : ''}`}
                  aria-current={isActive ? 'page' : undefined}
                >
                  <NavIcon path={route.path} />
                  {route.label}
                </a>
              </li>
            );
          })}
        </ul>
      </nav>
      <div className="sidebar__footer">
        <span className="prototype-badge">Prototype · simulated data</span>
      </div>
    </aside>
  );
}
