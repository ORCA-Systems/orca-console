// Presentation helpers shared by the Applications page, its detail drawer and
// the application summary on Overview.

import type {
  ApplicationService,
  ApplicationState,
  HostApplication,
  ServiceState,
} from '../../lib/mock/types';
import { formatUtcDateTime } from '../../utils/time';

export type ApplicationTone = 'ok' | 'error' | 'neutral';

export function applicationTone(state: ApplicationState): ApplicationTone {
  switch (state) {
    case 'running':
      return 'ok';
    case 'unhealthy':
      return 'error';
    case 'stopped':
      return 'neutral';
  }
}

export function applicationStateLabel(state: ApplicationState): string {
  switch (state) {
    case 'running':
      return 'Running';
    case 'unhealthy':
      return 'Unhealthy';
    case 'stopped':
      return 'Stopped';
  }
}

export function serviceTone(state: ServiceState): ApplicationTone {
  return applicationTone(state);
}

export function serviceStateLabel(state: ServiceState): string {
  return applicationStateLabel(state);
}

/** e.g. "3 containers", "1 virtual machine" or "1 container · 1 virtual machine". */
export function serviceSummary(application: HostApplication): string {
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
  return parts.join(' · ') || 'No backing services';
}

/** e.g. "Docker" or "Docker · KVM". */
export function runtimeSummary(application: HostApplication): string {
  return Array.from(
    new Set(application.services.map((service) => service.runtime))
  ).join(' · ');
}

/** e.g. "Container · Docker" or "Virtual machine · KVM". */
export function serviceKindLabel(service: ApplicationService): string {
  return service.kind === 'vm'
    ? `Virtual machine · ${service.runtime}`
    : `Container · ${service.runtime}`;
}

export function formatCpu(percent: number): string {
  return `${percent.toFixed(1)}%`;
}

export function formatMemoryMB(mb: number): string {
  if (mb >= 1024) return `${(mb / 1024).toFixed(1)} GB`;
  return `${Math.round(mb)} MB`;
}

export function formatUptime(ms: number): string {
  const totalMinutes = Math.max(0, Math.floor(ms / 60000));
  const days = Math.floor(totalMinutes / 1440);
  const hours = Math.floor((totalMinutes % 1440) / 60);
  const minutes = totalMinutes % 60;
  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${minutes}m`;
}

/** e.g. "orca-node-01.local:8096" or "orca-node-01.local:8053/admin". */
export function formatAccess(application: HostApplication): string {
  return `${application.address}:${application.port}${application.path ?? ''}`;
}

/** Adds the scheme for web applications; TCP-only services stay bare. */
export function formatAccessUrl(application: HostApplication): string {
  return application.accessScheme === 'http'
    ? `http://${formatAccess(application)}`
    : formatAccess(application);
}

export function formatApplicationTimestamp(timestamp: string): string {
  return formatUtcDateTime(timestamp);
}

export function restartLabel(count: number): string {
  return count === 1 ? '1 restart' : `${count} restarts`;
}
