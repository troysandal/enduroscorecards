import type { Race } from '../../models/race'

/** The shared image's file name: the race name and date, safe for any file system. */
export function scoreCardFileName(race: Race): string {
  const safe = race.name.replace(/[^\p{L}\p{M}\p{N}]+/gu, '-')
  // Cut by character, not UTF-16 unit, so no character is left half there.
  const name = Array.from(safe).slice(0, 60).join('').replace(/^-+|-+$/g, '')
  return `${[name, race.raceDate].filter(Boolean).join('-') || 'score-card'}.png`
}
