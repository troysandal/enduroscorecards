import type { RaceViewModelBase } from '../viewModels/RaceViewModelBase.svelte';
import type { Race } from '../models/race';
import { alertDialog, confirmDialog } from './dialogs.svelte';
import { config } from './env';
import type { PhotoSource } from './scanCard';

export async function onScanViewModel(
  viewModel: RaceViewModelBase<Race>,
  source?: PhotoSource,
): Promise<boolean> {
  if (viewModel.scanning) {
    // one scan at a time
    return false;
  }
  if (config.enableScanner) {
    return scan(viewModel);
  } else {
    return photo(viewModel, source);
  }
}

async function scan(viewModel: RaceViewModelBase<Race>): Promise<boolean> {
  if (
    !(await confirmDialog({
      title: 'Replace score card?',
      message: 'Warning - This will replace the contents of your score card - are you sure?',
      confirmLabel: 'Replace',
      destructive: true,
    }))
  ) {
    return false;
  }
  const result = await viewModel.scan();
  if (result === 'applied') {
    await alertDialog({
      title: 'Scan complete',
      message: 'Scan Complete - WARNING - Double check card, AI can make mistakes.',
    });
    return true;
  } else if (result === 'empty') {
    await alertDialog({ title: 'Nothing found', message: 'No data found in scan.' });
  } else if (result === 'failed' || result === 'unavailable') {
    await alertDialog({
      title: 'Scan failed',
      message: 'Sorry, the scan failed, please try again.',
    });
  }
  return false;
}

async function photo(viewModel: RaceViewModelBase<Race>, source?: PhotoSource): Promise<boolean> {
  const result = await viewModel.scan(source);
  switch (result) {
    case 'applied':
      return true;
    case 'cancelled':
    case 'busy':
      return false;
    case 'unavailable':
      await alertDialog({
        title: 'Camera unavailable',
        message: 'Enable camera access in Settings to take a photo.',
      });
      return false;
    default:
      await alertDialog({ title: 'Photo Error', message: 'Sorry, something went wrong.' });
      return false;
  }
}
