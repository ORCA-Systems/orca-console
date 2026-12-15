// Models page — Orca Console
// Lists installed local AI models, lets the user simulate loading or unloading
// them, and browses a mock catalogue for simulated installs.
//
// Every change is local to the browser: the shared mock dataset is updated so
// state survives navigation, and each action appends to the shared activity
// feed. No model is downloaded or loaded on real hardware.

import {
  useCallback,
  useEffect,
  useMemo,
  useReducer,
  useState,
} from 'react';
import {
  applyModelAction,
  getActivity,
  getInstalledModels,
  getModelCatalogue,
  getNode,
  installModel,
  type ModelAction,
} from '../lib/mock/access';
import type { ModelState } from '../lib/mock/types';
import { pushNotification } from '../lib/notifications';
import { severityTone } from '../components/activity/format';
import { formatUtcTime } from '../utils/time';
import { ModelDetailDrawer } from '../components/models/ModelDetailDrawer';
import {
  formatModelSize,
  formatModelTime,
  modelStateLabel,
  modelStateTone,
} from '../components/models/format';

type ModelFilter = 'all' | ModelState;

type Feedback = {
  message: string;
  type: 'success' | 'error';
};

const MODEL_FILTERS: { value: ModelFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'loaded', label: 'Loaded' },
  { value: 'idle', label: 'Idle' },
];

const CATALOGUE_TASK_FILTERS = [
  'all',
  'Chat',
  'Code',
  'Embeddings',
  'Speech to text',
  'Vision',
  'Image',
] as const;

const FEEDBACK_TIMEOUT_MS = 6000;

export function Models() {
  // The mock access layer owns model state; this counter asks React to re-read
  // it after an install, load or unload.
  const [, refresh] = useReducer((version: number) => version + 1, 0);

  const [modelFilter, setModelFilter] = useState<ModelFilter>('all');
  const [modelSearch, setModelSearch] = useState('');
  const [taskFilter, setTaskFilter] = useState<string>('all');
  const [catalogueSearch, setCatalogueSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<Feedback | null>(null);

  const node = getNode();
  const models = getInstalledModels();
  const catalogue = getModelCatalogue();
  const activity = getActivity();

  const selected = selectedId
    ? models.find((model) => model.id === selectedId) ?? null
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

  const filteredModels = useMemo(() => {
    const query = modelSearch.trim().toLowerCase();
    return models.filter((model) => {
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
  }, [models, modelFilter, modelSearch]);

  const installedIds = useMemo(
    () => new Set(models.map((model) => model.id)),
    [models]
  );

  const taskCounts = useMemo(() => {
    const counts: Record<string, number> = { all: catalogue.length };
    catalogue.forEach((entry) => {
      counts[entry.task] = (counts[entry.task] ?? 0) + 1;
    });
    return counts;
  }, [catalogue]);

  const filteredCatalogue = useMemo(() => {
    const query = catalogueSearch.trim().toLowerCase();
    return catalogue.filter((entry) => {
      const matchesTask =
        taskFilter === 'all' || entry.task === taskFilter;
      const matchesQuery =
        query.length === 0 ||
        entry.name.toLowerCase().includes(query) ||
        entry.id.toLowerCase().includes(query) ||
        entry.publisher.toLowerCase().includes(query) ||
        entry.task.toLowerCase().includes(query) ||
        entry.description.toLowerCase().includes(query);
      return matchesTask && matchesQuery;
    });
  }, [catalogue, taskFilter, catalogueSearch]);

  const availableCount = catalogue.length - installedIds.size;

  // The activity feed is appended to in place, so sort a copy on each render.
  const recentActivity = activity
    .slice()
    .sort(
      (a, b) =>
        new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
    )
    .slice(0, 8);

  const openDetail = useCallback((id: string) => {
    setFeedback(null);
    setSelectedId(id);
  }, []);

  const closeDetail = useCallback(() => setSelectedId(null), []);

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

  const handleInstall = useCallback((catalogueId: string) => {
    const result = installModel(catalogueId);
    refresh();
    setFeedback({
      message: result.message,
      type: result.ok ? 'success' : 'error',
    });
  }, []);

  const dismissFeedback = useCallback(() => setFeedback(null), []);

  const clearModelFilters = useCallback(() => {
    setModelFilter('all');
    setModelSearch('');
  }, []);

  const clearCatalogueFilters = useCallback(() => {
    setTaskFilter('all');
    setCatalogueSearch('');
  }, []);

  return (
    <div className="models-page">
      <header className="models__header">
        <h1 className="models__title">Models</h1>
        <p className="models__description">
          Running local AI models on{' '}
          <span className="data-mono">{node.name}</span>, with a mock catalogue
          to browse and install more.
        </p>
        <p className="models__note">
          All actions update this prototype's local state only — no model is
          downloaded, loaded or unloaded on real hardware.
        </p>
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

        <div className="models__toolbar" aria-label="Filter running models">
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
            </caption>
            <thead>
              <tr>
                <th scope="col">Model</th>
                <th scope="col">State</th>
                <th scope="col">Task</th>
                <th scope="col">Resources</th>
                <th scope="col">Last used</th>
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
                      <td data-label="Last used" className="models__num">
                        {formatModelTime(model.lastUsedAt)}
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
        </p>
      </section>

      <section aria-label="Model catalogue">
        <div className="models__section-header">
          <h2 className="models__section-title">Model catalogue</h2>
          <span className="models__section-meta">
            {catalogue.length} models · {availableCount} available to install
          </span>
        </div>

        <div className="models__toolbar" aria-label="Filter model catalogue">
          <div className="models__filter-group">
            <span className="field-label">Task</span>
            <div
              className="models__filter-row"
              role="group"
              aria-label="Filter catalogue by task"
            >
              {CATALOGUE_TASK_FILTERS.map((task) => {
                const active = taskFilter === task;
                return (
                  <button
                    key={task}
                    type="button"
                    className={`models__filter-chip ${
                      active ? 'models__filter-chip--active' : ''
                    }`}
                    onClick={() => setTaskFilter(task)}
                    aria-pressed={active}
                  >
                    {task === 'all' ? 'All' : task}
                    <span className="models__filter-count">
                      {taskCounts[task] ?? 0}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="models__search">
            <label className="field-label" htmlFor="catalogue-search">
              Search catalogue
            </label>
            <input
              id="catalogue-search"
              type="search"
              className="field-input"
              placeholder="Name, publisher or task"
              value={catalogueSearch}
              onChange={(event) => setCatalogueSearch(event.target.value)}
              autoComplete="off"
            />
          </div>
        </div>

        <div
          className="table-wrap"
          role="region"
          aria-label="Model catalogue table"
          tabIndex={0}
        >
          <table className="table table--compact models__table models__table--catalogue">
            <caption className="visually-hidden">
              Mock model catalogue
              {taskFilter !== 'all' ? `, ${taskFilter}` : ''}
              {catalogueSearch.trim()
                ? `, matching “${catalogueSearch.trim()}”`
                : ''}
            </caption>
            <thead>
              <tr>
                <th scope="col">Model</th>
                <th scope="col">Task</th>
                <th scope="col">Size</th>
                <th scope="col">Memory needed</th>
                <th scope="col">Runtime</th>
                <th scope="col">Action</th>
              </tr>
            </thead>
            <tbody>
              {filteredCatalogue.length === 0 ? (
                <tr>
                  <td colSpan={6} className="models__empty">
                    <p>
                      No catalogue models match
                      {catalogueSearch.trim()
                        ? ` “${catalogueSearch.trim()}”`
                        : ' this filter'}
                      .
                    </p>
                    <button
                      type="button"
                      className="btn btn--secondary btn--sm"
                      onClick={clearCatalogueFilters}
                    >
                      Clear filters
                    </button>
                  </td>
                </tr>
              ) : (
                filteredCatalogue.map((entry) => {
                  const installed = installedIds.has(entry.id);
                  return (
                    <tr key={entry.id}>
                      <td className="models__cell-model">
                        <span className="models__name">{entry.name}</span>
                        <span className="models__catalogue-meta">
                          {entry.publisher} · {entry.parameters} ·{' '}
                          {entry.quantization}
                        </span>
                        <span className="models__catalogue-desc">
                          {entry.description}
                        </span>
                      </td>
                      <td data-label="Task">{entry.task}</td>
                      <td data-label="Size" className="models__num">
                        {formatModelSize(entry.sizeGB)}
                      </td>
                      <td
                        data-label="Memory needed"
                        className="models__num"
                      >
                        {entry.vramGB.toFixed(1)} GB VRAM
                      </td>
                      <td data-label="Runtime">{entry.runtime}</td>
                      <td data-label="Action" className="models__cell-actions">
                        <div className="models__row-actions">
                          {installed ? (
                            <span className="status status--neutral">
                              Installed
                            </span>
                          ) : (
                            <button
                              type="button"
                              className="btn btn--secondary btn--sm"
                              onClick={() => handleInstall(entry.id)}
                              aria-label={`Install ${entry.name}`}
                            >
                              Install
                            </button>
                          )}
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
          Showing {filteredCatalogue.length} of {catalogue.length} catalogue
          models
          {taskFilter !== 'all' ? ` · ${taskFilter}` : ''}
          {catalogueSearch.trim() ? ` · “${catalogueSearch.trim()}”` : ''}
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

      <ModelDetailDrawer
        model={selected}
        feedback={feedback}
        onClose={closeDetail}
        onAction={(action) => {
          if (selected) handleAction(action, selected.id);
        }}
      />
    </div>
  );
}

export default Models;
