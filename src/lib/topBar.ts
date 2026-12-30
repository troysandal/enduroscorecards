// The status bar of an open iPhone Duo held upright fills only the top right corner, so the title bar
// goes beside it. env(safe-area-inset-top) gives the height of that corner and nothing about the free
// room next to it. iOS does know: UIKit's bar layout region (27.1+) says where a bar along the top edge
// belongs, and the app's TopBar plugin (ios/App/App/CapacitorView.swift) passes it on.
//
// Where the bar starts higher than the safe area, this marks <html data-status-corner> and sets
// --bar-top/left/right for the `corner:` variant (app.css). Everywhere else nothing changes.

import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core'

/** In points, which are CSS px in the web view. Empty before iOS 27.1. */
export type TopBarRegion = { safeTop: number; top: number; left: number; right: number }

interface TopBarPlugin {
  get(): Promise<Partial<TopBarRegion>>
  addListener(event: 'change', listener: (region: TopBarRegion) => void): Promise<PluginListenerHandle>
}

const SIDES = ['top', 'left', 'right'] as const

export function applyTopBar(region: Partial<TopBarRegion>): void {
  const { safeTop = 0, top = 0 } = region
  const root = document.documentElement
  const corner = top < safeTop
  root.toggleAttribute('data-status-corner', corner)
  for (const side of SIDES) {
    if (corner) root.style.setProperty(`--bar-${side}`, `${region[side] ?? 0}px`)
    else root.style.removeProperty(`--bar-${side}`)
  }
}

export function installTopBar(): void {
  // Tests have no iOS to ask, so they pass the numbers in. Dev server only.
  if (import.meta.env.DEV) (window as unknown as { __applyTopBar?: typeof applyTopBar }).__applyTopBar = applyTopBar
  if (Capacitor.getPlatform() !== 'ios') return
  const plugin = registerPlugin<TopBarPlugin>('TopBar')
  // Listen first, so a change while asking isn't missed. An older native app has no plugin: keep the band.
  plugin.addListener('change', applyTopBar).catch(() => {})
  plugin.get().then(applyTopBar).catch(() => {})
}
