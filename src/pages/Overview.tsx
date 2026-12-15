// Overview page — Orca Console
// Communicates the state of the fictional compute node at a glance.
// All data comes from the centralised mock-data access layer.

import { useMemo, useState } from 'react';
import {
  getNode,
  getCpus,
  getMemory,
  getAccelerators,
  getUtilisationWindow,
  getLatestUtilisation,
  getWorkloads,
  getActivity,
} from '../lib/mock/access';
import { UtilisationChart } from '../components/overview/UtilisationChart';
import { severityTone } from '../components/activity/format';
import {
  stateLabel,
  stateTone,
  summarizeResources,
} from '../components/workloads/format';
import { formatUtcDate, formatUtcTime } from '../utils/time';
import type { NodeStatus } from '../lib/mock/types';

interface TimeRangeOption {
  value: number; // hours
  label: string;
}

const TIME_RANGES: TimeRangeOption[] = [
  { value: 6, label: 'Last 6 hours' },
  { value: 12, label: 'Last 12 hours' },
  { value: 24, label: 'Last 24 hours' },
];

function statusVariant(status: NodeStatus): 'ok' | 'warn' | 'info' | 'error' {
  switch (status) {
    case 'operational':
      return 'ok';
    case 'degraded':
      return 'warn';
    case 'maintenance':
      return 'info';
    case 'offline':
      return 'error';
  }
}

export function Overview() {
  const node = getNode();
  const cpus = getCpus();
  const memories = getMemory();
  const accelerators = getAccelerators();
  const latest = getLatestUtilisation();
  const workloads = getWorkloads();
  const activity = getActivity();
  const [hours, setHours] = useState<number>(24);

  // Anchor the window to the latest sample so the control always shows data
  // from the simulated dataset, regardless of the real clock.
  const latestTime = latest ? new Date(latest.timestamp).getTime() : Date.now();

  const { samples, intervalMinutes } = useMemo(
    () => getUtilisationWindow(hours),
    [hours]
  );

  const totalThreads = cpus.reduce((sum, c) => sum + c.threads, 0);
  const totalMemoryGB = memories.reduce((sum, m) => sum + m.capacityGB, 0);
  const acceleratorMemoryGB = accelerators.reduce(
    (sum, a) => sum + a.memoryGB,
    0
  );

  const uptimeDays = Math.floor(
    (latestTime - new Date(node.provisionedAt).getTime()) /
      (1000 * 60 * 60 * 24)
  );

  const activeWorkloads = workloads.filter(
    (w) => w.state === 'running' || w.state === 'pending'
  );
  const recentActivity = activity
    .slice()
    .sort(
      (a, b) =>
        new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
    )
    .slice(0, 6);

  return (
    <div className="overview-page">
      {/* Page title and description */}
      <header className="overview__header">
        <span className="overview__kicker">Node state</span>
        <h1 className="overview__title">{node.name}</h1>
        <p className="overview__description">
          Current state of{' '}
          <span className="data-mono">{node.name}</span>{' '}
          ({node.location}) and its compute resources. All values are
          simulated for demonstration.
        </p>
      </header>

      {/* Node status — top of the visual hierarchy */}
      <section className="overview__status" aria-label="Node status">
        <span
          className={`status status--${statusVariant(node.status)}`}
        >
          {node.status}
        </span>
        <span className="data-mono">
          {node.location} · up {uptimeDays} days · provisioned{' '}
          {formatUtcDate(node.provisionedAt)}
        </span>
      </section>

      {/* Resource metrics — grouped by prominence, not identical cards */}
      <section className="overview__metrics" aria-label="Resource utilisation">
        <div className="overview__metric overview__metric--primary">
          <span className="data-label">CPU utilisation</span>
          <span className="overview__value">
            {latest?.cpuPercent ?? '—'}%
          </span>
          <span className="overview__sub">
            {totalThreads} threads across {cpus.length} sockets
          </span>
        </div>
        <div className="overview__metric-row">
          <div className="overview__metric">
            <span className="data-label">Memory utilisation</span>
            <span className="overview__value">
              {latest?.memoryPercent ?? '—'}%
            </span>
            <span className="overview__sub">{totalMemoryGB} GB total</span>
          </div>
          <div className="overview__metric">
            <span className="data-label">Accelerator utilisation</span>
            <span className="overview__value">
              {latest?.acceleratorPercent ?? '—'}%
            </span>
            <span className="overview__sub">
              {accelerators.length} × {accelerators[0]?.name ?? 'accelerator'} ({acceleratorMemoryGB} GB total)
            </span>
          </div>
        </div>
      </section>

      {/* Time-series visualisation with a functional time-range control */}
      <section
        className="overview__chart-section"
        aria-label="Resource utilisation over time"
      >
        <div
          className="control-group overview__time-range"
          role="group"
          aria-label="Time window"
        >
          <span className="field-label">Time window</span>
          {TIME_RANGES.map((range) => (
            <button
              key={range.value}
              type="button"
              className={`overview__range-button ${
                hours === range.value ? 'overview__range-button--active' : ''
              }`}
              onClick={() => setHours(range.value)}
              aria-pressed={hours === range.value}
            >
              {range.label}
            </button>
          ))}
        </div>
        <div className="data-card overview__chart-card">
          <h2 className="overview__chart-title">Resource utilisation</h2>
          <UtilisationChart samples={samples} hours={hours} />
          <p className="overview__chart-caption" aria-live="polite">
            Window: Last {hours} hours, sampled{' '}
            {intervalMinutes === 60 ? 'hourly' : `every ${intervalMinutes} mins`}.{' '}
            Times in UTC. All values simulated.
          </p>
        </div>
      </section>

      {/* Active workloads — compact list */}
      <section className="overview__workloads" aria-label="Active workloads">
        <div className="overview__section-header">
          <h2 className="overview__section-title">Active workloads</h2>
          <a href="#/workloads" className="overview__section-link">
            View all →
          </a>
        </div>
        {activeWorkloads.length > 0 ? (
          <div
            className="table-wrap"
            role="region"
            aria-label="Active workloads table"
            tabIndex={0}
          >
            <table className="table table--compact overview__table">
              <caption className="visually-hidden">
                Active workloads on {node.name}
              </caption>
              <thead>
                <tr>
                  <th scope="col">Workload</th>
                  <th scope="col">Status</th>
                  <th scope="col">Resources</th>
                  <th scope="col">Started</th>
                </tr>
              </thead>
              <tbody>
                {activeWorkloads.map((w) => (
                  <tr key={w.id}>
                    <td className="overview__cell-workload">
                      <span className="data-mono">{w.id}</span>{' '}
                      {w.name}
                    </td>
                    <td data-label="Status">
                      <span
                        className={`workloads__state workloads__state--${stateTone(w.state)}`}
                      >
                        <span
                          className="workloads__state-dot"
                          aria-hidden="true"
                        />
                        {stateLabel(w.state)}
                      </span>
                    </td>
                    <td data-label="Resources" className="workloads__resources">
                      {summarizeResources(w.resources)}
                    </td>
                    <td data-label="Started" className="data-mono">
                      {w.startedAt ? formatUtcTime(w.startedAt) : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="overview__empty">No active workloads.</p>
        )}
      </section>

      {/* Recent activity — notable system events */}
      <section className="overview__activity" aria-label="Recent activity">
        <div className="overview__section-header">
          <h2 className="overview__section-title">Recent activity</h2>
          <a href="#/activity" className="overview__section-link">
            View all →
          </a>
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

      {/* Quick links — functional navigation to related pages */}
      <section className="overview__links" aria-label="Quick links">
        <h2 className="visually-hidden">Quick links</h2>
        <div className="control-group overview__links-group">
          <a href="#/compute" className="btn btn--secondary">
            Compute
          </a>
          <a href="#/workloads" className="btn btn--secondary">
            Workloads
          </a>
          <a href="#/activity" className="btn btn--secondary">
            Activity
          </a>
        </div>
      </section>
    </div>
  );
}

export default Overview;
