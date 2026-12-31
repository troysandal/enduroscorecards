<script lang="ts">
  // Shown once, on first launch (see loadDB in db/database.ts).
  import Sheet from './Sheet.svelte';
  import hero from '../assets/secret.png';
  // Inlined rather than <img>, so currentColor picks up the theme.
  import { icons } from '../lib/platformIcons';

  let { onClose }: { onClose: () => void } = $props();

  const features = [
    {
      icon: icons.verify,
      title: 'Quickly Compute your Score',
      text: 'Check your score with the Club before leaving the race.',
    },
    {
      icon: icons.camera,
      title: 'Keep a Photo of your Score Cards',
      text: 'Just in case they get lost in your gear bag, boots, truck…',
    },
    {
      icon: icons.share,
      title: 'Share with Friends',
      text: 'Show off your awesome scores with friends!',
    },
  ];
</script>

<Sheet title="Welcome" labelledBy="welcome-title" dataCy="welcome" size="tall" {onClose}>
  <!-- The spacers share the spare height, mostly below the list, and shrink first when large text
       or a short screen needs the room. Past that this scrolls; Continue stays put. -->
  <div class="min-h-0 flex-1 overflow-y-auto overscroll-contain px-8">
    <div class="flex min-h-full flex-col">
      <div class="min-h-6 grow" aria-hidden="true"></div>
      <img src={hero} alt="" class="mx-auto size-20" />
      <h2
        id="welcome-title"
        class="mt-5 text-center font-display text-2xl font-extrabold tracking-tight text-foreground"
      >
        Welcome to Enduro Score Cards
      </h2>
      <ul class="mt-6 flex flex-col gap-4">
        {#each features as feature (feature.title)}
          <li class="flex gap-4" data-cy="welcome-feature">
            <span class="mt-0.5 shrink-0 text-primary [&>svg]:size-7">{@html feature.icon}</span>
            <div>
              <h3 class="text-base font-bold text-foreground">{feature.title}</h3>
              <p class="text-base text-muted-foreground">{feature.text}</p>
            </div>
          </li>
        {/each}
      </ul>
      <div class="min-h-2 grow-3" aria-hidden="true"></div>
    </div>
  </div>
  <!-- The sheet focuses Continue on open, which would draw the focus ring on a phone. -->
  <div class="shrink-0 px-6 py-4">
    <button
      type="button"
      data-cy="welcome-continue"
      data-autofocus
      onclick={onClose}
      class="min-h-touch w-full rounded-lg bg-primary text-sm font-bold text-primary-foreground pointer-coarse:outline-none!"
    >
      Continue
    </button>
  </div>
</Sheet>
