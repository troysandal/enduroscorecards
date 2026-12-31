// scanCard.ts
import { TimeCardScanner, type ScanResult } from 'timecard-scanner';
import { CheckpointTypes, type Checkpoint } from '../models/timekeeper';
import type { SprintTestData, SprintTestTimeData } from '../models/race';
import { PHOTO_DIRECTORY, deleteTempPhoto, scanFolder, toImagePath } from './photos';
import { Camera, CameraErrorCode, MediaTypeSelection } from '@capacitor/camera';
import { config } from './env';
import { isLowMemoryAndroid } from '../platform';
import { Capacitor } from '@capacitor/core';

/******************** Photo Capture (No OCR) *********************/

/** Where a score card photo comes from: a new camera shot or an existing picture in the photo library. */
export type PhotoSource = 'camera' | 'library';

async function ensurePermissions() {
  let cam = await Camera.checkPermissions();
  if (cam.camera === 'prompt' || cam.camera === 'prompt-with-rationale') {
    cam = await Camera.requestPermissions({ permissions: ['camera'] });
  }
  // A prompt the user dismissed without answering leaves the state at 'prompt', so require a positive grant.
  if (cam.camera !== 'granted' && cam.camera !== 'limited') {
    throw new Error('Enable camera access in Settings');
  }
}

/** What the camera and scanner plugins reject with. Nothing guarantees it, so every field is optional. */
type PluginError = { code?: string; message?: string; data?: { image?: { path?: string } } };

/** True when the camera or the library picker rejected because the user backed out (not because something broke). */
function isCameraCancel(e: unknown): boolean {
  const error = e as PluginError | null | undefined;
  return (
    error?.code === CameraErrorCode.TakePhotoCancelled ||
    error?.code === CameraErrorCode.ChooseMediaCancelled ||
    // older iOS rejects with only "User cancelled photos app"
    /cancel/i.test(error?.message ?? '')
  );
}

/** True when the camera can't be used at all (access withdrawn, or no camera hardware). */
function isCameraUnavailable(e: unknown): boolean {
  const error = e as PluginError | null | undefined;
  return (
    error?.code === CameraErrorCode.CameraPermissionDenied ||
    error?.code === CameraErrorCode.NoCameraAvailable
  );
}

/**
 * For Android phones with little memory: the camera plugin loads the whole photo (49 MB on a Nokia C300) to make a
 * thumbnail we don't use, and holds on to it. Asking for a small size shrinks that copy (issue #49).
 *
 * In plugin 9.0.1 the photo file keeps its full size on Android, although the plugin's documentation says otherwise.
 * After a plugin update, check that again on such a phone. Never pass this on iOS, where it may shrink the photo.
 */
const SMALL_THUMBNAIL = { targetWidth: 512, targetHeight: 512 };

/**
 * Shoots a photo with the camera and returns where it is. Throws `UNAVAILABLE` / `CANCELLED` like `takeAndSavePhoto`.
 * The camera library's own editor stays off: on Android it shrinks the photo to its size on screen.
 */
async function captureFromCamera(): Promise<string | undefined> {
  try {
    await ensurePermissions();
  } catch {
    throw { code: 'UNAVAILABLE' };
  }
  try {
    const photo = await Camera.takePhoto({
      quality: 100,
      editable: 'no',
      correctOrientation: true,
      ...(isLowMemoryAndroid() ? SMALL_THUMBNAIL : {}),
    });
    return photo.uri;
  } catch (e) {
    if (isCameraCancel(e)) {
      throw { code: 'CANCELLED' };
    }
    if (isCameraUnavailable(e)) {
      throw { code: 'UNAVAILABLE' };
    }
    throw e;
  }
}

/** Picks one photo from the library. The system picker needs no permission. Throws `CANCELLED` when none is chosen. */
async function captureFromLibrary(): Promise<string | undefined> {
  try {
    const { results } = await Camera.chooseFromGallery({
      mediaType: MediaTypeSelection.Photo,
      allowMultipleSelection: false,
      editable: 'no',
      quality: 100,
    });
    const picked = results?.[0];
    if (!picked) {
      throw { code: 'CANCELLED' };
    }
    return picked.uri;
  } catch (e) {
    if (isCameraCancel(e)) {
      throw { code: 'CANCELLED' };
    }
    throw e;
  }
}

/**
 * Gets a photo from the camera or the library, has the user crop it to the card, and saves the crop with the race's
 * scans. `cropCard` cuts from the photo file, so the crop keeps the photo's resolution.
 * Nothing is read from it (no OCR) until we figure out if and how we can get table scanning working.
 *
 * Throws `{ code: 'UNAVAILABLE' }` when the camera can't be used (access denied or no camera),
 * `{ code: 'CANCELLED' }` when the user backs out of the camera, the picker or the crop, and `{ code: 'BUSY' }` when
 * the crop screen is already open. Any other camera or crop failure propagates as an ordinary error.
 *
 * @returns The saved photo's path, relative to PHOTO_DIRECTORY.
 */
async function takeAndSavePhoto(raceId: string, source: PhotoSource): Promise<string> {
  const uri = source === 'library' ? await captureFromLibrary() : await captureFromCamera();
  if (!uri) {
    throw new Error(
      source === 'library' ? 'Library returned no photo' : 'Camera returned no photo',
    );
  }

  try {
    const { image } = await TimeCardScanner.cropCard({
      path: uri,
      directory: PHOTO_DIRECTORY,
      folder: scanFolder(raceId),
    });
    return toImagePath(raceId, image.path);
  } finally {
    await deleteTempPhoto(uri);
  }
}

/******************** Card Scan / OCR Core  *********************/

export type ScanOutcome =
  | { status: 'ok'; result: ScanResult; imagePath: string }
  | { status: 'photo'; imagePath: string } // photo only (scanner disabled): nothing to read
  | { status: 'cancelled' }
  | { status: 'no-table'; imagePath?: string } // photo taken, nothing readable
  | { status: 'unavailable' }
  | { status: 'busy' } // the plugin was already capturing
  | { status: 'error'; message: string };

export async function canScan(): Promise<boolean> {
  if (config.enableScanner) {
    return (await TimeCardScanner.isAvailable()).available;
  } else {
    return Promise.resolve(Capacitor.isNativePlatform());
  }
}

/** @param source Photo-only mode (scanner disabled) only; the OCR scanner always uses its own camera. */
export async function scanCard(id: string, source: PhotoSource = 'camera'): Promise<ScanOutcome> {
  try {
    if (!config.enableScanner) {
      return { status: 'photo', imagePath: await takeAndSavePhoto(id, source) };
    }
    const result = await TimeCardScanner.captureCard({
      directory: PHOTO_DIRECTORY,
      folder: scanFolder(id),
    });
    return { status: 'ok', result, imagePath: toImagePath(id, result.image.path) };
  } catch (e) {
    const error = e as PluginError;
    switch (error.code) {
      case 'CANCELLED':
        return { status: 'cancelled' }; // user backed out; not an error
      case 'UNAVAILABLE':
        return { status: 'unavailable' };
      case 'BUSY':
        return { status: 'busy' };
      case 'NO_TABLE':
        // The photo was saved; error.data.image.path / webPath point at it.
        const path: string | undefined = error.data?.image?.path;
        return { status: 'no-table', imagePath: path ? toImagePath(id, path) : undefined };
      default:
        return { status: 'error', message: error.message ?? String(e) };
    }
  }
}

/******************** Time Keeper Scanning  *********************/

const SECRET_SECONDS = 30;

// Cells from the scanner only contain [0-9:], so no character normalization.
// Always returns a check; unreadable rows become a dropped Secret with NaN minute.
export function parseRow(c1: string, c2: string): Checkpoint {
  const fallback: Checkpoint = {
    type: CheckpointTypes.Secret,
    minute: NaN,
    seconds: SECRET_SECONDS,
    drop: true,
  };
  const joined = c2 ? `${c1}:${c2}` : c1;
  const text = joined.replace(/:+/g, ':').replace(/^:|:$/g, '');

  const emergency = (minute: number, seconds: number): Checkpoint =>
    seconds > 59 ? fallback : { type: CheckpointTypes.Emergency, minute, seconds, drop: false };

  let m = /^(\d+):(\d{1,2})$/.exec(text);
  if (m) {
    return emergency(parseInt(m[1]!), parseInt(m[2]!));
  }

  m = /^(\d{2,})(\d{2})$/.exec(text); // mmss with no separator, 4+ digits (3 digits is a Secret)
  if (m) {
    return emergency(parseInt(m[1]!), parseInt(m[2]!));
  }

  if (/^\d{1,3}$/.test(text)) {
    // minutes can exceed 99
    return {
      type: CheckpointTypes.Secret,
      minute: parseInt(text),
      seconds: SECRET_SECONDS,
      drop: false,
    };
  }
  return fallback;
}

export type ScanRow = { c1: string; c2: string; c3: string };

const isEmptyRow = (r: ScanRow) => !r.c1 && !r.c2 && !r.c3;

// Trailing blank rows are dropped; blank rows in the middle are kept to preserve positions.
function trimTrailingEmptyRows(rows: ScanRow[]): ScanRow[] {
  let end = rows.length;
  while (end > 0 && isEmptyRow(rows[end - 1]!)) {
    end--;
  }
  return rows.slice(0, end);
}

export function scanToCheckpoints(rows: ScanRow[]): Checkpoint[] {
  return trimTrailingEmptyRows(rows).map((r) => parseRow(r.c1 ?? '', r.c2 ?? ''));
}

/*********************** Sprint Scanning  ************************/

const unreadableTime = (): SprintTestTimeData => ({ hour: NaN, minute: NaN, second: NaN });

const HMM_OR_HHMM_OPTIONAL_SS = /^(?<hour>\d{1,2})(?<minute>\d{2})(?<second>\d{2})?$/;

const isTimeOfDay = ({ hour, minute, second }: SprintTestTimeData) =>
  hour <= 23 && minute <= 59 && second <= 59;

// ['9:26', '29'] -> '92629', ['158', '26'] -> '15826', ['9:5:7'] -> '90507', ['2:2830'] -> '22830'
function joinIntoDigits(parts: string[]): string | undefined {
  const [leading = '', ...pairs] = parts.join(':').split(':').filter(Boolean);
  const fusedMinuteSecond = pairs.length === 1 && pairs[0]?.length === 4;
  if (!fusedMinuteSecond && pairs.some((pair) => pair.length > 2)) {
    return undefined;
  }
  return leading + pairs.map((pair) => pair.padStart(2, '0')).join('');
}

export function parseSprintTime(...parts: string[]): SprintTestTimeData {
  const groups = HMM_OR_HHMM_OPTIONAL_SS.exec(joinIntoDigits(parts) ?? '')?.groups;
  if (!groups) {
    return unreadableTime();
  }

  const time = {
    hour: Number(groups.hour),
    minute: Number(groups.minute),
    second: Number(groups.second ?? 0),
  };
  return isTimeOfDay(time) ? time : unreadableTime();
}

export function scanToSprintTests(rows: ScanRow[]): SprintTestData[] {
  const trimmed = trimTrailingEmptyRows(rows).map(
    (row) => `${row.c1 ?? ''}:${row.c2 ?? ''}:${row.c3 ?? ''}`,
  );

  // @todo - for odd rows, add second empty sprint time as NaNs
  if (trimmed.length % 2 !== 0) {
    return [];
  }

  const result: SprintTestData[] = [];

  for (let ix = 0; ix < trimmed.length; ix = ix + 2) {
    result.push({
      enter: parseSprintTime(trimmed[ix]!),
      exit: parseSprintTime(trimmed[ix + 1]!),
    });
  }
  return result;
}
