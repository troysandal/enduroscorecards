<script lang="ts">
    // The in-app number keypad: shown while a NumberInput has focus on a touch screen held upright.
    // Logic lives in lib/numberPad.svelte.ts; see DESIGN.md "Number keypad".
    //
    //   1 2 3 ↑          1 2 3 ↑
    //   4 5 6 ↓          4 5 6 ↓
    //   7 8 9 ⌫          7 8 9 ⌫
    //   − [ 0 ] ✓        [  0  ] ✓     (field without minus)
    //
    // The race screen's button bar (Add, Delete, Reset, Photo) is this keypad's top row and exists only
    // while the keypad does. The open editor registers what the buttons do with the KeyboardCoordinator
    // App puts in context (lib/keyboardCoordinator.svelte.ts); the bar reads the rest from its view model.
    //
    // Sizes are px on purpose, not rem: like the iOS and Android keyboards, the keypad does not grow
    // or shrink with the OS text size (DESIGN.md "Text scaling" lists this exception). 52px keys
    // stay above the 44pt tap target at every text size.
    import { numberPad, numberPadShowing, press, reportKeypadHeight, type PadKey } from '../lib/numberPad.svelte'
    import { setCustomKeyboardHeight } from '../lib/keyboardState.svelte'
    import { getKeyboardContext } from '../lib/keyboardCoordinator.svelte'
    import plusSvg from '../assets/plus.svg?raw'
    import trashSvg from '../assets/trash.svg?raw'
    import cameraSvg from '../assets/camera.svg?raw'
    import photoSvg from '../assets/photo.svg?raw'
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

    // The button bar. Delete is aria-disabled, never `disabled`: a disabled button gets no pointerdown, so
    // keepFocus couldn't stop the browser moving focus off the field and tapping it would close the keypad.
    // Delete needs a row to act on (the editor's canDelete: a row has focus) and keeps the card at
    // one row or more, so there is always a field to bring the keypad back.
    const coordinator = getKeyboardContext()
    const editor = $derived(coordinator.activeEditor)
    const noun = $derived(editor?.viewModel.race.raceType === 'sprint' ? 'test' : 'check')
    const canDelete = $derived(!!editor?.canDelete)
    const hasPhoto = $derived(!!editor?.viewModel.race.imagePath)
    const canScan = $derived(!hasPhoto && !!editor?.photo?.canScan())
    const barButton = 'flex-1 min-h-touch px-4 rounded-md text-sm font-medium flex items-center justify-center active:scale-95 transition'
    const quietButton = `${barButton} border border-border bg-keypad-key text-muted-foreground hover:text-foreground`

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
        const report = () => reportKeypadHeight(Math.round(el.getBoundingClientRect().height))
        const ro = new ResizeObserver(report)
        ro.observe(el)
        report()
        return { destroy: () => { ro.disconnect(); setCustomKeyboardHeight(0) } }
    }

    // Keep focus (and the caret) in the field: a key must never take focus.
    function keepFocus(e: Event) {
        e.preventDefault()
    }
</script>

{#if numberPadShowing()}
    <div
        use:measure
        data-cy="number-pad"
        role="group"
        aria-label="Number keypad"
        class="fixed inset-x-0 bottom-0 z-40 bg-keypad-tray safe-x pb-(--safe-bottom)">
        <div class="mx-auto flex max-w-[560px] flex-col gap-[6px] p-[6px]">
        {#if editor}
            <div data-cy="race-bar" class="flex gap-[6px]">
                <button
                    type="button"
                    data-cy="add-{noun}"
                    aria-label="Add {noun}"
                    class="{barButton} bg-primary text-primary-foreground hover:opacity-90"
                    onpointerdown={keepFocus}
                    onmousedown={keepFocus}
                    onclick={() => editor.addRow()}>
                    {@html plusSvg}
                </button>
                <button
                    type="button"
                    data-cy="delete-{noun}"
                    aria-label="Delete {noun}"
                    aria-disabled={canDelete ? undefined : 'true'}
                    class="btn-trash text-sm font-medium bg-keypad-key rounded-md aria-disabled:text-muted-foreground aria-disabled:opacity-50 transition"
                    onpointerdown={keepFocus}
                    onmousedown={keepFocus}
                    onclick={() => { if (canDelete) editor.deleteRow() }}>
                    {@html trashSvg}
                </button>
                <button
                    type="button"
                    data-cy="reset-card"
                    class={quietButton}
                    onpointerdown={keepFocus}
                    onmousedown={keepFocus}
                    onclick={() => editor.resetCard()}>
                    Reset
                </button>
                {#if hasPhoto}
                    <button
                        type="button"
                        data-cy="view-photo"
                        aria-label="View photo"
                        class={quietButton}
                        onpointerdown={keepFocus}
                        onmousedown={keepFocus}
                        onclick={() => editor.photo?.showOrTake()}>
                        {@html photoSvg}
                    </button>
                {:else if canScan}
                    <button
                        type="button"
                        data-cy="scan-button"
                        aria-label="Scan"
                        class={quietButton}
                        onpointerdown={keepFocus}
                        onmousedown={keepFocus}
                        onclick={() => editor.photo?.showOrTake()}>
                        {@html cameraSvg}
                    </button>
                {/if}
            </div>
        {/if}
        <div class="grid grid-cols-4 gap-[6px]">
            {#each keys as k (k.key)}
                <button
                    type="button"
                    data-cy="pad-{k.key}"
                    aria-label={k.aria}
                    aria-disabled={k.disabled ? 'true' : undefined}
                    style="grid-area: {k.area}"
                    class="flex h-[52px] items-center justify-center rounded-[8px] shadow-[0_1px_0_rgba(0,0,0,0.3)] {kindClass[k.kind]} {ink(k)}"
                    onpointerdown={keepFocus}
                    onmousedown={keepFocus}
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
