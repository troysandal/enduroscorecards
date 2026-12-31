// The open card's unsaved edits, kept beside the database so they survive the phone closing the app.
// It does so without a warning: iOS when the camera access changes in Settings, Android when it is short
// of memory. See App.svelte's keepDraft() for when one is written.
import type { Race } from '../models/race';
import { deleteRaceImages, pruneRaceImages } from '../lib/photos';
import { serializeForExport, unwrapDB } from './database';
import { store } from './store';

const asText = (race: Race) => JSON.stringify(race);

/** `edited` is the card as it is on screen, `saved` as it is in the database. Never throws. */
export async function saveDraft(edited: Race, saved: Race): Promise<void> {
  try {
    // In the database's own format, so that unwrapDB can migrate and revive it
    await store.saveDraft(serializeForExport([edited, saved]));
  } catch (e) {
    console.warn('could not keep the unsaved edits', e);
  }
}

/** Never throws. */
export async function clearDraft(): Promise<void> {
  try {
    await store.deleteDraft();
  } catch (e) {
    console.warn('could not delete the draft', e);
  }
}

/**
 * The card with its unsaved edits, or null if there is none that fits `races`. The draft is deleted first, so
 * one that breaks the app does it only once: write it again when the card is on screen. Never throws.
 */
export async function takeDraft(races: Race[]): Promise<Race | null> {
  try {
    const text = await store.loadDraft();
    if (text === null) {
      return null;
    }
    await store.deleteDraft();
    const [edited, saved] = (unwrapDB(JSON.parse(text)) as { data: { races: Race[] } }).data.races;
    if (!edited || !saved) {
      throw new Error('the draft is incomplete');
    }
    const current = races.find((race) => race.id === edited.id);
    // If the card was saved after the draft was written, its edits are old
    if (current && asText(current) === asText(saved)) {
      return edited;
    }
    // The draft may have had a photo that no saved card points at
    if (current) {
      await pruneRaceImages(current.id, current.imagePath);
    } else {
      await deleteRaceImages(edited.id);
    }
  } catch (e) {
    console.warn('dropped a draft that could not be used', e);
  }
  return null;
}
