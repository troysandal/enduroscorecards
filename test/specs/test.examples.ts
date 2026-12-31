import { beforeEach, describe, expect, it, vi } from 'vitest';
import { loadDB, startFresh, type LoadedDB } from '../../src/db/database';
import { exampleRaces } from '../../src/db/examples';
import { store } from '../../src/db/store';
import { ScoreKeeper } from '../../src/lib/scoring/timekeeper.scoring';
import { toSprint, type Race } from '../../src/models/race';

vi.mock('../../src/db/store', () => ({
  store: { exists: vi.fn(), load: vi.fn(), save: vi.fn(), setAside: vi.fn() },
}));

/** Loads a database that is expected to be fine. */
async function loadOk() {
  const loaded: LoadedDB = await loadDB();
  if (loaded.status !== 'ok') {
    throw new Error(`the database is ${loaded.status}`);
  }
  return loaded;
}

describe('Example races', () => {
  it('builds a sprint, an AMA and a BrandX race with unique ids', () => {
    const races = exampleRaces();

    expect(races.map((r) => [r.name, r.raceType, r.raceDate])).toEqual([
      ['Example Sprint', 'sprint', '2026-10-11'],
      ['Example AMA', 'time_keeper', '2025-05-15'],
      ['Example BrandX', 'time_keeper', '2024-08-16'],
    ]);
    expect(races.slice(1).map((r) => r.raceType === 'time_keeper' && r.timeCard.format)).toEqual([
      'AMA',
      'BrandX',
    ]);
    expect(new Set(races.map((r) => r.id)).size).toBe(3);
  });

  it('has scoreable cards', () => {
    for (const race of exampleRaces()) {
      if (race.raceType === 'sprint') {
        // Every exit is after its entry, including the one that crosses noon
        const tests = toSprint(race.timeCard).tests;
        expect(tests.every((t) => t.score > 0)).toBe(true);
        expect(toSprint(race.timeCard).score).toBeGreaterThan(0);
      } else {
        const { checkScores } = ScoreKeeper.scoreEnduro(race.timeCard);
        expect(
          checkScores.map((c) => c.invalid),
          race.name,
        ).not.toContain(true);
      }
    }
  });

  describe('loadDB', () => {
    beforeEach(() => {
      vi.resetAllMocks();
    });

    const load = async () => (await loadOk()).db.races as Race[];

    it('seeds and saves the examples on first launch', async () => {
      vi.mocked(store.load).mockResolvedValue(null);
      vi.mocked(store.exists).mockResolvedValue(false);

      const { db, firstLaunch } = await loadOk();
      const races = db.races as Race[];

      expect(firstLaunch).toBe(true);
      expect(db.hasTipped).toBe(false);
      expect(db.helpShown).toEqual({ time_keeper: false, sprint: false });
      expect(races).toHaveLength(3);
      expect(races[0]!.createdAt).toBeInstanceOf(Date);
      expect(store.save).toHaveBeenCalledOnce();
    });

    it('reports a first launch only when there is no saved database', async () => {
      vi.mocked(store.load).mockResolvedValue({ schemaVersion: 4, data: { races: [] } });
      expect((await loadOk()).firstLaunch).toBe(false);
    });

    it('loads whether someone has tipped', async () => {
      vi.mocked(store.load).mockResolvedValue({
        schemaVersion: 7,
        data: { races: [], hasTipped: true },
      });
      expect((await loadOk()).db.hasTipped).toBe(true);
    });

    it('does not seed when the user has no races left', async () => {
      vi.mocked(store.load).mockResolvedValue({ schemaVersion: 4, data: { races: [] } });

      expect(await load()).toEqual([]);
      expect(store.save).not.toHaveBeenCalled();
    });

    describe('a database it cannot use', () => {
      beforeEach(() => {
        vi.spyOn(console, 'error').mockImplementation(() => {});
        vi.mocked(store.exists).mockResolvedValue(true);
      });

      const race = {
        id: 'a',
        raceType: 'time_keeper',
        name: 'A',
        createdAt: '2026-01-01T00:00:00Z',
        raceDate: null,
      };

      it.each<[string, object | null]>([
        ['the store could not read', null],
        ['with no version', { data: { races: [] } }],
        ['with version 0', { schemaVersion: 0, data: { races: [] } }],
        ['with a fractional version', { schemaVersion: 1.5, data: { races: [] } }],
        ['with a huge negative version', { schemaVersion: -1e16, data: { races: [] } }],
        ['with no data', { schemaVersion: 7 }],
        ['with no races', { schemaVersion: 7, data: { hasTipped: true } }],
        ['with a race that has no time card', { schemaVersion: 7, data: { races: [race] } }],
        ['with an empty race', { schemaVersion: 7, data: { races: [null] } }],
      ])('is unreadable, and left alone: %s', async (_, saved) => {
        vi.mocked(store.load).mockResolvedValue(saved);

        expect(await loadDB()).toEqual({ status: 'unreadable' });
        expect(store.save).not.toHaveBeenCalled();
        expect(store.setAside).not.toHaveBeenCalled();
      });

      it('tells a newer version from a damaged one', async () => {
        vi.mocked(store.load).mockResolvedValue({ schemaVersion: 99, data: { races: [] } });

        expect(await loadDB()).toEqual({ status: 'newer' });
        expect(store.save).not.toHaveBeenCalled();
      });

      it('is unreadable when the store throws', async () => {
        vi.mocked(store.load).mockRejectedValue(new Error('x'));
        expect(await loadDB()).toEqual({ status: 'unreadable' });
      });
    });
  });

  describe('startFresh', () => {
    beforeEach(() => {
      vi.resetAllMocks();
    });

    it('sets the old database aside before saving an empty one', async () => {
      expect(await startFresh()).toEqual({
        races: [],
        hasTipped: false,
        helpShown: { time_keeper: false, sprint: false },
      });

      expect(store.save).toHaveBeenCalledExactlyOnceWith({
        schemaVersion: 9,
        data: { races: [], hasTipped: false, helpShown: { time_keeper: false, sprint: false } },
      });
      expect(vi.mocked(store.setAside).mock.invocationCallOrder[0]!).toBeLessThan(
        vi.mocked(store.save).mock.invocationCallOrder[0]!,
      );
    });

    it('saves nothing when the old database cannot be set aside', async () => {
      vi.mocked(store.setAside).mockRejectedValue(new Error('x'));

      await expect(startFresh()).rejects.toThrow('x');
      expect(store.save).not.toHaveBeenCalled();
    });

    it('still starts when the empty database cannot be saved: the old one is safe', async () => {
      vi.spyOn(console, 'warn').mockImplementation(() => {});
      vi.mocked(store.save).mockRejectedValue(new Error('disk full'));

      expect(await startFresh()).toEqual({
        races: [],
        hasTipped: false,
        helpShown: { time_keeper: false, sprint: false },
      });
    });
  });
});
