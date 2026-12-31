// Haptic feedback adapter. See DESIGN.md "Haptics".
//
// Native (iOS, Android): @capacitor/haptics. Web and PWA: navigator.vibrate where the browser has
// it (Android Chrome); iOS Safari has none, so there it is a silent no-op. Callers never import the
// plugin. Every call is fire-and-forget: it never throws and never makes a tap wait.

import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { getRunMode } from '../platform';

/** A light tick, like a system keyboard key press. */
export function keyTap(): void {
  try {
    if (getRunMode() === 'native') {
      Haptics.impact({ style: ImpactStyle.Light }).catch(() => {});
    } else {
      navigator.vibrate?.(10);
    }
  } catch {
    // Haptics are a nicety: never let them break a key press.
  }
}
