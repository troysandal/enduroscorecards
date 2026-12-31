<script lang="ts">
  // Shown instead of Home while the saved score cards can't be used (see loadDB in db/database.ts).
  // Nothing is saved from here except by Start fresh, which keeps the old file.
  import AppLogo from '../components/AppLogo.svelte';
  import SafeAreaTop from '../components/SafeAreaTop.svelte';
  import type { LoadProblem } from '../db/database';
  import {
    baseFeedbackInfo,
    contactHref,
    FEEDBACK_EMAIL,
    sendUnreadableFile,
  } from '../lib/feedback';
  import { getRunMode } from '../platform';
  import { alertDialog, confirmDialog } from '../lib/dialogs.svelte';

  interface Props {
    problem: LoadProblem;
    /** Loads again. This page goes away if that works. */
    onRetry: () => Promise<void>;
    /** Rejects if the old file could not be kept, and then nothing has changed. */
    onStartFresh: () => Promise<void>;
  }

  let { problem, onRetry, onStartFresh }: Props = $props();

  const native = getRunMode() === 'native';

  // One thing at a time: a retry must not finish in the middle of starting fresh.
  let busy = $state(false);
  const run = async (job: () => Promise<void>) => {
    if (busy) {
      return;
    }
    busy = true;
    try {
      await job();
    } finally {
      busy = false;
    }
  };

  const retry = () =>
    run(async () => {
      await onRetry();
      failedAgain = true;
    });
  // Without this a retry that fails looks like a dead button.
  let failedAgain = $state(false);

  const startFresh = () =>
    run(async () => {
      const confirmed = await confirmDialog({
        title: 'Start fresh?',
        message:
          'You will start with no score cards. The old file is kept on this device, but the app will no longer show the cards in it, or be able to email it. If you want our help with it, email it to us first.',
        confirmLabel: 'Start fresh',
        destructive: true,
      });
      if (!confirmed) {
        return;
      }
      try {
        await onStartFresh();
      } catch (error) {
        console.error('could not start fresh', error);
        await alertDialog({
          title: "Couldn't start fresh",
          message: 'The old file could not be set aside, so nothing was changed.',
        });
      }
    });
</script>

<div
  data-cy="recovery"
  class="h-app flex flex-col bg-background max-w-2xl w-full mx-auto overflow-hidden safe-x safe-bottom-edge"
>
  <SafeAreaTop />
  <main class="min-h-0 flex-1 overflow-y-auto overscroll-contain px-8">
    <div class="flex min-h-full flex-col items-center justify-center py-6 text-center">
      <AppLogo class="size-20 rounded-[22%] border-3" />
      <h1
        data-cy="recovery-title"
        class="mt-5 font-display text-2xl font-extrabold tracking-tight text-foreground"
      >
        {problem === 'newer' ? 'Update Enduro Score Cards' : 'Database Issue'}
      </h1>
      {#if problem === 'newer'}
        <p class="mt-3 text-base text-muted-foreground">
          Your score cards are safe, but they were saved by a newer version of the app. Install the
          latest version to open them.
        </p>
      {:else}
        <!-- Short, so that it fits above the buttons without scrolling at the largest text size. -->
        <p class="mt-3 text-base text-muted-foreground">
          Your score cards can't be read. Nothing has been changed.
        </p>
        {#if native}
          <p class="mt-3 text-base text-muted-foreground">
            <!-- The address is for the share sheet, which can't fill it in. -->
            Need help? Email the file, with all your cards, to
            <span class="select-text wrap-break-word text-foreground">{FEEDBACK_EMAIL}</span>.
          </p>
        {/if}
        {#if failedAgain}
          <p
            data-cy="recovery-failed-again"
            role="status"
            class="mt-3 text-base font-medium text-foreground"
          >
            Still can't be read.
          </p>
        {/if}
      {/if}
    </div>
  </main>
  {#if problem === 'unreadable'}
    <footer class="shrink-0">
      <div class="flex flex-col gap-2 px-6 py-4">
        <button
          type="button"
          data-cy="recovery-retry"
          disabled={busy}
          onclick={retry}
          class="min-h-touch w-full rounded-lg bg-primary text-sm font-bold text-primary-foreground disabled:opacity-50"
        >
          Try again
        </button>
        {#if native}
          <button
            type="button"
            data-cy="recovery-email"
            disabled={busy}
            onclick={() => run(sendUnreadableFile)}
            class="min-h-touch w-full rounded-lg border border-border text-sm font-medium text-foreground disabled:opacity-50"
          >
            Email us the file
          </button>
        {:else}
          <!-- A mailto: link can't carry the file, but the web is only for testing. -->
          <a
            data-cy="recovery-email"
            href={contactHref(baseFeedbackInfo())}
            class="flex min-h-touch w-full items-center justify-center rounded-lg border border-border text-sm font-medium text-foreground"
          >
            Email us
          </a>
        {/if}
        <button
          type="button"
          data-cy="recovery-start-fresh"
          disabled={busy}
          onclick={startFresh}
          class="min-h-touch w-full rounded-lg border border-border text-sm font-medium text-destructive disabled:opacity-50"
        >
          Start fresh
        </button>
      </div>
    </footer>
  {/if}
</div>
