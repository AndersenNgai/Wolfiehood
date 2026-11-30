// Dates come from the server as ISO strings ("2026-11-27" or "2026-11-27T14:03:00Z").

/** Nov 27, 2026 */
export function shortDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  // a bare date ("2026-11-27") is read as UTC midnight, which can show the day before in New York,
  // so build it from its parts instead
  const d = /^\d{4}-\d{2}-\d{2}$/.test(iso) ? new Date(`${iso}T12:00:00`) : new Date(iso);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

/** Nov 27, 2026, 2:03 PM */
export function dateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' });
}

/** "5 minutes ago", "3 days ago" — used on comments */
export function timeAgo(iso: string, now: Date = new Date()): string {
  const secs = Math.floor((now.getTime() - new Date(iso).getTime()) / 1000);
  if (secs < 60) return 'just now';
  const steps: [number, string][] = [[60, 'minute'], [60, 'hour'], [24, 'day'], [30, 'month'], [12, 'year']];
  let value = secs / 60;
  let unit = 'minute';
  for (let i = 1; i < steps.length && value >= steps[i][0]; i++) {
    value /= steps[i][0];
    unit = steps[i][1];
  }
  const n = Math.floor(value);
  return `${n} ${unit}${n === 1 ? '' : 's'} ago`;
}