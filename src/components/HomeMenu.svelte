<script lang="ts">
  // The Home header's menu: the app icon is the button, and it holds app-level actions.
  // Share (an App Store link) and Settings are planned but not built; add them here when they are.
  import { onMount, untrack } from 'svelte';
  import { baseFeedbackInfo, composeContact, contactHref, getFeedbackInfo } from '../lib/feedback';
  import { mail } from '../lib/mail.svelte';
  import { loadTips, tips } from '../lib/tips.svelte';
  import AppLogo from './AppLogo.svelte';
  import HeaderMenu from './HeaderMenu.svelte';
  import aboutSvg from '../assets/about.svg?raw';
  import tipSvg from '../assets/tip.svg?raw';
  import feedbackSvg from '../assets/feedback.svg?raw';

  let { onAbout, onTip }: { onAbout: () => void; onTip: () => void } = $props();

  let info = $state(baseFeedbackInfo());
  onMount(async () => {
    info = await getFeedbackInfo();
  });

  let open = $state(false);
  // Untracked: loadTips reads the tips it changes, and would run again each time the store answered.
  $effect(() => {
    if (open) {
      untrack(() => void loadTips());
    }
  });
</script>

<HeaderMenu dataCy="home-menu" buttonLabel="App menu" menuLabel="App menu" buttonClass="" bind:open>
  {#snippet button()}<AppLogo class="size-9 rounded-lg border-2" />{/snippet}
  {#snippet children({ item, close })}
    <button
      type="button"
      role="menuitem"
      data-cy="menu-about"
      class={item}
      onclick={() => {
        close();
        onAbout();
      }}
    >
      {@html aboutSvg}
      About
    </button>
    {#if tips.products.length}
      <button
        type="button"
        role="menuitem"
        data-cy="menu-tip"
        class={item}
        onclick={() => {
          close();
          onTip();
        }}
      >
        {@html tipSvg}
        Tip Me!
      </button>
    {/if}
    {#if mail.canCompose}
      <button
        type="button"
        role="menuitem"
        data-cy="menu-feedback"
        class={item}
        onclick={() => {
          close();
          void composeContact(info);
        }}
      >
        {@html feedbackSvg}
        Feedback
      </button>
    {:else}
      <!-- Close after the tap: a link removed from the page during its own click doesn't open. -->
      <a
        role="menuitem"
        data-cy="menu-feedback"
        class={item}
        href={contactHref(info)}
        onclick={() => setTimeout(close)}
      >
        {@html feedbackSvg}
        Feedback
      </a>
    {/if}
  {/snippet}
</HeaderMenu>
