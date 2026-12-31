// Files handed to another app (the share sheet, the mail composer) go through the cache directory:
// it is in Android's FileProvider paths, and the OS reclaims it. Native only.
import { Directory, Filesystem } from '@capacitor/filesystem';

export function toBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve((reader.result as string).split(',')[1]!);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

/** Writes `blob` to the cache directory at `path` (folders are made) and returns its URI. */
export async function writeCacheFile(blob: Blob, path: string): Promise<string> {
  const { uri } = await Filesystem.writeFile({
    path,
    directory: Directory.Cache,
    data: await toBase64(blob),
    recursive: true,
  });
  return uri;
}

/** Copies the file at `from` in `directory` to the cache directory at `to`, and returns its URI. */
export async function copyToCache(from: string, directory: Directory, to: string): Promise<string> {
  const { uri } = await Filesystem.copy({ from, directory, to, toDirectory: Directory.Cache });
  return uri;
}

/** Empties a folder of the cache directory, so files of an earlier send don't pile up, and makes sure it exists. */
export async function resetCacheFolder(path: string): Promise<void> {
  try {
    await Filesystem.rmdir({ path, directory: Directory.Cache, recursive: true });
  } catch {
    // nothing there
  }
  await Filesystem.mkdir({ path, directory: Directory.Cache, recursive: true });
}
