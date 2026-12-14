<script lang="ts">
    import { tick } from 'svelte'
    import { focusRowField, numberPadShowing, selectOnNextAttach } from '../lib/numberPad.svelte'
    import { getKeyboardContext, type EditorActions, type PhotoActions } from '../lib/keyboardCoordinator.svelte'
    import TimeKeeperRow from "../components/TimeKeeperRow.svelte";
    import { TimeKeeperViewModel } from "../viewModels/viewModels.svelte"
    import type { Checkpoint } from '../models/timekeeper'
    import { confirmDialog } from '../lib/dialogs.svelte'

    interface Props { 
        viewModel: TimeKeeperViewModel; 
        /** The score card photo, owned by EditPage; the keypad's Photo button reaches it through here. */
        photo?: PhotoActions;
    }

    let {viewModel = $bindable(), photo}: Props = $props()

    const checkpoints = $derived(viewModel.race.timeCard.checkpoints)

    async function onReset() {
      // The list the focus was in, if any: after a reset the keypad moves to the fresh row.
      const previous = document.activeElement as HTMLElement | null
      const body = previous?.closest('tbody') ?? null
      // Rider Minute (outside the rows) survives a reset: keep typing there.
      const field = previous?.matches('input[data-numpad]') ? previous : null
      if (await confirmDialog({
        title: 'Reset score card?',
        message: 'Are you sure you want to reset the score card?',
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
      const previous = document.activeElement as HTMLElement | null
      const body = previous?.closest('tbody') ?? null
      if (await confirmDialog({
        title: 'Delete check?',
        message: `You sure you want to delete check ${index + 1}?`,
        confirmLabel: 'Delete',
        destructive: true,
      })) {
        rawSelected = undefined
        viewModel.deleteCheck(check)
        // Keep typing: move to the row that took its place, or the new last row.
        if (body && checkpoints.length > 0) {
          await tick()
          focusRowField(body, Math.min(index, checkpoints.length - 1))
        }
      } else {
        // A native dialog takes focus away; put it back where it was (the focused input, or the first input of the row).
        if (previous?.closest('tbody')) previous.focus()
        else document.querySelectorAll<HTMLInputElement>('tbody tr')[index]?.querySelector('input')?.focus()
      }
    }

    // The checkpoint just added by the user; only its row grabs focus on mount.
    let addedCheck: Checkpoint | undefined = $state()
    function addCheck() {
      // From the keypad: the new row takes focus with its value (the rider minute) selected.
      if (numberPadShowing()) selectOnNextAttach()
      addedCheck = viewModel.addCheck()
    }
    function onRowEnter(i: number) { addedCheck = viewModel.rowEntered(i) ?? addedCheck }

    let scoreCard = $derived(viewModel.score.scoreCard)

    // What the keypad's button bar (components/NumberPad.svelte) calls. App owns the coordinator.
    const editor: EditorActions = {
        get viewModel() { return viewModel },
        get photo() { return photo },
        get canDelete() { return selectedIndex !== undefined && viewModel.rowCount > 1 },
        addRow: addCheck,
        deleteRow: onDeleteCheck,
        resetCard: onReset,
    }
    const coordinator = getKeyboardContext()
    $effect(() => {
        coordinator.register(editor)
        return () => coordinator.unregister(editor)
    })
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
