// Model catalogue dialog — Orca Console
// Opens from the brand-orange "Download models" button on the Models page.
// Browsing and installing are simulated; no files are downloaded.

import { useEffect, useMemo, useRef, useState } from 'react';
import type { ModelCatalogueEntry } from '../../lib/mock/types';
import type { ModelActionResult } from '../../lib/mock/access';
import { formatModelSize } from './format';

const TASK_FILTERS = [
  'all',
  'Chat',
  'Code',
  'Embeddings',
  'Speech to text',
  'Vision',
  'Image',
] as const;

const NOTICE_TIMEOUT_MS = 6000;

const FOCUSABLE_SELECTOR = [
  'button:not(:disabled)',
  'a[href]',
  'input:not(:disabled)',
  'select:not(:disabled)',
  'textarea:not(:disabled)',
  '[tabindex]:not([tabindex="-1"])',
].join(',');

interface Notice {
  message: string;
  type: 'success' | 'error';
}

interface ModelCatalogueDialogProps {
  catalogue: ModelCatalogueEntry[];
  installedIds: Set<string>;
  onClose: () => void;
  onInstall: (catalogueId: string) => ModelActionResult;
}

export function ModelCatalogueDialog({
  catalogue,
  installedIds,
  onClose,
  onInstall,
}: ModelCatalogueDialogProps) {
  const [taskFilter, setTaskFilter] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [notice, setNotice] = useState<Notice | null>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);

  // Move focus into the dialog, trap Tab, close on Escape and restore focus.
  useEffect(() => {
    const previousFocus = document.activeElement as HTMLElement | null;
    closeBtnRef.current?.focus({ preventScroll: true });

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
        return;
      }
      if (event.key !== 'Tab') return;
      const dialog = dialogRef.current;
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
      previousFocus?.focus({ preventScroll: true });
    };
  }, [onClose]);

  // Dismiss a success notice after a few seconds. Errors stay until dismissed
  // or replaced by another action.
  useEffect(() => {
    if (!notice || notice.type === 'error') return;
    const timer = window.setTimeout(
      () => setNotice(null),
      NOTICE_TIMEOUT_MS
    );
    return () => window.clearTimeout(timer);
  }, [notice]);

  const taskCounts = useMemo(() => {
    const counts: Record<string, number> = { all: catalogue.length };
    catalogue.forEach((entry) => {
      counts[entry.task] = (counts[entry.task] ?? 0) + 1;
    });
    return counts;
  }, [catalogue]);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return catalogue.filter((entry) => {
      const matchesTask = taskFilter === 'all' || entry.task === taskFilter;
      const matchesQuery =
        query.length === 0 ||
        entry.name.toLowerCase().includes(query) ||
        entry.id.toLowerCase().includes(query) ||
        entry.publisher.toLowerCase().includes(query) ||
        entry.task.toLowerCase().includes(query) ||
        entry.description.toLowerCase().includes(query);
      return matchesTask && matchesQuery;
    });
  }, [catalogue, taskFilter, search]);

  const clearFilters = () => {
    setTaskFilter('all');
    setSearch('');
  };

  const handleInstall = (entry: ModelCatalogueEntry) => {
    const result = onInstall(entry.id);
    setNotice({
      message: result.message,
      type: result.ok ? 'success' : 'error',
    });
  };

  return (
    <>
      <div className="catalogue__backdrop" onClick={onClose} aria-hidden="true" />
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="catalogue-title"
        className="catalogue__dialog"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="catalogue__header">
          <div>
            <h2 id="catalogue-title" className="catalogue__title">
              Download models
            </h2>
            <p className="catalogue__subtitle">
              Mock catalogue — installs are simulated. No files are
              downloaded.
            </p>
          </div>
          <button
            ref={closeBtnRef}
            type="button"
            className="btn btn--ghost btn--sm catalogue__close"
            onClick={onClose}
            aria-label="Close model catalogue"
          >
            ×
          </button>
        </div>

        <div className="catalogue__body">
          {notice && (
            <p
              className={`catalogue__notice catalogue__notice--${notice.type}`}
              role={notice.type === 'error' ? 'alert' : 'status'}
            >
              {notice.message}
            </p>
          )}

          <div
            className="models__toolbar catalogue__toolbar"
            role="group"
            aria-label="Filter model catalogue"
          >
            <div className="models__filter-group">
              <span className="field-label">Task</span>
              <div
                className="models__filter-row"
                role="group"
                aria-label="Filter catalogue by task"
              >
                {TASK_FILTERS.map((task) => {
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
                name="catalogue-search"
                type="search"
                className="field-input"
                placeholder="Name, publisher or task…"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                autoComplete="off"
              />
            </div>
          </div>

          {filtered.length === 0 ? (
            <div className="catalogue__empty">
              <p>
                No catalogue models match
                {search.trim() ? ` “${search.trim()}”` : ' this filter'}.
              </p>
              <button
                type="button"
                className="btn btn--secondary btn--sm"
                onClick={clearFilters}
              >
                Clear filters
              </button>
            </div>
          ) : (
            <ul className="catalogue__list">
              {filtered.map((entry) => {
                const installed = installedIds.has(entry.id);
                return (
                  <li key={entry.id} className="catalogue__item">
                    <div className="catalogue__main">
                      <div className="catalogue__head">
                        <span className="catalogue__name">{entry.name}</span>
                        <span className="catalogue__task">{entry.task}</span>
                      </div>
                      <span className="catalogue__meta">
                        {entry.publisher} · {entry.parameters} ·{' '}
                        {entry.quantization} · {entry.licence}
                      </span>
                      <p className="catalogue__desc">{entry.description}</p>
                      <div className="catalogue__specs">
                        <span>
                          <span className="catalogue__spec-label">Disk</span>
                          {formatModelSize(entry.sizeGB)}
                        </span>
                        <span>
                          <span className="catalogue__spec-label">Memory</span>
                          {entry.vramGB.toFixed(1)} GB VRAM
                        </span>
                        <span>
                          <span className="catalogue__spec-label">Runtime</span>
                          {entry.runtime}
                        </span>
                      </div>
                    </div>
                    <div className="catalogue__action">
                      {installed ? (
                        <span className="status status--neutral">
                          Installed
                        </span>
                      ) : (
                        <button
                          type="button"
                          className="btn btn--secondary btn--sm"
                          onClick={() => handleInstall(entry)}
                          aria-label={`Install ${entry.name}`}
                        >
                          Install
                        </button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}

          <p className="catalogue__count">
            Showing {filtered.length} of {catalogue.length} catalogue models
            {taskFilter !== 'all' ? ` · ${taskFilter}` : ''}
            {search.trim() ? ` · “${search.trim()}”` : ''}
          </p>
        </div>
      </div>
    </>
  );
}
