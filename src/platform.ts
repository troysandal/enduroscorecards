// Capacitor Utilites - Safe to use in PWA, Native, and Browser contexts

import { Capacitor } from '@capacitor/core';

Capacitor.isNativePlatform(); // true inside the iOS/Android app, false in a browser
Capacitor.getPlatform(); // 'web' | 'ios' | 'android'

function detectStandalone(): boolean {
  // matchMedia is missing in non-browser environments (e.g. jsdom under vitest).
  const mq =
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(display-mode: standalone)').matches
      : false;
  return (
    mq ||
    // iOS Safari's non-standard flag
    (typeof navigator !== 'undefined' &&
      (navigator as Navigator & { standalone?: boolean }).standalone === true)
  );
}

export const isInstalledPwa = detectStandalone();

export type RunMode = 'native' | 'pwa' | 'browser';

export function getRunMode(): RunMode {
  if (Capacitor.isNativePlatform()) {
    return 'native';
  }
  return detectStandalone() ? 'pwa' : 'browser';
}

/**
 * True in the Android app on a phone with 3 GB of memory or less. The web view reports memory rounded to a power of
 * two, so those phones report 2 or less and 4 GB phones report 4. False when it reports nothing.
 */
export function isLowMemoryAndroid(): boolean {
  if (Capacitor.getPlatform() !== 'android') {
    return false;
  }
  const memory = (navigator as { deviceMemory?: unknown }).deviceMemory;
  return typeof memory === 'number' && memory > 0 && memory <= 2;
}
