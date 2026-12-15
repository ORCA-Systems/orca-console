// Models page — Orca Console
// Lists installed local AI models with sorting and simulated load/unload
// actions. The mock catalogue lives in a dialog opened from the brand-orange
// "Download models" button.
//
// Every change is local to the browser: the shared mock dataset is updated so
// state survives navigation, and each action appends to the shared activity
// feed. No model is downloaded or loaded on real hardware.

import {
  useCallback,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
} from 'react';
import {
  applyModelAction,
  getActivity,
  getInstalledModels,
  getModelCatalogue,
  getNode,
  installModel,
  uninstallModel,
  type ModelAction,
  type ModelActionResult,
} from '../lib/mock/access';
import type { ModelState } from '../lib/mock/types';
import { pushNotification } from '../lib/notifications';
import { severityTone } from '../components/activity/format';
import { formatUtcTime } from '../utils/time';
import { ModelDetailDrawer } from '../components/models/ModelDetailDrawer';
import { ModelCatalogueDialog } from '../components/models/ModelCatalogueDialog';
import {
  formatModelSize,
  formatModelTime,
  modelStateLabel,
  modelStateTone,
} from '../components/models/format';

type ModelFilter = 'all' | ModelState;
type SortOption = 'recent' | 'resource' | 'lastLoaded' | 'az' | 'za';

type Feedback = {
  message: string;
  type: 'success' | 'error';
};

const MODEL_FILTERS: { value: ModelFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'loaded', label: 'Loaded' },
  { value: 'idle', label: 'Idle' },
];

const SORT_OPTIONS: { value: SortOption; label: string }[] = [
  { value: 'recent', label: 'Recently changed' },
  { value: 'resource', label: 'Resource usage' },
  { value: 'lastLoaded', label: 'Last loaded' },
  { value: 'az', label: 'Name A–Z' },
  { value: 'za', label: 'Name Z–A' },
];

const FEEDBACK_TIMEOUT_MS = 6000;

const FOCUSABLE_SELECTOR = [
  'button:not(:disabled)',
  'a[href]',
  'input:not(:disabled)',
  'select:not(:disabled)',
  'textarea:not(:disabled)',
  '[tabindex]:not([tabindex="-1"])',
].join(',');

function timeValue(timestamp: string | undefined): number {
  return timestamp ? new Date(timestamp).getTime() : 0;
}

export function Models() {
  // The mock access layer owns model state; this counter asks React to re-read
  // it after an install, load or unload.
  const [, refresh] = useReducer((version: number) => version + 1, 0);

  const [modelFilter, setModelFilter] = useState<ModelFilter>('all');
  const [modelSearch, setModelSearch] = useState('');
  const [sort, setSort] = useState<SortOption>('recent');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [pendingUninstallId, setPendingUninstallId] = useState<
    string | null
  >(null);
  const [catalogueOpen, setCatalogueOpen] = useState(false);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const cancelUninstallRef = useRef<HTMLButtonElement>(null);
  const confirmDialogRef = useRef<HTMLDivElement>(null);

  const node = getNode();
  const models = getInstalledModels();
  const catalogue = getModelCatalogue();
  const activity = getActivity();

  const selected = selectedId
    ? models.find((model) => model.id === selectedId) ?? null
    : null;
  const pendingUninstall = pendingUninstallId
    ? models.find((model) => model.id === pendingUninstallId) ?? null
    : null;

  // Auto-dismiss success feedback. Errors stay until the user dismisses them.
  useEffect(() => {
    if (!feedback || feedback.type === 'error') return;
    const timer = window.setTimeout(
      () => setFeedback(null),
      FEEDBACK_TIMEOUT_MS
    );
    return () => window.clearTimeout(timer);
  }, [feedback]);

  const loadedCount = models.filter((m) => m.state === 'loaded').length;

  const modelCounts = useMemo(() => {
    const next: Record<ModelFilter, number> = {
      all: models.length,
      loaded: 0,
      idle: 0,
    };
    models.forEach((model) => {
      next[model.state] += 1;
    });
    return next;
  }, [models]);

  const sortedModels = useMemo(() => {
    const list = models.slice();
    switch (sort) {
      case 'recent':
        // The access layer moves a loaded/unloaded model to the top, so the
        // stored order is the recently-changed order.
        return list;
      case 'resource':
        return list.sort(
          (a, b) =>
            b.vramGB - a.vramGB ||
            b.sizeGB - a.sizeGB ||
            a.name.localeCompare(b.name)
        );
      case 'lastLoaded':
        return list.sort(
          (a, b) =>
            timeValue(b.lastLoadedAt) - timeValue(a.lastLoadedAt) ||
            a.name.localeCompare(b.name)
        );
      case 'az':
        return list.sort((a, b) => a.name.localeCompare(b.name));
      case 'za':
        return list.sort((a, b) => b.name.localeCompare(a.name));
    }
  }, [models, sort]);

  const filteredModels = useMemo(() => {
    const query = modelSearch.trim().toLowerCase();
    return sortedModels.filter((model) => {
      const matchesState =
        modelFilter === 'all' || model.state === modelFilter;
      const matchesQuery =
        query.length === 0 ||
        model.name.toLowerCase().includes(query) ||
        model.id.toLowerCase().includes(query) ||
        model.task.toLowerCase().includes(query) ||
        model.publisher.toLowerCase().includes(query);
      return matchesState && matchesQuery;
    });
  }, [sortedModels, modelFilter, modelSearch]);

  const installedIds = useMemo(
    () => new Set(models.map((model) => model.id)),
    [models]
  );

  // The activity feed is appended to in place, so sort a copy on each render.
  const recentActivity = activity
    .slice()
    .sort(
      (a, b) =>
        new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
    )
    .slice(0, 8);

  // Uninstall confirmation: focus starts on Cancel, Tab stays inside the
  // dialog, Escape cancels, and focus returns to the trigger on close.
  useEffect(() => {
    if (!pendingUninstallId) return;
    const trigger = document.activeElement as HTMLElement | null;
    cancelUninstallRef.current?.focus({ preventScroll: true });
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setPendingUninstallId(null);
        return;
      }
      if (event.key !== 'Tab') return;
      const dialog = confirmDialogRef.current;
      if (!dialog) return;
      const focusables = Array.from(
        dialog.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)
      );
      if (focusables.length === 0) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (event.shiftKey) {
        if (document.activeElement === first) {
          event.preventDefault();
          last.focus();
        }
      } else if (document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      if (trigger && trigger.isConnected) {
        trigger.focus({ preventScroll: true });
      } else {
        document.getElementById('main-content')?.focus({ preventScroll: true });
      }
    };
  }, [pendingUninstallId]);

  const openDetail = useCallback((id: string) => {
    setFeedback(null);
    setSelectedId(id);
  }, []);

  const closeDetail = useCallback(() => setSelectedId(null), []);

  const openCatalogue = useCallback(() => {
    setFeedback(null);
    setCatalogueOpen(true);
  }, []);

  const closeCatalogue = useCallback(() => setCatalogueOpen(false), []);

  const handleAction = useCallback((action: ModelAction, id: string) => {
    const result = applyModelAction(id, action);
    refresh();
    if (result.ok && result.model) {
      const loaded = action === 'load';
      pushNotification({
        tone: loaded ? 'success' : 'info',
        title: loaded ? 'Model loaded' : 'Model unloaded',
        body: loaded
          ? `${result.model.name} is now loaded on ${
              result.model.acceleratorId ?? 'acc-01'
            } (simulated).`
          : `${result.model.name} is now idle (simulated).`,
      });
      setFeedback(null);
      return;
    }
    setFeedback({
      message: result.message,
      type: 'error',
    });
  }, []);

  const handleInstall = useCallback(
    (catalogueId: string): ModelActionResult => {
      const result = installModel(catalogueId);
      refresh();
      return result;
    },
    []
  );

  const requestUninstall = useCallback((id: string) => {
    const model = getInstalledModels().find((entry) => entry.id === id);
    if (!model) return;
    if (model.state === 'loaded') {
      setFeedback({
        message: `${model.name} is loaded. Unload it before uninstalling.`,
        type: 'error',
      });
      return;
    }
    setFeedback(null);
    setSelectedId(null);
    setPendingUninstallId(id);
  }, []);

  const confirmUninstall = useCallback(() => {
    if (!pendingUninstallId) return;
    const result = uninstallModel(pendingUninstallId);
    refresh();
    setPendingUninstallId(null);
    setFeedback({
      message: result.message,
      type: result.ok ? 'success' : 'error',
    });
  }, [pendingUninstallId]);

  const dismissFeedback = useCallback(() => setFeedback(null), []);

  const clearModelFilters = useCallback(() => {
    setModelFilter('all');
    setModelSearch('');
  }, []);

  return (
    <div className="models-page">
      <header className="models__header">
        <div className="models__header-row">
          <div className="models__header-copy">
            <h1 className="models__title">Models</h1>
            <p className="models__description">
              Running local AI models on{' '}
              <span className="data-mono">{node.name}</span>. Load or unload a
              model to change its state.
            </p>
            <p className="models__note">
              All actions update this prototype's local state only — no model
              is downloaded, loaded or unloaded on real hardware.
            </p>
          </div>
          <button
            type="button"
            className="btn models__download-button"
            onClick={openCatalogue}
            aria-haspopup="dialog"
          >
            <svg
              width="15"
              height="15"
              viewBox="0 0 16 16"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M8 2.2v7.2M5.1 6.7 8 9.6l2.9-2.9M2.6 12.7h10.8" />
            </svg>
            Download models
          </button>
        </div>
      </header>

      {feedback && !selected && (
        <div
          className={`models__feedback models__feedback--${feedback.type}`}
          role={feedback.type === 'error' ? 'alert' : 'status'}
          aria-live={feedback.type === 'error' ? 'assertive' : 'polite'}
        >
          <span>{feedback.message}</span>
          <button
            type="button"
            className="models__feedback-dismiss"
            onClick={dismissFeedback}
            aria-label="Dismiss message"
          >
            ×
          </button>
        </div>
      )}

      <section aria-label="Running models">
        <div className="models__section-header">
          <h2 className="models__section-title">Running models</h2>
          <span className="models__section-meta">
            {loadedCount} loaded · {models.length} installed
          </span>
        </div>

        <div className="models__toolbar" aria-label="Filter and sort models">
          <div className="models__filter-group">
            <span className="field-label">State</span>
            <div
              className="models__filter-row"
              role="group"
              aria-label="Filter models by state"
            >
              {MODEL_FILTERS.map((option) => {
                const active = modelFilter === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    className={`models__filter-chip ${
                      active ? 'models__filter-chip--active' : ''
                    }`}
                    onClick={() => setModelFilter(option.value)}
                    aria-pressed={active}
                  >
                    {option.label}
                    <span className="models__filter-count">
                      {modelCounts[option.value]}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="models__sort">
            <label className="field-label" htmlFor="model-sort">
              Sort
            </label>
            <select
              id="model-sort"
              className="field-select"
              value={sort}
              onChange={(event) => setSort(event.target.value as SortOption)}
            >
              {SORT_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          <div className="models__search">
            <label className="field-label" htmlFor="model-search">
              Search
            </label>
            <input
              id="model-search"
              type="search"
              className="field-input"
              placeholder="Name, task or publisher"
              value={modelSearch}
              onChange={(event) => setModelSearch(event.target.value)}
              autoComplete="off"
            />
          </div>
        </div>

        <div
          className="table-wrap"
          role="region"
          aria-label="Running models table"
          tabIndex={0}
        >
          <table className="table table--compact models__table">
            <caption className="visually-hidden">
              Installed models on {node.name},{' '}
              {modelFilter === 'all'
                ? 'all states'
                : modelStateLabel(modelFilter)}
              {modelSearch.trim() ? `, matching “${modelSearch.trim()}”` : ''}
              {`, sorted by ${
                SORT_OPTIONS.find((option) => option.value === sort)?.label
              }`}
            </caption>
            <thead>
              <tr>
                <th scope="col">Model</th>
                <th scope="col">State</th>
                <th scope="col">Task</th>
                <th scope="col">Resources</th>
                <th scope="col">Last loaded</th>
                <th scope="col">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredModels.length === 0 ? (
                <tr>
                  <td colSpan={6} className="models__empty">
                    <p>
                      {modelSearch.trim()
                        ? `No models match “${modelSearch.trim()}”.`
                        : modelFilter === 'all'
                          ? 'No models installed.'
                          : `No ${modelStateLabel(modelFilter).toLowerCase()} models.`}
                    </p>
                    <button
                      type="button"
                      className="btn btn--secondary btn--sm"
                      onClick={clearModelFilters}
                    >
                      Clear filters
                    </button>
                  </td>
                </tr>
              ) : (
                filteredModels.map((model) => {
                  const tone = modelStateTone(model.state);
                  return (
                    <tr key={model.id}>
                      <td className="models__cell-model">
                        <span className="models__name">{model.name}</span>
                        <span className="data-mono models__id">{model.id}</span>
                      </td>
                      <td data-label="State">
                        <span
                          className={`models__state models__state--${tone}`}
                        >
                          <span
                            className="models__state-dot"
                            aria-hidden="true"
                          />
                          {modelStateLabel(model.state)}
                        </span>
                      </td>
                      <td data-label="Task">{model.task}</td>
                      <td
                        data-label="Resources"
                        className="models__resources"
                      >
                        {model.vramGB.toFixed(1)} GB VRAM ·{' '}
                        {formatModelSize(model.sizeGB)} disk
                      </td>
                      <td data-label="Last loaded" className="models__num">
                        {model.lastLoadedAt
                          ? formatModelTime(model.lastLoadedAt)
                          : '—'}
                      </td>
                      <td data-label="Actions" className="models__cell-actions">
                        <div className="models__row-actions">
                          <button
                            type="button"
                            className="btn btn--ghost btn--sm"
                            onClick={() =>
                              handleAction(
                                model.state === 'loaded' ? 'unload' : 'load',
                                model.id
                              )
                            }
                            aria-label={`${
                              model.state === 'loaded' ? 'Unload' : 'Load'
                            } ${model.name}`}
                          >
                            {model.state === 'loaded' ? 'Unload' : 'Load'}
                          </button>
                          <button
                            type="button"
                            className="btn btn--ghost btn--sm"
                            onClick={() => openDetail(model.id)}
                            aria-label={`View details for ${model.name}`}
                          >
                            Details
                          </button>
                          <button
                            type="button"
                            className="btn btn--ghost btn--sm"
                            onClick={() => requestUninstall(model.id)}
                            disabled={model.state === 'loaded'}
                            title={
                              model.state === 'loaded'
                                ? 'Unload this model before uninstalling.'
                                : undefined
                            }
                            aria-label={`Uninstall ${model.name}`}
                          >
                            Uninstall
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
        <p className="models__count">
          Showing {filteredModels.length} of {models.length} model
          {models.length === 1 ? '' : 's'}
          {modelFilter !== 'all'
            ? ` · ${modelStateLabel(modelFilter)}`
            : ''}
          {modelSearch.trim() ? ` · “${modelSearch.trim()}”` : ''}
          {` · sorted by ${
            SORT_OPTIONS.find((option) => option.value === sort)?.label
          }`}
        </p>
      </section>

      <section aria-label="Recent activity">
        <div className="models__section-header">
          <h2 className="models__section-title">Recent activity</h2>
        </div>
        <ul className="activity-list">
          {recentActivity.map((event) => (
            <li key={event.id} className="activity-list__item">
              <span className="data-mono activity-list__time">
                {formatUtcTime(event.timestamp)}
              </span>
              <span
                className={`status status--${severityTone(
                  event.severity
                )} activity-list__badge`}
              >
                {event.severity}
              </span>
              <span className="activity-list__message">{event.message}</span>
            </li>
          ))}
        </ul>
      </section>

      {catalogueOpen && (
        <ModelCatalogueDialog
          catalogue={catalogue}
          installedIds={installedIds}
          onClose={closeCatalogue}
          onInstall={handleInstall}
        />
      )}

      <ModelDetailDrawer
        model={selected}
        feedback={feedback}
        onClose={closeDetail}
        onAction={(action) => {
          if (selected) handleAction(action, selected.id);
        }}
        onUninstall={() => {
          if (selected) requestUninstall(selected.id);
        }}
      />

      {pendingUninstall && (
        <>
          <div
            className="models__backdrop"
            onClick={() => setPendingUninstallId(null)}
            aria-hidden="true"
          />
          <div
            ref={confirmDialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="models-uninstall-title"
            className="models__confirm"
          >
            <h2 id="models-uninstall-title" className="models__confirm-title">
              Uninstall model?
            </h2>
            <p className="models__confirm-target">
              <span className="data-mono">{pendingUninstall.id}</span> ·{' '}
              {pendingUninstall.name}
            </p>
            <p className="models__confirm-message">
              Uninstalling removes this model from the installed list and
              frees its simulated disk space (
              {formatModelSize(pendingUninstall.sizeGB)}). This cannot be
              undone.
            </p>
            <div className="models__confirm-actions">
              <button
                ref={cancelUninstallRef}
                type="button"
                className="btn btn--ghost"
                onClick={() => setPendingUninstallId(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn--danger"
                onClick={confirmUninstall}
              >
                Uninstall model
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

export default Models;
