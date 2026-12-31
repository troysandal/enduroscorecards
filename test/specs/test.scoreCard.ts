import { describe, expect, it } from 'vitest';
import {
  checkEmergencyText,
  checkPointsText,
  formatLabel,
  isStruck,
  sprintTotals,
  timeKeeperTotals,
} from '../../src/lib/scoreCardText';
import { scoreCardFileName } from '../../src/lib/share/scoreCardFileName';
import { CheckpointTypes, ScoreFormat, type Checkpoint } from '../../src/models/timekeeper';
import type { Race } from '../../src/models/race';

const check = (drop: boolean): Checkpoint => ({
  type: CheckpointTypes.Secret,
  minute: 10,
  seconds: 0,
  drop,
});
const score = (invalid: boolean) => ({
  points: 2,
  emergencyPoints: 38,
  dropped: false,
  disqualified: false,
  invalid,
});

describe('score card text', () => {
  it('shows a scored check, nothing for an invalid one, and 0 for a dropped one', () => {
    expect(checkPointsText(check(false), score(false))).toBe(2);
    expect(checkEmergencyText(check(false), score(false))).toBe(38);
    expect(checkPointsText(check(false), score(true))).toBe('');
    expect(checkEmergencyText(check(false), undefined)).toBe('');
    expect(checkPointsText(check(true), score(true))).toBe(0);
    expect(checkEmergencyText(check(true), score(false))).toBe(0);
  });

  it('strikes points from the DQ row on, except dropped checks', () => {
    expect(isStruck(true, false)).toBe(true);
    expect(isStruck(true, true)).toBe(false);
    expect(isStruck(false, false)).toBe(false);
  });

  it('formats time keeper totals', () => {
    const card = {
      points: NaN,
      emergencyPoints: NaN,
      disqualified: true,
      dqIndex: 0,
      checkScores: [],
      scoredChecks: 0,
    };
    expect(timeKeeperTotals(card)).toEqual({
      points: '--',
      emergencyPoints: '---',
      checks: '0',
      disqualified: 'YES',
    });
    expect(
      timeKeeperTotals({ ...card, points: 0, emergencyPoints: 5, disqualified: false }).points,
    ).toBe('0');
  });

  it('formats sprint totals', () => {
    expect(sprintTotals({ hour: 1, minute: 0, second: NaN })).toEqual({
      hour: { value: '01', label: 'Hour' },
      minute: { value: '00', label: 'Minutes' },
      second: { value: '--', label: 'Seconds' },
    });
  });

  it('names the formats', () => {
    expect(formatLabel(ScoreFormat.AMA_National)).toBe('AMA National');
    expect(formatLabel(ScoreFormat.NETRA_BrandX)).toBe('Brand X');
  });
});

describe('score card file name', () => {
  const named = (name: string, raceDate: string | null) =>
    scoreCardFileName({ name, raceDate } as Race);

  it('joins the race name and date', () => {
    expect(named('Mill Creek: Round #2', '2026-12-14')).toBe('Mill-Creek-Round-2-2026-12-14.png');
  });

  it('keeps letters of any language and drops path characters', () => {
    expect(named('../Überlauf/', null)).toBe('Überlauf.png');
  });

  it('falls back when there is nothing to name it by', () => {
    expect(named('  ', null)).toBe('score-card.png');
    expect(named('', '2026-12-14')).toBe('2026-12-14.png');
  });

  it('limits the length', () => {
    expect(named('a'.repeat(200), null)).toHaveLength(64);
    expect(named('a'.repeat(59) + '𠀋𠀋', null)).toBe(`${'a'.repeat(59)}𠀋.png`);
  });
});
