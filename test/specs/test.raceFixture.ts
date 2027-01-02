import { describe, expect, it } from 'vitest';
import { decodeRace, toCheckpoint } from './raceFixture';
import { CheckpointTypes } from '../../src/models/timekeeper';

const race = (card: object, checkTypes: unknown = 'SEK') => ({
  race: 'x',
  format: 'AMA',
  checkTypes,
  timeCards: [{ startMinute: 1, points: 0, epoints: 0, ...card }],
});

describe('Race fixture decoder', () => {
  it('decodes times, drops, missing times and scores', () => {
    const [card] = decodeRace(race({ t: 'x-3 7:08 -', s: '0 5/278 0' }), 'f').timeCards;
    expect(card!.checkTimes).to.deep.equal([
      { minute: -3, seconds: 0, drop: true },
      { minute: 7, seconds: 8, drop: false },
      { minute: null, seconds: null, drop: false },
    ]);
    expect(card!.checkScores).to.deep.equal([
      { points: 0, emergencyPoints: 0 },
      { points: 5, emergencyPoints: 278 },
      { points: 0, emergencyPoints: 0 },
    ]);
  });

  it('keeps a per-card checkTypes and the other card fields', () => {
    const [card] = decodeRace(
      race({
        t: '1 2 3',
        s: '0 0 0',
        checkTypes: 'SSK',
        disqualified: true,
        knownIssue: 'why',
        scoredChecks: 2,
      }),
      'f',
    ).timeCards;
    expect(card).to.include({ disqualified: true, knownIssue: 'why', scoredChecks: 2 });
    expect(card!.checkTypes).to.deep.equal(['S', 'S', 'K']);
  });

  it('rejects the old format, bad tokens, unknown types and a wrong check count', () => {
    expect(() => decodeRace(race({ t: '1 2 3', s: '0 0 0' }, ['S', 'E', 'K']), 'f')).to.throw(
      'old format',
    );
    expect(() => decodeRace(race({ checkTimes: [], checkScores: [] }), 'f')).to.throw('old format');
    expect(() => decodeRace(race({ t: '1:5 2 3', s: '0 0 0' }), 'f')).to.throw('bad time token');
    expect(() => decodeRace(race({ t: '1 2:00 3', s: '0 0/ 0' }), 'f')).to.throw('bad score token');
    expect(() => decodeRace(race({ t: '1 2 3', s: '0 0 0' }, 'SXK'), 'f')).to.throw(
      'unknown check type',
    );
    expect(() => decodeRace(race({ t: '1 2:00', s: '0 0' }), 'f')).to.throw('expected 3 checks');
  });

  it('rejects an Emergency without seconds, by race or per-card type, and an unknown format', () => {
    expect(() => decodeRace(race({ t: '1 2 3', s: '0 0 0' }), 'f')).to.throw('needs seconds');
    expect(() => decodeRace(race({ t: '1 2 x3', s: '0 0 0', checkTypes: 'SSE' }), 'f')).to.throw(
      'needs seconds',
    );
    expect(() =>
      decodeRace({ ...race({ t: '1 2:00 3', s: '0 0 0' }), format: 'ama' }, 'f'),
    ).to.throw('unknown format');
  });

  it('decodes Emergency times: seconds kept, :00 is 0, a dropped or missing E', () => {
    const [card] = decodeRace(race({ t: '4:00 x5:30 -', s: '0 0/12 0' }, 'EEE'), 'f').timeCards;
    expect(card!.checkTimes).to.deep.equal([
      { minute: 4, seconds: 0, drop: false },
      { minute: 5, seconds: 30, drop: true },
      { minute: null, seconds: null, drop: false },
    ]);
    // The decoder does not range-check seconds: the Emergency model rejects 60+ (tested with the model).
    expect(
      decodeRace(race({ t: '94:84 1:00 1:00', s: '0 0 0' }, 'EEE'), 'f').timeCards[0]!
        .checkTimes[0],
    ).to.deep.equal({ minute: 94, seconds: 84, drop: false });
  });

  it('B is a start check, decoded as ST, in the race and per card; the two-letter ST is rejected', () => {
    const r = decodeRace(race({ t: '1 2 3:00 4', s: '0 0 0 0', checkTypes: 'BKEB' }, 'BSEK'), 'f');
    expect(r.checkTypes).to.deep.equal(['ST', 'S', 'E', 'K']);
    expect(r.timeCards[0]!.checkTypes).to.deep.equal(['ST', 'K', 'E', 'ST']);
    expect(() => decodeRace(race({ t: '1 2 3 4', s: '0 0 0 0' }, 'STSEK'), 'f')).to.throw(
      'unknown check type T',
    );
    expect(() => decodeRace(race({ t: '1 2 3 4', s: '0 0 0 0' }, 'BSEX'), 'f')).to.throw(
      'unknown check type X',
    );
  });

  it.each([
    ['', false],
    ['x', true],
  ])('builds each letter into its check, with its minute and seconds, prefix "%s"', (x, drop) => {
    const { checkTypes, timeCards } = decodeRace(
      race({ t: `${x}12 ${x}10 ${x}10:08 ${x}-3 ${x}9`, s: '0 0 0/22 0 0' }, 'BSEKF'),
      'f',
    );
    const checks = checkTypes.map((type, i) => toCheckpoint(type, timeCards[0]!.checkTimes[i]!));
    expect(checks.map((c) => [c.type, c.minute, c.seconds, c.drop])).to.deep.equal([
      [CheckpointTypes.Start, 12, 0, drop],
      [CheckpointTypes.Secret, 10, 0, drop],
      [CheckpointTypes.Emergency, 10, 8, drop],
      [CheckpointTypes.Known, -3, 0, drop],
      [CheckpointTypes.Finish, 9, 0, drop],
    ]);
  });

  it('builds a missing time as NaN, never 0', () => {
    const { checkTypes, timeCards } = decodeRace(
      race({ t: '- - - - -', s: '0 0 0 0 0' }, 'BSEKF'),
      'f',
    );
    const checks = checkTypes.map((type, i) => toCheckpoint(type, timeCards[0]!.checkTimes[i]!));
    for (const check of checks) {
      expect(check.minute).to.be.NaN;
    }
    expect(checks[2]!.seconds).to.be.NaN;
  });
});
