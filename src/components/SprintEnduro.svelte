<script lang="ts">
    import { confirmThenFocusRow, focusRowAfter } from '../lib/numberPad.svelte'
    import SprintTestRow from "./SprintTestRow.svelte"
    import type { SprintViewModel } from "../viewModels/viewModels.svelte"
    import type { SprintTestData } from "../models/race";
    import { confirmDialog } from '../lib/dialogs.svelte'

    interface Props { 
        viewModel: SprintViewModel; 
    }

    let {viewModel = $bindable()}: Props = $props()

    const tests = $derived(viewModel.race.timeCard.tests)

    // The test just added by the user; only its row grabs focus on mount.
    let addedTest: SprintTestData | undefined = $state()
    function onRowEnter(i: number) { addedTest = viewModel.rowEntered(i) ?? addedTest }

    // The row that has focus; Delete in the keypad's bar acts on it.
    let rawSelected: number | undefined = $state()
    const selectedIndex = $derived(rawSelected !== undefined && rawSelected < tests.length ? rawSelected : undefined)
    function onSelect(index: number, selected: boolean) {
        if (selected) rawSelected = index
        else if (rawSelected === index) rawSelected = undefined
    }

    // After a reset the keypad moves to the fresh row.
    async function onReset() {
        await confirmThenFocusRow(
            () => confirmDialog({
                title: 'Reset sprint?',
                message: 'Are you sure you want to reset the Sprint Enduro?',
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

    async function onDeleteTest() {
      const index = selectedIndex
      if (index === undefined) return
      const test = tests[index]!
      await confirmThenFocusRow(
        () => confirmDialog({
          title: 'Delete test?',
          message: `You sure you want to delete test ${index + 1}?`,
          confirmLabel: 'Delete',
          destructive: true,
        }),
        () => {
          rawSelected = undefined
          viewModel.deleteTest(test)
          // Keep typing: the row that took its place, or the new last row.
          return Math.min(index, tests.length - 1)
        },
      )
    }

    // What the keypad's button bar (components/KeypadBar.svelte) and the header menu call, through
    // EditPage's bind:this.
    /** A row has focus and the card has more than one: Delete can act. */
    export function canDelete(): boolean { return selectedIndex !== undefined && viewModel.rowCount > 1 }
    /** From the keypad: the new row takes focus with its first field selected. */
    export function addRow(): Promise<void> {
        return focusRowAfter(() => {
            addedTest = viewModel.addTestData()
            return tests.length - 1
        })
    }
    /** Delete the row that has focus (after confirming). */
    export function deleteRow(): Promise<void> { return onDeleteTest() }
    export function resetCard(): Promise<void> { return onReset() }
</script>

<div class="flex flex-col h-full">
  <div class="overflow-x-auto flex-1 overflow-y-auto overscroll-contain">
    <table class="w-full text-sm">
        <thead>
            <tr>
                <th class="w-[min(6rem,calc(100vw-15.5rem))] min-w-[min(6rem,calc(100vw-15.5rem))]"></th>
                <th></th>
                <th></th>
            </tr>
        </thead>
        <tbody>
            {#each tests as test, index (test)}
                <SprintTestRow {index} bind:test={tests[index]!} selected={index === selectedIndex} onSelect={(s) => onSelect(index, s)} autoFocus={test === addedTest} onEnter={() => onRowEnter(index)} />
            {/each}
        </tbody>
    </table>
  </div>
</div>
