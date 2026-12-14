<script lang="ts">
    import type { Race } from "../models/race";
    import { isValidRiderMinute, normalizeRiderMinute, ScoreFormat } from "../models/timekeeper";
    import { pickRaceDate } from "../lib/raceDate";

  interface Props {
    race: Race;
  }

  let { race = $bindable() }: Props = $props();

  const formatOptions: { label: string; value: ScoreFormat }[] = [
    { label: 'AMA National', value: ScoreFormat.AMA_National },
    { label: 'Brand X', value: ScoreFormat.NETRA_BrandX }
  ]

  // Dismissing the picker resolves to null: keep the current date.
  let picking = false
  async function pickDate() {
    if (picking) return
    picking = true
    try {
      const picked = await pickRaceDate(race.raceDate)
      if (picked) race.raceDate = picked
    } finally {
      picking = false
    }
  }

  // Tidy "12 b" to "12B" once typing is done; invalid text stays as typed.
  function tidyRiderMinute() {
    if (race.raceType !== "time_keeper") return
    const text = race.timeCard.riderMinute
    if (isValidRiderMinute(text)) race.timeCard.riderMinute = normalizeRiderMinute(text)
  }
</script>

<section class="shrink-0 border-b border-border bg-card px-4 py-4">
    <div class="flex flex-col gap-3 max-w-2xl">
      <div class="flex items-start gap-3">
        <div class="flex-1 min-w-0">
          <label class="text-xs text-muted-foreground uppercase tracking-wider block mb-1">
            Name
            <input
            class="block w-full min-h-touch border border-border bg-background text-foreground text-sm px-3 py-2 focus:outline-none focus:ring-1 focus:ring-ring transition-shadow"
            placeholder="Race Name"
            data-cy="race-name-input"
            bind:value={race.name}
            />
          </label>
        </div>
        <div class="shrink-0">
          <!-- Same structure as Name (caption and control inside one label) so the two controls line up. -->
          <label class="text-xs text-muted-foreground uppercase tracking-wider block mb-1">
            Date
            <button
              type="button"
              onclick={pickDate}
              data-cy="race-date-button"
              class="block min-h-touch border border-border bg-background text-foreground text-sm normal-case tracking-normal px-3 py-2 tabular-nums focus:outline-none focus:ring-1 focus:ring-ring transition-shadow"
            >
              {#if race.raceDate}
                {race.raceDate}
              {:else}
                <span class="text-muted-foreground">Set date</span>
              {/if}
            </button>
          </label>
        </div>
      </div>
      {#if race.raceType === "time_keeper"}
      <div class="flex items-start gap-4">
        <div class="w-24">
          <label class="text-xs text-muted-foreground uppercase tracking-wider block mb-1">
            Rider Minute
            <input
              data-cy="rider-minute"
              class="mono field block h-10 w-full border border-border bg-background text-foreground text-sm normal-case tracking-normal px-3 py-2 focus:outline-none focus:ring-1 focus:ring-ring transition-shadow aria-invalid:bg-destructive/50"
              aria-invalid={!isValidRiderMinute(race.timeCard.riderMinute)}
              maxlength="5"
              autocapitalize="characters"
              autocomplete="off"
              autocorrect="off"
              spellcheck="false"
              bind:value={race.timeCard.riderMinute}
              onblur={tidyRiderMinute}
            />
          </label>
        </div>
        <div class="flex-1">
          <label class="text-xs text-muted-foreground uppercase tracking-wider block mb-1">
            Format
            <select class="field block h-10 w-full normal-case tracking-normal text-foreground" id="score-format" data-cy="format-select" bind:value={race.timeCard.format}>
                {#each formatOptions as opt (opt.value)}
                    <option data-cy="format-option-{opt.value}" value={opt.value}>{opt.label}</option>
                {/each}
            </select>
          </label>
        </div>
      </div>
      {/if}
    </div>
  </section>
