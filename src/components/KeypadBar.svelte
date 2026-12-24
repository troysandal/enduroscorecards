<script lang="ts">
    // The race screen's button bar (Add, Delete, Reset, Photo): the top row of the number keypad
    // (components/NumberPad.svelte), so it exists only while the keypad does. EditPage renders it
    // inside the pad and wires the buttons to the open editor. Its Delete, Photo and Scan icons
    // follow the OS (lib/platformIcons.ts).
    import plusSvg from '../assets/plus.svg?raw'
    import { icons } from '../lib/platformIcons'

    interface Props {
        /** What a row is called on this card: 'check' (time keeper) or 'test' (sprint). */
        noun: 'check' | 'test'
        /** A row has focus and the card has more than one: Delete can act. */
        canDelete: boolean
        /** The card has a photo to view, can be scanned, or neither. */
        photoButton: 'view' | 'scan' | null
        onAdd: () => void
        onDelete: () => void
        onReset: () => void
        onPhoto: () => void
    }

    let { noun, canDelete, photoButton, onAdd, onDelete, onReset, onPhoto }: Props = $props()

    // Delete is aria-disabled, never `disabled`: a disabled button gets no pointerdown, so keepFocus
    // couldn't stop the browser moving focus off the field and tapping it would close the keypad.
    // It needs a row to act on and keeps the card at one row or more, so there is always a field to
    // bring the keypad back.
    const barButton = 'flex-1 min-h-touch px-4 rounded-md text-sm font-medium flex items-center justify-center active:scale-95 transition'
    const quietButton = `${barButton} border border-border bg-keypad-key text-muted-foreground hover:text-foreground`

    // Keep focus (and the caret) in the field: a button must never take focus.
    function keepFocus(e: Event) {
        e.preventDefault()
    }
</script>

<div data-cy="race-bar" class="flex gap-[6px]">
    <button
        type="button"
        data-cy="add-{noun}"
        aria-label="Add {noun}"
        class="{barButton} bg-primary text-primary-foreground hover:opacity-90"
        onpointerdown={keepFocus}
        onmousedown={keepFocus}
        onclick={onAdd}>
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
        onclick={() => { if (canDelete) onDelete() }}>
        {@html icons.trash}
    </button>
    <button
        type="button"
        data-cy="reset-card"
        class={quietButton}
        onpointerdown={keepFocus}
        onmousedown={keepFocus}
        onclick={onReset}>
        Reset
    </button>
    {#if photoButton === 'view'}
        <button
            type="button"
            data-cy="view-photo"
            aria-label="View photo"
            class={quietButton}
            onpointerdown={keepFocus}
            onmousedown={keepFocus}
            onclick={onPhoto}>
            {@html icons.photo}
        </button>
    {:else if photoButton === 'scan'}
        <button
            type="button"
            data-cy="scan-button"
            aria-label="Scan"
            class={quietButton}
            onpointerdown={keepFocus}
            onmousedown={keepFocus}
            onclick={onPhoto}>
            {@html icons.camera}
        </button>
    {/if}
</div>
