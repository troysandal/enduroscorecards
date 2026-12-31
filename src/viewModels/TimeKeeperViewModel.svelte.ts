import { type TimeKeeperRace } from '../models/race';
import { ScoreKeeper } from '../lib/scoring/timekeeper.scoring';
import {
  areEqual,
  CheckpointTypes,
  riderMinuteNumber,
  type Checkpoint,
} from '../models/timekeeper';
import { scanToCheckpoints, type ScanRow } from '../lib/scanCard';
import { RaceViewModelBase } from './RaceViewModelBase.svelte';
import type { RaceViewModel, TimeKeeperScore } from './ViewModelTypes';

export class TimeKeeperViewModel
  extends RaceViewModelBase<TimeKeeperRace>
  implements RaceViewModel<TimeKeeperRace, TimeKeeperScore>
{
  readonly kind = 'time_keeper';

  get rowCount(): number {
    return this.race.timeCard.checkpoints.length;
  }

  /**
   * A card saved with no checks would have no number field to bring up the keypad, and with it the
   * Add button. Give it one row, in the saved copy too so the card isn't dirty just for being opened.
   */
  ensureRow(): this {
    // Each on its own: a draft has the row already, the saved copy beside it doesn't
    for (const { timeCard } of [this.race, this.raceLKG]) {
      if (timeCard.checkpoints.length > 0) {
        continue;
      }
      // With no rider minute to copy, 1: a blank check would show the card as disqualified.
      const minute = riderMinuteNumber(timeCard) || 1;
      timeCard.checkpoints = [
        { type: CheckpointTypes.Secret, minute, seconds: 30, drop: false } as Checkpoint,
      ];
    }
    return this;
  }

  get score(): TimeKeeperScore {
    return {
      kind: 'time_keeper',
      scoreCard: ScoreKeeper.scoreEnduro(this.race.timeCard),
    };
  }

  private initialChecks(MAX: number): Checkpoint[] {
    const checks: Checkpoint[] = [];
    for (let i = 0; i < MAX; i++) {
      checks.push({
        type: CheckpointTypes.Secret,
        minute: riderMinuteNumber(this.race.timeCard),
        seconds: 30,
        drop: false,
      } as Checkpoint);
    }
    return checks;
  }

  addCheck() {
    this.race.timeCard.checkpoints[this.race.timeCard.checkpoints.length] = {
      type: CheckpointTypes.Secret,
      minute: riderMinuteNumber(this.race.timeCard),
      seconds: 30,
      drop: false,
    };
    return this.race.timeCard.checkpoints[this.race.timeCard.checkpoints.length - 1];
  }

  deleteCheck(check: Checkpoint) {
    this.race.timeCard.checkpoints = this.race.timeCard.checkpoints.filter((c) => c !== check);
  }

  addRow(): number {
    this.addCheck();
    return this.rowCount - 1;
  }

  deleteRowAt(index: number) {
    const check = this.race.timeCard.checkpoints[index];
    if (check) {
      this.deleteCheck(check);
    }
  }

  /** Called when Enter is pressed in a row; the last row grows the card. */
  rowEntered(index: number): Checkpoint | undefined {
    return index === this.race.timeCard.checkpoints.length - 1 ? this.addCheck() : undefined;
  }

  resetCard() {
    this.race.timeCard.checkpoints = this.initialChecks(1);
  }

  protected applyScanRows(rows: ScanRow[]): boolean {
    const checks = scanToCheckpoints(rows);
    if (checks.length === 0) {
      return false;
    }
    this.race.timeCard.checkpoints = checks;
    return true;
  }

  get isDirty(): boolean {
    return (
      this.isBaseDirty() ||
      !areEqual($state.snapshot(this.race).timeCard, $state.snapshot(this.raceLKG).timeCard)
    );
  }
}
