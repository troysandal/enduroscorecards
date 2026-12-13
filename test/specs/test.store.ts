import { afterEach, describe, expect, it, vi } from 'vitest'
import { store } from '../../src/db/store'

describe('web store exists()', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    localStorage.clear()
  })

  it('is false until something is saved', async () => {
    expect(await store.exists()).toBe(false)
    await store.save({})
    expect(await store.exists()).toBe(true)
  })

  it('is true when storage is blocked, so nothing is seeded over it', async () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('SecurityError') })
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})

    expect(await store.exists()).toBe(true)
    expect(error).toHaveBeenCalledWith('localStorage is unavailable:', expect.any(Error))
  })
})
