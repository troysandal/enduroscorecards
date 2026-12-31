import { DatePicker } from '@capgo/capacitor-date-picker';
import type { Race } from '../models/race';

const pad = (n: number) => String(n).padStart(2, '0');

/** Today's LOCAL date as 'YYYY-MM-DD'. (toISOString would give the UTC date, which is tomorrow's in the evening.) */
export function todayRaceDate(now: Date = new Date()): string {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** Undated races sort as if they ran before any real race, so newest-first puts them last. */
const UNDATED = '0000-00-00';

/** Home order: newest race date first, undated races last; ties and undated races by createdAt, newest first. */
export function compareRaces(a: Race, b: Race): number {
  const da = a.raceDate ?? UNDATED;
  const db = b.raceDate ?? UNDATED;
  if (da !== db) {
    return da < db ? 1 : -1;
  }
  return b.createdAt.getTime() - a.createdAt.getTime();
}

/** Shows the native date picker. Resolves to 'YYYY-MM-DD', or null if the user dismissed it. */
export async function pickRaceDate(current: string | null): Promise<string | null> {
  const dark = window.matchMedia?.('(prefers-color-scheme: dark)').matches;
  try {
    const { value } = await DatePicker.present({
      mode: 'date',
      date: current ?? todayRaceDate(),
      format: 'yyyy-MM-dd',
      title: 'Race date',
      theme: dark ? 'dark' : 'light',
    });
    // Only accept what we store; anything else (a native build ignoring `format`) is treated as no pick.
    return value && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : null;
  } catch (error) {
    // A plugin that rejects on cancel, or a browser that refuses showPicker(), must not leave a rejection behind.
    console.warn('Date picker failed', error);
    return null;
  }
}
