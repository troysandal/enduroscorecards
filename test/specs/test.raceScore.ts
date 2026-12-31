import { describe, expect, it } from 'vitest';
import { scoreSummary } from '../../src/lib/raceScore';
import type { Race, SprintTestData } from '../../src/models/race';
import { CheckpointTypes, TimeKeeperEnduro, type Checkpoint } from '../../src/models/timekeeper';

const base = { id: 'r', name: 'Race', createdAt: new Date(), raceDate: null };

function check(type: CheckpointTypes, minute: number, seconds = 0, drop = false): Checkpoint {
  return { type, minute, seconds, drop };
}

function tk(checkpoints: Checkpoint[]): Race {
  const timeCard = new TimeKeeperEnduro(1);
  timeCard.checkpoints = checkpoints;
  return { ...base, raceType: 'time_keeper', timeCard };
}

function sprint(tests: SprintTestData[]): Race {
  return { ...base, raceType: 'sprint', timeCard: { riderMinute: '', tests } };
}

function sprintTest(
  enter: [number, number, number],
  exit: [number, number, number],
): SprintTestData {
  const time = ([hour, minute, second]: [number, number, number]) => ({ hour, minute, second });
  return { enter: time(enter), exit: time(exit) };
}

describe('scoreSummary (time keeper)', () => {
  it('shows points and emergency points', () => {
    const summary = scoreSummary(
      tk([check(CheckpointTypes.Known, 15), check(CheckpointTypes.Emergency, 25, 33)]),
    );
    expect(summary.text).toMatch(/^\d+\(\d+\)$/);
    expect(summary.empty).toBe(false);
    expect(summary.disqualified).toBe(false);
  });

  it('flags a disqualified card and keeps the numbers', () => {
    // Over an hour late is a DQ.
    const summary = scoreSummary(tk([check(CheckpointTypes.Known, 200)]));
    expect(summary.disqualified).toBe(true);
    expect(summary.label).toContain('Disqualified');
    expect(summary.text).toContain('--(---)');
  });

  it('is empty with no checks', () => {
    expect(scoreSummary(tk([]))).toMatchObject({
      text: '--(---)',
      empty: true,
      label: 'No score yet',
    });
  });

  it('single dropped check is valid 0 point race', () => {
    expect(scoreSummary(tk([check(CheckpointTypes.Known, 5, 0, true)]))).toMatchObject({
      text: '0(0)',
      empty: false,
      label: 'Score 0 points, 0 emergency points',
    });
  });

  it('is DQ with a blank check', () => {
    expect(scoreSummary(tk([check(CheckpointTypes.Secret, NaN, NaN)]))).toMatchObject({
      text: '--(---)',
      empty: false,
      disqualified: true,
    });
  });

  it('shows a perfect score as 0(0)', () => {
    const summary = scoreSummary(tk([check(CheckpointTypes.Secret, 1, 30)]));
    expect(summary).toMatchObject({ text: '0(0)', empty: false, disqualified: false });
  });
});

describe('scoreSummary (sprint)', () => {
  it('shows the total time, zero padded', () => {
    const summary = scoreSummary(
      sprint([sprintTest([9, 0, 0], [10, 0, 0]), sprintTest([11, 0, 0], [11, 24, 35])]),
    );
    expect(summary.text).toBe('01:24:35');
    expect(summary.label).toBe('Total time 1 hour 24 minutes 35 seconds');
  });

  it('handles totals of ten hours or more', () => {
    expect(scoreSummary(sprint([sprintTest([1, 0, 0], [12, 0, 1])])).text).toBe('11:00:01');
  });

  it('is empty with no tests or an incomplete test', () => {
    const incomplete = sprintTest([9, 0, 0], [NaN, NaN, NaN]);
    for (const tests of [[], [incomplete], [sprintTest([9, 0, 0], [9, 30, 0]), incomplete]]) {
      expect(scoreSummary(sprint(tests))).toMatchObject({ text: '--:--:--', empty: true });
    }
  });
});
