<script lang="ts">
  import { type AnyRaceViewModel } from '../viewModels/viewModels.svelte';
  import EditMenu from './EditMenu.svelte';

  interface Props {
    onSave: () => void;
    onBack: () => void;
    viewModel: AnyRaceViewModel;
    canScan: boolean;
    onPhoto: () => void;
    onShare: () => void;
    onPreview: () => void;
    onHelp: () => void;
    onFeedback: () => void;
    onReset: () => void;
    onDelete: () => void;
  }

  let {
    onSave,
    onBack,
    viewModel,
    canScan,
    onPhoto,
    onShare,
    onPreview,
    onHelp,
    onFeedback,
    onReset,
    onDelete,
  }: Props = $props();

  function computeDirtyClass(isDirty: boolean) {
    if (isDirty) {
      return 'bg-destructive text-destructive-foreground hover:opacity-90';
    }
    return 'bg-green-600 text-white';
  }
  const isDirty: boolean = $derived(viewModel.isDirty);
  let dirtyClass = $derived(computeDirtyClass(isDirty));
</script>

<header
  class="shrink-0 border-b border-border bg-header px-4 py-3 flex items-center justify-between gap-3"
>
  <button
    onclick={onBack}
    data-cy="back-button"
    class="shrink-0 flex items-center gap-1.5 min-h-touch px-3 rounded-md font-medium hover:text-foreground transition-colors bg-secondary text-secondary-foreground"
    aria-label="Go back"
  >
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
      <path d="M10 3L5 8l5 5" stroke="currentColor" stroke-width="1.5" stroke-linecap="square" />
    </svg>
    Back
  </button>
  <div class="flex items-center gap-2">
    <button
      onclick={onSave}
      data-cy="save-button"
      class="shrink-0 flex items-center gap-1.5 text-sm font-medium min-h-touch px-3 rounded-md transition-all {dirtyClass}"
    >
      {#if !isDirty}
        <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
          <path d="M2 6l3 3 5-5" stroke="currentColor" stroke-width="1.5" stroke-linecap="square" />
        </svg>
        Saved
      {:else}
        <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
          <path
            d="M2 6.5l2.5 2.5L10 3"
            stroke="currentColor"
            stroke-width="1.5"
            stroke-linecap="square"
          />
        </svg>
        Save
      {/if}
    </button>
    <EditMenu
      race={viewModel.race}
      {canScan}
      {onPhoto}
      {onShare}
      {onPreview}
      {onHelp}
      {onFeedback}
      {onReset}
      {onDelete}
    />
  </div>
</header>
