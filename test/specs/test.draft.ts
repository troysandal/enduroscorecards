import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../src/lib/photos', () => ({
  PHOTO_DIRECTORY: 'DATA',
  pruneRaceImages: vi.fn(async () => {}),
  deleteRaceImages: vi.fn(async () => {}),
}));

import { clearDraft, saveDraft, takeDraft } from '../../src/db/draft';
import { unwrapDB } from '../../src/db/database';
import { deleteRaceImages, pruneRaceImages } from '../../src/lib/photos';
import type { Race, SprintRace, TimeKeeperRace } from '../../src/models/race';
import { createViewModel } from '../../src/viewModels/viewModels.svelte';

const KEY = 'enduro_time_card.draft';

const timeKeeper = (): TimeKeeperRace => ({
  id: 'tk',
  name: 'Cowbell',
  raceType: 'time_keeper',
  createdAt: new Date('2026-11-06T17:12:57.128Z'),
  raceDate: '2026-11-06',
  timeCard: {
    riderMinute: '1B',
    format: 'AMA',
    checkpoints: [{ type: 'secret', minute: NaN, seconds: 30, drop: false }],
  } as any,
});
const sprint = (): SprintRace => ({
  id: 'sp',
  name: 'JackHammer',
  raceType: 'sprint',
  createdAt: new Date('2026-11-06T17:12:57.128Z'),
  raceDate: null,
  timeCard: {
    riderMinute: '',
    tests: [
      {
        enter: { hour: 9, minute: NaN, second: NaN },
        exit: { hour: NaN, minute: NaN, second: NaN },
      },
    ],
  },
});
/** The races as the next launch reads them from the database. */
const reloaded = (...races: Race[]): Race[] =>
  (unwrapDB(JSON.parse(JSON.stringify({ schemaVersion: 9, data: { races } }))) as any).data.races;

describe('draft', () => {
  let warn: ReturnType<typeof vi.spyOn>;
  beforeEach(() => {
    warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.clearAllMocks();
    localStorage.clear();
  });

  it.each([
    ['time keeper', timeKeeper],
    ['sprint', sprint],
  ])('brings back a %s with its blanks and dates', async (_, make) => {
    const edited = { ...make(), name: 'Edited' } as Race;
    await saveDraft(edited, make());

    const draft = await takeDraft(reloaded(make()));
    expect(draft).toEqual(edited);
    expect(draft!.createdAt).toBeInstanceOf(Date);
    expect(warn).not.toHaveBeenCalled();
  });

  it('is gone once it is taken, so a draft that breaks the app does so only once', async () => {
    await saveDraft({ ...timeKeeper(), name: 'Edited' }, timeKeeper());
    expect(await takeDraft(reloaded(timeKeeper()))).not.toBeNull();
    expect(await takeDraft(reloaded(timeKeeper()))).toBeNull();
  });

  it('is null without one, and after it is cleared', async () => {
    expect(await takeDraft([timeKeeper()])).toBeNull();
    await saveDraft({ ...timeKeeper(), name: 'Edited' }, timeKeeper());
    await clearDraft();
    expect(await takeDraft(reloaded(timeKeeper()))).toBeNull();
  });

  it('is dropped when the card was saved after it, with the photo only it had', async () => {
    await saveDraft({ ...timeKeeper(), name: 'Old edit' }, timeKeeper());
    const newer = { ...timeKeeper(), name: 'Saved later', imagePath: 'tk/scans/a.jpg' };

    expect(await takeDraft(reloaded(newer))).toBeNull();
    expect(pruneRaceImages).toHaveBeenCalledExactlyOnceWith('tk', 'tk/scans/a.jpg');
    expect(localStorage.getItem(KEY)).toBeNull();
  });

  it('is dropped with its photos when the card is gone', async () => {
    await saveDraft({ ...timeKeeper(), name: 'Edited' }, timeKeeper());
    expect(await takeDraft(reloaded(sprint()))).toBeNull();
    expect(deleteRaceImages).toHaveBeenCalledExactlyOnceWith('tk');
  });

  it.each([
    ['cut off', '{"schemaVersion":9,"data":{"races":[{"id":"tk"'],
    [
      'from a newer version',
      JSON.stringify({ schemaVersion: 999, data: { races: [timeKeeper(), timeKeeper()] } }),
    ],
    ['without its races', JSON.stringify({ schemaVersion: 9, data: { races: [] } })],
    [
      'with a damaged race',
      JSON.stringify({ schemaVersion: 9, data: { races: [{ id: 'tk', raceType: 'sprint' }, {}] } }),
    ],
  ])('is dropped when it is %s', async (_, text) => {
    localStorage.setItem(KEY, text);
    expect(await takeDraft(reloaded(timeKeeper()))).toBeNull();
    expect(localStorage.getItem(KEY)).toBeNull();
    expect(warn).toHaveBeenCalled();
  });

  it('is migrated along with the database', async () => {
    // Version 4 kept the rider minute as a number
    const old = (riderMinute: number) => ({
      ...timeKeeper(),
      timeCard: { ...timeKeeper().timeCard, riderMinute },
    });
    localStorage.setItem(
      KEY,
      JSON.stringify({ schemaVersion: 4, data: { races: [old(7), old(1)] } }),
    );
    const races = (
      unwrapDB(JSON.parse(JSON.stringify({ schemaVersion: 4, data: { races: [old(1)] } }))) as any
    ).data.races;

    expect((await takeDraft(races))!.timeCard.riderMinute).toBe('7');
  });

  it('never throws when it cannot be written or deleted', async () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('full');
    });
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    await saveDraft(timeKeeper(), timeKeeper());
    await clearDraft();
    expect(warn).toHaveBeenCalledTimes(2);
  });
});

describe('a view model that starts from a draft', () => {
  it.each([
    ['time keeper', timeKeeper],
    ['sprint', sprint],
  ])('shows the edits of a %s as unsaved, and saves them', (_, make) => {
    const edited = make();
    edited.timeCard.riderMinute = '42';
    const viewModel = createViewModel(make(), edited);
    expect(viewModel.race.timeCard.riderMinute).toBe('42');
    expect(viewModel.isDirty).toBe(true);

    const onSave = vi.fn();
    viewModel.save(onSave);
    expect(onSave.mock.calls[0]![0].timeCard.riderMinute).toBe('42');
    expect(viewModel.isDirty).toBe(false);
  });

  it('notices a removed photo', () => {
    expect(
      createViewModel({ ...timeKeeper(), imagePath: 'tk/scans/a.jpg' }, timeKeeper()).isDirty,
    ).toBe(true);
  });

  it.each([
    [
      'time keeper',
      () => ({
        ...timeKeeper(),
        timeCard: { ...timeKeeper().timeCard, riderMinute: '1', checkpoints: [] },
      }),
    ],
    ['sprint', () => ({ ...sprint(), timeCard: { riderMinute: '1', tests: [] } })],
  ])('is clean again when the edit is undone, on a %s saved without rows', (_, make) => {
    const before = createViewModel(make());
    before.race.timeCard.riderMinute = '42';

    const viewModel = createViewModel(make(), before.race);
    expect(viewModel.isDirty).toBe(true);
    viewModel.race.timeCard.riderMinute = '1';
    expect(viewModel.isDirty).toBe(false);
  });

  it('is clean without a draft', () => {
    expect(createViewModel(timeKeeper()).isDirty).toBe(false);
  });
});

describe('phone store draft', () => {
  const filesystem = {
    readdir: vi.fn(),
    readFile: vi.fn(),
    writeFile: vi.fn(),
    deleteFile: vi.fn(),
  };
  const DRAFT = { path: 'draft.json', directory: 'DATA' };

  async function phoneStore(...files: string[]) {
    filesystem.readdir.mockResolvedValue({ files: files.map((name) => ({ name })) });
    vi.resetModules();
    vi.doMock('@capacitor/core', () => ({ Capacitor: { isNativePlatform: () => true } }));
    vi.doMock('@capacitor/filesystem', () => ({
      Filesystem: filesystem,
      Directory: { Data: 'DATA' },
      Encoding: { UTF8: 'utf8' },
    }));
    return (await import('../../src/db/store')).store;
  }

  afterEach(() => {
    vi.doUnmock('@capacitor/core');
    vi.doUnmock('@capacitor/filesystem');
    vi.resetAllMocks();
  });

  it('writes one file, beside the database', async () => {
    await (await phoneStore()).saveDraft('text');
    expect(filesystem.writeFile).toHaveBeenCalledExactlyOnceWith({
      ...DRAFT,
      data: 'text',
      encoding: 'utf8',
    });
  });

  it('reads and deletes it', async () => {
    const store = await phoneStore('races.json', 'draft.json');
    filesystem.readFile.mockResolvedValue({ data: 'text' });
    expect(await store.loadDraft()).toBe('text');
    await store.deleteDraft();
    expect(filesystem.deleteFile).toHaveBeenCalledExactlyOnceWith(DRAFT);
  });

  it('asks for nothing when there is none: the plugin rejects then', async () => {
    const store = await phoneStore('races.json');
    expect(await store.loadDraft()).toBeNull();
    await store.deleteDraft();
    expect(filesystem.readFile).not.toHaveBeenCalled();
    expect(filesystem.deleteFile).not.toHaveBeenCalled();
  });
});
