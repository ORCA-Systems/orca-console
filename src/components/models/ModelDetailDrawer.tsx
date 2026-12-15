// Model detail drawer — Orca Console
// Shows one installed model's details and the simulated load/unload action.
// Nothing is loaded onto or unloaded from real hardware.

import { useEffect, useRef } from 'react';
import type { InstalledModel } from '../../lib/mock/types';
import {
  getModelCatalogue,
  type ModelAction,
} from '../../lib/mock/access';
import {
  formatModelSize,
  formatModelTimestamp,
  modelStateLabel,
  modelStateTone,
} from './format';

const FOCUSABLE_SELECTOR = [
  'button:not(:disabled)',
  'a[href]',
  'input:not(:disabled)',
  'select:not(:disabled)',
  'textarea:not(:disabled)',
  '[tabindex]:not([tabindex="-1"])',
].join(',');

interface ModelDetailDrawerProps {
  model: InstalledModel | null;
  feedback: { message: string; type: 'success' | 'error' } | null;
  onClose: () => void;
  onAction: (action: ModelAction) => void;
  onUninstall: () => void;
}

export function ModelDetailDrawer({
  model,
  feedback,
  onClose,
  onAction,
  onUninstall,
}: ModelDetailDrawerProps) {
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const open = model !== null;

  useEffect(() => {
    if (!open) return;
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
  }, [open, onClose]);

  if (!model) return null;

  const tone = modelStateTone(model.state);
  const catalogueEntry = getModelCatalogue().find((m) => m.id === model.id);
  const action: ModelAction = model.state === 'loaded' ? 'unload' : 'load';

  return (
    <>
      <div className="models__backdrop" onClick={onClose} aria-hidden="true" />
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label={`Model details — ${model.name}`}
        className="models__drawer"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="models__drawer-header">
          <div className="models__drawer-heading">
            <h2 className="models__drawer-title">{model.name}</h2>
            <span className="data-mono models__drawer-id">{model.id}</span>
          </div>
          <button
            ref={closeBtnRef}
            type="button"
            className="btn btn--ghost btn--sm models__drawer-close"
            onClick={onClose}
            aria-label="Close model detail"
          >
            ×
          </button>
        </div>

        <div className="models__drawer-content">
          {catalogueEntry && (
            <p className="models__drawer-description">
              {catalogueEntry.description}
            </p>
          )}

          <div className="models__kv">
            <div className="models__kv-row">
              <span className="models__kv-label">State</span>
              <span className={`models__state models__state--${tone}`}>
                <span className="models__state-dot" aria-hidden="true" />
                {modelStateLabel(model.state)}
              </span>
            </div>
            <div className="models__kv-row">
              <span className="models__kv-label">Publisher</span>
              <span className="models__kv-value">{model.publisher}</span>
            </div>
            <div className="models__kv-row">
              <span className="models__kv-label">Task</span>
              <span className="models__kv-value">{model.task}</span>
            </div>
            <div className="models__kv-row">
              <span className="models__kv-label">Runtime</span>
              <span className="models__kv-value data-mono">{model.runtime}</span>
            </div>
            <div className="models__kv-row">
              <span className="models__kv-label">Parameters</span>
              <span className="models__kv-value data-mono">
                {model.parameters} · {model.quantization}
              </span>
            </div>
            <div className="models__kv-row">
              <span className="models__kv-label">Disk size</span>
              <span className="models__kv-value data-mono">
                {formatModelSize(model.sizeGB)}
              </span>
            </div>
            <div className="models__kv-row">
              <span className="models__kv-label">Memory needed</span>
              <span className="models__kv-value data-mono">
                {model.vramGB.toFixed(1)} GB VRAM
              </span>
            </div>
            <div className="models__kv-row">
              <span className="models__kv-label">Accelerator</span>
              <span className="models__kv-value data-mono">
                {model.acceleratorId ?? '—'}
              </span>
            </div>
            <div className="models__kv-row">
              <span className="models__kv-label">Installed</span>
              <span className="models__kv-value data-mono">
                {formatModelTimestamp(model.installedAt)}
              </span>
            </div>
            <div className="models__kv-row">
              <span className="models__kv-label">Loaded since</span>
              <span className="models__kv-value data-mono">
                {model.loadedAt
                  ? formatModelTimestamp(model.loadedAt)
                  : '—'}
              </span>
            </div>
            <div className="models__kv-row">
              <span className="models__kv-label">Last loaded</span>
              <span className="models__kv-value data-mono">
                {model.lastLoadedAt
                  ? formatModelTimestamp(model.lastLoadedAt)
                  : '—'}
              </span>
            </div>
            <div className="models__kv-row">
              <span className="models__kv-label">Last used</span>
              <span className="models__kv-value data-mono">
                {formatModelTimestamp(model.lastUsedAt)}
              </span>
            </div>
            <div className="models__kv-row">
              <span className="models__kv-label">Licence</span>
              <span className="models__kv-value">
                {catalogueEntry?.licence ?? '—'}
              </span>
            </div>
          </div>

          <hr className="sep sep--tight" />

          <h3 className="models__actions-title">Actions</h3>

          {feedback && (
            <p
              className={`models__drawer-feedback models__drawer-feedback--${feedback.type}`}
              role={feedback.type === 'error' ? 'alert' : 'status'}
            >
              {feedback.message}
            </p>
          )}

          <div className="models__actions">
            <button
              type="button"
              className={`btn ${action === 'unload' ? 'btn--secondary' : ''}`}
              onClick={() => onAction(action)}
            >
              {action === 'unload' ? 'Unload' : 'Load'}
            </button>
            <button
              type="button"
              className="btn btn--danger"
              onClick={onUninstall}
              disabled={model.state === 'loaded'}
              title={
                model.state === 'loaded'
                  ? 'Unload this model before uninstalling.'
                  : undefined
              }
            >
              Uninstall
            </button>
          </div>
          <p className="models__action-hint">
            {model.state === 'loaded'
              ? 'Unload marks this model idle. Unload it first before uninstalling.'
              : 'Load marks this model loaded on the simulated accelerator. Uninstall removes it after confirmation.'}
          </p>
          <p className="models__action-note">
            Simulated locally — no model is downloaded, loaded or unloaded on
            real hardware.
          </p>
        </div>
      </div>
    </>
  );
}
