// Native keyboard setup. See DESIGN.md "Zoom, keyboard and
// full-screen height" and "Number keypad".
//
// With @capacitor/keyboard installed, iOS resizes the web view when the keyboard
// appears (resize: 'native', the plugin default), so the page never becomes taller
// than what is visible. The page itself can't scroll on iOS (ios.scrollEnabled: false
// in capacitor.config.ts, issue #15). The plugin also hides the keyboard's accessory bar by
// default; we turn it back on because the number pad has no Return key, and the
// bar's Done button is how people dismiss it (and the Format picker wheel's Done lives
// there too). Only while a number field using our own keypad (lib/numberPad.svelte.ts)
// has focus is it hidden: the keypad has Previous, Next and Done of its own, and the bar
// would still show above the field even though its OS keyboard stays down.
//
// It also forwards the plugin's keyboardWillShow / keyboardWillHide events (exact height,
// sent as the keyboard starts to move) to keyboardState, so the layout reacts at once.
//
// All of the above is iOS. On Android, Capacitor's SystemBars insets handle the layout, and we
// only forward when the OS keyboard shows and has finished hiding, so our keypad can wait for it
// (issue #16). A silent no-op on the web and PWA (lib/viewportHeight.ts covers them).

import { Capacitor } from '@capacitor/core';
import { Keyboard } from '@capacitor/keyboard';
import { setNativeKeyboardHeight } from './keyboardState.svelte';
import { numberPad, setOsKeyboardUp } from './numberPad.svelte';

let barVisible: boolean | null = null;

async function showAccessoryBar(isVisible: boolean): Promise<void> {
  if (isVisible === barVisible) {
    return;
  }
  barVisible = isVisible;
  try {
    await Keyboard.setAccessoryBarVisible({ isVisible });
  } catch (error) {
    // Never let keyboard setup break startup, but leave a trace: if the plugin isn't
    // synced the number pad loses its Done button, and this is the only clue.
    console.warn('Keyboard accessory bar could not be changed', error);
  }
}

async function installAndroidKeyboard(): Promise<void> {
  try {
    await Keyboard.addListener('keyboardWillShow', () => setOsKeyboardUp(true));
    await Keyboard.addListener('keyboardDidHide', () => setOsKeyboardUp(false));
  } catch (error) {
    // Without these the keypad just shows at once.
    console.warn('Keyboard events could not be subscribed', error);
  }
}

export async function installKeyboard(): Promise<void> {
  if (Capacitor.getPlatform() === 'android') {
    return installAndroidKeyboard();
  }
  if (Capacitor.getPlatform() !== 'ios') {
    return;
  }
  // Decided on each focus, before the OS shows anything for the new field.
  const update = () => {
    const el = document.activeElement;
    const onPad =
      numberPad.enabled && el instanceof HTMLInputElement && el.matches('[data-numpad]');
    void showAccessoryBar(!onPad);
  };
  await showAccessoryBar(true);
  document.addEventListener('focusin', update);
  try {
    await Keyboard.addListener('keyboardWillShow', (info) =>
      setNativeKeyboardHeight(info.keyboardHeight),
    );
    await Keyboard.addListener('keyboardWillHide', () => setNativeKeyboardHeight(0));
  } catch (error) {
    // Without these the layout still follows the resize event, just later.
    console.warn('Keyboard events could not be subscribed', error);
  }
}
