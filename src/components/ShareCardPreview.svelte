<script lang="ts">
  import { onDestroy } from 'svelte';
  import { pinchZoom } from '../lib/pinchZoom';
  import { icons } from '../lib/platformIcons';
  import Sheet from './Sheet.svelte';

  interface Props {
    /** The rendered score card. */
    image: Blob;
    onShare: () => void;
    onClose: () => void;
  }

  let { image, onShare, onClose }: Props = $props();

  // Made once: the sheet is mounted anew for each preview.
  // svelte-ignore state_referenced_locally
  const src = URL.createObjectURL(image);
  onDestroy(() => URL.revokeObjectURL(src));
</script>

<Sheet title="Score card preview" size="full" tone="dark" dataCy="share-preview" {onClose}>
  <button
    onclick={onClose}
    data-cy="close-preview"
    data-autofocus
    aria-label="Close"
    class="absolute top-2 right-2 z-10 size-touch rounded-full bg-black/60 text-white flex items-center justify-center"
  >
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      stroke="currentColor"
      stroke-width="1.75"
      stroke-linecap="round"
      stroke-linejoin="round"
    >
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
  </button>
  <div class="flex-1 min-h-0 p-2 flex">
    <!-- Pinch, pan and double-tap to zoom, as in the photo viewer. -->
    <div
      use:pinchZoom
      class="flex-1 min-w-0 overflow-hidden flex items-center justify-center touch-none select-none"
    >
      <img
        {src}
        alt="Score card"
        data-cy="preview-image"
        draggable="false"
        class="max-h-full max-w-full object-contain"
      />
    </div>
  </div>
  <button
    onclick={onShare}
    data-cy="preview-share"
    class="m-3 flex min-h-touch items-center justify-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground"
  >
    {@html icons.share}
    Share
  </button>
</Sheet>
