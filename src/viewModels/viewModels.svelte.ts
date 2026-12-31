import type { Race, SprintRace, TimeKeeperRace } from '../models/race';
import { SprintViewModel } from './SprintViewModel.svelte';
import { TimeKeeperViewModel } from './TimeKeeperViewModel.svelte';

export { SprintViewModel, TimeKeeperViewModel };

export type AnyRaceViewModel = SprintViewModel | TimeKeeperViewModel;

/**
 * The one place that maps a race to its view model. `edited` is the same race with edits that were never
 * saved, from a draft: the view model starts with them, unsaved.
 */
export function createViewModel(race: Race, edited: Race = race): AnyRaceViewModel {
  switch (race.raceType) {
    case 'sprint':
      return new SprintViewModel(edited as SprintRace, race).ensureRow();
    case 'time_keeper':
      return new TimeKeeperViewModel(edited as TimeKeeperRace, race).ensureRow();
    default: {
      // Adding a new race type without handling it here is a compile error.
      const exhaustive: never = race;
      throw new Error(`Unknown race: ${JSON.stringify(exhaustive)}`);
    }
  }
}
