import { describe, expect, it } from 'vitest'
import { KeyboardCoordinator, type EditorActions } from '../../src/lib/keyboardCoordinator.svelte'
import { createViewModel } from '../../src/viewModels/viewModels.svelte'
import type { Race } from '../../src/models/race'

function editor(): EditorActions {
  return {
    viewModel: undefined as never,
    photo: undefined,
    canDelete: false,
    addRow() {},
    deleteRow() {},
    resetCard() {},
  }
}

describe('KeyboardCoordinator', () => {
  it('starts with no editor', () => {
    expect(new KeyboardCoordinator().activeEditor).toBeNull()
  })

  it('register makes the editor active, and unregister clears it', () => {
    const c = new KeyboardCoordinator()
    const a = editor()
    c.register(a)
    expect(c.activeEditor).toBe(a)
    c.unregister(a)
    expect(c.activeEditor).toBeNull()
  })

  it('unregister of an editor that is no longer active leaves the active one alone', () => {
    // Page changes mount the new editor before the old one is cleaned up.
    const c = new KeyboardCoordinator()
    const old = editor()
    const next = editor()
    c.register(old)
    c.register(next)
    c.unregister(old)
    expect(c.activeEditor).toBe(next)
  })
})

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
