// Centralised mock dataset for the Orca Console prototype.
// All values are fictional and internally consistent:
//   - utilisation values stay within sensible 0-100 bounds
//   - device names match across pages (single source of truth)
//   - workload states agree with their timestamps and events
//
// This is the only file that holds raw mock values. Consumers must use
// the access layer in src/lib/mock/access.ts.

import type {
  MockData,
  Node,
  NodeDevices,
  Cpu,
  Memory,
  Accelerator,
  UtilisationSample,
  Workload,
  ActivityEvent,
  LogEntry,
  DemoSettings,
  NetworkInfo,
  StoragePool,
  NetworkActivity,
  HostApplication,
  AiActivity,
  InstalledModel,
  ModelCatalogueEntry,
} from './types';

const NODE_ID = 'node-01';

/* ---------- Node ---------- */

export const NODE: Node = {
  id: NODE_ID,
  name: "Alex's Orca Pro",
  status: 'operational',
  location: 'Rack A, Row 3',
  provisionedAt: '2026-01-15T08:00:00Z',
  bootedAt: '2026-09-02T21:14:00Z',
};

/* ---------- Devices ---------- */

export const CPUS: Cpu[] = [
  {
    id: 'cpu-01',
    socket: 0,
    cores: 32,
    threads: 64,
    model: 'Intel Xeon Platinum 8480+',
    baseClockGHz: 2.0,
  },
  {
    id: 'cpu-02',
    socket: 1,
    cores: 32,
    threads: 64,
    model: 'Intel Xeon Platinum 8480+',
    baseClockGHz: 2.0,
  },
];

export const MEMORY: Memory[] = [
  {
    id: 'mem-01',
    capacityGB: 256,
    type: 'DDR5-4800',
    channels: 8,
  },
];

export const ACCELERATORS: Accelerator[] = [
  {
    id: 'acc-01',
    name: 'Orca X100',
    type: 'gpu',
    vendor: 'Orca Systems',
    memoryGB: 80,
    pcie: 'PCIe 5.0 x16',
  },
  {
    id: 'acc-02',
    name: 'Orca X100',
    type: 'gpu',
    vendor: 'Orca Systems',
    memoryGB: 80,
    pcie: 'PCIe 5.0 x16',
  },
  {
    id: 'acc-03',
    name: 'Orca X100',
    type: 'gpu',
    vendor: 'Orca Systems',
    memoryGB: 80,
    pcie: 'PCIe 5.0 x16',
  },
  {
    id: 'acc-04',
    name: 'Orca X100',
    type: 'gpu',
    vendor: 'Orca Systems',
    memoryGB: 80,
    pcie: 'PCIe 5.0 x16',
  },
];

export const DEVICES: NodeDevices = {
  cpus: CPUS,
  memory: MEMORY,
  accelerators: ACCELERATORS,
};

/* ---------- Utilisation history (last 24 hours, hourly) ---------- */

const now = new Date('2026-11-21T12:00:00Z');

// Deterministic pseudo-random values in sensible bounds, no spikes or noise.
function utilSample(hoursAgo: number): UtilisationSample {
  const timestampMs = now.getTime() - hoursAgo * 3600 * 1000;
  const hour = new Date(timestampMs).getUTCHours();
  // Gentle sine waves with modest jitter so utilisation stays within realistic bounds.
  const cpu = Math.round(55 + 18 * Math.sin((hour / 24) * 2 * Math.PI) + Math.sin(hour * 0.7) * 4);
  const memory = Math.round(65 + 14 * Math.sin((hour / 12) * Math.PI) + Math.cos(hour * 0.5) * 3);
  return {
    timestamp: new Date(timestampMs).toISOString(),
    cpuPercent: Math.min(75, Math.max(35, cpu)),
    memoryPercent: Math.min(80, Math.max(50, memory)),
    acceleratorPercent: Math.round(40 + 25 * Math.sin((hour / 12) * Math.PI)),
    powerWatts: Math.round(350 + 80 * Math.sin((hour / 8) * Math.PI)),
  };
}

// Oldest first: hoursAgo runs from 24 down to 0, ending at the dataset anchor.
export const UTILISATION_HISTORY: UtilisationSample[] = Array.from(
  { length: 25 },
  (_, i) => utilSample(24 - i)
);

/* ---------- Workloads ---------- */

const SUBMITTED = '2026-11-21T06:00:00Z';
const STARTED_101 = '2026-11-21T06:15:00Z';
const STARTED_102 = '2026-11-21T06:30:00Z';
const COMPLETED_102 = '2026-11-21T10:45:00Z';
const STARTED_104 = '2026-11-21T07:00:00Z';
const FAILED_104 = '2026-11-21T07:22:00Z';

export const WORKLOADS: Workload[] = [
  {
    id: 'wk-101',
    name: 'LLM Fine-tune (7B)',
    state: 'running',
    resources: {
      cpuRequest: 8,
      cpuLimit: 16,
      memoryRequestGB: 32,
      memoryLimitGB: 64,
      acceleratorRequest: 2,
      acceleratorTypes: ['gpu'],
    },
    submittedAt: SUBMITTED,
    startedAt: STARTED_101,
    nodeId: NODE_ID,
  },
  {
    id: 'wk-102',
    name: 'Batch Inference v2',
    state: 'succeeded',
    resources: {
      cpuRequest: 4,
      cpuLimit: 8,
      memoryRequestGB: 16,
      memoryLimitGB: 32,
      acceleratorRequest: 1,
      acceleratorTypes: ['gpu'],
    },
    submittedAt: SUBMITTED,
    startedAt: STARTED_102,
    completedAt: COMPLETED_102,
    nodeId: NODE_ID,
  },
  {
    id: 'wk-103',
    name: 'Data Preprocessing',
    state: 'pending',
    resources: {
      cpuRequest: 2,
      cpuLimit: 4,
      memoryRequestGB: 8,
      memoryLimitGB: 16,
      acceleratorRequest: 0,
      acceleratorTypes: [],
    },
    submittedAt: '2026-11-21T11:00:00Z',
    nodeId: NODE_ID,
  },
  {
    id: 'wk-104',
    name: 'Model Validation',
    state: 'failed',
    resources: {
      cpuRequest: 4,
      cpuLimit: 8,
      memoryRequestGB: 16,
      memoryLimitGB: 32,
      acceleratorRequest: 1,
      acceleratorTypes: ['gpu'],
    },
    submittedAt: SUBMITTED,
    startedAt: STARTED_104,
    completedAt: FAILED_104,
    nodeId: NODE_ID,
  },
] as const;

/* ---------- Activity events ---------- */

// Chronological (oldest first). Each event describes a simulated lifecycle
// change, readiness signal, resource warning or configuration change.
export const ACTIVITY: ActivityEvent[] = [
  {
    id: 'evt-001',
    timestamp: '2026-11-21T05:35:00Z',
    severity: 'info',
    source: 'config',
    message: "Node Alex's Orca Pro registered with the console",
    detail:
      'Registration imported the node inventory: 2 CPU sockets, 256 GB of memory and 4 accelerators.',
  },
  {
    id: 'evt-002',
    timestamp: '2026-11-21T05:40:00Z',
    severity: 'info',
    source: 'node-01',
    message: 'Node passed startup health checks',
    detail:
      'Both CPU sockets, the memory modules and all four accelerators reported healthy.',
  },
  {
    id: 'evt-003',
    timestamp: '2026-11-21T05:52:00Z',
    severity: 'success',
    source: 'node-01',
    message: 'Node marked ready for scheduling',
    detail:
      'Readiness probes completed, so the scheduler began assigning workloads to node-01.',
  },
  {
    id: 'evt-004',
    timestamp: '2026-11-21T06:00:00Z',
    severity: 'info',
    source: 'scheduler',
    message: 'Workload wk-101 submitted for scheduling',
    detail: 'Requested 8 vCPU, 32 GB of memory and 2 GPUs.',
    workloadId: 'wk-101',
  },
  {
    id: 'evt-005',
    timestamp: '2026-11-21T06:00:00Z',
    severity: 'info',
    source: 'scheduler',
    message: 'Workload wk-102 submitted for scheduling',
    detail: 'Requested 4 vCPU, 16 GB of memory and 1 GPU.',
    workloadId: 'wk-102',
  },
  {
    id: 'evt-006',
    timestamp: '2026-11-21T06:00:00Z',
    severity: 'info',
    source: 'scheduler',
    message: 'Workload wk-104 submitted for scheduling',
    detail: 'Requested 4 vCPU, 16 GB of memory and 1 GPU.',
    workloadId: 'wk-104',
  },
  {
    id: 'evt-007',
    timestamp: '2026-11-21T06:15:00Z',
    severity: 'info',
    source: 'node-01',
    message: 'Workload wk-101 started',
    detail: 'Allocated 8 vCPU, 32 GB of memory and 2 GPUs on node-01.',
    workloadId: 'wk-101',
  },
  {
    id: 'evt-008',
    timestamp: '2026-11-21T06:30:00Z',
    severity: 'info',
    source: 'node-01',
    message: 'Workload wk-102 started',
    detail: 'Allocated 4 vCPU, 16 GB of memory and 1 GPU on node-01.',
    workloadId: 'wk-102',
  },
  {
    id: 'evt-009',
    timestamp: '2026-11-21T07:00:00Z',
    severity: 'info',
    source: 'node-01',
    message: 'Workload wk-104 started',
    detail: 'Allocated 4 vCPU, 16 GB of memory and 1 GPU on node-01.',
    workloadId: 'wk-104',
  },
  {
    id: 'evt-010',
    timestamp: '2026-11-21T07:22:00Z',
    severity: 'error',
    source: 'node-01',
    message: 'Workload wk-104 failed: exit code 137 (OOM)',
    detail:
      'The container exceeded its 32 GB memory limit during validation and was terminated by the kubelet.',
    workloadId: 'wk-104',
  },
  {
    id: 'evt-011',
    timestamp: '2026-11-21T09:10:00Z',
    severity: 'info',
    source: 'config',
    message: 'Log retention set to 24 hours',
    detail:
      'Configuration change: synthetic log entries older than 24 hours are now discarded.',
  },
  {
    id: 'evt-012',
    timestamp: '2026-11-21T09:40:00Z',
    severity: 'warning',
    source: 'node-01',
    message: 'Accelerator acc-03 clock reduced to 90%',
    detail:
      'Thermal headroom fell below the configured threshold. The device remains available at a reduced clock.',
  },
  {
    id: 'evt-013',
    timestamp: '2026-11-21T09:45:00Z',
    severity: 'info',
    source: 'config',
    message: 'Console auto-refresh interval set to 30 seconds',
    detail: 'Configuration change: the console now re-reads simulated data every 30 seconds.',
  },
  {
    id: 'evt-014',
    timestamp: '2026-11-21T10:45:00Z',
    severity: 'success',
    source: 'node-01',
    message: 'Workload wk-102 completed successfully',
    detail: 'Finished in 4h 15m. Its 4 vCPU, 16 GB and 1 GPU were released back to node-01.',
    workloadId: 'wk-102',
  },
  {
    id: 'evt-015',
    timestamp: '2026-11-21T11:00:00Z',
    severity: 'info',
    source: 'scheduler',
    message: 'Workload wk-103 queued; awaiting 2 vCPU',
    detail:
      'The scheduler is holding wk-103 until enough CPU and memory are free on node-01.',
    workloadId: 'wk-103',
  },
  {
    id: 'evt-016',
    timestamp: '2026-11-21T11:05:00Z',
    severity: 'warning',
    source: 'node-01',
    message: 'Memory utilisation above 80%',
    detail:
      'node-01 has sustained memory use above the 80% warning threshold for five minutes.',
  },
  {
    id: 'evt-017',
    timestamp: '2026-11-21T11:20:00Z',
    severity: 'success',
    source: 'node-01',
    message: 'Memory utilisation returned below 75%',
    detail: 'Memory pressure cleared; no workloads were evicted.',
  },
  {
    id: 'evt-018',
    timestamp: '2026-11-21T11:50:00Z',
    severity: 'info',
    source: 'scheduler',
    message: 'Workload wk-103 still pending',
    detail:
      'No capacity change yet. The scheduler will re-evaluate the queue on its next cycle.',
    workloadId: 'wk-103',
  },
];

/* ---------- Synthetic log entries ----------

   Lines are linked to the activity event that produced them, so the
   Activity page can show the log context for a single event. Timestamps
   stay within the event's minute.
*/
export const LOGS: LogEntry[] = [
  {
    id: 'log-001',
    timestamp: '2026-11-21T05:35:10Z',
    level: 'info',
    component: 'registry',
    message: "Added node-01 (Alex's Orca Pro) to the node inventory",
    eventId: 'evt-001',
  },
  {
    id: 'log-002',
    timestamp: '2026-11-21T05:40:02Z',
    level: 'info',
    component: 'node-01',
    message: 'cpu0, cpu1 online; 256 GiB memory detected',
    eventId: 'evt-002',
  },
  {
    id: 'log-003',
    timestamp: '2026-11-21T05:40:06Z',
    level: 'info',
    component: 'node-01',
    message: 'acc-01..acc-04 present; accelerator driver ready',
    eventId: 'evt-002',
  },
  {
    id: 'log-004',
    timestamp: '2026-11-21T05:52:00Z',
    level: 'info',
    component: 'kubelet',
    message: 'node-01 status changed: NotReady -> Ready',
    eventId: 'evt-003',
  },
  {
    id: 'log-005',
    timestamp: '2026-11-21T06:15:03Z',
    level: 'info',
    component: 'scheduler',
    message: 'Bound wk-101 to node-01 (8 vCPU, 32Gi, 2 GPU)',
    eventId: 'evt-007',
  },
  {
    id: 'log-006',
    timestamp: '2026-11-21T06:30:01Z',
    level: 'info',
    component: 'scheduler',
    message: 'Bound wk-102 to node-01 (4 vCPU, 16Gi, 1 GPU)',
    eventId: 'evt-008',
  },
  {
    id: 'log-007',
    timestamp: '2026-11-21T07:00:02Z',
    level: 'info',
    component: 'scheduler',
    message: 'Bound wk-104 to node-01 (4 vCPU, 16Gi, 1 GPU)',
    eventId: 'evt-009',
  },
  {
    id: 'log-008',
    timestamp: '2026-11-21T07:21:58Z',
    level: 'warn',
    component: 'kubelet',
    message: 'Pod wk-104-container memory usage 31.6Gi; limit 32Gi',
    eventId: 'evt-010',
  },
  {
    id: 'log-009',
    timestamp: '2026-11-21T07:22:01Z',
    level: 'error',
    component: 'kubelet',
    message: 'Pod wk-104-container OOMKilled (exit code 137)',
    eventId: 'evt-010',
  },
  {
    id: 'log-010',
    timestamp: '2026-11-21T07:22:04Z',
    level: 'info',
    component: 'node-01',
    message: 'Released 4 vCPU, 16Gi and 1 GPU from wk-104',
    eventId: 'evt-010',
  },
  {
    id: 'log-011',
    timestamp: '2026-11-21T09:10:00Z',
    level: 'info',
    component: 'config',
    message: 'settings.logRetentionHours = 24',
    eventId: 'evt-011',
  },
  {
    id: 'log-012',
    timestamp: '2026-11-21T09:40:12Z',
    level: 'warn',
    component: 'node-01',
    message: 'acc-03 thermal headroom 4C; clock limited to 90%',
    eventId: 'evt-012',
  },
  {
    id: 'log-013',
    timestamp: '2026-11-21T09:45:00Z',
    level: 'info',
    component: 'config',
    message: 'settings.autoRefreshSeconds = 30',
    eventId: 'evt-013',
  },
  {
    id: 'log-014',
    timestamp: '2026-11-21T10:45:00Z',
    level: 'info',
    component: 'kubelet',
    message: 'Pod wk-102-container terminated with exit code 0',
    eventId: 'evt-014',
  },
  {
    id: 'log-015',
    timestamp: '2026-11-21T10:45:02Z',
    level: 'info',
    component: 'scheduler',
    message: 'Workload wk-102 completed; released 4 vCPU, 16Gi, 1 GPU',
    eventId: 'evt-014',
  },
  {
    id: 'log-016',
    timestamp: '2026-11-21T11:00:00Z',
    level: 'info',
    component: 'scheduler',
    message: 'Scheduling request wk-103 queued (2 vCPU, 8Gi requested)',
    eventId: 'evt-015',
  },
  {
    id: 'log-017',
    timestamp: '2026-11-21T11:05:00Z',
    level: 'warn',
    component: 'node-01',
    message: 'memory.available 18.7% (warning threshold 20%)',
    eventId: 'evt-016',
  },
  {
    id: 'log-018',
    timestamp: '2026-11-21T11:20:00Z',
    level: 'info',
    component: 'node-01',
    message: 'memory.available 26.4%; pressure cleared',
    eventId: 'evt-017',
  },
  {
    id: 'log-019',
    timestamp: '2026-11-21T11:50:00Z',
    level: 'info',
    component: 'scheduler',
    message: 'wk-103 remains queued; insufficient free vCPU on node-01',
    eventId: 'evt-018',
  },
  {
    id: 'log-020',
    timestamp: '2026-11-21T11:50:01Z',
    level: 'debug',
    component: 'scheduler',
    message: 'Next scheduling evaluation in 30s',
    eventId: 'evt-018',
  },
];

/* ---------- Network (illustrative only) ----------

   Fictional addressing: the addresses come from the RFC 5737 documentation
   ranges and the MAC uses a locally administered prefix, so none of it can
   reach real equipment.
*/

export const NETWORK: NetworkInfo = {
  hostname: 'orca-node-01.mgmt.local',
  managementAddress: '192.0.2.11',
  dataAddress: '198.51.100.21',
  macAddress: '02:00:5E:10:00:01',
  uplink: '2 × 100 GbE, bonded',
  fabric: 'RDMA over Converged Ethernet',
  timeSource: 'ntp.orca.example (stratum 2)',
};

/* ---------- Storage pools ---------- */

export const STORAGE_POOLS: StoragePool[] = [
  {
    id: 'pool-system',
    name: 'System',
    media: 'NVMe mirror',
    filesystem: 'ZFS',
    capacityTB: 2,
    usedTB: 1.2,
    health: 'online',
  },
  {
    id: 'pool-media',
    name: 'Media',
    media: 'HDD RAIDZ2',
    filesystem: 'ZFS',
    capacityTB: 24,
    usedTB: 15.6,
    health: 'online',
  },
  {
    id: 'pool-backups',
    name: 'Backups',
    media: 'HDD mirror',
    filesystem: 'ZFS',
    capacityTB: 12,
    usedTB: 8.4,
    health: 'online',
  },
];

/* ---------- Network activity (simulated) ---------- */

export const NETWORK_ACTIVITY: NetworkActivity = {
  interfaceName: 'bond0',
  linkSpeed: '2 × 100 GbE, bonded',
  receiveMbps: 412,
  transmitMbps: 86,
  receivedTodayGB: 1420,
  sentTodayGB: 184,
  activeConnections: 146,
  latencyMs: 9,
};

/* ---------- Hosted applications and their backing services ---------- */

// Timestamps align with the dataset anchor (2026-11-21T12:00:00Z).
// Application totals match the sum of their backing services.
const LOCAL_HOST = 'orca-node-01.local';

export const APPLICATIONS: HostApplication[] = [
  {
    id: 'app-jellyfin',
    name: 'Jellyfin',
    purpose: 'Stream films, series and music to phones, TVs and browsers.',
    category: 'Media streaming',
    state: 'running',
    accessScheme: 'http',
    address: LOCAL_HOST,
    port: 8096,
    cpuPercent: 12.8,
    memoryMB: 3072,
    startedAt: '2026-11-03T08:10:00Z',
    restarts: 0,
    services: [
      {
        id: 'svc-jellyfin-server',
        name: 'jellyfin-server',
        kind: 'container',
        runtime: 'Docker',
        image: 'jellyfin/jellyfin:10.10.4',
        role: 'Media library, transcoding and web interface',
        state: 'running',
        cpuPercent: 12.8,
        memoryMB: 3072,
        restarts: 0,
      },
    ],
  },
  {
    id: 'app-vaultwarden',
    name: 'Vaultwarden',
    purpose: 'Store passwords and passkeys for the household with a Bitwarden-compatible server.',
    category: 'Passwords',
    state: 'running',
    accessScheme: 'http',
    address: LOCAL_HOST,
    port: 8222,
    cpuPercent: 0.3,
    memoryMB: 192,
    startedAt: '2026-10-28T07:05:00Z',
    restarts: 1,
    lastRestartedAt: '2026-10-28T07:05:00Z',
    services: [
      {
        id: 'svc-vaultwarden',
        name: 'vaultwarden',
        kind: 'container',
        runtime: 'Docker',
        image: 'vaultwarden/server:1.32.7',
        role: 'Web vault and password sync API',
        state: 'running',
        cpuPercent: 0.3,
        memoryMB: 192,
        restarts: 1,
      },
    ],
  },
  {
    id: 'app-postgres',
    name: 'PostgreSQL',
    purpose: 'Shared relational database for Nextcloud, Paperless-ngx and other services.',
    category: 'Database',
    state: 'running',
    accessScheme: 'tcp',
    address: LOCAL_HOST,
    port: 5432,
    cpuPercent: 1.6,
    memoryMB: 1024,
    startedAt: '2026-09-02T21:20:00Z',
    restarts: 0,
    services: [
      {
        id: 'svc-postgres',
        name: 'postgres',
        kind: 'container',
        runtime: 'Docker',
        image: 'postgres:16.4-alpine',
        role: 'Database engine and query planner',
        state: 'running',
        cpuPercent: 1.6,
        memoryMB: 1024,
        restarts: 0,
      },
    ],
  },
  {
    id: 'app-paperless',
    name: 'Paperless-ngx',
    purpose: 'Scan, index and search household documents and receipts.',
    category: 'Documents',
    state: 'unhealthy',
    accessScheme: 'http',
    address: LOCAL_HOST,
    port: 8010,
    cpuPercent: 1.4,
    memoryMB: 1200,
    startedAt: '2026-11-03T08:12:00Z',
    restarts: 0,
    services: [
      {
        id: 'svc-paperless-web',
        name: 'paperless-web',
        kind: 'container',
        runtime: 'Docker',
        image: 'ghcr.io/paperless-ngx/paperless-ngx:2.12.1',
        role: 'Web interface and document API',
        state: 'running',
        cpuPercent: 0.9,
        memoryMB: 512,
        restarts: 0,
      },
      {
        id: 'svc-paperless-worker',
        name: 'paperless-worker',
        kind: 'container',
        runtime: 'Docker',
        image: 'ghcr.io/paperless-ngx/paperless-ngx:2.12.1',
        role: 'Document consumer and OCR worker',
        state: 'unhealthy',
        cpuPercent: 0.4,
        memoryMB: 640,
        restarts: 3,
      },
      {
        id: 'svc-paperless-redis',
        name: 'paperless-redis',
        kind: 'container',
        runtime: 'Docker',
        image: 'redis:7.4-alpine',
        role: 'Task queue for the document worker',
        state: 'running',
        cpuPercent: 0.1,
        memoryMB: 48,
        restarts: 0,
      },
    ],
  },
  {
    id: 'app-immich',
    name: 'Immich',
    purpose: 'Back up and view phone photos with face and object search.',
    category: 'Photos',
    state: 'running',
    accessScheme: 'http',
    address: LOCAL_HOST,
    port: 2283,
    cpuPercent: 4.1,
    memoryMB: 2624,
    startedAt: '2026-11-03T08:12:00Z',
    restarts: 0,
    services: [
      {
        id: 'svc-immich-server',
        name: 'immich-server',
        kind: 'container',
        runtime: 'Docker',
        image: 'ghcr.io/immich-app/immich-server:v1.119.0',
        role: 'Web interface and photo API',
        state: 'running',
        cpuPercent: 3.4,
        memoryMB: 1536,
        restarts: 0,
      },
      {
        id: 'svc-immich-ml',
        name: 'immich-machine-learning',
        kind: 'container',
        runtime: 'Docker',
        image: 'ghcr.io/immich-app/immich-machine-learning:v1.119.0',
        role: 'Face and object recognition',
        state: 'running',
        cpuPercent: 0.6,
        memoryMB: 1024,
        restarts: 0,
      },
      {
        id: 'svc-immich-redis',
        name: 'immich-redis',
        kind: 'container',
        runtime: 'Docker',
        image: 'redis:7.4-alpine',
        role: 'Background job queue',
        state: 'running',
        cpuPercent: 0.1,
        memoryMB: 64,
        restarts: 0,
      },
    ],
  },
  {
    id: 'app-nextcloud',
    name: 'Nextcloud',
    purpose: 'Sync files, calendars and contacts between devices.',
    category: 'Files and sync',
    state: 'stopped',
    accessScheme: 'http',
    address: LOCAL_HOST,
    port: 8080,
    cpuPercent: 1.2,
    memoryMB: 768,
    restarts: 0,
    services: [
      {
        id: 'svc-nextcloud-web',
        name: 'nextcloud-web',
        kind: 'container',
        runtime: 'Docker',
        image: 'nextcloud:29.0-apache',
        role: 'Web interface and file sync',
        state: 'stopped',
        cpuPercent: 0.9,
        memoryMB: 512,
        restarts: 0,
      },
      {
        id: 'svc-nextcloud-cron',
        name: 'nextcloud-cron',
        kind: 'container',
        runtime: 'Docker',
        image: 'nextcloud:29.0-apache',
        role: 'Background jobs and file scanning',
        state: 'stopped',
        cpuPercent: 0.3,
        memoryMB: 256,
        restarts: 0,
      },
    ],
  },
  {
    id: 'app-homeassistant',
    name: 'Home Assistant',
    purpose: 'Control lights, heating and sensors through one dashboard and automation engine.',
    category: 'Home automation',
    state: 'running',
    accessScheme: 'http',
    address: LOCAL_HOST,
    port: 8123,
    cpuPercent: 3.1,
    memoryMB: 4096,
    startedAt: '2026-09-02T21:20:00Z',
    restarts: 0,
    services: [
      {
        id: 'svc-homeassistant-vm',
        name: 'homeassistant-vm',
        kind: 'vm',
        runtime: 'KVM',
        image: 'haos_ova-13.2.qcow2',
        role: 'Home Assistant OS virtual machine',
        state: 'running',
        cpuPercent: 3.1,
        memoryMB: 4096,
        restarts: 0,
      },
    ],
  },
  {
    id: 'app-pihole',
    name: 'Pi-hole',
    purpose: 'Resolve DNS for the home network and block ad domains.',
    category: 'Network',
    state: 'running',
    accessScheme: 'http',
    address: LOCAL_HOST,
    port: 8053,
    path: '/admin',
    cpuPercent: 0.2,
    memoryMB: 160,
    startedAt: '2026-09-02T21:22:00Z',
    restarts: 0,
    services: [
      {
        id: 'svc-pihole',
        name: 'pihole',
        kind: 'container',
        runtime: 'Docker',
        image: 'pihole/pihole:2024.10.0',
        role: 'DNS resolver and web admin',
        state: 'running',
        cpuPercent: 0.2,
        memoryMB: 160,
        restarts: 0,
      },
    ],
  },
];

/* ---------- Local AI activity (simulated) ---------- */

export const AI_ACTIVITY: AiActivity = {
  requestsPerMinute: 38,
  tokensPerSecond: 64,
  tokensToday: 2100000,
  queueDepth: 0,
};

/* ---------- Model catalogue (mock, installable) ---------- */

export const MODEL_CATALOGUE: ModelCatalogueEntry[] = [
  {
    id: 'llama3.1:8b-instruct',
    name: 'Llama 3.1 8B Instruct',
    publisher: 'Meta',
    task: 'Chat',
    runtime: 'Ollama',
    parameters: '8B',
    quantization: 'Q4_K_M',
    sizeGB: 4.9,
    vramGB: 6.1,
    description: 'General-purpose chat model with strong instruction following.',
    licence: 'Llama 3.1 Community',
  },
  {
    id: 'nomic-embed-text',
    name: 'Nomic Embed Text',
    publisher: 'Nomic AI',
    task: 'Embeddings',
    runtime: 'Ollama',
    parameters: '137M',
    quantization: 'F16',
    sizeGB: 0.3,
    vramGB: 0.3,
    description: 'Text embeddings for local search and retrieval.',
    licence: 'Apache 2.0',
  },
  {
    id: 'qwen2.5-coder:7b',
    name: 'Qwen2.5-Coder 7B Instruct',
    publisher: 'Alibaba',
    task: 'Code',
    runtime: 'Ollama',
    parameters: '7B',
    quantization: 'Q4_K_M',
    sizeGB: 4.7,
    vramGB: 5.8,
    description: 'Code completion, review and explanation across many languages.',
    licence: 'Apache 2.0',
  },
  {
    id: 'whisper:large-v3',
    name: 'Whisper Large v3',
    publisher: 'OpenAI',
    task: 'Speech to text',
    runtime: 'faster-whisper',
    parameters: '1.5B',
    quantization: 'int8',
    sizeGB: 3.1,
    vramGB: 4.0,
    description: 'Accurate transcription for long recordings and meetings.',
    licence: 'MIT',
  },
  {
    id: 'mistral:7b-instruct',
    name: 'Mistral 7B Instruct v0.3',
    publisher: 'Mistral AI',
    task: 'Chat',
    runtime: 'Ollama',
    parameters: '7B',
    quantization: 'Q4_K_M',
    sizeGB: 4.4,
    vramGB: 5.5,
    description: 'Fast general-purpose chat model with a permissive licence.',
    licence: 'Apache 2.0',
  },
  {
    id: 'gemma2:9b-instruct',
    name: 'Gemma 2 9B Instruct',
    publisher: 'Google',
    task: 'Chat',
    runtime: 'Ollama',
    parameters: '9B',
    quantization: 'Q4_K_M',
    sizeGB: 5.8,
    vramGB: 7.0,
    description: 'Compact chat model with strong reasoning for its size.',
    licence: 'Gemma Terms of Use',
  },
  {
    id: 'deepseek-coder-v2:16b-lite',
    name: 'DeepSeek-Coder V2 Lite 16B',
    publisher: 'DeepSeek',
    task: 'Code',
    runtime: 'Ollama',
    parameters: '16B',
    quantization: 'Q4_K_M',
    sizeGB: 9.9,
    vramGB: 11.5,
    description: 'Larger coding model for complex refactors and debugging.',
    licence: 'DeepSeek Licence',
  },
  {
    id: 'phi4:14b',
    name: 'Phi-4 14B',
    publisher: 'Microsoft',
    task: 'Chat',
    runtime: 'Ollama',
    parameters: '14B',
    quantization: 'Q4_K_M',
    sizeGB: 9.1,
    vramGB: 10.8,
    description: 'Reasoning-focused chat model for analysis and writing.',
    licence: 'MIT',
  },
  {
    id: 'llava:7b',
    name: 'LLaVA 1.6 Mistral 7B',
    publisher: 'LLaVA community',
    task: 'Vision',
    runtime: 'Ollama',
    parameters: '7B',
    quantization: 'Q4_K_M',
    sizeGB: 5.0,
    vramGB: 6.4,
    description: 'Reads images and answers questions about their content.',
    licence: 'Apache 2.0',
  },
  {
    id: 'flux1-schnell',
    name: 'FLUX.1 schnell',
    publisher: 'Black Forest Labs',
    task: 'Image',
    runtime: 'diffusers',
    parameters: '12B',
    quantization: 'FP8',
    sizeGB: 17.0,
    vramGB: 20.0,
    description: 'Generates images from text prompts in a few steps.',
    licence: 'Apache 2.0',
  },
  {
    id: 'bge-m3',
    name: 'BGE-M3',
    publisher: 'BAAI',
    task: 'Embeddings',
    runtime: 'Ollama',
    parameters: '568M',
    quantization: 'F16',
    sizeGB: 1.2,
    vramGB: 1.4,
    description: 'Multilingual embeddings for search and retrieval.',
    licence: 'MIT',
  },
  {
    id: 'whisper:base',
    name: 'Whisper Base',
    publisher: 'OpenAI',
    task: 'Speech to text',
    runtime: 'faster-whisper',
    parameters: '74M',
    quantization: 'int8',
    sizeGB: 0.15,
    vramGB: 0.5,
    description: 'Low-latency transcription for short voice notes.',
    licence: 'MIT',
  },
];

/* ---------- Installed models (seeded from the catalogue) ---------- */

export const INSTALLED_MODELS: InstalledModel[] = [
  {
    id: 'llama3.1:8b-instruct',
    name: 'Llama 3.1 8B Instruct',
    publisher: 'Meta',
    task: 'Chat',
    runtime: 'Ollama',
    parameters: '8B',
    quantization: 'Q4_K_M',
    sizeGB: 4.9,
    vramGB: 6.1,
    state: 'loaded',
    acceleratorId: 'acc-01',
    installedAt: '2026-11-12T19:20:00Z',
    loadedAt: '2026-11-20T22:10:00Z',
    lastLoadedAt: '2026-11-20T22:10:00Z',
    lastUsedAt: '2026-11-21T11:58:00Z',
  },
  {
    id: 'nomic-embed-text',
    name: 'Nomic Embed Text',
    publisher: 'Nomic AI',
    task: 'Embeddings',
    runtime: 'Ollama',
    parameters: '137M',
    quantization: 'F16',
    sizeGB: 0.3,
    vramGB: 0.3,
    state: 'loaded',
    acceleratorId: 'acc-01',
    installedAt: '2026-11-12T19:24:00Z',
    loadedAt: '2026-11-21T08:00:00Z',
    lastLoadedAt: '2026-11-21T08:00:00Z',
    lastUsedAt: '2026-11-21T11:59:00Z',
  },
  {
    id: 'qwen2.5-coder:7b',
    name: 'Qwen2.5-Coder 7B Instruct',
    publisher: 'Alibaba',
    task: 'Code',
    runtime: 'Ollama',
    parameters: '7B',
    quantization: 'Q4_K_M',
    sizeGB: 4.7,
    vramGB: 5.8,
    state: 'idle',
    installedAt: '2026-11-14T10:05:00Z',
    lastLoadedAt: '2026-11-20T17:30:00Z',
    lastUsedAt: '2026-11-20T18:42:00Z',
  },
  {
    id: 'whisper:large-v3',
    name: 'Whisper Large v3',
    publisher: 'OpenAI',
    task: 'Speech to text',
    runtime: 'faster-whisper',
    parameters: '1.5B',
    quantization: 'int8',
    sizeGB: 3.1,
    vramGB: 4.0,
    state: 'idle',
    installedAt: '2026-11-05T21:30:00Z',
    lastLoadedAt: '2026-11-19T19:45:00Z',
    lastUsedAt: '2026-11-19T20:15:00Z',
  },
];

/* ---------- Demonstration settings ---------- */

export const SETTINGS: DemoSettings = {
  simulatedLatencyMs: 350,
  autoRefreshSeconds: 30,
  theme: 'light',
  dataRetentionHours: 24,
};

/* ---------- Root mock dataset ---------- */

export const MOCK_DATA: MockData = {
  node: NODE,
  devices: DEVICES,
  utilisationHistory: UTILISATION_HISTORY,
  workloads: WORKLOADS,
  activity: ACTIVITY,
  logs: LOGS,
  settings: SETTINGS,
  network: NETWORK,
  storage: STORAGE_POOLS,
  networkActivity: NETWORK_ACTIVITY,
  applications: APPLICATIONS,
  aiActivity: AI_ACTIVITY,
  models: INSTALLED_MODELS,
  modelCatalogue: MODEL_CATALOGUE,
};
