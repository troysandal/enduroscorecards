<script lang="ts">
  // The libraries and fonts the app is built on, with their licenses. Opens over the About sheet.
  import Sheet from './Sheet.svelte';
  import { credits } from '../lib/credits';

  let { onClose }: { onClose: () => void } = $props();
</script>

<Sheet
  title="Open Source Credits"
  labelledBy="credits-title"
  dataCy="credits"
  size="tall"
  {onClose}
>
  <div class="min-h-0 flex-1 overflow-y-auto overscroll-contain px-8 pt-4">
    <h2
      id="credits-title"
      class="text-center font-display text-2xl font-extrabold tracking-tight text-foreground"
    >
      Open Source Credits
    </h2>
    <p class="mt-3 text-center text-base text-muted-foreground">
      We stand upon the shoulders of these Giants
    </p>
    <ul class="mt-6 flex flex-col divide-y divide-border">
      {#each credits as credit (credit.name)}
        <li data-cy="credit" class="py-3">
          <div class="flex items-baseline justify-between gap-3">
            <a
              href={credit.url}
              target="_blank"
              rel="noopener"
              class="text-base font-bold text-primary"
            >
              {credit.name}
            </a>
            <span class="shrink-0 text-sm text-muted-foreground">{credit.license}</span>
          </div>
          {#if credit.text}
            <details class="mt-1">
              <summary class="min-h-touch content-center text-sm text-muted-foreground">
                License
              </summary>
              <pre
                class="mono max-h-64 overflow-auto whitespace-pre-wrap pb-2 text-xs text-muted-foreground"
                >{credit.text}</pre>
            </details>
          {/if}
        </li>
      {/each}
    </ul>
  </div>
  <div class="shrink-0 px-6 py-4">
    <button
      type="button"
      data-cy="credits-done"
      data-autofocus
      onclick={onClose}
      class="min-h-touch w-full rounded-lg bg-primary text-sm font-bold text-primary-foreground pointer-coarse:outline-none!"
    >
      Done
    </button>
  </div>
</Sheet>
