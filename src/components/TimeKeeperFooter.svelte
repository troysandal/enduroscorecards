<script lang="ts">
  import { TimeKeeperViewModel } from '../viewModels/viewModels.svelte';
  import { timeKeeperTotals } from '../lib/scoreCardText';

  let { viewModel }: { viewModel: TimeKeeperViewModel } = $props();
  let scoreCard = $derived(viewModel.score.scoreCard);
  const dq = $derived(scoreCard.disqualified ? 'text-red-600' : 'text-green-600');
  const totals = $derived(timeKeeperTotals(scoreCard));
</script>

<div class="flex items-center justify-end gap-1 md:gap-6 flex-wrap">
  <div class="text-right">
    <p data-cy="score-points" class="mono text-3xl font-500 text-foreground">{totals.points}</p>
    <p class="text-xs text-muted-foreground uppercase tracking-wider mb-0.5">Points</p>
  </div>
  <div class="w-px h-10 bg-border"></div>
  <div class="text-right">
    <p data-cy="score-epoints" class="mono text-3xl font-500 text-emergency">
      {totals.emergencyPoints}
    </p>
    <p class="text-xs text-muted-foreground uppercase tracking-wider mb-0.5">
      <span aria-hidden="true">E-Pts</span><span class="sr-only">Emergency</span>
    </p>
  </div>
  <div class="w-px h-10 bg-border"></div>
  <div class="text-right">
    <p data-cy="score-checks" class="mono text-3xl font-500 text-foreground">{totals.checks}</p>
    <p class="text-xs text-muted-foreground uppercase tracking-wider mb-0.5">Checks</p>
  </div>
  <div class="w-px h-10 bg-border"></div>
  <div class="text-right">
    <p data-cy="score-disqualified" class="mono text-3xl font-500 {dq}">{totals.disqualified}</p>
    <p class="text-xs text-muted-foreground uppercase tracking-wider mb-0.5">
      <span aria-hidden="true">DQ</span><span class="sr-only">Disqualified</span>
    </p>
  </div>
</div>
