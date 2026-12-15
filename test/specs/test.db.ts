import { describe, expect, it } from 'vitest'
import { serializeForExport, unwrapDB } from '../../src/db/database'
import type { Race } from '../../src/models/race'

describe('Database', () => {
  it('throws error for missing schemaVersion', () => {
    const db = {
      races: []
    };
    expect(() => unwrapDB(db)).to.throw("missing or invalid schemaVersion");
  })

  it('revives race createdAt dates', () => {
    const db = {
      schemaVersion: 1,
      races: [
        {
          raceType: 'sprint',
          name: "Terra JackHammer",
          createdAt: "2026-11-06T17:12:57.128Z",
          timeCard: {
            tests: []
          }
        }
      ]
    };
    const revivedDb: any = unwrapDB(db);
    expect(revivedDb.data.races[0].createdAt).to.be.an.instanceOf(Date);
  })

  describe('NaN handling', () => {
    it('revives NaN values in SprintEnduroData', () => {
      const db = {
        schemaVersion: 1,
        races: [
          {
            raceType: 'sprint',
            name: "JackHammer",
            createdAt: "2026-11-06T17:12:57.128Z",
            timeCard: {
              tests: [
                {
                  enter: { hour: null, minute: null, second: null },
                  exit: { hour: null, minute: null, second: null }
                }
              ]
            }
          },
          {
            raceType: 'time_keeper',
            name: "Cowbell",
            createdAt: "2026-11-06T17:12:57.128Z",
            timeCard: {
              riderMinute: null,
              checkpoints: [
                { type: 0, minute: null, seconds: null, drop: false},
                { type: 1, minute: null, seconds: null, drop: false},
                { type: 2, minute: null, seconds: null, drop: false},
                { type: 3, minute: null, seconds: null, drop: false}
              ]
            }
          }
        ]
      };
      const unwrappedDb: any = unwrapDB(db);
      const test = unwrappedDb.data.races[0].timeCard.tests[0];
      expect(test.enter.hour).to.be.NaN;
      expect(test.exit.minute).to.be.NaN;
      expect(unwrappedDb.data.races[1].timeCard.riderMinute).to.equal('');
    })
  })

  it('exports a race as the database stores it, and loads it back', () => {
    const race: Race = {
      id: 'a', name: 'Cowbell', raceType: 'time_keeper',
      createdAt: new Date('2026-11-06T17:12:57.128Z'), raceDate: '2026-11-06',
      timeCard: { riderMinute: '1B', format: 'AMA', checkpoints: [{ type: 'secret', minute: NaN, seconds: NaN, drop: false }] } as any
    }
    const loaded = unwrapDB(JSON.parse(serializeForExport([race]))) as any
    expect(loaded.data.races).toEqual([race])
    expect(loaded.data.races[0].createdAt).to.be.an.instanceOf(Date)
    expect(loaded.data.races[0].timeCard.checkpoints[0].minute).to.be.NaN
  })

  describe('migrates old schema to new schema', () => {
    it('v1 -> v2', () => {
      const oldDb = {
        schemaVersion: 1,
        races: [
          {
            raceType: 'time_keeper',
            name: "Terra JackHammer",
            createdAt: "2026-11-06T17:12:57.128Z",
            timeCard: {
              riderMinute: 14,
              checkpoints: [
                { type: 0, minute: 0, second: 0, drop: false},
                { type: 1, minute: 0, second: 0, drop: false},
                { type: 2, minute: 0, second: 0, drop: false},
                { type: 3, minute: 0, second: 0, drop: false}
              ]
            }
          }
        ]
      };
      const expectedDb = {
        races: [
          {
            raceType: 'time_keeper',
            name: "Terra JackHammer",
            createdAt: new Date("2026-11-06T17:12:57.128Z"),
            raceDate: null,
            timeCard: {
              riderMinute: '14',
              checkpoints: [
                { type: 'start', minute: 0, second: 0, drop: false},
                { type: 'known', minute: 0, second: 0, drop: false},
                { type: 'secret', minute: 0, second: 0, drop: false},
                { type: 'emergency', minute: 0, second: 0, drop: false}
              ]
            }
          }
        ]
      }
      const unwrappedDb = unwrapDB(oldDb) as any;
      expect(unwrappedDb.data).to.deep.equal(expectedDb);
    })
    
    it('v2 -> v2', () => {
      const oldDb = {
        schemaVersion: 2,
        races: [
          {
            raceType: 'time_keeper',
            name: "Terra JackHammer",
            createdAt: "2026-11-06T17:12:57.128Z",
            timeCard: {
              riderMinute: 14,
              checkpoints: [
                { type: 'start', minute: 0, second: 0, drop: false},
                { type: 'known', minute: 0, second: 0, drop: false},
                { type: 'secret', minute: 0, second: 0, drop: false},
                { type: 'emergency', minute: 0, second: 0, drop: false}
              ]
            }
          }
        ]
      }

      const expectedDb = {
        races: [
          {
            raceType: 'time_keeper',
            name: "Terra JackHammer",
            createdAt: new Date("2026-11-06T17:12:57.128Z"),
            raceDate: null,
            timeCard: {
              riderMinute: '14',
              checkpoints: [
                { type: 'start', minute: 0, second: 0, drop: false},
                { type: 'known', minute: 0, second: 0, drop: false},
                { type: 'secret', minute: 0, second: 0, drop: false},
                { type: 'emergency', minute: 0, second: 0, drop: false}
              ]
            }
          }
        ]
      }

      const unwrappedDb = unwrapDB(oldDb) as any;
      expect(unwrappedDb.data).to.deep.equal(expectedDb);
    })

    it('v3 -> v4 gives races without a raceDate a null raceDate', () => {
      const oldDb = {
        schemaVersion: 3,
        data: {
          races: [
            { raceType: 'sprint', name: 'A', createdAt: '2026-11-06T17:12:57.128Z', timeCard: { tests: [] } },
            { raceType: 'time_keeper', name: 'B', createdAt: '2026-11-06T17:12:57.128Z', timeCard: { riderMinute: 1, checkpoints: [] } },
          ]
        }
      }
      const db = unwrapDB(oldDb) as any
      expect(db.schemaVersion).toBe(6)
      expect(db.data.races.map((r: any) => r.raceDate)).toEqual([null, null])
    })

    it('v4 keeps an existing raceDate', () => {
      const db = unwrapDB({
        schemaVersion: 4,
        data: { races: [{ raceType: 'sprint', name: 'A', createdAt: '2026-11-06T17:12:57.128Z', raceDate: '2026-05-02', timeCard: { tests: [] } }] }
      }) as any
      expect(db.data.races[0].raceDate).toBe('2026-05-02')
    })

    it('v4 -> v5 turns the rider minute into a string', () => {
      const race = (riderMinute: number | null) =>
        ({ raceType: 'time_keeper', name: 'A', createdAt: '2026-11-06T17:12:57.128Z', raceDate: null, timeCard: { riderMinute, checkpoints: [] } })
      const db = unwrapDB({ schemaVersion: 4, data: { races: [race(14), race(null)] } }) as any
      expect(db.data.races.map((r: any) => r.timeCard.riderMinute)).toEqual(['14', ''])
    })

    it('v5 keeps the rider row letter', () => {
      const db = unwrapDB({
        schemaVersion: 5,
        data: { races: [{ raceType: 'time_keeper', name: 'A', createdAt: '2026-11-06T17:12:57.128Z', raceDate: null, timeCard: { riderMinute: '1B', checkpoints: [] } }] }
      }) as any
      expect(db.data.races[0].timeCard.riderMinute).toBe('1B')
    })

    it('v5 -> v6 gives sprints a blank rider minute', () => {
      const sprint = { raceType: 'sprint', name: 'A', createdAt: '2026-11-06T17:12:57.128Z', raceDate: null, timeCard: { tests: [] } }
      const db = unwrapDB({ schemaVersion: 5, data: { races: [sprint, sprint] } }) as any
      expect(db.schemaVersion).toBe(6)
      expect(db.data.races.map((r: any) => r.timeCard.riderMinute)).toEqual(['', ''])
    })

    it('v6 keeps a sprint rider minute', () => {
      const db = unwrapDB({
        schemaVersion: 6,
        data: { races: [{ raceType: 'sprint', name: 'A', createdAt: '2026-11-06T17:12:57.128Z', raceDate: null, timeCard: { riderMinute: '32C', tests: [] } }] }
      }) as any
      expect(db.data.races[0].timeCard.riderMinute).toBe('32C')
    })
  })
})
