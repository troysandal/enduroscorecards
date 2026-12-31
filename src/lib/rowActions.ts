// What the race screen's buttons (the keypad's bar and the header menu) do to the score card's rows:
// Add, Delete and Reset, with their confirm dialogs and where the keypad lands afterwards.
import type { AnyRaceViewModel } from '../viewModels/viewModels.svelte';
import { confirmDialog } from './dialogs.svelte';
import { confirmThenFocusRow, focusedRowIndex, focusRowAfter } from './numberPad.svelte';

const RESET_TEXT: Record<AnyRaceViewModel['kind'], { title: string; message: string }> = {
  time_keeper: {
    title: 'Reset score card?',
    message: 'Are you sure you want to reset the score card?',
  },
  sprint: { title: 'Reset sprint?', message: 'Are you sure you want to reset the Sprint Enduro?' },
};

/** What a row is called on each card. */
export const ROW_NOUN = { time_keeper: 'check', sprint: 'test' } as const satisfies Record<
  AnyRaceViewModel['kind'],
  string
>;

// confirmDialog queues, so a second tap while one is pending would stack another confirm. Deleting
// by index, that second one would take the next row too.
let confirming = false;

async function unlessConfirming(action: () => Promise<unknown>): Promise<void> {
  if (confirming) {
    return;
  }
  confirming = true;
  try {
    await action();
  } finally {
    confirming = false;
  }
}

/** A row has focus and the card has more than one: Delete can act. */
export function canDeleteRow(viewModel: AnyRaceViewModel): boolean {
  return focusedRowIndex() !== undefined && viewModel.rowCount > 1;
}

/** The new row takes focus with its first value selected. */
export function addRow(viewModel: AnyRaceViewModel): Promise<void> {
  return focusRowAfter(() => viewModel.addRow());
}

/** Delete the row that has focus, after confirming. */
export async function deleteFocusedRow(viewModel: AnyRaceViewModel): Promise<void> {
  const index = focusedRowIndex();
  if (index === undefined || !canDeleteRow(viewModel)) {
    return;
  }
  const noun = ROW_NOUN[viewModel.kind];
  await unlessConfirming(() =>
    confirmThenFocusRow(
      () =>
        confirmDialog({
          title: `Delete ${noun}?`,
          message: `You sure you want to delete ${noun} ${index + 1}?`,
          confirmLabel: 'Delete',
          destructive: true,
        }),
      () => {
        viewModel.deleteRowAt(index);
        // Keep typing: the row that took its place, or the new last row.
        return Math.min(index, viewModel.rowCount - 1);
      },
    ),
  );
}

/** Reset the card, after confirming; the keypad moves to the fresh row. */
export async function resetCard(viewModel: AnyRaceViewModel): Promise<void> {
  await unlessConfirming(() =>
    confirmThenFocusRow(
      () =>
        confirmDialog({
          ...RESET_TEXT[viewModel.kind],
          confirmLabel: 'Reset',
          destructive: true,
        }),
      () => {
        viewModel.resetCard();
        return 0;
      },
    ),
  );
}
