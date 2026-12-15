<script lang="ts">
  // The Home header's menu: the app icon is the button, and it holds app-level actions.
  // Share and Settings are placeholders until they have somewhere to go.
  import { onMount } from 'svelte'
  import { baseFeedbackInfo, contactHref, getFeedbackInfo } from '../lib/feedback'
  import { icons } from '../lib/platformIcons'
  import HeaderMenu from './HeaderMenu.svelte'
  import appIcon from '../assets/app-icon.svg?raw'
  import aboutSvg from '../assets/about.svg?raw'
  import feedbackSvg from '../assets/feedback.svg?raw'
  import settingsSvg from '../assets/settings.svg?raw'

  let { onAbout }: { onAbout: () => void } = $props()

  let info = $state(baseFeedbackInfo())
  onMount(async () => { info = await getFeedbackInfo() })
</script>

<HeaderMenu dataCy="home-menu" buttonLabel="App menu" menuLabel="App menu" buttonClass="">
  {#snippet button()}<span class="flex size-9 overflow-hidden rounded-lg border-2 border-black [&>svg]:size-full">{@html appIcon}</span>{/snippet}
  {#snippet children({ item, close })}
    <button type="button" role="menuitem" data-cy="menu-about" class={item} onclick={() => { close(); onAbout() }}>
      {@html aboutSvg}
      About
    </button>
    <button type="button" role="menuitem" data-cy="menu-app-share" class={item} disabled>
      {@html icons.share}
      Share
    </button>
    <!-- Close after the tap: a link removed from the page during its own click doesn't open. -->
    <a role="menuitem" data-cy="menu-feedback" class={item} href={contactHref(info)} onclick={() => setTimeout(close)}>
      {@html feedbackSvg}
      Feedback
    </a>
    <button type="button" role="menuitem" data-cy="menu-settings" class={item} disabled>
      {@html settingsSvg}
      Settings
    </button>
  {/snippet}
</HeaderMenu>
