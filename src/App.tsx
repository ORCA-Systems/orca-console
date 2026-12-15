import { useState, useEffect, useCallback } from 'react';
import { Shell } from './components/shell/Shell';
import { Overview } from './pages/Overview';
import { Compute } from './pages/Compute';
import { Applications } from './pages/Applications';
import { Models } from './pages/Models';
import { Activity } from './pages/Activity';
import { Settings } from './pages/Settings';
import { PagePlaceholder } from './components/PagePlaceholder';
import { ROUTES, RoutePath, routeLabel } from './lib/routes';
import { loadPreferences } from './lib/preferences';

// Without a page in the address, open the startup view saved in Settings.
function initialPath(): RoutePath {
  const hash = window.location.hash as RoutePath;
  const fromHash = ROUTES.find((r) => r.path === hash)?.path;
  if (fromHash) return fromHash;
  const startup = loadPreferences().startupPath;
  return ROUTES.find((r) => r.path === startup)?.path ?? '#/overview';
}

export function App() {
  const [path, setPath] = useState<RoutePath>(initialPath);

  useEffect(() => {
    const onHashChange = () => {
      const hash = window.location.hash as RoutePath;
      // Ignore in-page anchors (for example the skip link) so they never reset
      // the current route.
      const match = ROUTES.find((r) => r.path === hash);
      if (match) setPath(match.path);
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const navigate = useCallback((nextPath: RoutePath) => {
    setPath(nextPath);
    window.location.hash = nextPath;
  }, []);

  // Keep the document title in step with the active page.
  useEffect(() => {
    document.title = `${routeLabel(path)} — Orca Console`;
  }, [path]);

  // Ensure a hash is present on initial load
  useEffect(() => {
    if (!window.location.hash) {
      window.location.hash = path;
    }
    // Runs once: `path` holds the initial startup view.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <Shell currentPath={path} navigate={navigate}>
      {path === '#/overview' ? <Overview /> : path === '#/compute' ? <Compute /> : path === '#/applications' ? <Applications /> : path === '#/models' ? <Models /> : path === '#/activity' ? <Activity /> : path === '#/settings' ? <Settings /> : <PagePlaceholder route={{ path, label: routeLabel(path) }} />}
    </Shell>
  );
}

export default App;
