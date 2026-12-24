<script lang="ts">
    import { confirmThenFocusRow, focusRowAfter } from '../lib/numberPad.svelte'
    import TimeKeeperRow from "../components/TimeKeeperRow.svelte";
    import { TimeKeeperViewModel } from "../viewModels/viewModels.svelte"
    import type { Checkpoint } from '../models/timekeeper'
    import { confirmDialog } from '../lib/dialogs.svelte'

    interface Props { 
        viewModel: TimeKeeperViewModel; 
    }

    let {viewModel = $bindable()}: Props = $props()

    const checkpoints = $derived(viewModel.race.timeCard.checkpoints)

    // After a reset the keypad moves to the fresh row.
    async function onReset() {
      await confirmThenFocusRow(
        () => confirmDialog({
          title: 'Reset score card?',
          message: 'Are you sure you want to reset the score card?',
          confirmLabel: 'Reset',
          destructive: true,
        }),
        () => {
          rawSelected = undefined
          viewModel.resetCard()
          return 0
        },
      )
    }

    // The row that has focus; Delete in the keypad's bar acts on it.
    let rawSelected: number | undefined = $state()
    const selectedIndex = $derived(rawSelected !== undefined && rawSelected < checkpoints.length ? rawSelected : undefined)
    function onSelect(index: number, selected: boolean) {
      if (selected) rawSelected = index
      else if (rawSelected === index) rawSelected = undefined
    }

    async function onDeleteCheck() {
      const index = selectedIndex
      if (index === undefined) return
      const check = checkpoints[index]!
      await confirmThenFocusRow(
        () => confirmDialog({
          title: 'Delete check?',
          message: `You sure you want to delete check ${index + 1}?`,
          confirmLabel: 'Delete',
          destructive: true,
        }),
        () => {
          rawSelected = undefined
          viewModel.deleteCheck(check)
          // Keep typing: the row that took its place, or the new last row.
          return Math.min(index, checkpoints.length - 1)
        },
      )
    }

    // The checkpoint just added by the user; only its row grabs focus on mount.
    let addedCheck: Checkpoint | undefined = $state()
    function onRowEnter(i: number) { addedCheck = viewModel.rowEntered(i) ?? addedCheck }

    let scoreCard = $derived(viewModel.score.scoreCard)

    // What the keypad's button bar (components/KeypadBar.svelte) and the header menu call, through
    // EditPage's bind:this.
    /** A row has focus and the card has more than one: Delete can act. */
    export function canDelete(): boolean { return selectedIndex !== undefined && viewModel.rowCount > 1 }
    /** From the keypad: the new row takes focus with its value (the rider minute) selected. */
    export function addRow(): Promise<void> {
      return focusRowAfter(() => {
        addedCheck = viewModel.addCheck()
        return checkpoints.length - 1
      })
    }
    /** Delete the row that has focus (after confirming). */
    export function deleteRow(): Promise<void> { return onDeleteCheck() }
    export function resetCard(): Promise<void> { return onReset() }
</script>

<div class="flex flex-col h-full">
  <div class="overflow-x-auto flex-1 overflow-y-auto overscroll-contain scroll-pt-8 md:scroll-pt-14">
    <table class="w-full">
        <colgroup>
        <col class="w-11 md:w-16"> <!-- Flag/Image -->
        <col class="w-6 md:w-12"> <!-- Chk. # -->
        <col class="w-11 md:w-20"> <!-- Minute Input -->
        <col class="w-11 md:w-20"> <!-- Second Input -->
        <col class="w-10 md:w-20"> <!-- Points Input -->
        <col class="w-10 md:w-24"> <!-- Emergency Points -->
        <col class="w-11 md:w-16"> <!-- Drop Checkbox -->
        </colgroup>

        <thead class="sticky top-0 z-10 bg-card shadow-[inset_0_-1px_0_var(--color-border)]">
            <tr class="text-sm">
                <th class="font-normal p-1 text-center align-bottom">Type</th>
                <th class="font-normal p-1 text-center align-bottom"><span class="md:hidden">#</span><span class="hidden md:inline">Chk. #</span></th>
                <th class="font-normal p-1 text-center align-bottom"><span class="md:hidden">Min</span><span class="hidden md:inline">Minute</span></th>
                <th class="font-normal p-1 text-center align-bottom"><span class="md:hidden">Sec</span><span class="hidden md:inline">Second</span></th>
                <th class="font-normal p-1 text-center align-bottom"><span class="md:hidden">Pts</span><span class="hidden md:inline">Points</span></th>
                <th class="font-normal p-1 text-center align-bottom"><span class="md:hidden whitespace-nowrap">E-Pts</span><span class="hidden md:inline">Emergency<br />Points</span></th>
                <th class="font-normal p-1 text-center align-bottom">Drop</th>
            </tr>
        </thead>
        <tbody>
            {#each checkpoints as check, index (check)}
                <TimeKeeperRow bind:check={checkpoints[index]!} score={scoreCard.checkScores[index]} {index} autoFocus={check === addedCheck} onEnter={onRowEnter} selected={index === selectedIndex} dq={index === scoreCard.dqIndex} afterDQ={scoreCard.dqIndex !== -1 && index >= scoreCard.dqIndex} onSelect={(s) => onSelect(index, s)} />
            {/each}
        </tbody>
    </table>  
  </div>
</div>
