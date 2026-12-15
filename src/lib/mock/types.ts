// Strict TypeScript types for the Orca Console mock data foundation.
// All data is fictional and clearly distinguishable from real hardware telemetry.

/* ---------- Compute node ---------- */

export type NodeStatus = 'operational' | 'degraded' | 'maintenance' | 'offline';

export interface Node {
  id: string;
  name: string;
  status: NodeStatus;
  location: string;
  provisionedAt: string; // ISO 8601 timestamp
  bootedAt: string; // ISO 8601 timestamp of the last boot
}

/* ---------- Compute devices ---------- */

export interface Cpu {
  id: string;
  socket: number;
  cores: number;
  threads: number;
  model: string;
  baseClockGHz: number;
}

export interface Memory {
  id: string;
  capacityGB: number;
  type: string; // e.g. "DDR5-4800"
  channels: number;
}

export type AcceleratorType = 'gpu' | 'tpu' | 'npu' | 'fpga';

export interface Accelerator {
  id: string;
  name: string;
  type: AcceleratorType;
  vendor: string;
  memoryGB: number;
  pcie: string;
}

export interface NodeDevices {
  cpus: Cpu[];
  memory: Memory[];
  accelerators: Accelerator[];
}

/* ---------- Utilisation samples ---------- */

export interface UtilisationSample {
  timestamp: string; // ISO 8601 timestamp
  cpuPercent: number;      // 0-100
  memoryPercent: number;   // 0-100
  acceleratorPercent: number; // 0-100
  powerWatts: number;
}

/* ---------- Workloads ---------- */

export type WorkloadState = 'pending' | 'running' | 'succeeded' | 'failed' | 'cancelled';

export interface WorkloadResources {
  cpuRequest: number;      // vCPU cores
  cpuLimit: number;        // vCPU cores
  memoryRequestGB: number;
  memoryLimitGB: number;
  acceleratorRequest: number;
  acceleratorTypes: AcceleratorType[];
}

export interface Workload {
  id: string;
  name: string;
  state: WorkloadState;
  resources: WorkloadResources;
  submittedAt: string;     // ISO 8601 timestamp
  startedAt?: string;      // ISO 8601 timestamp
  completedAt?: string;    // ISO 8601 timestamp
  nodeId: string;
}

/* ---------- Activity events & logs ---------- */

export type ActivitySeverity = 'info' | 'success' | 'warning' | 'error';

export interface ActivityEvent {
  id: string;
  timestamp: string; // ISO 8601 timestamp
  severity: ActivitySeverity;
  source: string; // e.g. "node-01", "scheduler", "config"
  message: string;
  detail?: string; // longer context shown in the expanded event view
  workloadId?: string;
}

export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

export interface LogEntry {
  id: string;
  timestamp: string; // ISO 8601 timestamp
  level: LogLevel;
  component: string;
  message: string;
  eventId?: string; // activity event these lines were recorded for
}

/* ---------- Network (illustrative only) ---------- */

export interface NetworkInfo {
  hostname: string;
  managementAddress: string; // documentation range, never routable
  dataAddress: string;       // documentation range, never routable
  macAddress: string;        // locally administered prefix
  uplink: string;
  fabric: string;
  timeSource: string;
}

/* ---------- Storage pools ---------- */

export interface StoragePool {
  id: string;
  name: string;
  media: string;      // e.g. "NVMe mirror", "HDD RAIDZ2"
  filesystem: string; // e.g. "ZFS"
  capacityTB: number;
  usedTB: number;
  health: 'online' | 'degraded';
}

/* ---------- Network activity (simulated) ---------- */

export interface NetworkActivity {
  interfaceName: string;
  linkSpeed: string;
  receiveMbps: number;
  transmitMbps: number;
  receivedTodayGB: number;
  sentTodayGB: number;
  activeConnections: number;
  latencyMs: number;
}

/* ---------- Hosted applications and their backing services ---------- */

export type ApplicationState = 'running' | 'unhealthy' | 'stopped';
export type ServiceState = 'running' | 'unhealthy' | 'stopped';
export type ServiceKind = 'container' | 'vm';

/** One container or virtual machine that an application runs on. */
export interface ApplicationService {
  id: string;
  name: string; // e.g. "jellyfin-server"
  kind: ServiceKind;
  runtime: string; // e.g. "Docker", "KVM"
  image: string; // container image or virtual machine image
  role: string; // what this service does for the application
  state: ServiceState;
  cpuPercent: number;
  memoryMB: number;
  restarts: number;
}

/** A user-facing application, backed by one or more services. */
export interface HostApplication {
  id: string;
  name: string;
  purpose: string;
  category: string;
  state: ApplicationState;
  accessScheme: 'http' | 'tcp';
  address: string; // local host name
  port: number;
  path?: string; // optional path on the local address
  cpuPercent: number; // total across backing services
  memoryMB: number; // total across backing services
  startedAt?: string; // ISO 8601 timestamp; absent while stopped
  restarts: number; // restart actions recorded for the application
  lastRestartedAt?: string; // ISO 8601 timestamp
  services: ApplicationService[];
}

/* ---------- Local AI models and catalogue (simulated) ---------- */

export type ModelState = 'loaded' | 'idle';

export interface InstalledModel {
  id: string;          // catalogue slug, e.g. "llama3.1:8b-instruct"
  name: string;
  publisher: string;
  task: string;        // e.g. "Chat", "Code", "Embeddings"
  runtime: string;     // e.g. "Ollama"
  parameters: string;  // e.g. "8B"
  quantization: string; // e.g. "Q4_K_M"
  sizeGB: number;      // disk space used
  vramGB: number;      // accelerator memory used when loaded
  state: ModelState;
  acceleratorId?: string;
  installedAt: string;      // ISO 8601 timestamp
  loadedAt?: string;        // ISO 8601 timestamp, present while loaded
  lastLoadedAt?: string;    // ISO 8601 timestamp of the most recent load
  lastUsedAt: string;       // ISO 8601 timestamp
}

export interface ModelCatalogueEntry {
  id: string;
  name: string;
  publisher: string;
  task: string;
  runtime: string;
  parameters: string;
  quantization: string;
  sizeGB: number;
  vramGB: number;
  description: string;
  licence: string;
}

export interface AiActivity {
  requestsPerMinute: number;
  tokensPerSecond: number;
  tokensToday: number;
  queueDepth: number;
}

/* ---------- Demonstration settings ---------- */

export interface DemoSettings {
  simulatedLatencyMs: number;
  autoRefreshSeconds: number;
  theme: 'light' | 'dark';
  dataRetentionHours: number;
}

/* ---------- Root container ---------- */

export interface MockData {
  node: Node;
  devices: NodeDevices;
  utilisationHistory: UtilisationSample[];
  workloads: Workload[];
  activity: ActivityEvent[];
  logs: LogEntry[];
  settings: DemoSettings;
  network: NetworkInfo;
  storage: StoragePool[];
  networkActivity: NetworkActivity;
  applications: HostApplication[];
  aiActivity: AiActivity;
  models: InstalledModel[];
  modelCatalogue: ModelCatalogueEntry[];
}
