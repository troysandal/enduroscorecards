/**
 * Interface for storing and loading our application JSON database from
 * the filesystem or localStorage.  Knows nothing about the database schema,
 * just how to store and load it.
 */
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import { Capacitor } from '@capacitor/core';
import { copyToCache } from '../lib/share/cacheFile';

type ScoreCardDb = object;

export interface ScoreCardStore {
  /** False only when we know nothing has been saved. load() also returns null for an unreadable database. */
  exists(): Promise<boolean>;
  load(): Promise<ScoreCardDb | null>;
  save(db: ScoreCardDb): Promise<void>;
  /** Moves what is saved to another name, without reading it, so that a save can't replace it. */
  setAside(): Promise<void>;
  /** Native only: copies the file as it is, readable or not, to `path` in the cache directory. Returns its URI. */
  copyToCache(path: string): Promise<string>;
  /** The draft (see draft.ts) is text in a file of its own. Null when there is none. */
  loadDraft(): Promise<string | null>;
  saveDraft(text: string): Promise<void>;
  /** Does nothing when there is none. */
  deleteDraft(): Promise<void>;
}

/** Part of a file name, so no colons. */
const timestamp = () => new Date().toISOString().replace(/[:.]/g, '-');

class FileStore implements ScoreCardStore {
  private static readonly DRAFT = { path: 'draft.json', directory: Directory.Data };

  async exists(): Promise<boolean> {
    // List the folder rather than stat the file: a failed stat can't be told apart from a missing file
    try {
      const { files } = await Filesystem.readdir({ path: '', directory: Directory.Data });
      return files.some((file) => file.name === 'races.json');
    } catch (error) {
      console.error('Error listing the data folder:', error);
      return true;
    }
  }

  async load(): Promise<ScoreCardDb | null> {
    try {
      const result = await Filesystem.readFile({
        path: 'races.json',
        directory: Directory.Data,
        encoding: Encoding.UTF8,
      });
      return JSON.parse(result.data as string);
    } catch (error) {
      console.error('Error reading or parsing JSON file:', error);
    }
    return null;
  }

  async save(db: ScoreCardDb): Promise<void> {
    await Filesystem.writeFile({
      path: 'races.json',
      directory: Directory.Data,
      data: JSON.stringify(db),
      encoding: Encoding.UTF8,
    });
  }

  async setAside(): Promise<void> {
    await Filesystem.rename({
      from: 'races.json',
      to: `races.unreadable-${timestamp()}.json`,
      directory: Directory.Data,
      toDirectory: Directory.Data,
    });
  }

  copyToCache(path: string): Promise<string> {
    return copyToCache('races.json', Directory.Data, path);
  }

  async loadDraft(): Promise<string | null> {
    if (!(await this.hasDraft())) {
      return null;
    }
    const { data } = await Filesystem.readFile({ ...FileStore.DRAFT, encoding: Encoding.UTF8 });
    return data as string;
  }

  async saveDraft(text: string): Promise<void> {
    await Filesystem.writeFile({ ...FileStore.DRAFT, data: text, encoding: Encoding.UTF8 });
  }

  async deleteDraft(): Promise<void> {
    if (await this.hasDraft()) {
      await Filesystem.deleteFile(FileStore.DRAFT);
    }
  }

  private async hasDraft(): Promise<boolean> {
    const { files } = await Filesystem.readdir({ path: '', directory: Directory.Data });
    return files.some((file) => file.name === FileStore.DRAFT.path);
  }
}

class LocalStorageStore implements ScoreCardStore {
  static LOCAL_DB_KEY = 'enduro_time_card';
  static DRAFT_KEY = `${LocalStorageStore.LOCAL_DB_KEY}.draft`;

  async exists(): Promise<boolean> {
    try {
      return localStorage.getItem(LocalStorageStore.LOCAL_DB_KEY) !== null;
    } catch (e) {
      console.error('localStorage is unavailable:', e);
      return true;
    }
  }

  async load(): Promise<ScoreCardDb | null> {
    try {
      const savedData = localStorage.getItem(LocalStorageStore.LOCAL_DB_KEY);
      if (savedData) {
        return JSON.parse(savedData);
      }
    } catch (e) {
      console.error('Failed to parse localStorage data:', e);
    }
    return null;
  }

  async save(db: ScoreCardDb): Promise<void> {
    localStorage.setItem(LocalStorageStore.LOCAL_DB_KEY, JSON.stringify(db));
  }

  async setAside(): Promise<void> {
    const key = LocalStorageStore.LOCAL_DB_KEY;
    const savedData = localStorage.getItem(key);
    if (savedData === null) {
      return;
    }
    localStorage.setItem(`${key}.unreadable-${timestamp()}`, savedData);
    localStorage.removeItem(key);
  }

  async copyToCache(): Promise<string> {
    throw new Error('the web has no database file');
  }

  async loadDraft(): Promise<string | null> {
    return localStorage.getItem(LocalStorageStore.DRAFT_KEY);
  }

  async saveDraft(text: string): Promise<void> {
    localStorage.setItem(LocalStorageStore.DRAFT_KEY, text);
  }

  async deleteDraft(): Promise<void> {
    localStorage.removeItem(LocalStorageStore.DRAFT_KEY);
  }
}

export const store: ScoreCardStore = Capacitor.isNativePlatform()
  ? new FileStore()
  : new LocalStorageStore();
