<script lang="ts">
  // What the help sheet says about a sprint card.
  import HelpItem from './HelpItem.svelte';
  import PhotoHelp from './PhotoHelp.svelte';
</script>

<HelpItem
  title="Set up your card"
  text="Enter the race name and date. Your rider minute is optional."
/>
<PhotoHelp />
<HelpItem
  title="Enter your tests"
  text="Each row is one test. Enter the time you went In and the time you came Out, as hours, minutes and seconds. The app works out your time."
/>
<HelpItem
  title="Add or delete tests"
  text="Tap any In/Out time field to open the keypad. Use + to add a test and the trash can to delete one."
/>
