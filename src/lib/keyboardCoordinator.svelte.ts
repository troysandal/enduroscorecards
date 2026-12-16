import { createContext } from 'svelte'
import type { Race } from '../models/race'
import type { RaceViewModelBase } from '../viewModels/RaceViewModelBase.svelte'

/** The score card photo, as the editors and the keypad's bar see it (components/ScoreCardPhoto.svelte). */
export interface PhotoActions {
  /** Open the viewer when the card has a photo, otherwise let the user pick a source (camera or library) or start a scan. */
  showOrTake(): void
  /** This device can scan a card. */
  canScan(): boolean
}

/**
 * What the open race editor offers the number keypad's button bar. The keypad works out the rest
 * from the view model: the noun from `race.raceType`, View photo from `race.imagePath`, Delete from
 * `rowCount` and whether the focused field is in a row.
 */
export interface EditorActions {
  readonly viewModel: RaceViewModelBase<Race>
  readonly photo: PhotoActions | undefined
  /** A row has focus and the card has more than one: Delete can act. */
  readonly canDelete: boolean
  addRow(): void
  /** Delete the row that has focus (after confirming). */
  deleteRow(): void
  resetCard(): void
}

/**
 * Lets the race editors (Time Keeper, Sprint) and the number keypad talk without knowing each other:
 * App creates one and puts it in context; the open editor registers itself, and the keypad's bar
 * calls whichever editor is active.
 */
export class KeyboardCoordinator {
  activeEditor = $state.raw<EditorActions | null>(null)

  register(editor: EditorActions) {
    this.activeEditor = editor
  }

  unregister(editor: EditorActions) {
    // Only clear if this specific editor is still the active one.
    if (this.activeEditor === editor) {
      this.activeEditor = null
    }
  }
}

export const [getKeyboardContext, setKeyboardContext] = createContext<KeyboardCoordinator>()
