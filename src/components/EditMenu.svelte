<script lang="ts">
  // The Edit header's ≡ button and its dropdown: card-level actions. See DESIGN.md "Navigation".
  import { onMount } from 'svelte';
  import type { Race } from '../models/race';
  import { baseFeedbackInfo, feedbackHref, getFeedbackInfo } from '../lib/feedback';
  import { mail } from '../lib/mail.svelte';
  import { icons } from '../lib/platformIcons';
  import HeaderMenu from './HeaderMenu.svelte';
  import menuSvg from '../assets/menu.svg?raw';
  import previewSvg from '../assets/preview.svg?raw';
  import resetSvg from '../assets/reset.svg?raw';
  import helpSvg from '../assets/help.svg?raw';
  import feedbackSvg from '../assets/feedback.svg?raw';

  interface Props {
    race: Race;
    /** This device can scan a card. */
    canScan: boolean;
    onPhoto: () => void;
    onShare: () => void;
    onPreview: () => void;
    onHelp: () => void;
    /** Feedback through the native composer, with attachments (used when `mail.canCompose`). */
    onFeedback: () => void;
    onReset: () => void;
    onDelete: () => void;
  }

  let { race, canScan, onPhoto, onShare, onPreview, onHelp, onFeedback, onReset, onDelete }: Props =
    $props();

  let open = $state(false);
  let info = $state(baseFeedbackInfo());
  onMount(async () => {
    info = await getFeedbackInfo();
  });

  // Built only while open, so it carries the card as it is on screen.
  const href = $derived(open ? feedbackHref(info, race) : undefined);
</script>

<HeaderMenu dataCy="edit-menu" buttonLabel="More actions" menuLabel="Score card actions" bind:open>
  {#snippet button()}{@html menuSvg}{/snippet}
  {#snippet children({ item, close, separator })}
    {#if race.imagePath || canScan}
      <button
        type="button"
        role="menuitem"
        data-cy="menu-photo"
        class={item}
        onclick={() => {
          close();
          onPhoto();
        }}
      >
        {@html race.imagePath ? icons.photo : icons.camera}
        Photo
      </button>
    {/if}
    <button
      type="button"
      role="menuitem"
      data-cy="menu-share"
      class={item}
      onclick={() => {
        close();
        onShare();
      }}
    >
      {@html icons.share}
      Share
    </button>
    <button
      type="button"
      role="menuitem"
      data-cy="menu-preview"
      class={item}
      onclick={() => {
        close();
        onPreview();
      }}
    >
      {@html previewSvg}
      Preview
    </button>
    {@render separator()}
    <button
      type="button"
      role="menuitem"
      data-cy="menu-reset"
      class={item}
      onclick={() => {
        close();
        onReset();
      }}
    >
      {@html resetSvg}
      Reset Card
    </button>
    <button
      type="button"
      role="menuitem"
      data-cy="menu-delete"
      class="{item} text-destructive"
      onclick={() => {
        close();
        onDelete();
      }}
    >
      {@html icons.trash}
      Delete Card
    </button>
    {@render separator()}
    <button
      type="button"
      role="menuitem"
      data-cy="menu-help"
      class={item}
      onclick={() => {
        close();
        onHelp();
      }}
    >
      {@html helpSvg}
      Help
    </button>
    {#if mail.canCompose}
      <button
        type="button"
        role="menuitem"
        data-cy="menu-feedback"
        class={item}
        onclick={() => {
          close();
          onFeedback();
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
        {href}
        onclick={() => setTimeout(close)}
      >
        {@html feedbackSvg}
        Feedback
      </a>
    {/if}
  {/snippet}
</HeaderMenu>
