<script lang="ts">
  // The score card photo's viewer and scan flow, with no button of its own: the number keypad's bar
  // (and any menu) calls showOrTake(). It lives in EditPage, not in the bar, because opening the viewer
  // takes focus and closes the keypad: the viewer and a scan in progress must outlive the bar.
  // The viewer offers Retake to replace the photo and Delete to remove it. In photo-only mode (scanner off) a new
  // photo asks for its source first: the camera or the photo library.
  import { onMount } from 'svelte';
  import type { RaceViewModelBase } from '../viewModels/RaceViewModelBase.svelte';
  import type { Race } from '../models/race';
  import { canScan as deviceCanScan, type PhotoSource } from '../lib/scanCard';
  import { config } from '../lib/env';
  import { onScanViewModel } from '../lib/scanCommon';
  import { confirmDialog } from '../lib/dialogs.svelte';
  import PhotoViewerModal from './PhotoViewerModal.svelte';
  import PhotoSourceSheet from './PhotoSourceSheet.svelte';

  interface Props {
    viewModel: RaceViewModelBase<Race>;
    /** Runs before the camera or the photo library opens. */
    onBeforePhoto: () => Promise<void>;
  }

  let { viewModel, onBeforePhoto }: Props = $props();

  let scannerAvailable = $state(false);
  let showPhoto = $state(false);
  let pickingSource = $state(false);
  /** The source sheet was opened from the viewer's Retake, so closing it without a new photo shows the viewer again. */
  let retaking = false;
  onMount(async () => {
    scannerAvailable = await deviceCanScan();
  });

  const imagePath = $derived(viewModel.race.imagePath);

  async function getPhoto(source?: PhotoSource): Promise<boolean> {
    await onBeforePhoto();
    return onScanViewModel(viewModel, source);
  }

  async function onScan() {
    showPhoto = await getPhoto();
  }

  /** Open the viewer when the card has a photo, otherwise scan one (when this device can). */
  export function showOrTake(): void {
    if (imagePath) {
      showPhoto = true;
    } else if (!scannerAvailable) {
      return;
    } else if (config.enableScanner) {
      void onScan();
    } else {
      askSource(false);
    }
  }

  function askSource(fromViewer: boolean): boolean {
    if (viewModel.scanning) {
      // one scan at a time
      return false;
    }
    retaking = fromViewer;
    pickingSource = true;
    return true;
  }

  async function onPick(source: PhotoSource) {
    pickingSource = false;
    const reopen = retaking;
    retaking = false;
    const added = await getPhoto(source);
    // Show the photo again when no new one was taken (picker cancelled, scan failed) while retaking.
    showPhoto = added || reopen;
  }

  function onSourceClose() {
    pickingSource = false;
    if (retaking) {
      showPhoto = true;
    }
    retaking = false;
  }

  /** This device can scan a card. */
  export function canScan(): boolean {
    return scannerAvailable;
  }

  async function onRetake() {
    if (!config.enableScanner) {
      if (askSource(true)) {
        showPhoto = false; // leave the viewer open when a scan is already running
      }
      return;
    }
    showPhoto = false;
    // Show the photo again when no new one was taken (camera cancelled, confirm declined, scan failed).
    await getPhoto();
    showPhoto = true;
  }

  // confirmDialog queues, so a second tap while one is pending would stack another confirm.
  let deleting = false;
  async function onDelete() {
    if (deleting) {
      return;
    }
    deleting = true;
    try {
      if (
        !(await confirmDialog({
          title: 'Delete photo?',
          message: 'Are you sure you want to delete the photo?',
          confirmLabel: 'Delete',
          destructive: true,
        }))
      ) {
        return;
      }
      viewModel.clearPhoto();
      showPhoto = false;
    } finally {
      deleting = false;
    }
  }
</script>

{#if pickingSource}
  <PhotoSourceSheet {onPick} onClose={onSourceClose} />
{/if}

{#if showPhoto && imagePath}
  <PhotoViewerModal
    {imagePath}
    {onDelete}
    onRetake={scannerAvailable ? onRetake : undefined}
    onClose={() => {
      showPhoto = false;
    }}
  />
{/if}
