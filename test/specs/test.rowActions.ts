import { beforeEach, describe, expect, it, vi } from 'vitest';
import { addRow, canDeleteRow, deleteFocusedRow, resetCard } from '../../src/lib/rowActions';
import { confirmDialog } from '../../src/lib/dialogs.svelte';
import { focusedRowIndex } from '../../src/lib/numberPad.svelte';
import { createViewModel, type AnyRaceViewModel } from '../../src/viewModels/viewModels.svelte';
import type { Race } from '../../src/models/race';

vi.mock('../../src/lib/dialogs.svelte', () => ({ confirmDialog: vi.fn() }));
/** The row the last action told the focus helpers to land on. */
let landedOn: number | undefined;
vi.mock('../../src/lib/numberPad.svelte', () => ({
  focusedRowIndex: vi.fn(),
  focusRowAfter: vi.fn(async (act: () => number) => {
    landedOn = act();
  }),
  confirmThenFocusRow: vi.fn(async (ask: () => Promise<boolean>, act: () => number) => {
    if (await ask()) {
      landedOn = act();
    }
  }),
}));

const base = { id: 'x', name: 'x', createdAt: new Date(), raceDate: null };

const timeKeeper = () =>
  createViewModel({
    ...base,
    raceType: 'time_keeper',
    timeCard: {
      riderMinute: '1',
      format: 'AMA',
      checkpoints: [{ type: 'secret', minute: 1, seconds: 11, drop: false }],
    },
  } as unknown as Race);

const sprint = () =>
  createViewModel({
    ...base,
    raceType: 'sprint',
    timeCard: { riderMinute: '', tests: [] },
  } as unknown as Race);

const cases: [string, () => AnyRaceViewModel, { title: string; message: string }, string][] = [
  [
    'time keeper',
    timeKeeper,
    { title: 'Reset score card?', message: 'Are you sure you want to reset the score card?' },
    'check',
  ],
  [
    'sprint',
    sprint,
    { title: 'Reset sprint?', message: 'Are you sure you want to reset the Sprint Enduro?' },
    'test',
  ],
];

describe.each(cases)('row actions: %s', (_name, make, resetText, noun) => {
  let vm: AnyRaceViewModel;

  beforeEach(() => {
    vi.clearAllMocks();
    landedOn = undefined;
    vi.mocked(confirmDialog).mockResolvedValue(true);
    vi.mocked(focusedRowIndex).mockReturnValue(0);
    vm = make();
  });

  it('addRow adds a row and the keypad lands on it', async () => {
    await addRow(vm);
    expect(vm.rowCount).toBe(2);
    expect(landedOn).toBe(1);
  });

  it('Delete lands on the row that took its place, or the new last row', async () => {
    vm.addRow();
    vm.addRow();
    vi.mocked(focusedRowIndex).mockReturnValue(1);
    await deleteFocusedRow(vm); // the middle row of 3
    expect(landedOn).toBe(1);
    await deleteFocusedRow(vm); // the last row of 2
    expect(landedOn).toBe(0);
  });

  it('Delete acts only with a focused row and more than one row', async () => {
    expect(canDeleteRow(vm)).toBe(false);
    await deleteFocusedRow(vm);
    expect(vm.rowCount).toBe(1);

    vm.addRow();
    expect(canDeleteRow(vm)).toBe(true);
    vi.mocked(focusedRowIndex).mockReturnValue(undefined);
    expect(canDeleteRow(vm)).toBe(false);
    await deleteFocusedRow(vm);
    expect(vm.rowCount).toBe(2);
    expect(confirmDialog).not.toHaveBeenCalled();
  });

  it('Delete asks, names the row, and deletes it only on OK', async () => {
    vm.addRow();
    vi.mocked(focusedRowIndex).mockReturnValue(1);
    vi.mocked(confirmDialog).mockResolvedValueOnce(false);
    await deleteFocusedRow(vm);
    expect(vm.rowCount).toBe(2);
    expect(confirmDialog).toHaveBeenLastCalledWith({
      title: `Delete ${noun}?`,
      message: `You sure you want to delete ${noun} 2?`,
      confirmLabel: 'Delete',
      destructive: true,
    });
    await deleteFocusedRow(vm);
    expect(vm.rowCount).toBe(1);
  });

  it('a second tap while the confirm is pending is ignored', async () => {
    vm.addRow();
    vm.addRow();
    let answer!: (ok: boolean) => void;
    vi.mocked(confirmDialog).mockReturnValueOnce(
      new Promise((resolve) => {
        answer = resolve;
      }),
    );
    const first = deleteFocusedRow(vm);
    await deleteFocusedRow(vm);
    await resetCard(vm);
    answer(true);
    await first;
    expect(confirmDialog).toHaveBeenCalledOnce();
    expect(vm.rowCount).toBe(2);
    // Answered: the next one goes through.
    await deleteFocusedRow(vm);
    expect(vm.rowCount).toBe(1);
  });

  it('Reset asks, and only on OK leaves one fresh row, where the keypad lands', async () => {
    vm.addRow();
    vi.mocked(confirmDialog).mockResolvedValueOnce(false);
    await resetCard(vm);
    expect(vm.rowCount).toBe(2);
    expect(confirmDialog).toHaveBeenLastCalledWith({
      ...resetText,
      confirmLabel: 'Reset',
      destructive: true,
    });
    await resetCard(vm);
    expect(landedOn).toBe(0);
    expect(vm.rowCount).toBe(1);
  });
});
