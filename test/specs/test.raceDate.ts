import { describe, expect, it } from 'vitest';
import { compareRaces, todayRaceDate } from '../../src/lib/raceDate';
import type { Race } from '../../src/models/race';

const race = (raceDate: string | null, createdAt: string): Race => ({
  id: createdAt,
  name: 'r',
  raceType: 'sprint',
  createdAt: new Date(createdAt),
  raceDate,
  timeCard: { riderMinute: '', tests: [] },
});

describe('Race date helpers', () => {
  describe('todayRaceDate', () => {
    it('formats the local date as YYYY-MM-DD with zero padding', () => {
      expect(todayRaceDate(new Date(2026, 0, 5, 12))).toBe('2026-01-05');
    });

    it('uses the local date, not the UTC date, late in the evening', () => {
      // 23:30 local is already the next day in UTC for zones behind UTC
      expect(todayRaceDate(new Date(2026, 11, 4, 23, 30))).toBe('2026-12-04');
    });
  });

  describe('compareRaces', () => {
    it('sorts newest race date first, undated last', () => {
      const a = race('2026-01-01', '2026-06-01T00:00:00Z');
      const b = race('2026-03-01', '2026-01-01T00:00:00Z');
      const c = race(null, '2026-09-01T00:00:00Z');
      expect([a, c, b].sort(compareRaces)).toEqual([b, a, c]);
    });

    it('breaks ties by createdAt, newest first', () => {
      const older = race('2026-03-01', '2026-01-01T00:00:00Z');
      const newer = race('2026-03-01', '2026-02-01T00:00:00Z');
      expect([older, newer].sort(compareRaces)).toEqual([newer, older]);
      const u1 = race(null, '2026-01-01T00:00:00Z');
      const u2 = race(null, '2026-02-01T00:00:00Z');
      expect([u1, u2].sort(compareRaces)).toEqual([u2, u1]);
    });
  });
});
