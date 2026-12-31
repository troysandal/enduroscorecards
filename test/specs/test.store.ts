import { afterEach, describe, expect, it, vi } from 'vitest';
import { store } from '../../src/db/store';

describe('web store exists()', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it('is false until something is saved', async () => {
    expect(await store.exists()).toBe(false);
    await store.save({});
    expect(await store.exists()).toBe(true);
  });

  it('is true when storage is blocked, so nothing is seeded over it', async () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('SecurityError');
    });
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});

    expect(await store.exists()).toBe(true);
    expect(error).toHaveBeenCalledWith('localStorage is unavailable:', expect.any(Error));
  });
});

describe('web store setAside()', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  const KEY = 'enduro_time_card';
  const kept = () =>
    Object.keys(localStorage).filter((key) => key.startsWith(`${KEY}.unreadable-`));

  it('keeps the saved text as it was, under another key', async () => {
    localStorage.setItem(KEY, '{"schemaVersion":7,"da');
    await store.setAside();

    expect(await store.exists()).toBe(false);
    expect(kept().map((key) => localStorage.getItem(key))).toEqual(['{"schemaVersion":7,"da']);
  });

  it('leaves the original when the copy fails', async () => {
    localStorage.setItem(KEY, 'x');
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError');
    });

    await expect(store.setAside()).rejects.toThrow();
    expect(localStorage.getItem(KEY)).toBe('x');
  });
});

describe('phone store setAside()', () => {
  it('renames the file within the data folder, without reading it', async () => {
    const filesystem = { rename: vi.fn(), readFile: vi.fn() };
    vi.resetModules();
    vi.doMock('@capacitor/core', () => ({ Capacitor: { isNativePlatform: () => true } }));
    vi.doMock('@capacitor/filesystem', () => ({
      Filesystem: filesystem,
      Directory: { Data: 'DATA' },
      Encoding: { UTF8: 'utf8' },
    }));
    try {
      const { store: phoneStore } = await import('../../src/db/store');
      await phoneStore.setAside();

      expect(filesystem.rename).toHaveBeenCalledExactlyOnceWith({
        from: 'races.json',
        to: expect.stringMatching(/^races\.unreadable-[\dTZ-]+\.json$/),
        directory: 'DATA',
        toDirectory: 'DATA',
      });
      expect(filesystem.readFile).not.toHaveBeenCalled();
    } finally {
      vi.doUnmock('@capacitor/core');
      vi.doUnmock('@capacitor/filesystem');
    }
  });
});
