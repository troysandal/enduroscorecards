<script lang="ts">
    import { tick } from 'svelte'
    import { focusRowField, numberPadShowing, selectOnNextAttach } from '../lib/numberPad.svelte'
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
    function addTest() {
        // From the keypad: the new row takes focus with its first field selected.
        if (numberPadShowing()) selectOnNextAttach()
        addedTest = viewModel.addTestData()
    }
    function onRowEnter(i: number) { addedTest = viewModel.rowEntered(i) ?? addedTest }

    // The row that has focus; Delete in the keypad's bar acts on it.
    let rawSelected: number | undefined = $state()
    const selectedIndex = $derived(rawSelected !== undefined && rawSelected < tests.length ? rawSelected : undefined)
    function onSelect(index: number, selected: boolean) {
        if (selected) rawSelected = index
        else if (rawSelected === index) rawSelected = undefined
    }

    async function onReset() {
        // The list the focus was in, if any: after a reset the keypad moves to the fresh row.
        const previous = document.activeElement as HTMLElement | null
        const body = previous?.closest('tbody') ?? null
        const field = previous?.matches('input[data-numpad]') ? previous : null
        if (await confirmDialog({
            title: 'Reset sprint?',
            message: 'Are you sure you want to reset the Sprint Enduro?',
            confirmLabel: 'Reset',
            destructive: true,
        })) {
            rawSelected = undefined
            viewModel.resetCard()
            if (body) {
                await tick()
                focusRowField(body, 0)
            } else if (field?.isConnected) {
                field.focus()
            }
        } else if ((body || field) && previous?.isConnected) {
            previous.focus()
        }
    }
    
    async function onDeleteTest() {
      const index = selectedIndex
      if (index === undefined) return
      const test = tests[index]!
      const previous = document.activeElement as HTMLElement | null
      const body = previous?.closest('tbody') ?? null
      if (await confirmDialog({
        title: 'Delete test?',
        message: `You sure you want to delete test ${index + 1}?`,
        confirmLabel: 'Delete',
        destructive: true,
      })) {
          rawSelected = undefined
          viewModel.deleteTest(test)
          // Keep typing: move to the row that took its place, or the new last row.
          if (body && tests.length > 0) {
              await tick()
              focusRowField(body, Math.min(index, tests.length - 1))
          }
      } else {
          // A native dialog takes focus away; put it back where it was (the focused input, or the first input of the row).
          if (previous?.closest('tbody')) previous.focus()
          else document.querySelectorAll<HTMLInputElement>('tbody tr')[index]?.querySelector('input')?.focus()
      }
    }

    // What the keypad's button bar (components/KeypadBar.svelte) and the header menu call, through
    // EditPage's bind:this.
    /** A row has focus and the card has more than one: Delete can act. */
    export function canDelete(): boolean { return selectedIndex !== undefined && viewModel.rowCount > 1 }
    export function addRow(): void { addTest() }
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
