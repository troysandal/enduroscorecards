<script lang="ts">
  // The dropdown shared by the Edit header (card actions) and the Home header (app actions): the
  // button, the backdrop and the panel. Touch first: opening it moves no focus and there is no
  // arrow-key navigation. See DESIGN.md "Navigation".
  import type { Snippet } from 'svelte'
  import { iconPlatform } from '../lib/platformIcons'
  import { isTopSheet, registerSheet } from '../lib/sheets'

  export interface MenuParts {
    /** Classes for a menu row (a button or a link). */
    item: string
    close: () => void
    separator: Snippet
  }

  interface Props {
    /** Prefix of the data-cy names: `<dataCy>-button`, `<dataCy>-backdrop` and `<dataCy>` for the panel. */
    dataCy: string
    buttonLabel: string
    menuLabel: string
    buttonClass?: string
    /** Whether the menu is showing. Bind it to build things (a link) only while open. */
    open?: boolean
    button: Snippet
    children: Snippet<[MenuParts]>
  }

  let { dataCy, buttonLabel, menuLabel, buttonClass = 'bg-secondary text-secondary-foreground', open = $bindable(false), button, children }: Props = $props()

  let sheetId = 0

  // Android Back and Escape close the menu before anything else (lib/sheets).
  $effect(() => {
    if (!open) return
    const registration = registerSheet(() => { open = false })
    sheetId = registration.id
    return registration.unregister
  })

  function toggle() {
    // Put the keyboard or number pad away, so it can't cover the menu.
    if (!open) (document.activeElement as HTMLElement | null)?.blur()
    open = !open
  }

  function close() {
    open = false
  }

  function onKeydown(event: KeyboardEvent) {
    if (!open || event.key !== 'Escape' || !isTopSheet(sheetId)) return
    event.preventDefault()
    open = false
  }

  // Native menu text sizes: 17pt on iOS, 16sp on Android.
  const textSize = iconPlatform() === 'ios' ? 'text-[1.0625rem] leading-6' : 'text-base'
  const item = `flex w-full min-h-touch items-center gap-3 px-4 text-left font-medium ${textSize} active:bg-secondary disabled:text-muted-foreground disabled:opacity-60 disabled:active:bg-transparent`
</script>

<svelte:window onkeydown={onKeydown} />

{#snippet separator()}
  <div role="separator" class="my-1 border-t border-border"></div>
{/snippet}

<div class="relative shrink-0">
  <button
    type="button"
    data-cy="{dataCy}-button"
    aria-label={buttonLabel}
    aria-haspopup="menu"
    aria-expanded={open}
    class="flex size-touch items-center justify-center rounded-md {buttonClass}"
    onclick={toggle}
  >
    {@render button()}
  </button>

  {#if open}
    <!-- Swallows the tap that closes the menu, so it doesn't also hit what is underneath. -->
    <div data-cy="{dataCy}-backdrop" class="fixed inset-0 z-40" role="presentation" onclick={close}></div>
    <div
      data-cy={dataCy}
      role="menu"
      aria-label={menuLabel}
      class="absolute right-0 top-full z-50 mt-2 w-56 max-h-[calc(100dvh-6rem)] overflow-y-auto rounded-lg border border-border bg-card py-1 text-foreground shadow-lg"
    >
      {@render children({ item, close, separator })}
    </div>
  {/if}
</div>
