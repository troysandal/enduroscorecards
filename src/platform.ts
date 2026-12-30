// Capacitor Utilites - Safe to use in PWA, Native, and Browser contexts

import { Capacitor } from '@capacitor/core';


Capacitor.isNativePlatform();   // true inside the iOS/Android app, false in a browser
Capacitor.getPlatform();        // 'web' | 'ios' | 'android'

function detectStandalone(): boolean {
  // matchMedia is missing in non-browser environments (e.g. jsdom under vitest).
  const mq =
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(display-mode: standalone)').matches
      : false;
  return mq || (typeof navigator !== 'undefined' && (navigator as any).standalone === true); // iOS Safari's non-standard flag
}

export const isInstalledPwa = detectStandalone();

export type RunMode = 'native' | 'pwa' | 'browser';

export function getRunMode(): RunMode {
  if (Capacitor.isNativePlatform()) { return 'native'; }
  return detectStandalone() ? 'pwa' : 'browser';
}