import { Capacitor } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
import { closeTopSheet } from './sheets';

// Android system Back. In order:
//  1. an open sheet closes (the newest first);
//  2. otherwise Back goes through browser history, so it hits the same popstate handler (and
//     unsaved-changes guard) as the in-app Back button;
//  3. on the first screen there is no history, so the app exits.
export function handleBackButton(canGoBack: boolean): void {
  if (closeTopSheet()) {
    return;
  }
  // canGoBack leaves out entries made before any touch, like a card reopened at launch with its unsaved edits
  if (canGoBack || history.state?.page === 'edit') {
    history.back();
  } else {
    void CapApp.exitApp();
  }
}

export function installAndroidBackButton() {
  if (Capacitor.getPlatform() !== 'android') {
    return;
  }
  void CapApp.addListener('backButton', ({ canGoBack }) => handleBackButton(canGoBack));
}
