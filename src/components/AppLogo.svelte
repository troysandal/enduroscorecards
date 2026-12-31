<script lang="ts">
  // The app's logo: a black S, or a gold $ for anyone who has tipped. The caller gives the size, corners
  // and border width; the border is black in both themes, or the white half would vanish on a light page.
  import { tips } from '../lib/tips.svelte';
  import blackS from '../assets/app-icon.svg?raw';
  import goldDollar from '../assets/app-icon-gold.svg?raw';

  let { class: className }: { class: string } = $props();
</script>

<span
  data-cy="app-logo"
  class="flex shrink-0 overflow-hidden border-black [&>svg]:size-full {className}"
>
  {@html tips.hasTipped ? goldDollar : blackS}
</span>
