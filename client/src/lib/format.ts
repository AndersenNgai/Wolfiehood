const DASH = '—';

export function money(n: number | null | undefined): string {
  if (n === null || n === undefined) return DASH;
  return n.toLocaleString('en-US', { style: 'currency', currency: 'USD' });
}

export function percent(n: number | null | undefined): string {
  if (n === null || n === undefined) return DASH;
  return `${n > 0 ? '+' : ''}${n.toFixed(2)}%`;
}

export function whole(n: number | null | undefined): string {
  if (n === null || n === undefined) return DASH;
  return Math.round(n).toLocaleString('en-US');
}

export function compact(n: number | null | undefined): string {
  if (n === null || n === undefined) return DASH;
  return n.toLocaleString('en-US', { notation: 'compact', maximumFractionDigits: 2 });
}

export function changeColor(n: number | null | undefined): string {
  if (n === null || n === undefined || n === 0) return 'text-gray-600';
  return n > 0 ? 'text-gain' : 'text-loss';
}