<script lang="ts">
  import AboutSheet from '../components/AboutSheet.svelte';
  import HomeMenu from '../components/HomeMenu.svelte';
  import RaceActionsSheet from '../components/RaceActionsSheet.svelte';
  import SafeAreaTop from '../components/SafeAreaTop.svelte';
  import TipSheet from '../components/TipSheet.svelte';
  import TypeBadge from '../components/TypeBadge.svelte';
  import { longPress } from '../lib/longPress';
  import { type Race } from '../models/race';
  import { compareRaces } from '../lib/raceDate';
  import { scoreSummary } from '../lib/raceScore';

  interface Props {
    items: Race[];
    onAdd: () => void;
    onEdit: (id: string) => void;
    onDelete: (id: string) => void;
  }

  let { items, onAdd, onEdit, onDelete }: Props = $props();
  let sortedItems = $derived(items.toSorted(compareRaces));
  let scores = $derived(new Map(items.map((race) => [race.id, scoreSummary(race)])));
  let menuFor: Race | null = $state(null);
  let showAbout = $state(false);
  let showTips = $state(false);
</script>

<div class="h-app flex flex-col bg-background max-w-2xl w-full mx-auto overflow-hidden safe-x">
  <SafeAreaTop color="var(--header)" />

  <header class="shrink-0 border-b border-border bg-header px-4 pt-3 pb-5">
    <!-- The icon is centered on the title's row; the title keeps clear of it on both sides. -->
    <div class="relative flex min-h-touch items-center justify-center">
      <!-- The container lives here, not on the header: containment would trap the menu's z-index and its fixed backdrop. -->
      <div class="@container min-w-0 flex-1">
        <h2 class="px-12 font-display text-2xl tracking-tight text-foreground text-center">
          <!-- Narrower than the full title needs (large text on a small phone), "Score Cards" alone fits on one line.
             rem, so the cutoff follows the text size. -->
          <span class="@max-[18rem]:hidden">Enduro</span>{' '}Score Cards
        </h2>
      </div>
      <!-- Centered with flex, not a transform: a transform would become the containing block of the menu's fixed backdrop. -->
      <div class="absolute inset-y-0 right-0 flex items-center">
        <HomeMenu onAbout={() => (showAbout = true)} onTip={() => (showTips = true)} />
      </div>
    </div>
  </header>

  <main class="flex-1 min-h-0 overflow-y-auto overscroll-contain">
    <!-- 1px taller than the scroll area so it always scrolls, giving the native bounce even for a short list. -->
    <div class="min-h-[calc(100%+1px)]">
      {#if items.length === 0}
        <div data-cy="empty-state" class="m-4 border border-dashed border-border py-16 text-center">
          <p class="text-muted-foreground text-sm pb-4">Track your races and verify your scores.</p>
          <p class="text-xs text-muted-foreground mt-1">
            Tap <span class="font-medium">+</span> below to add a Score Card.
          </p>
        </div>
      {:else}
        <ul data-cy="race-list" class="divide-y divide-border border-b border-border bg-card">
          {#each sortedItems as item (item.id)}
            {@const score = scores.get(item.id)!}
            <li data-cy="race-item">
              <button
                data-cy="race-edit"
                class="@container relative w-full min-h-touch px-4 py-3 text-left flex items-center gap-3"
                onclick={() => onEdit(item.id)}
                use:longPress={() => (menuFor = item)}
              >
                <div class="min-w-0 flex-1">
                  <span
                    data-cy="race-name"
                    class="font-medium text-[1.0625rem] text-foreground truncate block"
                  >
                    {#if item.name}
                      {item.name}
                    {:else}
                      <span class="text-muted-foreground italic">Untitled</span>
                    {/if}
                  </span>
                  <span
                    data-cy="race-date"
                    class="text-sm text-muted-foreground tabular-nums block"
                  >
                    {#if item.raceDate}
                      {item.raceDate}
                    {:else}
                      <span class="italic">No date</span>
                    {/if}
                  </span>
                  <div class="flex items-center gap-2 mt-1">
                    <TypeBadge raceType={item.raceType} />
                  </div>
                  <!-- Outside the visual score, so it is still read when the card is too narrow to show it. -->
                  <span data-cy="race-score-label" class="sr-only">{score.label}</span>
                </div>
                <span
                  data-cy="race-score"
                  aria-hidden="true"
                  class="mono shrink-0 text-right text-[1.75rem] leading-none @max-xs:hidden {score.empty
                    ? 'text-muted-foreground'
                    : score.disqualified
                      ? 'text-destructive'
                      : 'text-foreground'}"
                >
                  <!-- No whitespace between the digits and brackets: it would show. -->
                  {#if score.timeKeeper}
                    {score.timeKeeper.points}({score.timeKeeper.emergencyPoints})
                  {:else}
                    {score.text}
                  {/if}
                </span>
                <svg
                  class="text-muted-foreground shrink-0"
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
              </button>
            </li>
          {/each}
        </ul>
      {/if}
    </div>
  </main>

  <footer
    class="flex justify-center items-center safe-bottom-edge shrink-0 bg-card border-t-2 border-foreground/10"
  >
    <div class="px-4 py-2 flex justify-end">
      <button
        onclick={onAdd}
        data-cy="add-enduro"
        aria-label="Add Score Card"
        class="size-[calc(var(--touch-target)*1.15)] rounded-full flex items-center justify-center bg-primary text-primary-foreground"
      >
        <svg width="20" height="20" viewBox="0 0 14 14" fill="none" aria-hidden="true">
          <path d="M7 1v12M1 7h12" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
        </svg>
      </button>
    </div>
  </footer>
</div>

{#if menuFor}
  <RaceActionsSheet
    name={menuFor.name}
    onClose={() => (menuFor = null)}
    onDelete={() => {
      const target = menuFor;
      menuFor = null;
      if (target) {
        onDelete(target.id);
      }
    }}
  />
{/if}

{#if showAbout}
  <AboutSheet onClose={() => (showAbout = false)} />
{/if}

{#if showTips}
  <TipSheet onClose={() => (showTips = false)} />
{/if}
