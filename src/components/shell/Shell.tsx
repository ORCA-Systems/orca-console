import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Sidebar } from './Sidebar';
import { Header } from './Header';
import { NotificationToasts } from '../notifications/NotificationToasts';
import { RoutePath } from '../../lib/routes';

interface ShellProps {
  children: ReactNode;
  currentPath: RoutePath;
  navigate: (path: RoutePath) => void;
}

type CloseTarget = 'menu' | 'main';

export function Shell({ children, currentPath, navigate }: ShellProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const closeTargetRef = useRef<CloseTarget | null>(null);
  const wasOpenRef = useRef(false);

  const closeSidebar = useCallback((returnTo: CloseTarget = 'menu') => {
    closeTargetRef.current = returnTo;
    setSidebarOpen(false);
  }, []);

  // Move focus only after React has removed `inert` from the page body.
  useEffect(() => {
    if (wasOpenRef.current && !sidebarOpen && closeTargetRef.current) {
      const target =
        closeTargetRef.current === 'main'
          ? document.getElementById('main-content')
          : menuButtonRef.current;
      target?.focus({ preventScroll: true });
      closeTargetRef.current = null;
    }
    wasOpenRef.current = sidebarOpen;
  }, [sidebarOpen]);

  // Close the mobile drawer after any route change (including the wordmark link).
  useEffect(() => {
    const onHashChange = () => setSidebarOpen(false);
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  // Escape closes the mobile navigation drawer and returns focus to its button.
  useEffect(() => {
    if (!sidebarOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeSidebar('menu');
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [sidebarOpen, closeSidebar]);

  return (
    <div className="shell">
      <a
        href="#main-content"
        className="skip-link"
        onClick={(event) => {
          event.preventDefault();
          document.getElementById('main-content')?.focus();
        }}
      >
        Skip to content
      </a>

      <Sidebar
        currentPath={currentPath}
        navigate={navigate}
        isOpen={sidebarOpen}
        onClose={() => closeSidebar('menu')}
        onNavigate={() => {
          if (sidebarOpen) closeSidebar('main');
        }}
      />

      <div className="shell__body" inert={sidebarOpen}>
        <Header
          currentPath={currentPath}
          sidebarOpen={sidebarOpen}
          setSidebarOpen={setSidebarOpen}
          menuButtonRef={menuButtonRef}
        />
        <main id="main-content" className="shell__main" tabIndex={-1}>
          <div className="page-container">{children}</div>
        </main>
      </div>

      {sidebarOpen && (
        <div
          className="shell__overlay"
          onClick={() => closeSidebar('menu')}
          aria-hidden="true"
        />
      )}

      <NotificationToasts />
    </div>
  );
}
