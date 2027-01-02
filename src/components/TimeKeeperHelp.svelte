<script lang="ts">
  // What the help sheet says about a time keeper card. The scoring statements must hold for both formats,
  // or say which one they are about: see docs/rules/timekeeper-scoring.md.
  import { CheckpointTypes } from '../models/timekeeper';
  import { CHECK_FLAGS, CHECK_NAMES, CHECK_ORDER } from '../lib/checkTypes';
  import DqPill from './DqPill.svelte';
  import HelpItem from './HelpItem.svelte';
  import PhotoHelp from './PhotoHelp.svelte';

  const CHECK_TEXT: Record<CheckpointTypes, string> = {
    [CheckpointTypes.Secret]:
      'A sneaky, hidden checkpoint you aren’t told about in advance. You lose points for being early or late.',
    [CheckpointTypes.Emergency]: 'Sneaky like a Secret, but timed to the second to break ties.',
    [CheckpointTypes.Known]:
      'A control you know about in advance, often at a gas stop. Enter the minute written on your card. ' +
      'In AMA National that should be the minute you left, not the minute you arrived. ' +
      'In Brand X, any minute from your original minute up to your due minute is free.',
    [CheckpointTypes.Finish]:
      'An optional control, only at the end of the race. Arriving up to 15 minutes before your original minute is free. ' +
      'In Brand X, any minute from there up to your due minute is free too.',
    [CheckpointTypes.Start]:
      'The start of the race, or of a section after a break. AMA only, not used in BrandX.',
  };
</script>

<HelpItem
  title="Set up your card"
  text="Enter the race name, date and your rider minute. Then choose the format: AMA National or Brand X."
/>
<PhotoHelp />
<HelpItem
  title="Add your checks"
  text="Tap a row’s minute to open the keypad. Use + to add a check and the trash can to delete one."
/>
<HelpItem
  title="Set the check type"
  text="Tap the flag to change it. Each tap moves to the next type."
/>
{#each CHECK_ORDER as type (type)}
  <HelpItem
    dataCy="help-flag"
    flag={CHECK_FLAGS[type]}
    title={CHECK_NAMES[type]}
    text={CHECK_TEXT[type]}
  />
{/each}
<HelpItem
  dataCy="help-dq"
  text="Marks the first check that disqualifies you: you were too early, too late, or its time is blank, meaning you never went through it. An Emergency needs its seconds too. That check and the ones after it don’t count."
>
  {#snippet title()}<DqPill class="inline-block" />{/snippet}
</HelpItem>
<HelpItem
  title="Drop"
  text="Tick this if the club dropped the check from the race. Its points don’t count and it can’t disqualify you. In Brand X, the minute you enter still sets when you’re due at the next check; leave it blank and your due minute stays the same."
/>
