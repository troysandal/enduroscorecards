import { describe, expect, it } from 'vitest'
import { createViewModel } from '../../../src/viewModels/viewModels.svelte'
import type { Race } from '../../../src/models/race'

describe('rowCount and the one-row rule', () => {
  const base = { id: 'x', name: 'x', createdAt: new Date(), raceDate: null }

  it('counts checkpoints for a time keeper', () => {
    const vm = createViewModel({
      ...base,
      raceType: 'time_keeper',
      timeCard: { riderMinute: '1', format: 'AMA', checkpoints: [{ type: 'secret', minute: 1, seconds: 0, drop: false }] },
    } as unknown as Race)
    expect(vm.rowCount).toBe(1)
  })

  it('counts tests for a sprint', () => {
    const vm = createViewModel({
      ...base,
      raceType: 'sprint',
      timeCard: { riderMinute: '', tests: [{ enter: { hour: 9, minute: 0, second: 0 }, exit: { hour: 9, minute: 5, second: 0 } }] },
    } as unknown as Race)
    expect(vm.rowCount).toBe(1)
  })

  it('opens a saved sprint with no tests with one blank test, and not dirty', () => {
    const vm = createViewModel({ ...base, raceType: 'sprint', timeCard: { riderMinute: '', tests: [] } } as unknown as Race)
    expect(vm.rowCount).toBe(1)
    expect(vm.isDirty).toBe(false)
  })
})
