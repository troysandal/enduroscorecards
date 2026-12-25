import { type SprintRace, toSprint, type SprintTestData, sprintsAreEqual } from '../models/race';
import { SprintEnduro } from '../models/sprint';
import { scanToSprintTests, type ScanRow } from '../lib/scanCard';
import { RaceViewModelBase } from './RaceViewModelBase.svelte';
import type { RaceViewModel, SprintScore } from './ViewModelTypes';

export class SprintViewModel extends RaceViewModelBase<SprintRace> implements RaceViewModel<SprintRace, SprintScore> {
  readonly kind = 'sprint'; // literal type: this is what makes AnyRaceViewModel narrowable
  raceSprint: SprintEnduro = $derived.by(() => toSprint(this.race.timeCard))

  get rowCount(): number {
    return this.race.timeCard.tests.length
  }

  /**
   * A card saved with no tests (older versions let the last one be deleted) would have no field to
   * bring up the keypad, and with it the Add button. Give it one row, in the saved copy too so the
   * card isn't dirty just for being opened.
   */
  ensureRow(): this {
    if (this.race.timeCard.tests.length === 0) {
      this.race.timeCard.tests = this.initialTests()
      this.raceLKG.timeCard.tests = $state.snapshot(this.race.timeCard.tests) as SprintTestData[]
    }
    return this
  }

  get score(): SprintScore {
    const result: SprintScore =  {
      kind: 'sprint',
      score: this.raceSprint.scoreAsTimeData
    };
    return result
  }

  initialTests(): SprintTestData[] {
    const tests: SprintTestData[] = []
    const MAX = 1
    for (let i = 0; i < MAX; i++) {
      tests.push({
        enter: { hour: NaN, minute: NaN, second: NaN },
        exit: { hour: NaN, minute: NaN, second: NaN }
      })
    }
    return tests
  }

  addTestData() {
    this.race.timeCard.tests.push({
        enter: {hour: NaN, minute: NaN, second: NaN},
        exit: {hour: NaN, minute: NaN, second: NaN}
    });
    return this.race.timeCard.tests[this.race.timeCard.tests.length - 1]!
  }

  addRow(): number {
    this.addTestData()
    return this.rowCount - 1
  }

  deleteRowAt(index: number) {
    const test = this.race.timeCard.tests[index]
    if (test) this.deleteTest(test)
  }

  /** Called when Enter is pressed in a row; the last row grows the card. */
  rowEntered(index: number): SprintTestData | undefined {
    return index === this.race.timeCard.tests.length - 1 ? this.addTestData() : undefined
  }

  resetCard() {
    this.race.timeCard.tests = this.initialTests()
  }

  protected applyScanRows(rows: ScanRow[]): boolean {
    const tests = scanToSprintTests(rows)
    if (tests.length === 0) return false
    this.race.timeCard.tests = tests
    return true
  }

  deleteTest(item: SprintTestData) {
    this.race.timeCard.tests = this.race.timeCard.tests.filter((i) => i !== item)
  }

  get isDirty(): boolean {
    if (this.isBaseDirty()) return true;
    return !sprintsAreEqual($state.snapshot(this.race).timeCard, $state.snapshot(this.raceLKG).timeCard)
  }
}
