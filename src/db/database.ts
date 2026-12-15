import type { Race, SprintEnduroData, TimeKeeperEnduro } from '../models/race';
import { CheckpointTypes } from '../models/timekeeper';
import { store } from './store';
import { attachExamplePhotos, exampleRaces } from './examples';

function reviveSprintEnduroData(sprint: SprintEnduroData) {
  sprint.riderMinute ??= ''; // also covers hand-edited or imported files, like the time keeper revive
  sprint.tests.forEach((test) => {
    if (test.enter.hour === null) test.enter.hour = NaN;
    if (test.enter.minute === null) test.enter.minute = NaN;
    if (test.enter.second === null) test.enter.second = NaN;
    if (test.exit.hour === null) test.exit.hour = NaN;
    if (test.exit.minute === null) test.exit.minute = NaN;
    if (test.exit.second === null) test.exit.second = NaN;
  });
}

function reviveTimeKeeperEnduroData(timekeeper: TimeKeeperEnduro) {
  timekeeper.riderMinute ??= '';
  timekeeper.checkpoints.forEach((checkpoint) => {
    if (checkpoint.minute === null) checkpoint.minute = NaN;
    if (checkpoint.seconds === null) checkpoint.seconds = NaN;
  });
}

const CURRENT_SCHEMA_VERSION = 6;
type Migration = (data: any) => Object;

const migrations: Record<number, Migration> = {
  // Migrate v1 -> v2
  1: (db: any) => {
    const races = db.races;
    // 2026-10-06 - timekeeper.ts:CheckpointTypes number -> string
    if (races && Array.isArray(races)) {
      const CHECKPOINT_REMAP = [
        CheckpointTypes.Start,
        CheckpointTypes.Known,
        CheckpointTypes.Secret,
        CheckpointTypes.Emergency
      ]
      races.forEach((race: any) => { 
        if (race.raceType === 'time_keeper' && race.timeCard && Array.isArray(race.timeCard.checkpoints)) {
          race.timeCard.checkpoints.forEach((checkpoint: any) => {
            checkpoint.type = CHECKPOINT_REMAP[checkpoint.type];
          })
        }
      });
    }
    return db;
  },
  // Migrate v2 -> v3
  2: (db: any) => {
    // Moved database into data field to avoid root conflicts
    db.data = { races: db.races };
    delete db.races;
    return db;
  },
  // Migrate v3 -> v4
  3: (db: any) => {
    // Added raceDate; races that predate it have no known date
    const races = db.data?.races;
    if (Array.isArray(races)) {
      races.forEach((race: any) => {
        race.raceDate ??= null;
      });
    }
    return db;
  },
  // Migrate v4 -> v5
  4: (db: any) => {
    // riderMinute number -> string, to hold the row letter ("1B")
    const races = db.data?.races;
    if (Array.isArray(races)) {
      races.forEach((race: any) => {
        if (race.raceType === 'time_keeper' && race.timeCard) {
          const minute = race.timeCard.riderMinute;
          race.timeCard.riderMinute = Number.isFinite(minute) ? String(minute) : '';
        }
      });
    }
    return db;
  },
  // Migrate v5 -> v6
  5: (db: any) => {
    // Sprints gained a riderMinute, like time keepers
    const races = db.data?.races;
    if (Array.isArray(races)) {
      races.forEach((race: any) => {
        if (race.raceType === 'sprint' && race.timeCard) {
          race.timeCard.riderMinute = '';
        }
      });
    }
    return db;
  }
};

export function unwrapDB(db: any): Object {
  let v = db?.schemaVersion;
  if (typeof v !== "number") throw new Error("missing or invalid schemaVersion");
  if (v > CURRENT_SCHEMA_VERSION) throw new Error(`file is from a newer version (${v})`);

  while (v < CURRENT_SCHEMA_VERSION) {
    let migration = migrations[v++];
    if (migration) {
      db = migration(db);
    }
  }

  db.schemaVersion = CURRENT_SCHEMA_VERSION;

  // Revive races (Dates, NaN)
  const races = db?.data?.races;
  if (races && Array.isArray(races)) {
    races.forEach((race: any) => {
      race.createdAt = new Date(race.createdAt); 

      if (race.raceType === 'sprint') {
        reviveSprintEnduroData(race.timeCard);
      } else if (race.raceType === 'time_keeper') {
        reviveTimeKeeperEnduroData(race.timeCard);
      }
    });
  }
  return db;
}

function wrapDB(db: Object) {
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    data: db
  }
}

/** `races` as the text the database file would hold, so it can be pasted back in through `unwrapDB`. */
export function serializeForExport(races: Race[]): string {
  return JSON.stringify(wrapDB({races}));
}

export interface LoadedDB {
  db: { races: Race[] };
  /** True when nothing had been saved yet, so the example races were just added. */
  firstLaunch: boolean;
}

export async function loadDB(): Promise<LoadedDB> {
  const saved = await store.load();
  if (saved) {
    return { db: (unwrapDB(saved) as any).data ?? { races: [] }, firstLaunch: false };
  }
  // An unreadable database is not a first launch: don't write over it
  if (await store.exists()) {
    return { db: { races: [] }, firstLaunch: false };
  }
  return { db: await seedDB(), firstLaunch: true };
}

/** First launch: saves the example races and returns them as a later load would. */
async function seedDB(): Promise<LoadedDB['db']> {
  const races = exampleRaces();
  await attachExamplePhotos(races);
  try {
    await saveDB({races});
  } catch (e) {
    console.warn('could not save the example races', e);
  }
  return (unwrapDB(JSON.parse(JSON.stringify(wrapDB({races})))) as any).data;
}

export async function saveDB(db: Object): Promise<void> {
  await store.save(wrapDB(db));
}
