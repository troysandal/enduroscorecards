<script lang="ts">
  // Shown while a scan is in progress: from the moment Scan is confirmed (behind the system camera) until the
  // card has been read. Every way of closing it cancels the scan and throws the result away.
  import ProgressSheet from './ProgressSheet.svelte';

  let { onCancel }: { onCancel: () => void } = $props();
</script>

<ProgressSheet
  title="Scanning"
  message="Scanning your score card…"
  dataCy="scan-progress"
  cancelCy="scan-cancel"
  {onCancel}
/>
