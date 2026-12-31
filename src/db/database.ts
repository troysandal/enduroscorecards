import type { Race, RaceType, SprintEnduroData, TimeKeeperEnduro } from '../models/race';
import { CheckpointTypes } from '../models/timekeeper';
import { store } from './store';
import { attachExamplePhotos, exampleRaces } from './examples';
import { createQueue } from '../lib/queue';

/** What the database holds. Saving always writes all of it, so a new field here is a compile error until every save has it. */
export interface Database {
  races: Race[];
  /** True once a tip was paid or restored on this phone. Never goes back to false. */
  hasTipped: boolean;
  /** The card types whose help has opened by itself, which it does once, on the first new card. */
  helpShown: Record<RaceType, boolean>;
}

/** `helpShown` from what was saved: anything missing or damaged counts as not shown. */
export function readHelpShown(saved?: unknown): Database['helpShown'] {
  const shown = saved as Partial<Record<RaceType, unknown>> | null | undefined;
  return {
    time_keeper: shown?.time_keeper === true,
    sprint: shown?.sprint === true,
  };
}

function reviveSprintEnduroData(sprint: SprintEnduroData) {
  sprint.riderMinute ??= ''; // also covers hand-edited or imported files, like the time keeper revive
  sprint.tests.forEach((test) => {
    if (test.enter.hour === null) {
      test.enter.hour = NaN;
    }
    if (test.enter.minute === null) {
      test.enter.minute = NaN;
    }
    if (test.enter.second === null) {
      test.enter.second = NaN;
    }
    if (test.exit.hour === null) {
      test.exit.hour = NaN;
    }
    if (test.exit.minute === null) {
      test.exit.minute = NaN;
    }
    if (test.exit.second === null) {
      test.exit.second = NaN;
    }
  });
}

function reviveTimeKeeperEnduroData(timekeeper: TimeKeeperEnduro) {
  timekeeper.riderMinute ??= '';
  timekeeper.checkpoints.forEach((checkpoint) => {
    if (checkpoint.minute === null) {
      checkpoint.minute = NaN;
    }
    if (checkpoint.seconds === null) {
      checkpoint.seconds = NaN;
    }
  });
}

const CURRENT_SCHEMA_VERSION = 9;

/** Saved data from any version of the app, or damaged: its shape is unknown, so nothing about it is type-checked. */
// oxlint-disable-next-line typescript/no-explicit-any
type SavedData = any;
type Migration = (data: SavedData) => object;

const migrations: Record<number, Migration> = {
  // Migrate v1 -> v2
  1: (db: SavedData) => {
    const races = db.races;
    // 2026-10-06 - timekeeper.ts:CheckpointTypes number -> string
    if (races && Array.isArray(races)) {
      const CHECKPOINT_REMAP = [
        CheckpointTypes.Start,
        CheckpointTypes.Known,
        CheckpointTypes.Secret,
        CheckpointTypes.Emergency,
      ];
      races.forEach((race: SavedData) => {
        if (
          race.raceType === 'time_keeper' &&
          race.timeCard &&
          Array.isArray(race.timeCard.checkpoints)
        ) {
          race.timeCard.checkpoints.forEach((checkpoint: SavedData) => {
            checkpoint.type = CHECKPOINT_REMAP[checkpoint.type];
          });
        }
      });
    }
    return db;
  },
  // Migrate v2 -> v3
  2: (db: SavedData) => {
    // Moved database into data field to avoid root conflicts
    db.data = { races: db.races };
    delete db.races;
    return db;
  },
  // Migrate v3 -> v4
  3: (db: SavedData) => {
    // Added raceDate; races that predate it have no known date
    const races = db.data?.races;
    if (Array.isArray(races)) {
      races.forEach((race: SavedData) => {
        race.raceDate ??= null;
      });
    }
    return db;
  },
  // Migrate v4 -> v5
  4: (db: SavedData) => {
    // riderMinute number -> string, to hold the row letter ("1B")
    const races = db.data?.races;
    if (Array.isArray(races)) {
      races.forEach((race: SavedData) => {
        if (race.raceType === 'time_keeper' && race.timeCard) {
          const minute = race.timeCard.riderMinute;
          race.timeCard.riderMinute = Number.isFinite(minute) ? String(minute) : '';
        }
      });
    }
    return db;
  },
  // Migrate v5 -> v6
  5: (db: SavedData) => {
    // Sprints gained a riderMinute, like time keepers
    const races = db.data?.races;
    if (Array.isArray(races)) {
      races.forEach((race: SavedData) => {
        if (race.raceType === 'sprint' && race.timeCard) {
          race.timeCard.riderMinute = '';
        }
      });
    }
    return db;
  },
  // Migrate v6 -> v7
  6: (db: SavedData) => {
    // Added hasTipped, beside races
    if (db.data) {
      db.data.hasTipped ??= false;
    }
    return db;
  },
  // Migrate v7 -> v8
  7: (db: SavedData) => {
    // Added the Finish check type. Nothing to convert: a saved Known stays a Known. The version went up
    // because older apps can't score a Finish, so they must not load a card that may have one.
    return db;
  },
  // Migrate v8 -> v9
  8: (db: SavedData) => {
    // Added helpShown, beside races. False for everyone: people who update see the help once too.
    if (db.data) {
      db.data.helpShown ??= readHelpShown();
    }
    return db;
  },
};

/** The database was saved by a later version of the app. It is fine, but this version can't read it. */
export class NewerVersionError extends Error {}

export function unwrapDB(saved: unknown): object {
  let db: SavedData = saved;
  let v = db?.schemaVersion;
  if (!Number.isInteger(v) || v < 1) {
    throw new Error('missing or invalid schemaVersion');
  }
  if (v > CURRENT_SCHEMA_VERSION) {
    throw new NewerVersionError(`file is from a newer version (${v})`);
  }

  while (v < CURRENT_SCHEMA_VERSION) {
    let migration = migrations[v++];
    if (migration) {
      db = migration(db);
    }
  }

  db.schemaVersion = CURRENT_SCHEMA_VERSION;

  // A current-version export has neither of these (see serializeForExport), and no migration to add them
  if (db.data) {
    db.data.hasTipped = db.data.hasTipped === true;
    db.data.helpShown = readHelpShown(db.data.helpShown);
  }

  // Revive races (Dates, NaN)
  const races = db?.data?.races;
  if (races && Array.isArray(races)) {
    races.forEach((race: SavedData) => {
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

function wrapDB(db: Database) {
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    data: db,
  };
}

/**
 * `races` as the text the database file would hold, so it can be pasted back in through `unwrapDB`.
 * Only the races: whether someone has tipped is not ours to mail around, and the rest is no use to anyone.
 */
export function serializeForExport(races: Race[]): string {
  return JSON.stringify({ schemaVersion: CURRENT_SCHEMA_VERSION, data: { races } });
}

export type LoadedDB =
  /** `firstLaunch`: nothing had been saved yet, so the example races were just added. */
  | { status: 'ok'; db: Database; firstLaunch: boolean }
  /** A database exists but could not be read, or not all of it. Saving would replace it: see `startFresh`. */
  | { status: 'unreadable' }
  /** Saved by a later version of the app: nothing is wrong with it, so it must not be replaced. */
  | { status: 'newer' };

/** Why a database that exists can't be used. */
export type LoadProblem = Exclude<LoadedDB['status'], 'ok'>;

/** Never throws, and never writes over a database it could not read. */
export async function loadDB(): Promise<LoadedDB> {
  try {
    const saved = await store.load();
    if (saved) {
      const { data } = unwrapDB(saved) as { data?: Database };
      if (!Array.isArray(data?.races)) {
        throw new Error('the database has no races');
      }
      return { status: 'ok', db: data, firstLaunch: false };
    }
    // An unreadable database is not a first launch
    if (await store.exists()) {
      return { status: 'unreadable' };
    }
    return { status: 'ok', db: await seedDB(), firstLaunch: true };
  } catch (e) {
    console.error('could not load the database:', e);
    return { status: e instanceof NewerVersionError ? 'newer' : 'unreadable' };
  }
}

/**
 * Gives up on an unreadable database: keeps it under another name and returns an empty one.
 * Throws if it can't be kept, and then nothing has changed.
 */
export async function startFresh(): Promise<Database> {
  await store.setAside();
  const db: Database = { races: [], hasTipped: false, helpShown: readHelpShown() };
  try {
    // So that the next launch is not taken for a first one
    await saveDB(db);
  } catch (e) {
    console.warn('could not save the empty database', e);
  }
  return db;
}

/** First launch: saves the example races and returns them as a later load would. */
async function seedDB(): Promise<Database> {
  const races = exampleRaces();
  await attachExamplePhotos(races);
  const db: Database = { races, hasTipped: false, helpShown: readHelpShown() };
  try {
    await saveDB(db);
  } catch (e) {
    console.warn('could not save the example races', e);
  }
  return (unwrapDB(JSON.parse(JSON.stringify(wrapDB(db)))) as { data: Database }).data;
}

// One save at a time: a tip can be recorded while a card is being saved, and the later save must win.
const enqueueSave = createQueue();

export function saveDB(db: Database): Promise<void> {
  return enqueueSave(() => store.save(wrapDB(db)));
}
