<script lang="ts">
  // The Home menu's About: why the app exists, tips, privacy, how to reach us, and the credits.
  import { onMount } from 'svelte';
  import AppLogo from './AppLogo.svelte';
  import Sheet from './Sheet.svelte';
  import CreditsSheet from './CreditsSheet.svelte';
  import TipSheet from './TipSheet.svelte';
  import { baseFeedbackInfo, composeContact, contactHref, getFeedbackInfo } from '../lib/feedback';
  import { mail } from '../lib/mail.svelte';
  import { loadTips, tips } from '../lib/tips.svelte';
  import heartSvg from '../assets/heart.svg?raw';
  import tipSvg from '../assets/tip.svg?raw';
  import privacySvg from '../assets/privacy.svg?raw';
  import feedbackSvg from '../assets/feedback.svg?raw';
  import globeSvg from '../assets/globe.svg?raw';
  import githubSvg from '../assets/github.svg?raw';
  import creditsSvg from '../assets/credits.svg?raw';

  let { onClose }: { onClose: () => void } = $props();

  const WEBSITE = 'https://planettroy.com/enduroscorecards/';
  const PRIVACY = 'https://planettroy.com/enduroscorecards/privacy/';
  const GITHUB = 'https://github.com/troysandal/enduroscorecards';
  const STORY =
    'I love racing Enduros but not doing a bunch of Math after 5 hours on the bike just ' +
    'to verify my score was entered right. So I made this for both myself and the ' +
    'racing community. Hope you enjoy it!';

  let info = $state(baseFeedbackInfo());
  onMount(async () => {
    info = await getFeedbackInfo();
  });
  onMount(() => void loadTips());

  let showCredits = $state(false);
  let showTips = $state(false);
</script>

{#snippet row(icon: string, title: string, text: string, link: boolean = false)}
  <span class="mt-0.5 shrink-0 text-primary [&>svg]:size-7">{@html icon}</span>
  <div class="min-w-0">
    <h3 class="text-base font-bold text-foreground">{title}</h3>
    <p
      class="text-base wrap-break-word {link ? 'text-primary underline' : 'text-muted-foreground'}"
    >
      {text}
    </p>
  </div>
{/snippet}

{#snippet chevron()}
  <svg
    class="mt-1.5 ml-auto shrink-0 text-muted-foreground"
    width="14"
    height="14"
    viewBox="0 0 14 14"
    fill="none"
    aria-hidden="true"
  >
    <path
      d="M5 2l5 5-5 5"
      stroke="currentColor"
      stroke-width="1.5"
      stroke-linecap="round"
      stroke-linejoin="round"
    />
  </svg>
{/snippet}

<Sheet title="About" labelledBy="about-title" dataCy="about" size="tall" {onClose}>
  <div class="min-h-0 flex-1 overflow-y-auto overscroll-contain px-8">
    <div class="flex min-h-full flex-col">
      <div class="min-h-6 grow" aria-hidden="true"></div>
      <AppLogo class="mx-auto size-20 rounded-[22%] border-3" />
      <h2
        id="about-title"
        class="mt-5 text-center font-display text-2xl font-extrabold tracking-tight text-foreground"
      >
        Enduro Score Cards
      </h2>
      {#if info.appVersion}
        <p data-cy="about-version" class="mt-1 text-center text-sm text-muted-foreground">
          Version {info.appVersion}
        </p>
      {/if}
      <ul class="mt-6 flex flex-col gap-4">
        <li class="flex gap-4" data-cy="about-story">{@render row(heartSvg, 'Why', STORY)}</li>
        {#if tips.products.length}
          <li>
            <button
              type="button"
              class="flex min-h-touch w-full items-start gap-4 text-left"
              data-cy="about-tip"
              onclick={() => (showTips = true)}
            >
              {@render row(tipSvg, 'Tip Me!', 'Help keep this app running')}
              {@render chevron()}
            </button>
          </li>
        {/if}
        <li>
          <a
            class="flex min-h-touch gap-4"
            data-cy="about-privacy"
            href={PRIVACY}
            target="_blank"
            rel="noopener"
          >
            {@render row(privacySvg, 'Privacy Policy', 'How your data is handled', true)}
          </a>
        </li>
        <li>
          {#if mail.canCompose}
            <button
              type="button"
              class="flex min-h-touch w-full gap-4 text-left"
              data-cy="about-contact"
              onclick={() => void composeContact(info)}
            >
              {@render row(feedbackSvg, 'Bugs / Feedback', 'Send me Feedback', true)}
            </button>
          {:else}
            <a class="flex min-h-touch gap-4" data-cy="about-contact" href={contactHref(info)}>
              {@render row(feedbackSvg, 'Bugs / Feedback', 'Send me Feedback', true)}
            </a>
          {/if}
        </li>
        <li>
          <a
            class="flex min-h-touch gap-4"
            data-cy="about-website"
            href={WEBSITE}
            target="_blank"
            rel="noopener"
          >
            {@render row(globeSvg, 'Website', 'Learn More', true)}
          </a>
        </li>
        <li>
          <a
            class="flex min-h-touch gap-4"
            data-cy="about-github"
            href={GITHUB}
            target="_blank"
            rel="noopener"
          >
            {@render row(githubSvg, 'Source Code', 'Yes, it’s Open Source', true)}
          </a>
        </li>
        <li>
          <button
            type="button"
            class="flex min-h-touch w-full items-start gap-4 text-left"
            data-cy="about-credits"
            onclick={() => (showCredits = true)}
          >
            {@render row(creditsSvg, 'Open Source Credits', 'Libraries and fonts this app uses')}
            {@render chevron()}
          </button>
        </li>
      </ul>
      <div class="min-h-2 grow-3" aria-hidden="true"></div>
    </div>
  </div>
  <div class="shrink-0 px-6 py-4">
    <button
      type="button"
      data-cy="about-done"
      data-autofocus
      onclick={onClose}
      class="min-h-touch w-full rounded-lg bg-primary text-sm font-bold text-primary-foreground pointer-coarse:outline-none!"
    >
      Done
    </button>
  </div>
</Sheet>

{#if showCredits}
  <CreditsSheet onClose={() => (showCredits = false)} />
{/if}

{#if showTips}
  <TipSheet onClose={() => (showTips = false)} />
{/if}
