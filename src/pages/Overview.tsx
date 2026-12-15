// Overview page — Orca Console
// Summarises the fictional home server: status, resource use, storage,
// network activity, local AI activity, applications and recent events.
// All data comes from the centralised mock-data access layer.

import { useMemo, useState } from 'react';
import {
  getNode,
  getCpus,
  getMemory,
  getUtilisationWindow,
  getLatestUtilisation,
  getWorkloads,
  getActivity,
  getStoragePools,
  getNetworkActivity,
  getApplications,
  getAiActivity,
} from '../lib/mock/access';
import { UtilisationChart } from '../components/overview/UtilisationChart';
import { severityTone } from '../components/activity/format';
import {
  stateLabel,
  stateTone,
  summarizeResources,
} from '../components/workloads/format';
import { formatUtcDate, formatUtcTime } from '../utils/time';
import type {
  NodeStatus,
  ApplicationState,
} from '../lib/mock/types';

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

function applicationTone(state: ApplicationState): 'ok' | 'warn' | 'neutral' {
  switch (state) {
    case 'running':
      return 'ok';
    case 'restarting':
      return 'warn';
    case 'stopped':
      return 'neutral';
  }
}

function formatUptime(ms: number, compact = false): string {
  const totalMinutes = Math.max(0, Math.floor(ms / 60000));
  const days = Math.floor(totalMinutes / 1440);
  const hours = Math.floor((totalMinutes % 1440) / 60);
  const minutes = totalMinutes % 60;
  if (days > 0) {
    if (compact) return `${days}d ${hours}h`;
    return days === 1 ? `1 day, ${hours} h` : `${days} days, ${hours} h`;
  }
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${minutes}m`;
}

function formatGB(gb: number): string {
  if (gb >= 1000) return `${(gb / 1000).toFixed(2)} TB`;
  return `${gb} GB`;
}

function formatMemory(mb: number): string {
  if (mb >= 1024) return `${(mb / 1024).toFixed(1)} GB`;
  return `${mb} MB`;
}

function formatTokens(tokens: number): string {
  if (tokens >= 1000000) return `${(tokens / 1000000).toFixed(1)}M`;
  if (tokens >= 1000) return `${Math.round(tokens / 1000)}k`;
  return String(tokens);
}

export function Overview() {
  const node = getNode();
  const cpus = getCpus();
  const memories = getMemory();
  const latest = getLatestUtilisation();
  const workloads = getWorkloads();
  const activity = getActivity();
  const storagePools = getStoragePools();
  const network = getNetworkActivity();
  const applications = getApplications();
  const ai = getAiActivity();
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
  const memoryPercent = latest?.memoryPercent ?? 0;
  const memoryUsedGB = Math.round((memoryPercent / 100) * totalMemoryGB);

  const storageCapacityTB = storagePools.reduce(
    (sum, pool) => sum + pool.capacityTB,
    0
  );
  const storageUsedTB = storagePools.reduce(
    (sum, pool) => sum + pool.usedTB,
    0
  );
  const storagePercent =
    storageCapacityTB > 0
      ? Math.round((storageUsedTB / storageCapacityTB) * 100)
      : 0;

  const uptimeMs = latestTime - new Date(node.bootedAt).getTime();

  const activeWorkloads = workloads.filter(
    (w) => w.state === 'running' || w.state === 'pending'
  );
  const runningApplications = applications.filter(
    (app) => app.state === 'running'
  ).length;

  const loadedModels = ai.models.filter((m) => m.state === 'loaded');
  const loadedVramGB = loadedModels.reduce((sum, m) => sum + m.vramGB, 0);
  const acceleratorLoad = latest?.acceleratorPercent ?? 0;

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
        <h1 className="overview__title">Overview</h1>
        <p className="overview__description">
          Current state of <span className="data-mono">{node.name}</span> at{' '}
          {node.location}. All values are simulated for demonstration.
        </p>
      </header>

      {/* Server identity, status and uptime */}
      <section className="overview__host" aria-label="Server status">
        <div className="overview__host-main">
          <span className="overview__host-name data-mono">{node.name}</span>
          <span className={`status status--${statusVariant(node.status)}`}>
            {node.status}
          </span>
        </div>
        <dl className="overview__host-facts">
          <div className="overview__host-fact">
            <dt className="data-label">Uptime</dt>
            <dd className="overview__host-value">
              {formatUptime(uptimeMs)}
              <span className="overview__host-since">
                {' '}
                since {formatUtcDate(node.bootedAt)}
              </span>
            </dd>
          </div>
          <div className="overview__host-fact">
            <dt className="data-label">Location</dt>
            <dd className="overview__host-value">{node.location}</dd>
          </div>
          <div className="overview__host-fact">
            <dt className="data-label">Provisioned</dt>
            <dd className="overview__host-value">
              {formatUtcDate(node.provisionedAt)}
            </dd>
          </div>
        </dl>
      </section>

      {/* Key metrics: one flat band, no cards */}
      <section className="overview__metrics" aria-label="Key metrics">
        <div className="overview__metric overview__metric--primary">
          <span className="data-label">CPU utilisation</span>
          <span className="overview__value">
            {latest?.cpuPercent ?? '—'}%
          </span>
          <span className="overview__sub">
            {cpus.length} sockets · {totalThreads} threads
          </span>
        </div>
        <div className="overview__metric">
          <span className="data-label">Memory utilisation</span>
          <span className="overview__value">{memoryPercent}%</span>
          <span className="overview__sub">
            {memoryUsedGB} of {totalMemoryGB} GB used · includes ZFS cache
          </span>
        </div>
        <div className="overview__metric">
          <span className="data-label">Storage</span>
          <span className="overview__value">{storagePercent}%</span>
          <span className="overview__sub">
            {storageUsedTB.toFixed(1)} of {storageCapacityTB} TB used across{' '}
            {storagePools.length} pools
          </span>
        </div>
        <div className="overview__metric">
          <span className="data-label">Network in</span>
          <span className="overview__value">{network.receiveMbps} Mbps</span>
          <span className="overview__sub">
            {network.transmitMbps} Mbps out on {network.interfaceName}
          </span>
        </div>
      </section>

      {/* Storage and network summary side by side, separated by a divider */}
      <section className="overview__split" aria-label="Storage and network">
        <div className="overview__split-col">
          <div className="overview__section-header">
            <h2 className="overview__section-title">Storage</h2>
            <span className="overview__section-meta">
              {storageUsedTB.toFixed(1)} of {storageCapacityTB} TB used
            </span>
          </div>
          <ul className="overview__pools">
            {storagePools.map((pool) => {
              const percent = Math.round(
                (pool.usedTB / pool.capacityTB) * 100
              );
              return (
                <li key={pool.id} className="overview__pool">
                  <div className="overview__pool-head">
                    <div className="overview__pool-id">
                      <span className="overview__pool-name">{pool.name}</span>
                      <span className="overview__pool-media">
                        {pool.media} · {pool.filesystem}
                      </span>
                    </div>
                    <span className="overview__pool-value data-mono">
                      {pool.usedTB.toFixed(1)} / {pool.capacityTB} TB
                    </span>
                  </div>
                  <div
                    className="overview__meter"
                    role="img"
                    aria-label={`${pool.name} pool ${percent}% used`}
                  >
                    <span
                      className="overview__meter-fill"
                      style={{ width: `${percent}%` }}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        </div>

        <div className="overview__split-col">
          <div className="overview__section-header">
            <h2 className="overview__section-title">Network</h2>
            <span className="overview__section-meta data-mono">
              {network.interfaceName}
            </span>
          </div>
          <dl className="overview__net-facts">
            <div className="overview__net-fact">
              <dt>Link</dt>
              <dd>{network.linkSpeed}</dd>
            </div>
            <div className="overview__net-fact">
              <dt>Throughput now</dt>
              <dd className="data-mono">
                {network.receiveMbps} Mbps in · {network.transmitMbps} Mbps out
              </dd>
            </div>
            <div className="overview__net-fact">
              <dt>Today</dt>
              <dd className="data-mono">
                {formatGB(network.receivedTodayGB)} in ·{' '}
                {formatGB(network.sentTodayGB)} out
              </dd>
            </div>
            <div className="overview__net-fact">
              <dt>Active connections</dt>
              <dd className="data-mono">{network.activeConnections}</dd>
            </div>
            <div className="overview__net-fact">
              <dt>WAN latency</dt>
              <dd className="data-mono">{network.latencyMs} ms</dd>
            </div>
          </dl>
        </div>
      </section>

      {/* Local AI activity: loaded models, live counters and current jobs */}
      <section className="overview__ai-section" aria-label="Local AI activity">
        <div className="overview__section-header">
          <h2 className="overview__section-title">Local AI activity</h2>
          <a href="#/workloads" className="overview__section-link">
            All workloads
          </a>
        </div>
        <div className="overview__ai-overview">
          <div>
            <h3 className="overview__subhead">Loaded models</h3>
            <ul className="overview__models">
              {ai.models.map((model) => (
                <li key={model.id} className="overview__model">
                  <div className="overview__model-main">
                    <span className="overview__model-name">{model.name}</span>
                    <span className="overview__model-meta">
                      {model.task} · {model.runtime} · {model.vramGB} GB VRAM
                    </span>
                  </div>
                  <span
                    className={`status status--${
                      model.state === 'loaded' ? 'ok' : 'neutral'
                    }`}
                  >
                    {model.state}
                  </span>
                </li>
              ))}
            </ul>
          </div>
          <dl className="overview__ai-facts">
            <div>
              <dt>Inference</dt>
              <dd>
                {ai.requestsPerMinute} req/min · {ai.tokensPerSecond} tok/s
              </dd>
            </div>
            <div>
              <dt>Tokens today</dt>
              <dd>{formatTokens(ai.tokensToday)}</dd>
            </div>
            <div>
              <dt>Queue</dt>
              <dd>{ai.queueDepth} waiting</dd>
            </div>
            <div>
              <dt>Accelerators</dt>
              <dd>
                {acceleratorLoad}% load · {loadedVramGB.toFixed(1)} GB models
                loaded
              </dd>
            </div>
          </dl>
        </div>

        <h3 className="overview__subhead overview__ai-jobs-title">
          Current jobs
        </h3>
        {activeWorkloads.length > 0 ? (
          <div
            className="table-wrap"
            role="region"
            aria-label="Current AI jobs table"
            tabIndex={0}
          >
            <table className="table table--compact overview__table">
              <caption className="visually-hidden">
                Current AI jobs on {node.name}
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
                    <td className="overview__cell-primary">
                      <span className="data-mono">{w.id}</span> {w.name}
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
          <p className="overview__empty">No active AI jobs.</p>
        )}
      </section>

      {/* Running applications and containers */}
      <section
        className="overview__apps"
        aria-label="Applications and containers"
      >
        <div className="overview__section-header">
          <h2 className="overview__section-title">
            Applications and containers
          </h2>
          <span className="overview__section-meta">
            {runningApplications} of {applications.length} running
          </span>
        </div>
        <div
          className="table-wrap"
          role="region"
          aria-label="Applications and containers table"
          tabIndex={0}
        >
          <table className="table table--compact overview__table">
            <caption className="visually-hidden">
              Applications and containers on {node.name}
            </caption>
            <thead>
              <tr>
                <th scope="col">Application</th>
                <th scope="col">Runtime</th>
                <th scope="col">State</th>
                <th scope="col">CPU</th>
                <th scope="col">Memory</th>
                <th scope="col">Uptime</th>
              </tr>
            </thead>
            <tbody>
              {applications.map((app) => (
                <tr key={app.id}>
                  <td className="overview__cell-primary">
                    <span className="overview__app-name">{app.name}</span>
                    <span className="overview__app-category">
                      {app.category}
                    </span>
                  </td>
                  <td data-label="Runtime">{app.runtime}</td>
                  <td data-label="State">
                    <span
                      className={`status status--${applicationTone(app.state)}`}
                    >
                      {app.state}
                    </span>
                  </td>
                  <td data-label="CPU" className="overview__num">
                    {app.cpuPercent.toFixed(1)}%
                  </td>
                  <td data-label="Memory" className="overview__num">
                    {formatMemory(app.memoryMB)}
                  </td>
                  <td data-label="Uptime" className="overview__num">
                    {formatUptime(
                      latestTime - new Date(app.startedAt).getTime(),
                      true
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Time-series visualisation with a functional time-range control */}
      <section
        className="overview__chart-section"
        aria-label="CPU and memory history"
      >
        <div className="overview__chart-head">
          <h2 className="overview__chart-title">CPU and memory history</h2>
          <div
            className="overview__time-range"
            role="group"
            aria-label="Time window"
          >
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
        </div>
        <div className="overview__chart-card">
          <UtilisationChart samples={samples} hours={hours} />
          <p className="overview__chart-caption" aria-live="polite">
            Window: Last {hours} hours, sampled{' '}
            {intervalMinutes === 60 ? 'hourly' : `every ${intervalMinutes} mins`}.{' '}
            Times in UTC. All values simulated.
          </p>
        </div>
      </section>

      {/* Recent events and warnings */}
      <section className="overview__activity" aria-label="Recent events">
        <div className="overview__section-header">
          <h2 className="overview__section-title">
            Recent events and warnings
          </h2>
          <a href="#/activity" className="overview__section-link">
            All activity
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
          <a href="#/compute" className="btn btn--secondary btn--sm">
            Compute
          </a>
          <a href="#/workloads" className="btn btn--secondary btn--sm">
            Workloads
          </a>
          <a href="#/activity" className="btn btn--secondary btn--sm">
            Activity
          </a>
        </div>
      </section>
    </div>
  );
}

export default Overview;
