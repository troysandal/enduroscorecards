<script lang="ts">
    import TimeKeeperRow from "../components/TimeKeeperRow.svelte";
    import { TimeKeeperViewModel } from "../viewModels/viewModels.svelte"
    import type { Checkpoint } from '../models/timekeeper'

    interface Props { 
        viewModel: TimeKeeperViewModel; 
    }

    let {viewModel = $bindable()}: Props = $props()

    const checkpoints = $derived(viewModel.race.timeCard.checkpoints)

    // The checkpoint just added by the user; only its row grabs focus on mount.
    let addedCheck: Checkpoint | undefined = $state()
    function onRowEnter(i: number) { addedCheck = viewModel.rowEntered(i) ?? addedCheck }

    let scoreCard = $derived(viewModel.score.scoreCard)
</script>

<div class="@container flex flex-col h-full">
  <div class="overflow-x-auto flex-1 overflow-y-auto overscroll-contain scroll-pt-8 @2xl:scroll-pt-14">
    <table class="w-full">
        <colgroup>
        <col class="w-11 @2xl:w-16"> <!-- Flag/Image -->
        <col class="w-6 @2xl:w-12"> <!-- Chk. # -->
        <col class="w-11 @2xl:w-20"> <!-- Minute Input -->
        <col class="w-11 @2xl:w-20"> <!-- Second Input -->
        <col class="w-10 @2xl:w-20"> <!-- Points Input -->
        <col class="w-10 @2xl:w-24"> <!-- Emergency Points -->
        <col class="w-11 @2xl:w-16"> <!-- Drop Checkbox -->
        </colgroup>

        <thead class="sticky top-0 z-10 bg-card shadow-[inset_0_-1px_0_var(--color-border)]">
            <tr class="text-sm">
                <th class="font-normal p-1 text-center align-bottom">Type</th>
                <th class="font-normal p-1 text-center align-bottom"><span class="@2xl:hidden">#</span><span class="hidden @2xl:inline">Chk. #</span></th>
                <th class="font-normal p-1 text-center align-bottom"><span class="@2xl:hidden">Min</span><span class="hidden @2xl:inline">Minute</span></th>
                <th class="font-normal p-1 text-center align-bottom"><span class="@2xl:hidden">Sec</span><span class="hidden @2xl:inline">Second</span></th>
                <th class="font-normal p-1 text-center align-bottom"><span class="@2xl:hidden">Pts</span><span class="hidden @2xl:inline">Points</span></th>
                <th class="font-normal p-1 text-center align-bottom"><span class="@2xl:hidden whitespace-nowrap">E-Pts</span><span class="hidden @2xl:inline">Emergency<br />Points</span></th>
                <th class="font-normal p-1 text-center align-bottom">Drop</th>
            </tr>
        </thead>
        <tbody>
            {#each checkpoints as check, index (check)}
                <TimeKeeperRow bind:check={checkpoints[index]!} score={scoreCard.checkScores[index]} {index} autoFocus={check === addedCheck} onEnter={onRowEnter} dq={index === scoreCard.dqIndex} afterDQ={scoreCard.dqIndex !== -1 && index >= scoreCard.dqIndex} />
            {/each}
        </tbody>
    </table>  
  </div>
</div>
