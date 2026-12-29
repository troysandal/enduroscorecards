/// <reference types="node" />

import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

// The native orientation rules live in project files, not in code that runs under test, so
// pin them here: portrait everywhere, tablets included, except the open iPhone Duo, so the number keypad and its button bar
// are always available (DESIGN.md "Orientation and tablets").

// Paths come from this file's location, so the tests don't depend on the working directory.
const repo = (path: string) => readFileSync(resolve(import.meta.dirname, '../..', path), 'utf8')

const plist = repo('ios/App/App/Info.plist')
const activity = repo('android/app/src/main/java/com/troysandal/enduroscorecards/MainActivity.java')

function orientations(key: string): string[] {
  const match = plist.match(new RegExp(`<key>${key}</key>\\s*<array>([\\s\\S]*?)</array>`))
  expect(match, `${key} is defined`).not.toBeNull()
  return [...match![1]!.matchAll(/<string>(.*?)<\/string>/g)].map((m) => m[1]!)
}

describe('iOS orientations', () => {
  it('lists every iPhone orientation, or iOS letterboxes the app on the open iPhone Duo', () => {
    expect(orientations('UISupportedInterfaceOrientations')).toHaveLength(4)
  })

  it('locks iPhone to portrait in code, except on the inner screen of an iPhone Duo', () => {
    const delegate = repo('ios/App/App/AppDelegate.swift')
    expect(delegate).toMatch(/userInterfaceIdiom == \.phone \{[\s\S]*else \{ return \.portrait \}\s*return screen\.isOuter \? \.portrait : \.all/)
  })

  it('asks for the orientations again after a fold, which iOS does not do by itself', () => {
    const scene = repo('ios/App/App/SceneDelegate.swift')
    expect(scene).toMatch(/didUpdateEffectiveGeometry[\s\S]*?recheckOrientations/)
    expect(scene).toContain('setNeedsUpdateOfSupportedInterfaceOrientations()')
  })

  it('locks iPad to portrait (either way up)', () => {
    expect(orientations('UISupportedInterfaceOrientations~ipad').sort()).toEqual(
      ['UIInterfaceOrientationPortrait', 'UIInterfaceOrientationPortraitUpsideDown'].sort()
    )
  })

  it('requires full screen on iPad: apps that support Split View must support every orientation', () => {
    expect(plist).toMatch(/<key>UIRequiresFullScreen<\/key>\s*<true\/>/)
  })
})

describe('Android orientation', () => {
  it('locks every device to portrait, tablets included', () => {
    expect(activity).toContain('SCREEN_ORIENTATION_PORTRAIT')
    expect(activity).not.toContain('SCREEN_ORIENTATION_UNSPECIFIED')
    expect(activity).not.toContain('TABLET_MIN_SMALLEST_WIDTH_DP')
  })

  it('applies the lock before super.onCreate (never starts in landscape)', () => {
    const lock = activity.indexOf('applyOrientationLock(getResources()')
    const create = activity.indexOf('super.onCreate(savedInstanceState)')
    expect(lock, 'the lock is applied in onCreate').toBeGreaterThan(-1)
    expect(create, 'onCreate calls super').toBeGreaterThan(-1)
    expect(lock).toBeLessThan(create)
  })

  it('re-applies the lock on configuration changes (foldables, resized windows), because the manifest stops recreation', () => {
    expect(activity).toMatch(/onConfigurationChanged\(Configuration newConfig\)[\s\S]*applyOrientationLock\(newConfig\)/)
    const manifest = repo('android/app/src/main/AndroidManifest.xml')
    expect(manifest).toMatch(/configChanges="[^"]*smallestScreenSize/)
  })

  it('keeps the lock in code, not the manifest, as before', () => {
    expect(repo('android/app/src/main/AndroidManifest.xml')).not.toContain('screenOrientation')
  })
})
