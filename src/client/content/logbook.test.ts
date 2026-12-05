import { describe, expect, it } from 'vitest';
import { formatLogDate, formatLogDateFull, groupLogByMonth, logbook, logYearMonth } from './logbook';

describe('logbook', () => {
  it('has unique ids and valid ISO dates', () => {
    expect(new Set(logbook.map((entry) => entry.id)).size).toBe(logbook.length);
    for (const entry of logbook) {
      expect(entry.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(Number.isNaN(Date.parse(entry.date))).toBe(false);
    }
  });

  it('is ordered newest first', () => {
    const dates = logbook.map((entry) => entry.date);
    expect([...dates].sort().reverse()).toEqual(dates);
  });

  it('keeps links to real https addresses', () => {
    for (const entry of logbook) {
      if (entry.href) expect(entry.href.startsWith('https://')).toBe(true);
    }
  });
});

describe('log dates', () => {
  it('formats without depending on the time zone', () => {
    expect(formatLogDate('2026-11-27')).toBe('27 Nov');
    expect(formatLogDate('2026-12-01')).toBe('1 Dec');
    expect(formatLogDateFull('2026-11-13')).toBe('13 Nov 2026');
    expect(logYearMonth('2026-11-08')).toBe('Nov 2026');
  });

  it('returns unreadable input unchanged', () => {
    expect(formatLogDate('soon')).toBe('soon');
    expect(formatLogDate('2026-13-01')).toBe('2026-13-01');
  });

  it('groups consecutive entries by month', () => {
    const groups = groupLogByMonth(logbook);
    expect(groups.map((group) => group.label)).toEqual(['Dec 2026', 'Nov 2026']);
    expect(groups.reduce((total, group) => total + group.entries.length, 0)).toBe(logbook.length);
  });
});
