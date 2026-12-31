// Scanned time card photo storage. All paths are relative to PHOTO_DIRECTORY
// and go through @capacitor/filesystem so they work on iOS and Android.
import { Filesystem, Directory } from '@capacitor/filesystem';
import { Capacitor } from '@capacitor/core';

export const PHOTO_DIRECTORY = Directory.Data;

export const scanFolder = (raceId: string) => `${raceId}/scans`;

/** Converts the plugin's absolute native path into a stored, directory-relative path. */
export function toImagePath(raceId: string, nativePath: string): string {
  const name = nativePath.split('/').filter(Boolean).pop() ?? '';
  return `${scanFolder(raceId)}/${name}`;
}

export async function imageUrl(imagePath: string): Promise<string> {
  const { uri } = await Filesystem.getUri({ path: imagePath, directory: PHOTO_DIRECTORY });
  return Capacitor.convertFileSrc(uri);
}

export async function deleteImage(imagePath: string | undefined): Promise<void> {
  if (!imagePath || !Capacitor.isNativePlatform()) {
    return;
  }
  try {
    await Filesystem.deleteFile({ path: imagePath, directory: PHOTO_DIRECTORY });
  } catch (e) {
    console.warn('deleteImage failed', e);
  }
}

/** A `file://` URI or a plain path as a plain path. iOS spells its folders both `/var/...` and `/private/var/...`. */
function plainPath(pathOrUri: string): string {
  const path = pathOrUri.startsWith('file://')
    ? decodeURIComponent(pathOrUri.slice('file://'.length))
    : pathOrUri;
  return path.replace(/^\/private\/var\//, '/var/');
}

/**
 * Deletes the full-size photo the camera library handed over, once it has been cropped. A photo picked from the
 * library can be the user's original, on both platforms, so this deletes only a file sitting directly in the folder
 * where the camera library puts its own copies. Takes a plain path (Android) or a `file://` URI (iOS). Never throws:
 * a photo left behind must not fail the crop.
 */
export async function deleteTempPhoto(pathOrUri: string): Promise<void> {
  if (!Capacitor.isNativePlatform()) {
    return;
  }
  try {
    const directory = Capacitor.getPlatform() === 'ios' ? Directory.Temporary : Directory.Cache;
    const path = plainPath(pathOrUri);
    const name = path.slice(path.lastIndexOf('/') + 1);
    if (!name || name === '.' || name === '..') {
      return;
    }
    const { uri } = await Filesystem.getUri({ path: name, directory });
    if (plainPath(uri) === path) {
      await Filesystem.deleteFile({ path: name, directory });
    }
  } catch (e) {
    console.warn('deleteTempPhoto failed', e);
  }
}

/** Deletes every scan photo for the race except `keep`. */
export async function pruneRaceImages(raceId: string, keep?: string): Promise<void> {
  if (!Capacitor.isNativePlatform()) {
    return;
  }
  try {
    const folder = scanFolder(raceId);
    const { files } = await Filesystem.readdir({ path: folder, directory: PHOTO_DIRECTORY });
    for (const f of files) {
      if (f.type === 'directory') {
        continue;
      }
      const path = `${folder}/${f.name}`;
      if (path !== keep) {
        await deleteImage(path);
      }
    }
  } catch {
    // folder doesn't exist: nothing to prune
  }
}

/** Removes the race's scan photos. Leaves the rest of <raceId>/ for other features. */
export async function deleteRaceImages(raceId: string): Promise<void> {
  if (!Capacitor.isNativePlatform()) {
    return;
  }
  try {
    await Filesystem.rmdir({
      path: scanFolder(raceId),
      directory: PHOTO_DIRECTORY,
      recursive: true,
    });
  } catch {
    // nothing stored
  }
}
