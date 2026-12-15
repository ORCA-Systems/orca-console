// Applications page — Orca Console
// Lists self-hosted applications and the containers or virtual machines behind
// them. Start, stop and restart actions change only the shared mock dataset in
// this browser, so state survives navigation. No real service is controlled.

import { useCallback, useMemo, useReducer, useState } from 'react';
import {
  applyApplicationAction,
  getApplications,
  getNode,
  getSimulationNow,
  type ApplicationAction,
} from '../lib/mock/access';
import type { ApplicationState } from '../lib/mock/types';
import { pushNotification } from '../lib/notifications';
import { ApplicationDetailDrawer } from '../components/applications/ApplicationDetailDrawer';
import {
  applicationStateLabel,
  applicationTone,
  formatAccess,
  formatCpu,
  formatMemoryMB,
  formatUptime,
  restartLabel,
  runtimeSummary,
  serviceSummary,
} from '../components/applications/format';

type ApplicationFilter = 'all' | ApplicationState;

type Feedback = {
  message: string;
  type: 'success' | 'error';
};

const APPLICATION_FILTERS: { value: ApplicationFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'running', label: 'Running' },
  { value: 'unhealthy', label: 'Unhealthy' },
  { value: 'stopped', label: 'Stopped' },
];

const QUICK_ACTION_LABEL: Record<ApplicationAction, string> = {
  start: 'Start',
  stop: 'Stop',
  restart: 'Restart',
};

function quickActionFor(state: ApplicationState): ApplicationAction {
  if (state === 'stopped') return 'start';
  if (state === 'unhealthy') return 'restart';
  return 'stop';
}

function actionPastTense(action: ApplicationAction): string {
  switch (action) {
    case 'start':
      return 'started';
    case 'stop':
      return 'stopped';
    case 'restart':
      return 'restarted';
  }
}

export function Applications() {
  // The mock access layer owns application state; this counter asks React to
  // re-read it after a start, stop or restart.
  const [, refresh] = useReducer((version: number) => version + 1, 0);

  const [filter, setFilter] = useState<ApplicationFilter>('all');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<Feedback | null>(null);

  const node = getNode();
  const applications = getApplications();
  const nowMs = new Date(getSimulationNow()).getTime();

  const selected = selectedId
    ? applications.find((app) => app.id === selectedId) ?? null
    : null;

  const counts = useMemo(() => {
    const next: Record<ApplicationFilter, number> = {
      all: 0,
      running: 0,
      unhealthy: 0,
      stopped: 0,
    };
    applications.forEach((app) => {
      next.all += 1;
      next[app.state] += 1;
    });
    return next;
  }, [applications]);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return applications.filter((app) => {
      const matchesState = filter === 'all' || app.state === filter;
      const haystack = [
        app.name,
        app.purpose,
        app.category,
        ...app.services.map((service) => service.name),
      ]
        .join(' ')
        .toLowerCase();
      const matchesQuery = query.length === 0 || haystack.includes(query);
      return matchesState && matchesQuery;
    });
  }, [applications, filter, search]);

  const openDetail = useCallback((id: string) => {
    setFeedback(null);
    setSelectedId(id);
  }, []);

  const closeDetail = useCallback(() => setSelectedId(null), []);

  const dismissFeedback = useCallback(() => setFeedback(null), []);

  const clearFilters = useCallback(() => {
    setFilter('all');
    setSearch('');
  }, []);

  const handleAction = useCallback((action: ApplicationAction, id: string) => {
    const result = applyApplicationAction(id, action);
    refresh();
    if (result.ok && result.application) {
      pushNotification({
        tone: action === 'stop' ? 'info' : 'success',
        title: `Application ${actionPastTense(action)}`,
        body: `${result.application.name} is now ${result.application.state} (simulated).`,
      });
      setFeedback(null);
      return;
    }
    setFeedback({ message: result.message, type: 'error' });
  }, []);

  return (
    <div className="apps-page">
      <header className="apps__header">
        <h1 className="apps__title">Applications</h1>
        <p className="apps__description">
          Self-hosted applications on{' '}
          {node.name}. An application is what
          you use. Its containers or virtual machines are listed in Details.
        </p>
        <p className="apps__note">
          Start, stop and restart change this prototype's local state only — no
          container, virtual machine or service on a real host is controlled.
        </p>
      </header>

      {feedback && !selected && (
        <div
          className={`apps__feedback apps__feedback--${feedback.type}`}
          role={feedback.type === 'error' ? 'alert' : 'status'}
          aria-live={feedback.type === 'error' ? 'assertive' : 'polite'}
        >
          <span>{feedback.message}</span>
          <button
            type="button"
            className="apps__feedback-dismiss"
            onClick={dismissFeedback}
            aria-label="Dismiss message"
          >
            ×
          </button>
        </div>
      )}

      <section aria-label="Applications">
        <div className="apps__section-header">
          <h2 className="apps__section-title">Installed applications</h2>
          <span className="apps__section-meta">
            {counts.running} running · {counts.unhealthy} unhealthy ·{' '}
            {counts.stopped} stopped
          </span>
        </div>

        <div className="apps__toolbar" role="group" aria-label="Filter applications">
          <div className="apps__filter-group">
            <span className="field-label">State</span>
            <div
              className="apps__filter-row"
              role="group"
              aria-label="Filter applications by state"
            >
              {APPLICATION_FILTERS.map((option) => {
                const active = filter === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    className={`apps__filter-chip ${
                      active ? 'apps__filter-chip--active' : ''
                    }`}
                    onClick={() => setFilter(option.value)}
                    aria-pressed={active}
                  >
                    {option.label}
                    <span className="apps__filter-count">
                      {counts[option.value]}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="apps__search">
            <label className="field-label" htmlFor="application-search">
              Search
            </label>
            <input
              id="application-search"
              name="application-search"
              type="search"
              className="field-input"
              placeholder="Name, purpose or service…"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              autoComplete="off"
            />
          </div>
        </div>

        <div
          className="table-wrap"
          role="region"
          aria-label="Applications table"
          tabIndex={0}
        >
          <table className="table table--compact apps__table">
            <caption className="visually-hidden">
              Applications on {node.name},{' '}
              {filter === 'all'
                ? 'all states'
                : applicationStateLabel(filter)}
              {search.trim() ? `, matching “${search.trim()}”` : ''}
            </caption>
            <thead>
              <tr>
                <th scope="col">Application</th>
                <th scope="col">State</th>
                <th scope="col">Services</th>
                <th scope="col">CPU</th>
                <th scope="col">Memory</th>
                <th scope="col">Uptime</th>
                <th scope="col">Local access</th>
                <th scope="col">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="apps__empty">
                    <p>
                      {search.trim()
                        ? `No applications match “${search.trim()}”.`
                        : filter === 'all'
                          ? 'No applications installed.'
                          : `No ${applicationStateLabel(filter).toLowerCase()} applications.`}
                    </p>
                    {(filter !== 'all' || search.trim()) && (
                      <button
                        type="button"
                        className="btn btn--secondary btn--sm"
                        onClick={clearFilters}
                      >
                        Clear filters
                      </button>
                    )}
                  </td>
                </tr>
              ) : (
                filtered.map((app) => {
                  const stopped = app.state === 'stopped';
                  const quickAction = quickActionFor(app.state);
                  const quickLabel = QUICK_ACTION_LABEL[quickAction];
                  const uptime =
                    stopped || !app.startedAt
                      ? '—'
                      : formatUptime(nowMs - new Date(app.startedAt).getTime());
                  return (
                    <tr key={app.id}>
                      <td className="apps__cell-app">
                        <span className="apps__name">{app.name}</span>
                        <span className="apps__purpose">{app.purpose}</span>
                      </td>
                      <td data-label="State">
                        <span
                          className={`status status--${applicationTone(
                            app.state
                          )}`}
                        >
                          {applicationStateLabel(app.state)}
                        </span>
                      </td>
                      <td data-label="Services" className="apps__cell-services">
                        <span>{serviceSummary(app)}</span>
                        <span className="apps__sub">{runtimeSummary(app)}</span>
                      </td>
                      <td data-label="CPU" className="apps__num">
                        {stopped ? '—' : formatCpu(app.cpuPercent)}
                      </td>
                      <td data-label="Memory" className="apps__num">
                        {stopped ? '—' : formatMemoryMB(app.memoryMB)}
                      </td>
                      <td data-label="Uptime" className="apps__num">
                        <span>{uptime}</span>
                        <span className="apps__sub">
                          {stopped
                            ? 'Not running'
                            : restartLabel(app.restarts)}
                        </span>
                      </td>
                      <td data-label="Local access">
                        <span className="data-mono apps__access">
                          {formatAccess(app)}
                        </span>
                      </td>
                      <td data-label="Actions" className="apps__cell-actions">
                        <div className="apps__row-actions">
                          <button
                            type="button"
                            className="btn btn--ghost btn--sm"
                            onClick={() => handleAction(quickAction, app.id)}
                            aria-label={`${quickLabel} ${app.name}`}
                          >
                            {quickLabel}
                          </button>
                          <button
                            type="button"
                            className="btn btn--ghost btn--sm"
                            onClick={() => openDetail(app.id)}
                            aria-label={`View details for ${app.name}`}
                          >
                            Details
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <p className="apps__count">
          Showing {filtered.length} of {applications.length} application
          {applications.length === 1 ? '' : 's'}
          {filter !== 'all'
            ? ` · ${applicationStateLabel(filter)}`
            : ''}
          {search.trim() ? ` · “${search.trim()}”` : ''}
        </p>
      </section>

      <ApplicationDetailDrawer
        application={selected}
        nowMs={nowMs}
        feedback={feedback}
        onClose={closeDetail}
        onAction={(action) => {
          if (selected) handleAction(action, selected.id);
        }}
      />
    </div>
  );
}

export default Applications;
