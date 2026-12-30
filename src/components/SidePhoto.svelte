<script lang="ts">
  // The card's photo beside its rows, in Edit's two-pane layout. When the card has no photo, or the photo's
  // file is missing, the whole panel is a button that adds one, on devices that can.
  import { imageUrl } from '../lib/photos'
  import { config } from '../lib/env'
  import { icons } from '../lib/platformIcons'

  interface Props {
    imagePath: string | undefined
    /** This device can take, pick or scan a photo. */
    canAdd: boolean
    onView: () => void
    onAdd: () => void
  }

  let { imagePath, canAdd, onView, onAdd }: Props = $props()

  // Derived, so the effect below runs only when the path itself changes: every Save makes a new view model.
  const path = $derived(imagePath)

  let src: string | undefined = $state()
  // The URL is made without checking that the file exists: only the image itself can tell.
  let status: 'loading' | 'loaded' | 'missing' = $state('loading')

  $effect(() => {
    src = undefined
    status = 'loading'
    if (!path) return
    let stale = false
    imageUrl(path).then(
      (url) => { if (!stale) src = url },
      () => { if (!stale) status = 'missing' }
    )
    return () => { stale = true }
  })

  // A removed image can still finish loading: ignore it.
  function settle(e: Event, result: 'loaded' | 'missing') {
    if ((e.currentTarget as HTMLImageElement).isConnected) status = result
  }

  const missing = $derived(!!imagePath && status === 'missing')
</script>

<div class="size-full p-2 pb-[calc(var(--safe-bottom)+0.5rem)]">
  {#if imagePath && !missing}
    {#if src}
      <button
        type="button"
        data-cy="side-photo"
        aria-label="View photo"
        class="block size-full bg-black"
        class:invisible={status !== 'loaded'}
        onclick={onView}
      >
        <img
          {src}
          alt="Scanned time card"
          draggable="false"
          class="size-full object-contain"
          onload={(e) => settle(e, 'loaded')}
          onerror={(e) => settle(e, 'missing')}
        />
      </button>
    {/if}
  {:else if missing || canAdd}
    <button
      type="button"
      data-cy={canAdd ? 'side-photo-add' : 'side-photo-missing'}
      class="size-full min-h-touch overflow-hidden flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-border text-sm text-muted-foreground"
      onclick={canAdd ? onAdd : onView}
    >
      {#if missing}<span>Photo not found</span>{/if}
      {#if canAdd}
        <span class="flex items-center gap-2 font-medium text-foreground">
          {@html icons.camera}
          {config.enableScanner ? 'Scan card' : 'Add photo'}
        </span>
      {/if}
    </button>
  {/if}
</div>
