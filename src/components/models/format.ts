// Presentation helpers shared by the Models page and model detail drawer.

import type { ModelState } from '../../lib/mock/types';
import { formatUtcDateTime } from '../../utils/time';

export type ModelStateTone = 'ok' | 'muted';

export function modelStateLabel(state: ModelState): string {
  return state === 'loaded' ? 'Loaded' : 'Idle';
}

export function modelStateTone(state: ModelState): ModelStateTone {
  return state === 'loaded' ? 'ok' : 'muted';
}

export function formatModelSize(gb: number): string {
  if (gb >= 1) return `${gb.toFixed(1)} GB`;
  return `${Math.round(gb * 1000)} MB`;
}

const shortFormat = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'UTC',
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

/** e.g. "21 Nov, 11:58" */
export function formatModelTime(timestamp: string): string {
  return shortFormat.format(new Date(timestamp));
}

/** e.g. "21 Nov 2026, 11:58 UTC" */
export function formatModelTimestamp(timestamp: string): string {
  return formatUtcDateTime(timestamp);
}
