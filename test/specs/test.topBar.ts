import { afterEach, describe, expect, it } from 'vitest'
import { applyTopBar } from '../../src/lib/topBar'

// Numbers iOS 27.3 simulators gave for a 44pt bar on the top edge.
const duoUpright = { safeTop: 82, top: 26, left: 16, right: 144 }
const root = document.documentElement
const corner = () => root.hasAttribute('data-status-corner')

describe('applyTopBar', () => {
  afterEach(() => applyTopBar({}))

  it('open Duo upright: the bar goes beside the status bar', () => {
    applyTopBar(duoUpright)
    expect(corner()).toBe(true)
    expect(['top', 'left', 'right'].map((s) => root.style.getPropertyValue(`--bar-${s}`))).toEqual(['26px', '16px', '144px'])
  })

  it.each([
    ['open Duo sideways', { safeTop: 0, top: 26, left: 16, right: 84 }],
    ['iPhone 17', { safeTop: 62, top: 62, left: 18, right: 18 }],
    ['iPad mini', { safeTop: 32, top: 32, left: 14, right: 14 }],
    ['before iOS 27.1', {}],
  ])('%s: keeps the band', (_name, region) => {
    applyTopBar(duoUpright)
    applyTopBar(region)
    expect(corner()).toBe(false)
    expect(root.style.getPropertyValue('--bar-top')).toBe('')
  })
})
