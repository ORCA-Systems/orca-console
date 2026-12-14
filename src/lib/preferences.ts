// Browser-local console preferences for the Orca Console prototype.
//
// Nothing in this module contacts a host. Values are stored in localStorage so
// harmless demonstration settings survive a reload. Every value read back from
// storage is validated and falls back to a default when it is missing or out of
// range, so a hand-edited or stale entry cannot break the page.

import { getSettings } from './mock/access';
import { ROUTES, type RoutePath } from './routes';
import type { AcceleratorType } from './mock/types';

export type Density = 'comfortable' | 'compact';
export type ClockFormat = '12-hour' | '24-hour';

export const DENSITIES: readonly Density[] = ['comfortable', 'compact'];
export const CLOCK_FORMATS: readonly ClockFormat[] = ['24-hour', '12-hour'];
export const ACCELERATOR_TYPES: readonly AcceleratorType[] = [
  'gpu',
  'tpu',
  'npu',
  'fpga',
];

export interface ConsolePreferences {
  consoleLabel: string;
  startupPath: RoutePath;
  display: {
    density: Density;
    clockFormat: ClockFormat;
    showTechnicalIdentifiers: boolean;
  };
  telemetry: {
    refreshSeconds: number;
    paused: boolean;
  };
  workloadDefaults: {
    cpuRequest: number;
    memoryRequestGB: number;
    acceleratorCount: number;
    acceleratorType: AcceleratorType;
  };
}

// Numeric fields are held as strings in the form so an empty or partial entry
// is never silently turned into 0.
export interface PreferencesDraft {
  consoleLabel: string;
  startupPath: RoutePath;
  density: Density;
  clockFormat: ClockFormat;
  showTechnicalIdentifiers: boolean;
  refreshSeconds: string;
  paused: boolean;
  cpuRequest: string;
  memoryRequestGB: string;
  acceleratorCount: string;
  acceleratorType: AcceleratorType;
}

export type DraftField =
  | 'consoleLabel'
  | 'refreshSeconds'
  | 'cpuRequest'
  | 'memoryRequestGB'
  | 'acceleratorCount';

export type DraftErrors = Partial<Record<DraftField, string>>;

export const PREFERENCES_STORAGE_KEY = 'orca-console.preferences.v1';

export const LIMITS = {
  consoleLabel: { min: 2, max: 40 },
  refreshSeconds: { min: 5, max: 300 },
  cpuRequest: { min: 1, max: 64 },
  memoryRequestGB: { min: 1, max: 256 },
  acceleratorCount: { min: 0, max: 4 },
} as const;

/* ---------- Defaults ---------- */

export function getDefaultPreferences(): ConsolePreferences {
  return {
    consoleLabel: 'Orca Console',
    startupPath: '#/overview',
    display: {
      density: 'comfortable',
      clockFormat: '24-hour',
      showTechnicalIdentifiers: true,
    },
    telemetry: {
      // Seed the interval from the mock dataset so the defaults agree with the
      // simulated configuration events in the activity feed.
      refreshSeconds: getSettings().autoRefreshSeconds,
      paused: false,
    },
    workloadDefaults: {
      cpuRequest: 4,
      memoryRequestGB: 16,
      acceleratorCount: 1,
      acceleratorType: 'gpu',
    },
  };
}

/* ---------- Draft conversion ---------- */

export function toDraft(preferences: ConsolePreferences): PreferencesDraft {
  return {
    consoleLabel: preferences.consoleLabel,
    startupPath: preferences.startupPath,
    density: preferences.display.density,
    clockFormat: preferences.display.clockFormat,
    showTechnicalIdentifiers: preferences.display.showTechnicalIdentifiers,
    refreshSeconds: String(preferences.telemetry.refreshSeconds),
    paused: preferences.telemetry.paused,
    cpuRequest: String(preferences.workloadDefaults.cpuRequest),
    memoryRequestGB: String(preferences.workloadDefaults.memoryRequestGB),
    acceleratorCount: String(preferences.workloadDefaults.acceleratorCount),
    acceleratorType: preferences.workloadDefaults.acceleratorType,
  };
}

/** Call only after validateDraft returns no errors. */
export function fromDraft(draft: PreferencesDraft): ConsolePreferences {
  return {
    consoleLabel: draft.consoleLabel.trim(),
    startupPath: draft.startupPath,
    display: {
      density: draft.density,
      clockFormat: draft.clockFormat,
      showTechnicalIdentifiers: draft.showTechnicalIdentifiers,
    },
    telemetry: {
      refreshSeconds: Number(draft.refreshSeconds),
      paused: draft.paused,
    },
    workloadDefaults: {
      cpuRequest: Number(draft.cpuRequest),
      memoryRequestGB: Number(draft.memoryRequestGB),
      acceleratorCount: Number(draft.acceleratorCount),
      acceleratorType: draft.acceleratorType,
    },
  };
}

/* ---------- Validation ---------- */

function parseWholeNumber(value: string): number | null {
  const trimmed = value.trim();
  if (!/^\d+$/.test(trimmed)) return null;
  const parsed = Number(trimmed);
  return Number.isSafeInteger(parsed) ? parsed : null;
}

export function validateDraft(draft: PreferencesDraft): DraftErrors {
  const errors: DraftErrors = {};

  const label = draft.consoleLabel.trim();
  if (label.length < LIMITS.consoleLabel.min || label.length > LIMITS.consoleLabel.max) {
    errors.consoleLabel = `Enter a label of ${LIMITS.consoleLabel.min} to ${LIMITS.consoleLabel.max} characters.`;
  }

  const refresh = parseWholeNumber(draft.refreshSeconds);
  if (
    refresh === null ||
    refresh < LIMITS.refreshSeconds.min ||
    refresh > LIMITS.refreshSeconds.max
  ) {
    errors.refreshSeconds = `Enter a whole number from ${LIMITS.refreshSeconds.min} to ${LIMITS.refreshSeconds.max} seconds.`;
  }

  const cpu = parseWholeNumber(draft.cpuRequest);
  if (cpu === null || cpu < LIMITS.cpuRequest.min || cpu > LIMITS.cpuRequest.max) {
    errors.cpuRequest = `Enter a whole number from ${LIMITS.cpuRequest.min} to ${LIMITS.cpuRequest.max} vCPU.`;
  }

  const memory = parseWholeNumber(draft.memoryRequestGB);
  if (
    memory === null ||
    memory < LIMITS.memoryRequestGB.min ||
    memory > LIMITS.memoryRequestGB.max
  ) {
    errors.memoryRequestGB = `Enter a whole number from ${LIMITS.memoryRequestGB.min} to ${LIMITS.memoryRequestGB.max} GB.`;
  }

  const accelerators = parseWholeNumber(draft.acceleratorCount);
  if (
    accelerators === null ||
    accelerators < LIMITS.acceleratorCount.min ||
    accelerators > LIMITS.acceleratorCount.max
  ) {
    errors.acceleratorCount = `Choose ${LIMITS.acceleratorCount.min} to ${LIMITS.acceleratorCount.max} accelerators.`;
  }

  return errors;
}

/* ---------- Storage ---------- */

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function asEnum<T extends string>(
  value: unknown,
  options: readonly T[]
): T | null {
  return typeof value === 'string' && (options as readonly string[]).includes(value)
    ? (value as T)
    : null;
}

function asIntegerInRange(
  value: unknown,
  min: number,
  max: number
): number | null {
  return typeof value === 'number' &&
    Number.isInteger(value) &&
    value >= min &&
    value <= max
    ? value
    : null;
}

function asBoolean(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

function asLabel(value: unknown, fallback: string): string {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.trim();
  return trimmed.length >= LIMITS.consoleLabel.min &&
    trimmed.length <= LIMITS.consoleLabel.max
    ? trimmed
    : fallback;
}

function asRoutePath(value: unknown): RoutePath | null {
  return ROUTES.find((route) => route.path === value)?.path ?? null;
}

function normalize(
  raw: Record<string, unknown>,
  defaults: ConsolePreferences
): ConsolePreferences {
  const display = asRecord(raw.display) ?? {};
  const telemetry = asRecord(raw.telemetry) ?? {};
  const workload = asRecord(raw.workloadDefaults) ?? {};

  return {
    consoleLabel: asLabel(raw.consoleLabel, defaults.consoleLabel),
    startupPath: asRoutePath(raw.startupPath) ?? defaults.startupPath,
    display: {
      density: asEnum(display.density, DENSITIES) ?? defaults.display.density,
      clockFormat:
        asEnum(display.clockFormat, CLOCK_FORMATS) ?? defaults.display.clockFormat,
      showTechnicalIdentifiers: asBoolean(
        display.showTechnicalIdentifiers,
        defaults.display.showTechnicalIdentifiers
      ),
    },
    telemetry: {
      refreshSeconds:
        asIntegerInRange(
          telemetry.refreshSeconds,
          LIMITS.refreshSeconds.min,
          LIMITS.refreshSeconds.max
        ) ?? defaults.telemetry.refreshSeconds,
      paused: asBoolean(telemetry.paused, defaults.telemetry.paused),
    },
    workloadDefaults: {
      cpuRequest:
        asIntegerInRange(
          workload.cpuRequest,
          LIMITS.cpuRequest.min,
          LIMITS.cpuRequest.max
        ) ?? defaults.workloadDefaults.cpuRequest,
      memoryRequestGB:
        asIntegerInRange(
          workload.memoryRequestGB,
          LIMITS.memoryRequestGB.min,
          LIMITS.memoryRequestGB.max
        ) ?? defaults.workloadDefaults.memoryRequestGB,
      acceleratorCount:
        asIntegerInRange(
          workload.acceleratorCount,
          LIMITS.acceleratorCount.min,
          LIMITS.acceleratorCount.max
        ) ?? defaults.workloadDefaults.acceleratorCount,
      acceleratorType:
        asEnum(workload.acceleratorType, ACCELERATOR_TYPES) ??
        defaults.workloadDefaults.acceleratorType,
    },
  };
}

export function loadPreferences(): ConsolePreferences {
  const defaults = getDefaultPreferences();
  try {
    const stored = window.localStorage.getItem(PREFERENCES_STORAGE_KEY);
    if (!stored) return defaults;
    const parsed: unknown = JSON.parse(stored);
    const raw = asRecord(parsed);
    return raw ? normalize(raw, defaults) : defaults;
  } catch {
    return defaults;
  }
}

/** Returns false when the browser refuses local storage. */
export function savePreferences(preferences: ConsolePreferences): boolean {
  try {
    window.localStorage.setItem(
      PREFERENCES_STORAGE_KEY,
      JSON.stringify(preferences)
    );
    return true;
  } catch {
    return false;
  }
}

export function clearPreferences(): boolean {
  try {
    window.localStorage.removeItem(PREFERENCES_STORAGE_KEY);
    return true;
  } catch {
    return false;
  }
}
