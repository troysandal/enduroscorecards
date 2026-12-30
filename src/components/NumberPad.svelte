<script lang="ts">
    // The in-app number keypad: shown while a NumberInput has focus on a touch screen held upright.
    // Logic lives in lib/numberPad.svelte.ts; see DESIGN.md "Number keypad".
    //
    //   1 2 3 ↑          1 2 3 ↑
    //   4 5 6 ↓          4 5 6 ↓
    //   7 8 9 ⌫          7 8 9 ⌫
    //   − [ 0 ] ✓        [  0  ] ✓     (field without minus)
    //
    // The race screen's button bar (components/KeypadBar.svelte) is this keypad's top row: EditPage
    // passes it as `children`, so it exists only while the keypad does. Everything inside the keypad
    // is cancelled on pointerdown and mousedown so it never takes focus: `children` must not hold a
    // control that needs focus (a text field, a select).
    //
    // Sizes are px on purpose, not rem: like the iOS and Android keyboards, the keypad does not grow
    // or shrink with the OS text size (DESIGN.md "Text scaling" lists this exception). 52px keys
    // stay above the 44pt tap target at every text size.
    import type { Snippet } from 'svelte'
    import { numberPad, numberPadShowing, press, reportKeypadHeight, WIDE_QUERY, type PadKey } from '../lib/numberPad.svelte'
    import { setCustomKeyboardHeight } from '../lib/keyboardState.svelte'
    import upSvg from '../assets/keypad-up.svg?raw'
    import downSvg from '../assets/keypad-down.svg?raw'
    import deleteSvg from '../assets/keypad-delete.svg?raw'
    import doneSvg from '../assets/keypad-done.svg?raw'

    interface Key {
        key: PadKey
        label?: string
        icon?: string
        aria: string
        area: string
        kind: 'digit' | 'action' | 'done'
        disabled?: boolean
    }

    const digits: Key[] = ['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d, i) => ({
        key: d as PadKey,
        label: d,
        aria: d,
        area: `${Math.floor(i / 3) + 1} / ${(i % 3) + 1}`,
        kind: 'digit',
    }))

    let keys: Key[] = $derived([
        ...digits,
        { key: 'prev', icon: upSvg, aria: 'Previous field', area: '1 / 4', kind: 'action', disabled: !numberPad.canPrev },
        { key: 'next', icon: downSvg, aria: 'Next field', area: '2 / 4', kind: 'action', disabled: !numberPad.canNext },
        { key: 'del', icon: deleteSvg, aria: 'Delete', area: '3 / 4', kind: 'action' },
        ...(numberPad.allowMinus
            ? [
                  { key: 'minus', label: '−', aria: 'Minus', area: '4 / 1', kind: 'action' } as Key,
                  { key: '0', label: '0', aria: '0', area: '4 / 2 / 5 / 4', kind: 'digit' } as Key,
              ]
            : [{ key: '0', label: '0', aria: '0', area: '4 / 1 / 5 / 4', kind: 'digit' } as Key]),
        { key: 'done', icon: doneSvg, aria: 'Done', area: '4 / 4', kind: 'done' },
    ])

    /** The race screen's button bar, shown above the keys. */
    let { children }: { children?: Snippet } = $props()

    const kindClass = {
        digit: 'bg-keypad-key',
        action: 'bg-keypad-action',
        done: 'bg-keypad-done',
    }
    // One text color per key, so two utilities never compete.
    function ink(k: Key) {
        if (k.kind === 'done') return 'text-white'
        return k.disabled ? 'text-muted-foreground' : 'text-foreground'
    }

    // Report our height so the page lays out above the keypad, as it does for the OS keyboard.
    function measure(el: HTMLElement) {
        // In two panes the keypad sits beside the rows and covers nothing.
        const beside = window.matchMedia?.(WIDE_QUERY)
        const report = () => reportKeypadHeight(beside?.matches ? 0 : Math.round(el.getBoundingClientRect().height))
        const ro = new ResizeObserver(report)
        ro.observe(el)
        report()
        return { destroy: () => { ro.disconnect(); setCustomKeyboardHeight(0) } }
    }

    // Keep focus (and the caret) in the field: nothing on the keypad, bar included, may take focus.
    // Cancelling pointerdown and mousedown once here covers every key, bar button and gap, because
    // both events bubble and the browser moves focus as their default action.
    function keepFocus(e: Event) {
        e.preventDefault()
    }
</script>

{#if numberPadShowing()}
    <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
    <div
        use:measure
        data-cy="number-pad"
        role="group"
        aria-label="Number keypad"
        onpointerdown={keepFocus}
        onmousedown={keepFocus}
        class="fixed inset-x-0 bottom-0 z-40 wide:left-1/2 wide:[--safe-left:0px] bg-keypad-tray safe-x pb-(--safe-bottom)">
        <div class="mx-auto flex max-w-[560px] flex-col gap-[6px] p-[6px]">
        {@render children?.()}
        <div class="grid grid-cols-4 gap-[6px]">
            {#each keys as k (k.key)}
                <button
                    type="button"
                    data-cy="pad-{k.key}"
                    aria-label={k.aria}
                    aria-disabled={k.disabled ? 'true' : undefined}
                    style="grid-area: {k.area}"
                    class="flex h-[52px] items-center justify-center rounded-[8px] shadow-[0_1px_0_rgba(0,0,0,0.3)] {kindClass[k.kind]} {ink(k)}"
                    onclick={() => press(k.key)}>
                    {#if k.icon}
                        {@html k.icon}
                    {:else}
                        <span class="mono text-[26px] leading-none font-medium">{k.label}</span>
                    {/if}
                </button>
            {/each}
        </div>
        </div>
    </div>
{/if}
