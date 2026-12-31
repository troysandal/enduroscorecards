<script lang="ts">
  import Sheet from './Sheet.svelte';
  import { icons } from '../lib/platformIcons';
  import type { PhotoSource } from '../lib/scanCard';

  interface Props {
    onPick: (source: PhotoSource) => void;
    onClose: () => void;
  }

  let { onPick, onClose }: Props = $props();

  const option =
    'w-full min-h-touch flex items-center justify-center gap-2 rounded-lg border border-border bg-card text-foreground font-medium text-sm px-4';
</script>

<Sheet title="Score card photo" labelledBy="photo-source-title" dataCy="photo-source" {onClose}>
  <div class="px-4 pt-4 md:px-6 flex flex-col gap-2">
    <h2
      id="photo-source-title"
      class="font-display text-lg font-extrabold tracking-tight mb-2 text-foreground"
    >
      Add a photo
    </h2>
    <button
      type="button"
      onclick={() => onPick('camera')}
      data-cy="photo-source-camera"
      class={option}
    >
      {@html icons.camera}
      Take Photo
    </button>
    <button
      type="button"
      onclick={() => onPick('library')}
      data-cy="photo-source-library"
      class={option}
    >
      {@html icons.photo}
      Choose from Library
    </button>
  </div>
  <button
    onclick={onClose}
    data-cy="photo-source-cancel"
    data-autofocus
    class="mt-2 mb-2 min-h-touch w-full text-xs font-extrabold hover:text-foreground transition-colors"
  >
    Cancel
  </button>
</Sheet>
