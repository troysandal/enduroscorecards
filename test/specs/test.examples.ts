import { beforeEach, describe, expect, it, vi } from 'vitest'
import { loadDB } from '../../src/db/database'
import { exampleRaces } from '../../src/db/examples'
import { store } from '../../src/db/store'
import { ScoreKeeper } from '../../src/lib/scoring/timekeeper.scoring'
import { toSprint, type Race } from '../../src/models/race'

vi.mock('../../src/db/store', () => ({ store: { exists: vi.fn(), load: vi.fn(), save: vi.fn() } }))

describe('Example races', () => {
  it('builds a sprint, an AMA and a BrandX race with unique ids', () => {
    const races = exampleRaces()

    expect(races.map((r) => [r.name, r.raceType, r.raceDate])).toEqual([
      ['Example Sprint', 'sprint', '2026-10-11'],
      ['Example AMA', 'time_keeper', '2025-05-15'],
      ['Example BrandX', 'time_keeper', '2024-08-16'],
    ])
    expect(races.slice(1).map((r) => r.raceType === 'time_keeper' && r.timeCard.format)).toEqual(['AMA', 'BrandX'])
    expect(new Set(races.map((r) => r.id)).size).toBe(3)
  })

  it('has scoreable cards', () => {
    for (const race of exampleRaces()) {
      if (race.raceType === 'sprint') {
        // Every exit is after its entry, including the one that crosses noon
        const tests = toSprint(race.timeCard).tests
        expect(tests.every((t) => t.score > 0)).toBe(true)
        expect(toSprint(race.timeCard).score).toBeGreaterThan(0)
      } else {
        const { checkScores } = ScoreKeeper.scoreEnduro(race.timeCard)
        expect(checkScores.map((c) => c.invalid), race.name).not.toContain(true)
      }
    }
  })

  describe('loadDB', () => {
    beforeEach(() => {
      vi.resetAllMocks()
    })

    const load = async () => (await loadDB()).db.races as Race[]

    it('seeds and saves the examples on first launch', async () => {
      vi.mocked(store.load).mockResolvedValue(null)
      vi.mocked(store.exists).mockResolvedValue(false)

      const { db, firstLaunch } = await loadDB()
      const races = db.races as Race[]

      expect(firstLaunch).toBe(true)
      expect(db.hasTipped).toBe(false)
      expect(races).toHaveLength(3)
      expect(races[0]!.createdAt).toBeInstanceOf(Date)
      expect(store.save).toHaveBeenCalledOnce()
    })

    it('reports a first launch only when there is no saved database', async () => {
      vi.mocked(store.load).mockResolvedValue({ schemaVersion: 4, data: { races: [] } })
      expect((await loadDB()).firstLaunch).toBe(false)

      vi.mocked(store.load).mockResolvedValue(null)
      vi.mocked(store.exists).mockResolvedValue(true)
      expect((await loadDB()).firstLaunch).toBe(false)
    })

    it('reports a database it could not read', async () => {
      vi.mocked(store.load).mockResolvedValue({ schemaVersion: 7, data: { races: [], hasTipped: true } })
      expect(await loadDB()).toMatchObject({ unreadable: false, db: { hasTipped: true } })

      vi.mocked(store.load).mockResolvedValue(null)
      vi.mocked(store.exists).mockResolvedValue(true)
      expect(await loadDB()).toMatchObject({ unreadable: true, db: { races: [], hasTipped: false } })

      vi.mocked(store.exists).mockResolvedValue(false)
      expect((await loadDB()).unreadable).toBe(false)
    })

    it('does not seed when the user has no races left', async () => {
      vi.mocked(store.load).mockResolvedValue({ schemaVersion: 4, data: { races: [] } })

      expect(await load()).toEqual([])
      expect(store.save).not.toHaveBeenCalled()
    })

    it('does not overwrite a database it cannot read', async () => {
      vi.mocked(store.load).mockResolvedValue(null)
      vi.mocked(store.exists).mockResolvedValue(true)

      expect(await load()).toEqual([])
      expect(store.save).not.toHaveBeenCalled()
    })
  })
})
