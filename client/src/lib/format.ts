const DASH = '—';

/** $1,234.56 */
export function money(n: number | null | undefined): string {
  if (n === null || n === undefined) return DASH;
  return n.toLocaleString('en-US', { style: 'currency', currency: 'USD' });
}

/** +1.23% / -4.50%  (n is already a percent, e.g. 1.23 means 1.23%) */
export function percent(n: number | null | undefined): string {
  if (n === null || n === undefined) return DASH;
  return `${n > 0 ? '+' : ''}${n.toFixed(2)}%`;
}

/** 1,234,567 */
export function whole(n: number | null | undefined): string {
  if (n === null || n === undefined) return DASH;
  return Math.round(n).toLocaleString('en-US');
}

/** 1.2K / 3.4M / 5.6B / 7.8T  (volume, market cap, revenue) */
export function compact(n: number | null | undefined): string {
  if (n === null || n === undefined) return DASH;
  return n.toLocaleString('en-US', { notation: 'compact', maximumFractionDigits: 2 });
}

/** Tailwind text color for a gain / loss */
export function changeColor(n: number | null | undefined): string {
  if (n === null || n === undefined || n === 0) return 'text-gray-600';
  return n > 0 ? 'text-gain' : 'text-loss';
}