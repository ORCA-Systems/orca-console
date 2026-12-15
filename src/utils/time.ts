// Shared UTC time formatters for the mock dataset.
// All dataset timestamps are UTC. Using one set of formatters keeps times
// identical on every page regardless of the browser time zone.

const dateFormat = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'UTC',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});

const timeFormat = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'UTC',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

const clockFormat = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'UTC',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
});

/** e.g. "15 Jan 2026" */
export function formatUtcDate(timestamp: string): string {
  return dateFormat.format(new Date(timestamp));
}

/** e.g. "11:50" */
export function formatUtcTime(timestamp: string): string {
  return timeFormat.format(new Date(timestamp));
}

/** e.g. "11:50:01" */
export function formatUtcClock(timestamp: string): string {
  return clockFormat.format(new Date(timestamp));
}

/** e.g. "21 Nov 2026, 11:50 UTC" */
export function formatUtcDateTime(timestamp: string): string {
  const date = new Date(timestamp);
  return `${dateFormat.format(date)}, ${timeFormat.format(date)} UTC`;
}
