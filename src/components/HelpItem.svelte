<script lang="ts">
  // One entry of a help sheet: a heading and a short text, with a flag or an icon to the left if it is about one.
  import type { Snippet } from 'svelte';

  interface Props {
    /** The heading: its text, or something to draw in its place. */
    title: string | Snippet;
    text: string;
    /** Source of the flag image. */
    flag?: string;
    /** SVG markup of an icon, inlined so it takes the theme's color. */
    icon?: string;
    dataCy?: string;
  }

  let { title, text, flag, icon, dataCy = 'help-item' }: Props = $props();
</script>

<li class="flex gap-4" data-cy={dataCy}>
  {#if flag}
    <img src={flag} alt="" class="size-10 shrink-0 object-contain" />
  {:else if icon}
    <span
      class="flex size-10 shrink-0 items-center justify-center text-primary [&>svg]:size-8"
      aria-hidden="true"
    >
      {@html icon}
    </span>
  {/if}
  <div class="min-w-0">
    <h3 class="text-base font-bold text-foreground">
      {#if typeof title === 'string'}{title}{:else}{@render title()}{/if}
    </h3>
    <p class="text-base text-muted-foreground">{text}</p>
  </div>
</li>
