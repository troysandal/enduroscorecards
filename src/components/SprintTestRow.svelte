<script lang="ts">
    import type { SprintTestData } from "../models/race";
    import { SprintTest } from "../models/sprint";
    import SprintTime from './SprintTime.svelte'
    import { scoreString } from '../lib/SprintUtil'
    import { advanceTo } from '../lib/numberPad.svelte'

    interface Props {
        index: number,
        test: SprintTestData,
        onEnter: () => void,
        autoFocus?: boolean
    }

    let {
        index,
        test = $bindable(),
        onEnter = () => {},
        autoFocus = false
    }: Props = $props();


    function initRow(row: HTMLElement) {
        if (autoFocus) { row.focus() }
    }

    function onEnterAny() {
        if (score !== "") {
            onEnter();
        }
    }

    let refHour:HTMLInputElement | undefined = $state();
    let testClass = $derived(SprintTest.fromTimes(test.enter, test.exit));
    let score = $derived(testClass && !isNaN(testClass.score) ? scoreString(testClass.score) : '');
</script>

<!-- The row with the focused field is the selected row: highlighted while focus is anywhere inside it. -->
<tr
    data-row={index}
    data-cy="sprint-row"
    class="border-b border-border focus-within:bg-muted">
    <td class="w-[min(6rem,calc(100vw-15.5rem))] min-w-[min(6rem,calc(100vw-15.5rem))] text-center align-middle">
        <span class="font-display text-6xl leading-none tabular-nums">{index + 1}</span>
    </td>
    <td class="w-px py-1">
        <div class="flex flex-col gap-1">
            <div class="flex items-center gap-1">
                <span class="w-[2.5ch] text-right text-xs text-muted-foreground">In</span>
                <SprintTime
                    initRow={initRow}
                    className="enterTime"
                    onSeconds={() => advanceTo(refHour)}
                    bind:timeData={test.enter}
                    onEnter={onEnterAny} />
            </div>
            <div class="flex items-center gap-1">
                <span class="w-[2.5ch] text-right text-xs text-muted-foreground">Out</span>
                <SprintTime
                    className="exitTime"
                    bind:refHour
                    bind:timeData={test.exit}
                    onEnter={onEnterAny} />
            </div>
        </div>
    </td>
    <td class="w-full pb-1 text-center align-bottom">
        <!-- Same height as an input, so the score centers on the Out line. -->
        <span class="mono text-sm inline-flex items-center min-h-touch" data-cy="row-score">{score}</span>
    </td>
</tr>
