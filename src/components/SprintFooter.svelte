<script lang="ts">
  import { SprintViewModel } from '../viewModels/viewModels.svelte';
  import { sprintTotals } from '../lib/scoreCardText';
  let { viewModel }: { viewModel: SprintViewModel } = $props();
  const totals = $derived(sprintTotals(viewModel.score.score));
</script>

<div class="flex items-center justify-end gap-2 md:gap-6 flex-wrap">
  <div class="mx-3 w-0px h-10 bg-border"></div>
  <div class="text-right">
    <p data-cy="score-hour" class="mono text-4xl font-500 text-foreground">{totals.hour.value}</p>
    <p class="text-xs text-muted-foreground uppercase tracking-wider mb-0.5">{totals.hour.label}</p>
  </div>
  <div class="w-px h-10 bg-border"></div>
  <div class="text-right">
    <p data-cy="score-minute" class="mono text-4xl font-500 text-foreground">
      {totals.minute.value}
    </p>
    <p class="text-xs text-muted-foreground uppercase tracking-wider mb-0.5">
      {totals.minute.label}
    </p>
  </div>
  <div class="w-px h-10 bg-border"></div>
  <div class="text-right">
    <p data-cy="score-second" class="mono text-4xl font-500 text-foreground">
      {totals.second.value}
    </p>
    <p class="text-xs text-muted-foreground uppercase tracking-wider mb-0.5">
      {totals.second.label}
    </p>
  </div>
</div>
