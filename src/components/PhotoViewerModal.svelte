<script lang="ts">
  import { onMount } from 'svelte';
  import { imageUrl } from '../lib/photos';
  import { pinchZoom } from '../lib/pinchZoom';
  import Sheet from './Sheet.svelte';
  import { icons } from '../lib/platformIcons';

  interface Props {
    imagePath: string;
    onClose: () => void;
    onRetake?: () => void;
    onDelete: () => void;
  }

  let { imagePath, onClose, onRetake, onDelete }: Props = $props();
  let src = $state('');
  let failed = $state(false);

  onMount(async () => {
    try {
      src = await imageUrl(imagePath);
    } catch {
      failed = true;
    }
  });
</script>

<Sheet title="Scanned time card" size="full" tone="dark" dataCy="photo-viewer" {onClose}>
  <button
    onclick={onClose}
    data-cy="close-photo"
    data-autofocus
    aria-label="Close"
    class="absolute top-2 right-2 z-10 size-touch rounded-full bg-white/15 text-white flex items-center justify-center"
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
    {#if failed}
      <p class="text-white text-sm m-auto">Photo not found.</p>
    {:else if src}
      <!-- Pinch, pan and double-tap to zoom (lib/pinchZoom.ts). touch-none hands the gestures to it. -->
      <div
        use:pinchZoom
        data-cy="photo-zoom"
        class="flex-1 min-w-0 overflow-hidden flex items-center justify-center touch-none select-none"
      >
        <img
          {src}
          alt="Scanned time card"
          draggable="false"
          class="max-h-full max-w-full object-contain"
          onerror={() => {
            failed = true;
          }}
        />
      </div>
    {/if}
  </div>
  <div class="m-3 flex gap-2">
    {#if onRetake}
      <button
        onclick={onRetake}
        data-cy="retake-photo"
        class="flex-1 min-h-touch px-4 rounded-md border border-white/40 text-white text-sm font-medium"
      >
        Retake
      </button>
    {/if}
    <button
      onclick={onDelete}
      data-cy="delete-photo"
      aria-label="Delete photo"
      class="btn-trash flex-1 border-white/40"
    >
      {@html icons.trash}
    </button>
  </div>
</Sheet>
