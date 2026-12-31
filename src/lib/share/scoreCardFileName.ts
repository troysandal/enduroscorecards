import type { Race } from '../../models/race';

/** A file name for the card: the race name and date, safe for any file system. `png` is the shared image. */
export function scoreCardFileName(race: Race, extension = 'png'): string {
  const safe = race.name.replace(/[^\p{L}\p{M}\p{N}]+/gu, '-');
  // Cut by character, not UTF-16 unit, so no character is left half there.
  const name = Array.from(safe)
    .slice(0, 60)
    .join('')
    .replace(/^-+|-+$/g, '');
  return `${[name, race.raceDate].filter(Boolean).join('-') || 'score-card'}.${extension}`;
}
