<script lang="ts">
    import { untrack } from 'svelte'
    import SprintNumberInput from './SprintNumberInput.svelte'
    import { advanceTo } from '../lib/numberPad.svelte'
    import type { SprintTestTimeData } from '../models/race';

    interface Props {
        timeData: SprintTestTimeData,
        onSeconds?: () => void,
        refHour?: HTMLInputElement,
        initRow?: (row: HTMLElement) => void,
        className?: string,
        onEnter?: () => void
    }
    let { 
        timeData = $bindable(),
        onSeconds = () => {}, 
        refHour = $bindable(), 
        initRow = (row: HTMLElement) => {},
        className,
        onEnter = () => {}
    }: Props = $props();
    let refMinute: HTMLInputElement = $state() as HTMLInputElement;
    let refSecond: HTMLInputElement = $state() as HTMLInputElement;
  
    type Validator = (value: string | undefined) => boolean;

    function valid(min: number, max: number): Validator {
        return (value: string | undefined) => {
            // Don't show errors for empty inputs, only invalid #s.
            if (value === undefined || value === '') {
                return false;
            }
            const numValue: number = parseInt(value);
            return !isNaN(numValue) && (numValue >= min) && (numValue <= max);
        }
    }
    
    const validHour = valid(0, 23);
    const validMinute = valid(0, 59);
    const validSecond = valid(0, 59);
    
    // Advance only while the person is typing in that field. Leaving it with one digit pads it to two
    // ('7' -> '07' on blur); that must not pull focus to the next field, or Done would reopen the keyboard.
    function nextInput(field: number, strValue: string, ref: HTMLInputElement | undefined, onNext: () => void) {
        if (ref && document.activeElement === ref && !isNaN(field) && (strValue.length === 2)) {
            onNext();
        }
    }
    function strValue(x: number): string {
        return isNaN(x) ? '' : x.toString().padStart(2, '0');
    }
    let strHour: string = $state(strValue(timeData.hour));
    let strMinute: string = $state(strValue(timeData.minute));
    let strSecond: string = $state(strValue(timeData.second));
    
    // Advance only when the user edits a field, not when the row mounts with saved values.
    let lastHour = untrack(() => strHour), lastMinute = untrack(() => strMinute), lastSecond = untrack(() => strSecond);
    $effect(() => { if (strHour !== lastHour) { lastHour = strHour; nextInput(timeData.hour, strHour, refHour, () => { advanceTo(refMinute) }) } });
    $effect(() => { if (strMinute !== lastMinute) { lastMinute = strMinute; nextInput(timeData.minute, strMinute, refMinute, () => { advanceTo(refSecond) }) } });
    $effect(() => { if (strSecond !== lastSecond) { lastSecond = strSecond; nextInput(timeData.second, strSecond, refSecond, () => { onSeconds() }) } });
</script>

<!-- hh mm ss stay together on one line; the row scrolls sideways before a time splits. -->
<div class="flex flex-nowrap items-center gap-1">
<SprintNumberInput 
    placeholder="hh" 
    class={className}
    validator={validHour}
    initRow={initRow}
    bind:ref={refHour}
    bind:value={timeData.hour}
    bind:strValue={strHour}
    onEnter={onEnter} />
<SprintNumberInput 
    placeholder="mm" 
    class={className}
    validator={validMinute}
    bind:ref={refMinute}
    bind:value={timeData.minute}
    bind:strValue={strMinute} 
    onEnter={onEnter}/>
<SprintNumberInput 
    placeholder="ss"
    class={className}
    validator={validSecond}
    bind:ref={refSecond}
    bind:value={timeData.second}
    bind:strValue={strSecond}
    onEnter={onEnter} />
</div>
