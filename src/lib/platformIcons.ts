// The few icons that follow the OS: Photo/Camera, Share, Delete and Verify. iOS gets outline strokes in the
// style of SF Symbols (drawn here: Apple's symbols can't be copied), Android gets Material Symbols.
import { Capacitor } from '@capacitor/core';
import iosPhoto from '../assets/icons/ios/photo.svg?raw';
import iosCamera from '../assets/icons/ios/camera.svg?raw';
import iosTrash from '../assets/icons/ios/trash.svg?raw';
import iosShare from '../assets/icons/ios/share.svg?raw';
import iosVerify from '../assets/icons/ios/verify.svg?raw';
import androidPhoto from '../assets/icons/android/photo.svg?raw';
import androidCamera from '../assets/icons/android/camera.svg?raw';
import androidTrash from '../assets/icons/android/trash.svg?raw';
import androidShare from '../assets/icons/android/share.svg?raw';
import androidVerify from '../assets/icons/android/verify.svg?raw';

export type IconPlatform = 'ios' | 'android';

/** The native platform when there is one; on the web, Android by user agent and iOS otherwise. */
export function iconPlatform(
  platform: string = Capacitor.getPlatform(),
  userAgent: string = typeof navigator === 'undefined' ? '' : navigator.userAgent,
): IconPlatform {
  if (platform === 'ios' || platform === 'android') {
    return platform;
  }
  return /Android/i.test(userAgent) ? 'android' : 'ios';
}

const sets = {
  ios: { photo: iosPhoto, camera: iosCamera, trash: iosTrash, share: iosShare, verify: iosVerify },
  android: {
    photo: androidPhoto,
    camera: androidCamera,
    trash: androidTrash,
    share: androidShare,
    verify: androidVerify,
  },
};

export const icons = sets[iconPlatform()];
