<script lang="ts">
  // Leave a tip, or get the gold logo back after a reinstall. Opened from About and from the Home menu,
  // on iOS and Android only. See DESIGN.md "Tips".
  import { onMount } from 'svelte';
  import AppLogo from './AppLogo.svelte';
  import Sheet from './Sheet.svelte';
  import { alertDialog, type AlertOptions } from '../lib/dialogs.svelte';
  import {
    buyTip,
    cleanUp,
    restoreTips,
    tips,
    type BuyResult,
    type RestoreResult,
  } from '../lib/tips.svelte';

  let { onClose }: { onClose: () => void } = $props();

  // A pending tip may have been approved while the app stayed open: launch and resume check too
  onMount(() => void cleanUp());

  // Cancelling says nothing: the user just did it.
  const MESSAGES: Record<Exclude<BuyResult, 'cancelled'>, AlertOptions> = {
    thanks: { title: 'Thank you!', message: 'Your tip helps keep the app running.' },
    pending: {
      title: 'Tip pending',
      message: 'Your tip is waiting for approval. Nothing else to do.',
    },
    failed: {
      title: 'Tip not sent',
      message: "The tip didn't go through. Please try again later.",
    },
  };

  const RESTORE_MESSAGES: Record<RestoreResult, AlertOptions> = {
    restored: { title: 'Thank you!', message: 'Your tip was found. Your gold logo is back.' },
    none: { title: 'No tips found', message: 'No earlier tips were found for this store account.' },
    failed: {
      title: "Couldn't restore",
      message: "Couldn't check for earlier tips. Please try again later.",
    },
  };

  // Shown even if the sheet was closed meanwhile: money may have been spent.
  async function buy(id: string) {
    const result = await buyTip(id);
    if (result && result !== 'cancelled') {
      await alertDialog(MESSAGES[result]);
    }
  }

  async function restore() {
    const result = await restoreTips();
    if (result) {
      await alertDialog(RESTORE_MESSAGES[result]);
    }
  }

  const busy = $derived(tips.buying !== null || tips.restoring);
</script>

<Sheet title="Tip Me!" labelledBy="tip-title" dataCy="tip-sheet" {onClose}>
  <div class="min-h-0 flex-1 overflow-y-auto overscroll-contain px-8 pt-6">
    <div class="flex items-center justify-center gap-3">
      <AppLogo class="size-12 rounded-[22%] border-2" />
      <h2
        id="tip-title"
        class="font-display text-2xl font-extrabold tracking-tight text-foreground"
      >
        Tip Me!
      </h2>
    </div>
    <p class="mt-4 text-base text-muted-foreground">
      Keeping this app running takes time and money. If it helps you, a tip helps me. Every feature
      stays free, and tippers get a gold logo.
    </p>
    <!-- Side by side, or stacked when large text needs the width: the basis is in rem. -->
    <div class="mt-6 flex flex-wrap gap-3">
      {#each tips.products as tip (tip.id)}
        <button
          type="button"
          data-cy="tip-buy"
          disabled={busy}
          onclick={() => buy(tip.id)}
          class="flex min-h-touch flex-1 basis-32 flex-col items-center justify-center rounded-lg border-2 border-primary px-3 py-3 text-foreground disabled:opacity-50"
        >
          <span class="text-center text-base font-medium">{tip.label}</span>
          <span class="text-xl font-bold tabular-nums">{tip.price}</span>
        </button>
      {/each}
    </div>
    <button
      type="button"
      data-cy="tip-restore"
      disabled={busy}
      onclick={restore}
      class="mt-1 min-h-touch w-full text-sm font-medium text-primary disabled:opacity-50"
    >
      Restore Purchases
    </button>
  </div>
  <div class="shrink-0 px-6 py-4">
    <button
      type="button"
      data-cy="tip-done"
      data-autofocus
      onclick={onClose}
      class="min-h-touch w-full rounded-lg bg-primary text-sm font-bold text-primary-foreground pointer-coarse:outline-none!"
    >
      Done
    </button>
  </div>
</Sheet>
