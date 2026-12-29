<script lang="ts">
    import SprintTestRow from "./SprintTestRow.svelte"
    import type { SprintViewModel } from "../viewModels/viewModels.svelte"
    import type { SprintTestData } from "../models/race";

    interface Props { 
        viewModel: SprintViewModel; 
    }

    let {viewModel = $bindable()}: Props = $props()

    const tests = $derived(viewModel.race.timeCard.tests)

    // The test just added by the user; only its row grabs focus on mount.
    let addedTest: SprintTestData | undefined = $state()
    function onRowEnter(i: number) { addedTest = viewModel.rowEntered(i) ?? addedTest }
</script>

<div class="@container flex flex-col h-full">
  <div class="overflow-x-auto flex-1 overflow-y-auto overscroll-contain">
    <table class="w-full text-sm">
        <thead>
            <tr>
                <th class="w-[min(6rem,calc(100cqw-15.5rem))] min-w-[min(6rem,calc(100cqw-15.5rem))]"></th>
                <th></th>
                <th></th>
            </tr>
        </thead>
        <tbody>
            {#each tests as test, index (test)}
                <SprintTestRow {index} bind:test={tests[index]!} autoFocus={test === addedTest} onEnter={() => onRowEnter(index)} />
            {/each}
        </tbody>
    </table>
  </div>
</div>
