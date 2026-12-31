// What the Open Source Credits sheet lists. The license texts are bundled, so it works offline.
import svelteLicense from '../assets/licenses/svelte.txt?raw';
import tailwindLicense from '../assets/licenses/tailwindcss.txt?raw';
import capacitorLicense from '../assets/licenses/capacitor.txt?raw';
import mplLicense from '../assets/licenses/mpl-2.0.txt?raw';
import mailComposerLicense from '../assets/licenses/capawesome-mail-composer.txt?raw';
import ionicIosLicense from '../assets/licenses/ionic-ios.txt?raw';
import apacheLicense from '../assets/licenses/apache-2.0.txt?raw';
import interLicense from '../assets/fonts/LICENSE-inter.txt?raw';
import jetbrainsLicense from '../assets/fonts/LICENSE-jetbrains-mono.txt?raw';

export interface Credit {
  name: string;
  license: string;
  url: string;
  /** The license text. Omitted when the terms are not a text to reproduce (ML Kit's and Play Billing's are Google's terms). */
  text?: string;
}

export const credits: Credit[] = [
  { name: 'Svelte', license: 'MIT', url: 'https://svelte.dev', text: svelteLicense },
  { name: 'Tailwind CSS', license: 'MIT', url: 'https://tailwindcss.com', text: tailwindLicense },
  { name: 'Capacitor', license: 'MIT', url: 'https://capacitorjs.com', text: capacitorLicense },
  {
    name: 'Ionic iOS Camera and Filesystem (iOS)',
    license: 'MIT',
    url: 'https://github.com/ionic-team/ion-ios-camera',
    text: ionicIosLicense,
  },
  {
    name: 'Capgo Date Picker',
    license: 'MPL-2.0',
    url: 'https://github.com/Cap-go/capacitor-date-picker',
    text: mplLicense,
  },
  {
    name: 'Capgo Native Purchases',
    license: 'MPL-2.0',
    url: 'https://github.com/Cap-go/capacitor-native-purchases',
    text: mplLicense,
  },
  {
    name: 'Capawesome Mail Composer',
    license: 'MIT',
    url: 'https://github.com/capawesome-team/capacitor-plugins/tree/main/packages/mail-composer',
    text: mailComposerLicense,
  },
  {
    name: 'AndroidX (Android)',
    license: 'Apache 2.0',
    url: 'https://developer.android.com/jetpack/androidx',
    text: apacheLicense,
  },
  {
    name: 'Google ML Kit (Android)',
    license: 'ML Kit Terms of Service',
    url: 'https://developers.google.com/ml-kit/terms',
  },
  {
    name: 'Google Play Billing (Android)',
    license: 'Android SDK License Agreement',
    url: 'https://developer.android.com/studio/terms',
  },
  { name: 'Inter', license: 'SIL OFL 1.1', url: 'https://rsms.me/inter/', text: interLicense },
  {
    name: 'JetBrains Mono',
    license: 'SIL OFL 1.1',
    url: 'https://www.jetbrains.com/lp/mono/',
    text: jetbrainsLicense,
  },
];
