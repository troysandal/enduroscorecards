<script lang="ts">
    import { CheckpointTypes, type Checkpoint } from '../models/timekeeper'
    import NumberInput from './NumberInput.svelte';
    import start from '/src/assets/start.png'
    import known from '/src/assets/known.png'
    import secret from '/src/assets/secret.png'
    import emergency from '/src/assets/emergency.png'
    import finish from '/src/assets/finish.png'
    import type { Score } from '../lib/scoring/timekeeper.scoring';
    import { checkEmergencyText, checkPointsText, isStruck } from '../lib/scoreCardText';

    interface Props {
        check: Checkpoint,
        index: number,
        score: Score | undefined,
        onEnter: (index: number) => void,
        autoFocus?: boolean,
        /** This row is the first check that disqualifies the card. */
        dq?: boolean,
        /** At or after the DQ row, so these points aren't in the totals. */
        afterDQ?: boolean,
    }
    let { check = $bindable(), index, score, onEnter = () => {}, autoFocus = false, dq = false, afterDQ = false }: Props = $props();

    function onEnterMinOrSec() {
        if (score && !score.invalid) {
            onEnter(index);
        }
    }
    
    function flagSource(checkDatum: Checkpoint) {
        const FLAGS: Record<CheckpointTypes, string> = {
            [CheckpointTypes.Start]: start,
            [CheckpointTypes.Known]: known,
            [CheckpointTypes.Secret]: secret,
            [CheckpointTypes.Emergency]: emergency,
            [CheckpointTypes.Finish]: finish,
        }
        return FLAGS[checkDatum.type]
    }

    // What a screen reader calls each flag.
    const TYPE_NAMES: Record<CheckpointTypes, string> = {
        [CheckpointTypes.Start]: 'Start',
        [CheckpointTypes.Known]: 'Known',
        [CheckpointTypes.Secret]: 'Secret',
        [CheckpointTypes.Emergency]: 'Emergency',
        [CheckpointTypes.Finish]: 'Finish',
    }

    let minuteRef: HTMLInputElement | undefined = $state();
    let secondsRef: HTMLInputElement | undefined = $state();
    // The element focused when the flag was pressed, captured before any blur can happen.
    let focusedBeforeTap: Element | null = null;

    function rememberFocus() {
        focusedBeforeTap = document.activeElement;
    }

    // A press that is dragged off or cancelled never produces a click, so drop what it captured.
    // A touch fires pointerleave right after pointerup, before the click, so only a mouse leaving
    // counts as dragging off; a touch that slides off ends in pointercancel.
    function forgetFocus(e?: PointerEvent) {
        if (e?.type === 'pointerleave' && e.pointerType !== 'mouse') return
        focusedBeforeTap = null;
    }

    // Keep the tap from moving focus to the button, so the input (and keyboard) stay put.
    function preventButtonFocus(e: Event) {
        e.preventDefault();
    }

    // The input that had focus when the tap started (captured on pointerdown), if it is still there.
    function inputBeforeTap(): HTMLInputElement | null {
        const prev = focusedBeforeTap ?? document.activeElement;
        focusedBeforeTap = null;
        return prev instanceof HTMLInputElement && prev.isConnected ? prev : null
    }

    // Runs synchronously inside the tap gesture so iOS and Android keep the keyboard up.
    // Call it before the type changes: leaving Emergency removes the seconds input.
    function restoreFocus(next: CheckpointTypes) {
        const prev = inputBeforeTap();
        if (!prev) return

        const leavingSeconds = prev === secondsRef && next !== CheckpointTypes.Emergency;
        const target = leavingSeconds ? minuteRef : prev;
        if (target && document.activeElement !== target) target.focus();
    }

    // Drop toggles, and the number field being typed in keeps focus (and the keyboard or keypad).
    // Synchronous, inside the tap, like the flag. With no field focused, nothing takes focus.
    function keepFieldOnDrop() {
        const prev = inputBeforeTap();
        if (prev?.matches('[data-numpad]') && document.activeElement !== prev) prev.focus();
    }

    function toggleType() {
        // Order we cycle through check types. New rows start on Secret.
        const NEXT_TYPE: Record<CheckpointTypes, CheckpointTypes> = {
            [CheckpointTypes.Secret]: CheckpointTypes.Emergency,
            [CheckpointTypes.Emergency]: CheckpointTypes.Known,
            [CheckpointTypes.Known]: CheckpointTypes.Finish,
            [CheckpointTypes.Finish]: CheckpointTypes.Start,
            [CheckpointTypes.Start]: CheckpointTypes.Secret,
        };
        const next = NEXT_TYPE[check.type];

        restoreFocus(next);
        check.type = next;
    }

    function initRow(row: HTMLElement) {
        if (autoFocus) row.focus()
    }

    function validMinute(value: any) {
        if (value === undefined || value === null || value.trim() === '') {
            return false
        }
        return !isNaN(parseInt(value))
    }
    function validSeconds(value: any) {
        if (value === undefined || value === null || value.trim() === '') {
            return false
        }
        return !isNaN(parseInt(value)) && (value >= 0) && (value <= 59)
    }

    // WebKit on iOS (Safari, and every iOS browser) gets the full alphanumeric keyboard
    const isIOSWebKit = typeof navigator !== 'undefined' &&
        (/iPhone|iPad|iPod/i.test(navigator.userAgent) ||
         (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));
    const minuteInputMode = isIOSWebKit ? 'url' : undefined;

    let points = $derived(checkPointsText(check, score));
    let emergencyPoints = $derived(checkEmergencyText(check, score))
    let flagSrc = $derived(flagSource(check))
    let struckScore = $derived(isStruck(afterDQ, check.drop) ? 'line-through' : '')
    function strValue(x: number): string {
        return isNaN(x) ? '' : x.toString()
    }
    let strMinute: string = $state(strValue(check.minute));
    let strSeconds: string = $state(strValue(check.seconds));
</script>

<!-- The row with the focused field is the selected row: highlighted while focus is anywhere inside it. -->
<tr
    data-row={index}
    class="{dq ? 'bg-destructive/15 focus-within:bg-destructive/25' : 'focus-within:bg-muted'}"
    data-cy="tkr"
    data-dq={dq ? '' : undefined}>
    <td class="p-0 align-middle">
        <div class="size-touch md:size-12 flex items-center justify-center mx-auto">
            <button
                data-cy="row-flag"
                aria-label="Check {index + 1} type: {TYPE_NAMES[check.type]}"
                onpointerdown={rememberFocus}
                onpointercancel={forgetFocus}
                onpointerleave={forgetFocus}
                onmousedown={preventButtonFocus}
                onclick={toggleType}
                class="size-full">
                <img src={flagSrc} alt="" class="h-full w-full object-contain block"/>
            </button>
        </div>
    </td>
    <td class="{dq ? 'px-0 py-0.5 leading-tight' : 'p-1'} text-center">
        {index + 1}
        {#if dq}
            <!-- The white border sets the pill off the row's red tint. -->
            <span data-cy="row-dq" class="mx-auto block w-fit whitespace-nowrap rounded-full border-[1.5px] border-destructive-foreground bg-destructive px-0.5 py-px mono text-xs leading-none font-bold text-destructive-foreground">
                <span aria-hidden="true">DQ</span><span class="sr-only">Disqualified</span>
            </span>
        {/if}
    </td>
    <td class="p-1">
        <NumberInput label="Check {index + 1} minute" bind:ref={minuteRef} bind:strValue={strMinute} bind:value={check.minute} pattern="-?[0-9]*" allowMinus inputmode={minuteInputMode} validator={validMinute} initRow={initRow} onEnter={onEnterMinOrSec} class="field-compact w-full min-w-0" size="3" />
    </td>
    <td class="p-1">
        {#if check.type === CheckpointTypes.Emergency}
            <NumberInput label="Check {index + 1} seconds" bind:ref={secondsRef} bind:strValue={strSeconds} bind:value={check.seconds} validator={validSeconds} onEnter={onEnterMinOrSec} class="field-compact w-full min-w-0" size="2" />
        {/if}
    </td>
    <td class="p-1 text-center"><span data-cy="row-points" class="{struckScore} mono font-bold text-field">{points}</span></td>
    <td class="p-1 text-center"><span data-cy="row-epoints" class="{struckScore} mono font-bold text-field text-emergency">{emergencyPoints}</span></td>
    <td class="p-0">
        <!-- The label is the 44pt tap target; the checkbox itself stays small. -->
        <!-- Pressing Drop never takes focus from the field being typed in (same handlers as the flag). -->
        <!-- The handlers only guard focus; the checkbox inside is still the control. -->
        <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
        <label
            class="flex items-center justify-center size-touch mx-auto cursor-pointer"
            onpointerdown={rememberFocus}
            onpointercancel={forgetFocus}
            onpointerleave={forgetFocus}
            onmousedown={preventButtonFocus}>
            <input data-cy="row-drop" class="size-5 accent-primary" type="checkbox" bind:checked={check.drop} onchange={keepFieldOnDrop}>
        </label>
    </td>
</tr>
