// Data invariant checks for the Orca Console mock dataset.
//
// These functions verify internal consistency of the mock data so it
// remains distinguishable from real telemetry and safe to display:
//   - utilisation values stay within 0-100 bounds
//   - all workloads reference the single mock node
//   - workload states agree with their timestamps
//   - resource requests never exceed limits
//   - activity events reference only known workloads
//
// They return an array of human-readable violation messages. An empty
// array means all invariants hold. Import and call these from a test file
// or a one-off validation script; no test runner is required to use them.

import type { MockData } from './types';
import { MOCK_DATA } from './data';

/* ---------- Individual checks ---------- */

function checkUtilisationBounds(data: MockData): string[] {
  const violations: string[] = [];
  data.utilisationHistory.forEach((sample) => {
    if (sample.cpuPercent < 0 || sample.cpuPercent > 100) {
      violations.push(
        `Utilisation sample ${sample.timestamp}: cpuPercent ${sample.cpuPercent} out of 0-100 range`
      );
    }
    if (sample.memoryPercent < 0 || sample.memoryPercent > 100) {
      violations.push(
        `Utilisation sample ${sample.timestamp}: memoryPercent ${sample.memoryPercent} out of 0-100 range`
      );
    }
    if (
      sample.acceleratorPercent < 0 ||
      sample.acceleratorPercent > 100
    ) {
      violations.push(
        `Utilisation sample ${sample.timestamp}: acceleratorPercent ${sample.acceleratorPercent} out of 0-100 range`
      );
    }
  });
  return violations;
}

function checkWorkloadNodeReference(data: MockData): string[] {
  const violations: string[] = [];
  data.workloads.forEach((w) => {
    if (w.nodeId !== data.node.id) {
      violations.push(
        `Workload ${w.id} references nodeId ${w.nodeId}, expected ${data.node.id}`
      );
    }
  });
  return violations;
}

function checkWorkloadStateConsistency(data: MockData): string[] {
  const violations: string[] = [];
  data.workloads.forEach((w) => {
    const hasStarted = !!w.startedAt;
    const hasCompleted = !!w.completedAt;

    if (w.state === 'pending' && (hasStarted || hasCompleted)) {
      violations.push(
        `Workload ${w.id} is pending but has startedAt=${w.startedAt} completedAt=${w.completedAt}`
      );
    }
    if (w.state === 'running' && (!hasStarted || hasCompleted)) {
      violations.push(
        `Workload ${w.id} is running but startedAt=${w.startedAt} completedAt=${w.completedAt}`
      );
    }
    if (
      (w.state === 'succeeded' || w.state === 'failed' || w.state === 'cancelled') &&
      (!hasStarted || !hasCompleted)
    ) {
      violations.push(
        `Workload ${w.id} is ${w.state} but missing startedAt or completedAt`
      );
    }
  });
  return violations;
}

function checkResourceRequests(data: MockData): string[] {
  const violations: string[] = [];
  data.workloads.forEach((w) => {
    if (w.resources.cpuRequest > w.resources.cpuLimit) {
      violations.push(
        `Workload ${w.id}: cpuRequest ${w.resources.cpuRequest} exceeds cpuLimit ${w.resources.cpuLimit}`
      );
    }
    if (w.resources.memoryRequestGB > w.resources.memoryLimitGB) {
      violations.push(
        `Workload ${w.id}: memoryRequestGB ${w.resources.memoryRequestGB} exceeds memoryLimitGB ${w.resources.memoryLimitGB}`
      );
    }
    if (w.resources.acceleratorRequest < 0) {
      violations.push(
        `Workload ${w.id}: acceleratorRequest ${w.resources.acceleratorRequest} is negative`
      );
    }
  });
  return violations;
}

function checkActivityReferences(data: MockData): string[] {
  const violations: string[] = [];
  const workloadIds = new Set(data.workloads.map((w) => w.id));
  data.activity.forEach((e) => {
    if (e.workloadId !== undefined && !workloadIds.has(e.workloadId)) {
      violations.push(
        `Activity event ${e.id} references unknown workload ${e.workloadId}`
      );
    }
  });
  return violations;
}

function checkLogReferences(data: MockData): string[] {
  const violations: string[] = [];
  const eventIds = new Set(data.activity.map((e) => e.id));
  data.logs.forEach((log) => {
    if (log.eventId !== undefined && !eventIds.has(log.eventId)) {
      violations.push(
        `Log entry ${log.id} references unknown activity event ${log.eventId}`
      );
    }
  });
  return violations;
}

function checkStorageBounds(data: MockData): string[] {
  const violations: string[] = [];
  data.storage.forEach((pool) => {
    if (pool.capacityTB <= 0) {
      violations.push(
        `Storage pool ${pool.id}: capacity ${pool.capacityTB} TB must be positive`
      );
    }
    if (pool.usedTB < 0 || pool.usedTB > pool.capacityTB) {
      violations.push(
        `Storage pool ${pool.id}: used ${pool.usedTB} TB outside 0-${pool.capacityTB} TB`
      );
    }
  });
  return violations;
}

function checkApplicationsAndAi(data: MockData): string[] {
  const violations: string[] = [];
  const serviceIds = new Set<string>();
  data.applications.forEach((app) => {
    if (app.cpuPercent < 0 || app.cpuPercent > 100) {
      violations.push(
        `Application ${app.id}: cpuPercent ${app.cpuPercent} outside 0-100`
      );
    }
    if (app.memoryMB < 0) {
      violations.push(
        `Application ${app.id}: memoryMB ${app.memoryMB} is negative`
      );
    }
    if (!Number.isInteger(app.port) || app.port < 1 || app.port > 65535) {
      violations.push(
        `Application ${app.id}: port ${app.port} is not a valid TCP port`
      );
    }
    if (app.restarts < 0) {
      violations.push(
        `Application ${app.id}: restarts ${app.restarts} is negative`
      );
    }
    if (app.services.length === 0) {
      violations.push(`Application ${app.id}: has no backing services`);
    }

    let cpuSum = 0;
    let memorySum = 0;
    app.services.forEach((service) => {
      if (serviceIds.has(service.id)) {
        violations.push(`Service ${service.id}: duplicate service id`);
      }
      serviceIds.add(service.id);
      cpuSum += service.cpuPercent;
      memorySum += service.memoryMB;
      if (service.cpuPercent < 0 || service.cpuPercent > 100) {
        violations.push(
          `Service ${service.id}: cpuPercent ${service.cpuPercent} outside 0-100`
        );
      }
      if (service.memoryMB < 0) {
        violations.push(
          `Service ${service.id}: memoryMB ${service.memoryMB} is negative`
        );
      }
      if (service.restarts < 0) {
        violations.push(
          `Service ${service.id}: restarts ${service.restarts} is negative`
        );
      }
    });

    if (Math.abs(cpuSum - app.cpuPercent) > 0.05) {
      violations.push(
        `Application ${app.id}: cpuPercent ${app.cpuPercent} does not match service total ${cpuSum.toFixed(1)}`
      );
    }
    if (memorySum !== app.memoryMB) {
      violations.push(
        `Application ${app.id}: memoryMB ${app.memoryMB} does not match service total ${memorySum}`
      );
    }

    if (app.state === 'running' && app.services.some((s) => s.state !== 'running')) {
      violations.push(
        `Application ${app.id} is running but has a service that is not running`
      );
    }
    if (app.state === 'stopped' && app.services.some((s) => s.state !== 'stopped')) {
      violations.push(
        `Application ${app.id} is stopped but has a service that is not stopped`
      );
    }
    if (
      app.state === 'unhealthy' &&
      !app.services.some((s) => s.state === 'unhealthy')
    ) {
      violations.push(
        `Application ${app.id} is unhealthy but none of its services is unhealthy`
      );
    }
    if (
      app.state === 'unhealthy' &&
      app.services.some((s) => s.state === 'stopped')
    ) {
      violations.push(
        `Application ${app.id} is unhealthy but has a stopped service`
      );
    }
    if (app.state === 'stopped' && app.startedAt !== undefined) {
      violations.push(
        `Application ${app.id} is stopped but has startedAt ${app.startedAt}`
      );
    }
    if (app.state !== 'stopped' && !app.startedAt) {
      violations.push(
        `Application ${app.id} is ${app.state} but is missing startedAt`
      );
    }
  });
  const acceleratorIds = new Set(data.devices.accelerators.map((a) => a.id));
  const catalogueIds = new Set(data.modelCatalogue.map((m) => m.id));
  data.models.forEach((model) => {
    if (model.vramGB < 0) {
      violations.push(`Model ${model.id}: vramGB ${model.vramGB} is negative`);
    }
    if (model.sizeGB <= 0) {
      violations.push(`Model ${model.id}: sizeGB ${model.sizeGB} must be positive`);
    }
    if (model.acceleratorId && !acceleratorIds.has(model.acceleratorId)) {
      violations.push(
        `Model ${model.id}: references unknown accelerator ${model.acceleratorId}`
      );
    }
    if (!catalogueIds.has(model.id)) {
      violations.push(
        `Model ${model.id}: installed model is missing from the catalogue`
      );
    }
    if (model.state === 'loaded' && !model.loadedAt) {
      violations.push(`Model ${model.id}: loaded model is missing loadedAt`);
    }
    if (model.state === 'idle' && model.loadedAt) {
      violations.push(`Model ${model.id}: idle model has loadedAt ${model.loadedAt}`);
    }
  });
  return violations;
}

function checkTimestamps(data: MockData): string[] {
  const violations: string[] = [];
  const checkTs = (label: string, ts: string | undefined) => {
    if (ts !== undefined && isNaN(new Date(ts).getTime())) {
      violations.push(`${label}: invalid ISO timestamp "${ts}"`);
    }
  };

  checkTs('Node bootedAt', data.node.bootedAt);
  data.applications.forEach((app) => {
    checkTs(`Application ${app.id}.startedAt`, app.startedAt);
    checkTs(`Application ${app.id}.lastRestartedAt`, app.lastRestartedAt);
  });
  data.models.forEach((model) => {
    checkTs(`Model ${model.id}.installedAt`, model.installedAt);
    checkTs(`Model ${model.id}.loadedAt`, model.loadedAt);
    checkTs(`Model ${model.id}.lastLoadedAt`, model.lastLoadedAt);
    checkTs(`Model ${model.id}.lastUsedAt`, model.lastUsedAt);
  });
  data.workloads.forEach((w) => {
    checkTs(`Workload ${w.id}.submittedAt`, w.submittedAt);
    checkTs(`Workload ${w.id}.startedAt`, w.startedAt);
    checkTs(`Workload ${w.id}.completedAt`, w.completedAt);
  });
  data.activity.forEach((e) => {
    checkTs(`Activity ${e.id}.timestamp`, e.timestamp);
  });
  data.logs.forEach((l) => {
    checkTs(`Log ${l.id}.timestamp`, l.timestamp);
  });
  data.utilisationHistory.forEach((s) => {
    checkTs(`Utilisation sample`, s.timestamp);
  });

  return violations;
}

/* ---------- Aggregate validator ---------- */

export function validateInvariants(data: MockData = MOCK_DATA): string[] {
  return [
    ...checkUtilisationBounds(data),
    ...checkWorkloadNodeReference(data),
    ...checkWorkloadStateConsistency(data),
    ...checkResourceRequests(data),
    ...checkActivityReferences(data),
    ...checkLogReferences(data),
    ...checkStorageBounds(data),
    ...checkApplicationsAndAi(data),
    ...checkTimestamps(data),
  ];
}

export function assertInvariants(data: MockData = MOCK_DATA): void {
  const violations = validateInvariants(data);
  if (violations.length > 0) {
    throw new Error(
      `Mock data invariant violations:\n  - ${violations.join('\n  - ')}`
    );
  }
}
