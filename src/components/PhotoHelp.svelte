<script lang="ts">
  // What the help sheets say about a card's photo. The same for every race type.
  import { icons } from '../lib/platformIcons';
  import HelpItem from './HelpItem.svelte';
</script>

<HelpItem
  icon={icons.photo}
  title="Add a photo"
  text="Keep a picture of your score card in case you lose it. Tap Photo in the menu, or the camera on the keypad."
/>
