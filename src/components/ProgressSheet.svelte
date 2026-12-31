<script lang="ts">
  // A sheet with a spinner, for work that takes a moment and can be abandoned: a scan, the attachments of a
  // feedback mail. Every way of closing it (the Cancel button, a tap outside, Escape, Android Back) calls
  // `onCancel`. See DESIGN.md "Sheets and dialogs".
  import Sheet from './Sheet.svelte';

  interface Props {
    title: string;
    message: string;
    dataCy: string;
    /** The Cancel button's `data-cy`. */
    cancelCy: string;
    onCancel: () => void;
  }

  let { title, message, dataCy, cancelCy, onCancel }: Props = $props();
  const titleId = $derived(`${dataCy}-title`);
</script>

<Sheet {title} labelledBy={titleId} {dataCy} onClose={onCancel}>
  <div class="px-4 pt-4 pb-1 md:px-6 flex items-center gap-3">
    <div
      class="h-6 w-6 shrink-0 animate-spin rounded-full border-2 border-border border-t-primary motion-reduce:animate-none"
      aria-hidden="true"
    ></div>
    <div role="status">
      <h2 id={titleId} class="font-display text-lg font-extrabold tracking-tight text-foreground">
        {title}
      </h2>
      <p class="mt-1 text-sm text-muted-foreground">{message}</p>
    </div>
  </div>
  <div class="flex flex-col-reverse gap-2 px-4 pt-4 pb-4 md:flex-row md:justify-end md:px-6">
    <button
      type="button"
      data-cy={cancelCy}
      data-autofocus
      class="min-h-touch rounded-md border border-border px-4 text-sm font-medium text-foreground"
      onclick={onCancel}
    >
      Cancel
    </button>
  </div>
</Sheet>
