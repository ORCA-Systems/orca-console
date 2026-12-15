// Data access layer for the Orca Console mock data foundation.
//
// Every UI component that needs data imports from this file only. The raw
// dataset in src/lib/mock/data.ts is never imported directly by components.
// This single seam means a future Rust HTTP API can replace the mock
// implementation here without requiring any page to be rewritten.
//
// Functions are synchronous for this prototype; the seam stays the same
// regardless of how the data is fetched.

import type {
  Node,
  NodeDevices,
  UtilisationSample,
  Workload,
  WorkloadState,
  ActivityEvent,
  ActivitySeverity,
  LogEntry,
  DemoSettings,
  NetworkInfo,
  StoragePool,
  NetworkActivity,
  HostApplication,
  ApplicationState,
  AiActivity,
  InstalledModel,
  ModelCatalogueEntry,
  ModelState,
} from './types';
import { MOCK_DATA } from './data';

/* ---------- Node ---------- */

export function getNode(): Node {
  return MOCK_DATA.node;
}

/* ---------- Devices ---------- */

export function getDevices(): NodeDevices {
  return MOCK_DATA.devices;
}

export function getCpus(): NodeDevices['cpus'] {
  return MOCK_DATA.devices.cpus;
}

export function getMemory(): NodeDevices['memory'] {
  return MOCK_DATA.devices.memory;
}

export function getAccelerators(): NodeDevices['accelerators'] {
  return MOCK_DATA.devices.accelerators;
}

export function getAcceleratorById(id: string): NodeDevices['accelerators'][number] | undefined {
  return MOCK_DATA.devices.accelerators.find((a) => a.id === id);
}

/* ---------- Utilisation ---------- */

export function getUtilisationHistory(limit?: number): UtilisationSample[] {
  const history = MOCK_DATA.utilisationHistory;
  return limit ? history.slice(-limit) : history;
}

export function getLatestUtilisation(): UtilisationSample | undefined {
  const history = MOCK_DATA.utilisationHistory;
  return history.length > 0 ? history[history.length - 1] : undefined;
}

/* ---------- Utilisation time windows ---------- */

export interface UtilisationWindow {
  samples: UtilisationSample[];
  intervalMinutes: number;
}

/**
 * Linearly interpolates the centralised hourly history at an arbitrary time.
 * Every window is derived from that one history, so the latest chart sample
 * always matches the headline metrics on Overview and Compute.
 */
function sampleAt(
  history: UtilisationSample[],
  timestampMs: number
): UtilisationSample {
  const first = history[0];
  const last = history[history.length - 1];
  const firstMs = new Date(first.timestamp).getTime();
  const lastMs = new Date(last.timestamp).getTime();
  const timestamp = new Date(timestampMs).toISOString();

  if (timestampMs <= firstMs) return { ...first, timestamp };
  if (timestampMs >= lastMs) return { ...last, timestamp };

  for (let i = 0; i < history.length - 1; i++) {
    const a = history[i];
    const b = history[i + 1];
    const aMs = new Date(a.timestamp).getTime();
    const bMs = new Date(b.timestamp).getTime();
    if (timestampMs >= aMs && timestampMs <= bMs) {
      const t = bMs === aMs ? 0 : (timestampMs - aMs) / (bMs - aMs);
      const lerp = (start: number, end: number) =>
        Math.round(start + (end - start) * t);
      return {
        timestamp,
        cpuPercent: lerp(a.cpuPercent, b.cpuPercent),
        memoryPercent: lerp(a.memoryPercent, b.memoryPercent),
        acceleratorPercent: lerp(a.acceleratorPercent, b.acceleratorPercent),
        powerWatts: lerp(a.powerWatts, b.powerWatts),
      };
    }
  }
  return { ...last, timestamp };
}

export function getUtilisationWindow(hours: number): UtilisationWindow {
  const history = MOCK_DATA.utilisationHistory;
  const intervalMinutes = hours <= 6 ? 15 : hours <= 12 ? 30 : 60;
  if (history.length === 0) return { samples: [], intervalMinutes };

  const stepMs = intervalMinutes * 60 * 1000;
  const endMs = new Date(history[history.length - 1].timestamp).getTime();
  const startMs = endMs - hours * 3600 * 1000;
  const count = (hours * 60) / intervalMinutes + 1;
  const samples: UtilisationSample[] = [];
  for (let i = 0; i < count; i++) {
    samples.push(sampleAt(history, startMs + i * stepMs));
  }
  return { samples, intervalMinutes };
}

/* ---------- Workloads ---------- */

export function getWorkloads(): Workload[] {
  return MOCK_DATA.workloads;
}

export function getWorkload(id: string): Workload | undefined {
  return MOCK_DATA.workloads.find((w) => w.id === id);
}

export function getWorkloadsByState(state: Workload['state']): Workload[] {
  return MOCK_DATA.workloads.filter((w) => w.state === state);
}

/* ---------- Workload actions (local simulation only) ----------

   Actions mutate the shared mock dataset so a state change survives
   navigating between pages, and every successful action appends an entry to
   the shared activity feed. Nothing here starts, stops or retries a real job.

   The simulated clock starts where the mock dataset ends, so generated
   timestamps stay after every seeded event and runtime totals stay sensible.
*/

export type WorkloadAction = 'start' | 'stop' | 'retry';

const ALLOWED_WORKLOAD_ACTIONS: Record<WorkloadState, WorkloadAction[]> = {
  pending: ['start'],
  running: ['stop'],
  failed: ['retry'],
  succeeded: [],
  cancelled: ['start'],
};

const SIMULATION_START_MS = new Date('2026-11-21T12:00:00Z').getTime();
let simulationClockMs = SIMULATION_START_MS;

/** Current simulated time, used to calculate runtimes in the UI. */
export function getSimulationNow(): string {
  return new Date(simulationClockMs).toISOString();
}

function advanceSimulationClock(): string {
  simulationClockMs += 60 * 1000;
  return new Date(simulationClockMs).toISOString();
}

export function getAvailableWorkloadActions(
  state: WorkloadState
): WorkloadAction[] {
  return ALLOWED_WORKLOAD_ACTIONS[state];
}

/** Returns an explanation when the action is not valid, otherwise null. */
export function checkWorkloadAction(
  workload: Workload,
  action: WorkloadAction
): string | null {
  if (getAvailableWorkloadActions(workload.state).includes(action)) {
    return null;
  }
  const label = workload.state.charAt(0).toUpperCase() + workload.state.slice(1);
  return `Cannot ${action} ${workload.id}: ${workload.name} is ${label.toLowerCase()}.`;
}

export interface WorkloadActionResult {
  ok: boolean;
  workload: Workload | null;
  message: string;
}

/**
 * Applies a start, stop or retry transition to a workload in the shared mock
 * dataset. Invalid transitions return ok: false and change nothing.
 */
export function applyWorkloadAction(
  id: string,
  action: WorkloadAction
): WorkloadActionResult {
  const workload = MOCK_DATA.workloads.find((w) => w.id === id);
  if (!workload) {
    return { ok: false, workload: null, message: `Unknown workload ${id}.` };
  }

  const blocked = checkWorkloadAction(workload, action);
  if (blocked) {
    return { ok: false, workload, message: blocked };
  }

  const timestamp = advanceSimulationClock();
  let next: Workload;
  let message: string;
  let activityMessage: string;
  let activityDetail: string;
  let activitySeverity: ActivitySeverity;
  let logMessage: string;
  let logLevel: LogEntry['level'];

  switch (action) {
    case 'start':
      next = {
        ...workload,
        state: 'running',
        startedAt: timestamp,
        completedAt: undefined,
      };
      message = `Started ${workload.id} — marked running (simulated).`;
      activityMessage = `Workload ${workload.id} started from the console`;
      activityDetail = `${workload.name} was marked running in the local prototype. No container was launched.`;
      activitySeverity = 'success';
      logMessage = `Simulated start: ${workload.id} marked running; no runtime was created`;
      logLevel = 'info';
      break;
    case 'stop':
      next = { ...workload, state: 'cancelled', completedAt: timestamp };
      message = `Stopped ${workload.id} — marked cancelled (simulated).`;
      activityMessage = `Workload ${workload.id} stopped from the console`;
      activityDetail = `${workload.name} was marked cancelled and its simulated resources were released. No container was stopped.`;
      activitySeverity = 'warning';
      logMessage = `Simulated stop: ${workload.id} marked cancelled; resources released locally`;
      logLevel = 'warn';
      break;
    case 'retry':
      next = {
        ...workload,
        state: 'pending',
        submittedAt: timestamp,
        startedAt: undefined,
        completedAt: undefined,
      };
      message = `Retried ${workload.id} — re-queued as pending (simulated).`;
      activityMessage = `Workload ${workload.id} retried and re-queued`;
      activityDetail = `${workload.name} returned to the pending queue. No job was resubmitted to a real scheduler.`;
      activitySeverity = 'info';
      logMessage = `Simulated retry: ${workload.id} re-queued as pending`;
      logLevel = 'info';
      break;
  }

  MOCK_DATA.workloads = MOCK_DATA.workloads.map((w) =>
    w.id === id ? next : w
  );

  const event = appendActivity({
    timestamp,
    severity: activitySeverity,
    source: 'console',
    message: activityMessage,
    detail: activityDetail,
    workloadId: id,
  });

  appendLog({
    timestamp,
    level: logLevel,
    component: 'console',
    message: logMessage,
    eventId: event.id,
  });

  return { ok: true, workload: next, message };
}

/* ---------- Activity writes (local simulation only) ----------

   The prototype keeps every mutation in the browser. appendActivity lets a
   page record an outcome into the shared activity feed so the Activity page
   (and any future consumer of the access layer) sees it.
*/

let localActivityCounter = 0;

export function appendActivity(event: Omit<ActivityEvent, 'id'>): ActivityEvent {
  localActivityCounter += 1;
  const entry: ActivityEvent = {
    id: `evt-local-${localActivityCounter}`,
    ...event,
  };
  MOCK_DATA.activity.push(entry);
  return entry;
}

let localLogCounter = 0;

export function appendLog(entry: Omit<LogEntry, 'id'>): LogEntry {
  localLogCounter += 1;
  const log: LogEntry = { id: `log-local-${localLogCounter}`, ...entry };
  MOCK_DATA.logs.push(log);
  return log;
}

/* ---------- Activity & logs ---------- */
export function getActivity(limit?: number): ActivityEvent[] {
  const events = MOCK_DATA.activity;
  return limit ? events.slice(-limit) : events;
}

export function getLogs(limit?: number): LogEntry[] {
  const logs = MOCK_DATA.logs;
  return limit ? logs.slice(-limit) : logs;
}

/** Log lines recorded for one activity event, oldest first. */
export function getLogsForEvent(eventId: string): LogEntry[] {
  return MOCK_DATA.logs.filter((log) => log.eventId === eventId);
}

/* ---------- Settings ---------- */

export function getSettings(): DemoSettings {
  return MOCK_DATA.settings;
}

/* ---------- Network information ----------

   Read-only, illustrative values. The prototype does not probe a host.
*/

export function getNetworkInfo(): NetworkInfo {
  return MOCK_DATA.network;
}

/* ---------- Storage, network activity, applications and local AI ---------- */

export function getStoragePools(): StoragePool[] {
  return MOCK_DATA.storage;
}

export function getNetworkActivity(): NetworkActivity {
  return MOCK_DATA.networkActivity;
}

export function getApplications(): HostApplication[] {
  return MOCK_DATA.applications;
}

export function getApplication(id: string): HostApplication | undefined {
  return MOCK_DATA.applications.find((app) => app.id === id);
}

/* ---------- Application actions (local simulation only) ----------

   Applications are user-facing. Each one runs on one or more containers or
   virtual machines. Actions change only the shared mock dataset in this
   browser; no container, virtual machine or service is started or stopped.
*/

export type ApplicationAction = 'start' | 'stop' | 'restart';

const ALLOWED_APPLICATION_ACTIONS: Record<
  ApplicationState,
  ApplicationAction[]
> = {
  running: ['stop', 'restart'],
  unhealthy: ['stop', 'restart'],
  stopped: ['start'],
};

export function getAvailableApplicationActions(
  state: ApplicationState
): ApplicationAction[] {
  return ALLOWED_APPLICATION_ACTIONS[state];
}

/** Returns an explanation when the action is not valid, otherwise null. */
export function checkApplicationAction(
  application: HostApplication,
  action: ApplicationAction
): string | null {
  if (getAvailableApplicationActions(application.state).includes(action)) {
    return null;
  }
  if (action === 'start') {
    return `${application.name} is already ${application.state}.`;
  }
  if (action === 'restart' && application.state === 'stopped') {
    return `Start ${application.name} before restarting it.`;
  }
  return `${application.name} is already stopped.`;
}

export interface ApplicationActionResult {
  ok: boolean;
  application: HostApplication | null;
  message: string;
}

function backingServiceNoun(application: HostApplication): string {
  const containers = application.services.filter(
    (service) => service.kind === 'container'
  ).length;
  const vms = application.services.filter(
    (service) => service.kind === 'vm'
  ).length;
  const parts: string[] = [];
  if (containers > 0) {
    parts.push(`${containers} container${containers === 1 ? '' : 's'}`);
  }
  if (vms > 0) {
    parts.push(`${vms} virtual machine${vms === 1 ? '' : 's'}`);
  }
  return parts.join(' and ') || 'backing services';
}

/**
 * Applies a start, stop or restart transition to an application in the shared
 * mock dataset. All backing services follow the application state. Invalid
 * transitions return ok: false and change nothing.
 */
export function applyApplicationAction(
  id: string,
  action: ApplicationAction
): ApplicationActionResult {
  const application = MOCK_DATA.applications.find((app) => app.id === id);
  if (!application) {
    return {
      ok: false,
      application: null,
      message: `Unknown application ${id}.`,
    };
  }

  const blocked = checkApplicationAction(application, action);
  if (blocked) {
    return { ok: false, application, message: blocked };
  }

  const timestamp = advanceSimulationClock();
  const servicesLabel = backingServiceNoun(application);
  let next: HostApplication;
  let message: string;
  let activityMessage: string;
  let activityDetail: string;
  let activitySeverity: ActivitySeverity;
  let logMessage: string;
  let logLevel: LogEntry['level'];

  switch (action) {
    case 'start':
      next = {
        ...application,
        state: 'running',
        startedAt: timestamp,
        services: application.services.map((service) => ({
          ...service,
          state: 'running',
        })),
      };
      message = `Started ${application.name} (simulated).`;
      activityMessage = `Application ${application.name} started from the console`;
      activityDetail = `${application.name} and its ${servicesLabel} were marked running in the local prototype. No container or virtual machine was started.`;
      activitySeverity = 'success';
      logMessage = `Simulated start: ${application.id} marked running; no runtime was contacted`;
      logLevel = 'info';
      break;
    case 'stop':
      next = {
        ...application,
        state: 'stopped',
        startedAt: undefined,
        services: application.services.map((service) => ({
          ...service,
          state: 'stopped',
        })),
      };
      message = `Stopped ${application.name} (simulated).`;
      activityMessage = `Application ${application.name} stopped from the console`;
      activityDetail = `${application.name} and its ${servicesLabel} were marked stopped in the local prototype. No running workload was stopped on a real host.`;
      activitySeverity = 'warning';
      logMessage = `Simulated stop: ${application.id} marked stopped; no runtime was contacted`;
      logLevel = 'warn';
      break;
    case 'restart':
      next = {
        ...application,
        state: 'running',
        startedAt: timestamp,
        restarts: application.restarts + 1,
        lastRestartedAt: timestamp,
        services: application.services.map((service) => ({
          ...service,
          state: 'running',
          restarts: service.restarts + 1,
        })),
      };
      message = `Restarted ${application.name} (simulated).`;
      activityMessage = `Application ${application.name} restarted from the console`;
      activityDetail = `${application.name} and its ${servicesLabel} were marked running with a fresh start time. No process, container or virtual machine was restarted.`;
      activitySeverity = 'info';
      logMessage = `Simulated restart: ${application.id} marked running; restart count ${next.restarts}`;
      logLevel = 'info';
      break;
  }

  MOCK_DATA.applications = MOCK_DATA.applications.map((app) =>
    app.id === id ? next : app
  );

  const event = appendActivity({
    timestamp,
    severity: activitySeverity,
    source: 'applications',
    message: activityMessage,
    detail: activityDetail,
  });

  appendLog({
    timestamp,
    level: logLevel,
    component: 'applications',
    message: logMessage,
    eventId: event.id,
  });

  return { ok: true, application: next, message };
}

export function getAiActivity(): AiActivity {
  return MOCK_DATA.aiActivity;
}

/* ---------- Model catalogue and installed models (local simulation only) ---------- */

export function getModelCatalogue(): ModelCatalogueEntry[] {
  return MOCK_DATA.modelCatalogue;
}

export function getInstalledModels(): InstalledModel[] {
  return MOCK_DATA.models;
}

export function isModelInstalled(id: string): boolean {
  return MOCK_DATA.models.some((model) => model.id === id);
}

export type ModelAction = 'load' | 'unload';

export interface ModelActionResult {
  ok: boolean;
  model: InstalledModel | null;
  message: string;
}

export function checkModelAction(
  model: InstalledModel,
  action: ModelAction
): string | null {
  if (action === 'load' && model.state === 'loaded') {
    return `${model.name} is already loaded.`;
  }
  if (action === 'unload' && model.state === 'idle') {
    return `${model.name} is not loaded.`;
  }
  return null;
}

/**
 * Simulates loading or unloading an installed model. State changes live in the
 * browser only; no accelerator memory is allocated or released.
 */
export function applyModelAction(
  id: string,
  action: ModelAction
): ModelActionResult {
  const model = MOCK_DATA.models.find((entry) => entry.id === id);
  if (!model) {
    return { ok: false, model: null, message: `Unknown model ${id}.` };
  }

  const blocked = checkModelAction(model, action);
  if (blocked) {
    return { ok: false, model, message: blocked };
  }

  const timestamp = advanceSimulationClock();
  const next: InstalledModel =
    action === 'load'
      ? {
          ...model,
          state: 'loaded' as ModelState,
          acceleratorId: model.acceleratorId ?? 'acc-01',
          loadedAt: timestamp,
          lastLoadedAt: timestamp,
          lastUsedAt: timestamp,
        }
      : {
          ...model,
          state: 'idle' as ModelState,
          acceleratorId: undefined,
          loadedAt: undefined,
        };

  // Move the model to the top of the list after a load or unload.
  MOCK_DATA.models = [
    next,
    ...MOCK_DATA.models.filter((entry) => entry.id !== id),
  ];

  const event = appendActivity({
    timestamp,
    severity: 'info',
    source: 'models',
    message:
      action === 'load'
        ? `Model ${model.name} loaded into memory`
        : `Model ${model.name} unloaded from memory`,
    detail:
      action === 'load'
        ? `Simulated load: ${model.name} is now marked loaded on ${next.acceleratorId}. No accelerator was used.`
        : `Simulated unload: ${model.name} is now marked idle. No accelerator was changed.`,
  });

  appendLog({
    timestamp,
    level: 'info',
    component: 'models',
    message:
      action === 'load'
        ? `Simulated load: ${model.id} marked loaded`
        : `Simulated unload: ${model.id} marked idle`,
    eventId: event.id,
  });

  return {
    ok: true,
    model: next,
    message:
      action === 'load'
        ? `Loaded ${model.name} (simulated).`
        : `Unloaded ${model.name} (simulated).`,
  };
}

/**
 * Simulates uninstalling an idle model. Loaded models must be unloaded first.
 * No files are deleted from a real disk.
 */
export function uninstallModel(id: string): ModelActionResult {
  const model = MOCK_DATA.models.find((entry) => entry.id === id);
  if (!model) {
    return { ok: false, model: null, message: `Unknown model ${id}.` };
  }
  if (model.state === 'loaded') {
    return {
      ok: false,
      model,
      message: `${model.name} is loaded. Unload it before uninstalling.`,
    };
  }

  const timestamp = advanceSimulationClock();
  MOCK_DATA.models = MOCK_DATA.models.filter((entry) => entry.id !== id);

  const event = appendActivity({
    timestamp,
    severity: 'info',
    source: 'models',
    message: `Model ${model.name} uninstalled`,
    detail: `Simulated uninstall: ${model.name} was removed from the installed list (${model.sizeGB} GB). No files were deleted.`,
  });

  appendLog({
    timestamp,
    level: 'info',
    component: 'models',
    message: `Simulated uninstall: ${model.id} removed from installed models`,
    eventId: event.id,
  });

  return {
    ok: true,
    model,
    message: `Uninstalled ${model.name} (simulated).`,
  };
}

/**
 * Simulates installing a catalogue model. It is added to the installed list as
 * idle; no download or network request is made.
 */
export function installModel(catalogueId: string): ModelActionResult {
  const entry = MOCK_DATA.modelCatalogue.find((m) => m.id === catalogueId);
  if (!entry) {
    return { ok: false, model: null, message: `Unknown catalogue model ${catalogueId}.` };
  }
  if (isModelInstalled(catalogueId)) {
    return {
      ok: false,
      model: MOCK_DATA.models.find((m) => m.id === catalogueId) ?? null,
      message: `${entry.name} is already installed.`,
    };
  }

  const timestamp = advanceSimulationClock();
  const model: InstalledModel = {
    id: entry.id,
    name: entry.name,
    publisher: entry.publisher,
    task: entry.task,
    runtime: entry.runtime,
    parameters: entry.parameters,
    quantization: entry.quantization,
    sizeGB: entry.sizeGB,
    vramGB: entry.vramGB,
    state: 'idle',
    installedAt: timestamp,
    lastUsedAt: timestamp,
  };

  // A new install goes to the top of the installed list as an idle model.
  MOCK_DATA.models = [model, ...MOCK_DATA.models];

  const event = appendActivity({
    timestamp,
    severity: 'success',
    source: 'models',
    message: `Model ${entry.name} installed from the catalogue`,
    detail: `${entry.parameters} ${entry.runtime} model added as an idle install (${entry.sizeGB} GB). No file was downloaded.`,
  });

  appendLog({
    timestamp,
    level: 'info',
    component: 'models',
    message: `Simulated install: ${entry.id} added to installed models`,
    eventId: event.id,
  });

  return {
    ok: true,
    model,
    message: `Installed ${entry.name} (simulated). It is idle and ready to load.`,
  };
}
