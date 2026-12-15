<script lang="ts">
  // The Edit header's ≡ button and its dropdown: card-level actions. Touch first: opening it moves no
  // focus and there is no arrow-key navigation. See DESIGN.md "Navigation".
  import { onMount } from 'svelte'
  import type { Race } from '../models/race'
  import { baseFeedbackInfo, feedbackHref, getFeedbackInfo } from '../lib/feedback'
  import { iconPlatform, icons } from '../lib/platformIcons'
  import { isTopSheet, registerSheet } from '../lib/sheets'
  import menuSvg from '../assets/menu.svg?raw'
  import previewSvg from '../assets/preview.svg?raw'
  import resetSvg from '../assets/reset.svg?raw'
  import feedbackSvg from '../assets/feedback.svg?raw'

  interface Props {
    race: Race
    /** This device can scan a card. */
    canScan: boolean
    onPhoto: () => void
    onShare: () => void
    onPreview: () => void
    onReset: () => void
    onDelete: () => void
  }

  let { race, canScan, onPhoto, onShare, onPreview, onReset, onDelete }: Props = $props()

  let open = $state(false)
  let sheetId = 0
  let info = $state(baseFeedbackInfo())
  onMount(async () => { info = await getFeedbackInfo() })

  // Built only while open, so it carries the card as it is on screen.
  const href = $derived(open ? feedbackHref(info, race) : undefined)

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

  function choose(action: () => void) {
    open = false
    action()
  }

  function onKeydown(event: KeyboardEvent) {
    if (!open || event.key !== 'Escape' || !isTopSheet(sheetId)) return
    event.preventDefault()
    open = false
  }

  // Native menu text sizes: 17pt on iOS, 16sp on Android.
  const textSize = iconPlatform() === 'ios' ? 'text-[1.0625rem] leading-6' : 'text-base'
  const item = `flex w-full min-h-touch items-center gap-3 px-4 text-left font-medium ${textSize}`
</script>

<svelte:window onkeydown={onKeydown} />

{#snippet separator()}
  <div role="separator" class="my-1 border-t border-border"></div>
{/snippet}

<div class="relative shrink-0">
  <button
    type="button"
    data-cy="edit-menu-button"
    aria-label="More actions"
    aria-haspopup="menu"
    aria-expanded={open}
    class="flex size-touch items-center justify-center rounded-md bg-secondary text-secondary-foreground"
    onclick={toggle}
  >
    {@html menuSvg}
  </button>

  {#if open}
    <!-- Swallows the tap that closes the menu, so it doesn't also hit what is underneath. -->
    <div data-cy="edit-menu-backdrop" class="fixed inset-0 z-40" role="presentation" onclick={() => { open = false }}></div>
    <div
      data-cy="edit-menu"
      role="menu"
      aria-label="Score card actions"
      class="absolute right-0 top-full z-50 mt-2 w-56 max-h-[calc(100dvh-6rem)] overflow-y-auto rounded-lg border border-border bg-card py-1 text-foreground shadow-lg"
    >
      {#if race.imagePath || canScan}
        <button type="button" role="menuitem" data-cy="menu-photo" class="{item} active:bg-secondary" onclick={() => choose(onPhoto)}>
          {@html race.imagePath ? icons.photo : icons.camera}
          Photo
        </button>
      {/if}
      <button type="button" role="menuitem" data-cy="menu-share" class="{item} active:bg-secondary" onclick={() => choose(onShare)}>
        {@html icons.share}
        Share
      </button>
      <button type="button" role="menuitem" data-cy="menu-preview" class="{item} active:bg-secondary" onclick={() => choose(onPreview)}>
        {@html previewSvg}
        Preview
      </button>
      {@render separator()}
      <button type="button" role="menuitem" data-cy="menu-reset" class="{item} active:bg-secondary" onclick={() => choose(onReset)}>
        {@html resetSvg}
        Reset Card
      </button>
      <button type="button" role="menuitem" data-cy="menu-delete" class="{item} text-destructive active:bg-secondary" onclick={() => choose(onDelete)}>
        {@html icons.trash}
        Delete Card
      </button>
      {@render separator()}
      <!-- Close after the tap: a link removed from the page during its own click doesn't open. -->
      <a role="menuitem" data-cy="menu-feedback" class="{item} active:bg-secondary" {href} onclick={() => setTimeout(() => { open = false })}>
        {@html feedbackSvg}
        Feedback
      </a>
    </div>
  {/if}
</div>
