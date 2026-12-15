// Application detail drawer — Orca Console
// Shows one application, the containers or virtual machines behind it, and the
// simulated start, stop and restart actions. Nothing on a real host is
// controlled.

import { useEffect, useRef } from 'react';
import {
  getAvailableApplicationActions,
  type ApplicationAction,
} from '../../lib/mock/access';
import type { HostApplication } from '../../lib/mock/types';
import {
  applicationStateLabel,
  applicationTone,
  formatAccessUrl,
  formatApplicationTimestamp,
  formatCpu,
  formatMemoryMB,
  formatUptime,
  restartLabel,
  serviceKindLabel,
  serviceStateLabel,
  serviceTone,
} from './format';

const FOCUSABLE_SELECTOR = [
  'button:not(:disabled)',
  'a[href]',
  'input:not(:disabled)',
  'select:not(:disabled)',
  'textarea:not(:disabled)',
  '[tabindex]:not([tabindex="-1"])',
].join(',');

interface ApplicationDetailDrawerProps {
  application: HostApplication | null;
  nowMs: number;
  feedback: { message: string; type: 'success' | 'error' } | null;
  onClose: () => void;
  onAction: (action: ApplicationAction) => void;
}

export function ApplicationDetailDrawer({
  application,
  nowMs,
  feedback,
  onClose,
  onAction,
}: ApplicationDetailDrawerProps) {
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const open = application !== null;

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

  if (!application) return null;

  const tone = applicationTone(application.state);
  const actions = getAvailableApplicationActions(application.state);
  const stopped = application.state === 'stopped';
  const canStart = actions.includes('start');
  const canStop = actions.includes('stop');
  const canRestart = actions.includes('restart');

  const uptime =
    stopped || !application.startedAt
      ? '—'
      : formatUptime(nowMs - new Date(application.startedAt).getTime());

  let actionHint: string;
  if (stopped) {
    actionHint =
      'Start marks this application and its services running. A stopped application cannot be restarted.';
  } else if (application.state === 'unhealthy') {
    actionHint =
      'Restart marks every backing service running again and records one restart. Stop marks the application stopped.';
  } else {
    actionHint =
      'Stop marks this application and its services stopped. Restart marks every service running again with a fresh start time.';
  }

  return (
    <>
      <div className="apps__backdrop" onClick={onClose} aria-hidden="true" />
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label={`Application details — ${application.name}`}
        className="apps__drawer"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="apps__drawer-header">
          <div className="apps__drawer-heading">
            <h2 className="apps__drawer-title">{application.name}</h2>
            <span className="data-mono apps__drawer-id">{application.id}</span>
          </div>
          <button
            ref={closeBtnRef}
            type="button"
            className="btn btn--ghost btn--sm apps__drawer-close"
            onClick={onClose}
            aria-label="Close application detail"
          >
            ×
          </button>
        </div>

        <div className="apps__drawer-content">
          <p className="apps__drawer-description">{application.purpose}</p>

          <div className="apps__kv">
            <div className="apps__kv-row">
              <span className="apps__kv-label">State</span>
              <span className={`status status--${tone}`}>
                {applicationStateLabel(application.state)}
              </span>
            </div>
            <div className="apps__kv-row">
              <span className="apps__kv-label">Category</span>
              <span className="apps__kv-value">{application.category}</span>
            </div>
            <div className="apps__kv-row">
              <span className="apps__kv-label">Local access</span>
              <span className="apps__kv-value data-mono">
                {formatAccessUrl(application)}
                {stopped && (
                  <span className="apps__kv-note">
                    Not listening while stopped
                  </span>
                )}
              </span>
            </div>
            <div className="apps__kv-row">
              <span className="apps__kv-label">Port</span>
              <span className="apps__kv-value data-mono">
                {application.port}
              </span>
            </div>
            <div className="apps__kv-row">
              <span className="apps__kv-label">Started</span>
              <span className="apps__kv-value data-mono">
                {application.startedAt
                  ? formatApplicationTimestamp(application.startedAt)
                  : '—'}
              </span>
            </div>
            <div className="apps__kv-row">
              <span className="apps__kv-label">Uptime</span>
              <span className="apps__kv-value data-mono">{uptime}</span>
            </div>
            <div className="apps__kv-row">
              <span className="apps__kv-label">Restarts</span>
              <span className="apps__kv-value">
                {restartLabel(application.restarts)}
              </span>
            </div>
            <div className="apps__kv-row">
              <span className="apps__kv-label">Last restarted</span>
              <span className="apps__kv-value data-mono">
                {application.lastRestartedAt
                  ? formatApplicationTimestamp(application.lastRestartedAt)
                  : 'Never'}
              </span>
            </div>
            <div className="apps__kv-row">
              <span className="apps__kv-label">CPU</span>
              <span className="apps__kv-value data-mono">
                {stopped ? '—' : formatCpu(application.cpuPercent)}
              </span>
            </div>
            <div className="apps__kv-row">
              <span className="apps__kv-label">Memory</span>
              <span className="apps__kv-value data-mono">
                {stopped ? '—' : formatMemoryMB(application.memoryMB)}
              </span>
            </div>
          </div>

          <hr className="sep sep--tight" />

          <h3 className="apps__services-heading">Backing services</h3>
          <p className="apps__services-note">
            The application runs on these containers or virtual machines. They
            are separate from the application you open in a browser.
          </p>
          <ul className="apps__services">
            {application.services.map((service) => {
              const serviceStopped = service.state === 'stopped';
              return (
                <li key={service.id} className="apps__service">
                  <div className="apps__service-head">
                    <span className="data-mono apps__service-name">
                      {service.name}
                    </span>
                    <span className={`status status--${serviceTone(service.state)}`}>
                      {serviceStateLabel(service.state)}
                    </span>
                  </div>
                  <p className="apps__service-role">{service.role}</p>
                  <p className="apps__service-meta">
                    {serviceKindLabel(service)} ·{' '}
                    <span className="data-mono">{service.image}</span>
                  </p>
                  <p className="apps__service-meta">
                    {serviceStopped
                      ? 'No resource use while stopped'
                      : `${formatCpu(service.cpuPercent)} CPU · ${formatMemoryMB(
                          service.memoryMB
                        )} memory`}
                    {' · '}
                    {restartLabel(service.restarts)}
                  </p>
                </li>
              );
            })}
          </ul>

          <hr className="sep sep--tight" />

          <h3 className="apps__actions-title">Actions</h3>

          {feedback && (
            <p
              className={`apps__drawer-feedback apps__drawer-feedback--${feedback.type}`}
              role={feedback.type === 'error' ? 'alert' : 'status'}
            >
              {feedback.message}
            </p>
          )}

          <div className="apps__actions">
            <button
              type="button"
              className={`btn ${
                application.state === 'stopped' ? '' : 'btn--secondary'
              }`}
              onClick={() => onAction('start')}
              disabled={!canStart}
              title={
                canStart
                  ? undefined
                  : `${application.name} is already ${application.state}.`
              }
            >
              Start
            </button>
            <button
              type="button"
              className="btn btn--secondary"
              onClick={() => onAction('stop')}
              disabled={!canStop}
              title={
                canStop ? undefined : `${application.name} is already stopped.`
              }
            >
              Stop
            </button>
            <button
              type="button"
              className={`btn ${
                application.state === 'unhealthy' ? '' : 'btn--secondary'
              }`}
              onClick={() => onAction('restart')}
              disabled={!canRestart}
              title={
                canRestart
                  ? undefined
                  : `Start ${application.name} before restarting it.`
              }
            >
              Restart
            </button>
          </div>
          <p className="apps__action-hint">{actionHint}</p>
          <p className="apps__action-note">
            Simulated locally — no container, virtual machine or service on a
            real host is controlled.
          </p>
        </div>
      </div>
    </>
  );
}
