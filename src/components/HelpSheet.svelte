<script lang="ts">
  // How to fill in a score card, for the type of the card that is open. From the Edit menu.
  import type { RaceType } from '../models/race';
  import Sheet from './Sheet.svelte';
  import SprintHelp from './SprintHelp.svelte';
  import TimeKeeperHelp from './TimeKeeperHelp.svelte';

  let { raceType, onClose }: { raceType: RaceType; onClose: () => void } = $props();

  // A new race type is a compile error here until it has its help.
  const HELP = {
    time_keeper: { title: 'Time Keeper Help', Content: TimeKeeperHelp },
    sprint: { title: 'Sprint Help', Content: SprintHelp },
  } satisfies Record<RaceType, unknown>;

  const { title, Content } = $derived(HELP[raceType]);
</script>

<Sheet {title} labelledBy="help-title" dataCy="help" size="tall" {onClose}>
  <div class="min-h-0 flex-1 overflow-y-auto overscroll-contain px-8 py-6">
    <h2
      id="help-title"
      class="text-center font-display text-2xl font-extrabold tracking-tight text-foreground"
    >
      {title}
    </h2>
    <ul class="mt-6 flex flex-col gap-4">
      <Content />
    </ul>
  </div>
  <!-- The sheet focuses Done on open, which would draw the focus ring on a phone. -->
  <div class="shrink-0 px-6 py-4">
    <button
      type="button"
      data-cy="help-done"
      data-autofocus
      onclick={onClose}
      class="min-h-touch w-full rounded-lg bg-primary text-sm font-bold text-primary-foreground pointer-coarse:outline-none!"
    >
      Done
    </button>
  </div>
</Sheet>
