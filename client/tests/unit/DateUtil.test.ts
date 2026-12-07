import { describe, expect, it } from 'vitest';
import { dateTime, shortDate, timeAgo } from '../../src/lib/DateUtil';

describe('date formatting', () => {
  it('formats date-only values without shifting the calendar day', () => {
    expect(shortDate('2026-01-02')).toBe('Jan 2, 2026');
  });

  it('handles absent dates and relative time boundaries', () => {
    expect(shortDate(null)).toBe('—');
    expect(dateTime(undefined)).toBe('—');
    const now = new Date('2026-01-01T00:02:00.000Z');
    expect(timeAgo('2026-01-01T00:01:30.000Z', now)).toBe('just now');
    expect(timeAgo('2026-01-01T00:00:00.000Z', now)).toBe('2 minutes ago');
  });
});
