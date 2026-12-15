# Enduro Score Cards
An app to compute your Enduro scores.  Supports Time Keeping (AMA National & NEI Brand X) and Sprint Enduros.  Type in your times then quickly verify times posted by the club to make sure no errors were made. Web app is live on [Github Pages](https://troysandal.github.io/enduroscorecards/).  This is a PWA so you can install it onto your iOS or Android device from the browser. 

## Roadmap
- [X] Support [NETRA Brand X](https://www.netra.org/wp-content/uploads/2023/03/2023-NETRA-Enduro-Rules.pdf) scoring format
- [X] More than one timecard
- [X] Attach Score Card Photo
- [ ] Restyle UI for native
- [ ] Add to the Apple and Google Stores
- [ ] iOS (DELAYED) Scan timecard with camera
- [ ] Android (DELAYED)Scan timecard with camera

## Development
This is a single page HTML/CSS/TypeScript/Svelte/Vite/Vitest/Cypress web app that runs as a Web page, PWA and Capacitor iOS and Android app. Everything was built with Node/NPM v26.

First Time Setup
1. Initialize a self signed certificate for PWA `npm run cert`
2. Trust Certificate - e.g. in Chrome open chrome://settings/certificates
3. Import ./cert.crt
4. [optional] Jump to [PWA](#pwa) below and setup certs for each simulator

Here are the basics you'll need to work on it.
``` sh
# Run site
npm run dev

# Unit Tests
npm run test
(cd plugins/timecard-scanner/ios/Core && swift test)

# Integration Tests
npm run dev
npx cypress open

# Debug Capacitor App w/Live Reloading
npm run build:cap:dev
npm run dev:cap   # http:/localhost:5174
npx cap open [ios|android]

# Deploy Web / PWA
npm run build
npm run dev       # https://localhost:5173
npm run test
npx cyrpress run
git push origin main

# Deploy to Capacitor
npm run build:cap

# Open Native Projects
npx cap open [ios|android]

# Publish to App Stores
npm run build
npm run test
npm run dev       # in separate terminal
npm run test:e2e
npm run build:cap
# Now open Android and Xcode and deploy to app stores
```

## Time Card Scanner
On-device time card scanning is done by a Capacitor plugin we built in [plugins/timecard-scanner](plugins/timecard-scanner/README.md), installed as an npm workspace. iOS requires iOS 26+, Android 8+ (SDK 24) for MLKit.

Scanning is currently on hold until I can get ahold of some physical score card carbon copies to fine tune my sanning.  Accuracy so far is around 65% - not nearly good enough.

## PWA
We still support PWA which means you need the openssl certificate trusted by your browser.  For iOS and Android simulators you need to add the cert.

**iOS**
Install Cert in simulator
- XCode 26 and before - Drag and drop your cert.crt file directly from your computer's finder onto the running iOS Simulator screen. 
- XCode 27+ - run `xcrun simctl keychain booted add-root-cert ./cert.crt`
- Enable Full Trust (Crucial Step for iOS):
  - Go to Settings -> General -> About -> Certificate Trust Settings (at the very bottom).
  - Find your certificate under "Enable full trust for root certificates" and toggle the switch to green/active.


**Android**
Two options - I prefer #2:
1. The Chrome Flag Trick (Easiest): Open Chrome inside the Android emulator, navigate to chrome://flags, search for "Insecure origins treated as secure", add http://10.0.2.2:5173 (note the http), enable it, and relaunch mobile Chrome. This fools Android into letting you test your PWA over an unencrypted local bridge.
2. The Local IP Route: If you want to keep HTTPS, update your OpenSSL command one more time to include your machine's actual local IP network block (like IP:192.168.1.X) or IP:10.0.2.2 inside the -addext block.

Since Android runs on a virtualized internal network, typing localhost will fail.
1. The URL to use: Open Google Chrome inside the Android emulator and go to: https://10.0.2.2:5173
2. Install the Certificate:
	• Drag and drop your cert.crt file directly from your computer onto the running Android emulator screen to save it to the virtual device downloads.
	• Inside the emulator, open Settings -> Security -> More Security Settings -> Encryption & credentials -> Install a certificate -> CA certificate.
	• Choose Install anyway, locate your cert.crt in the files explorer, and select it.
3. Restart Mobile Chrome: Fully close and open Chrome inside the emulator. The Service Worker will now register flawlessly over https://10.0.2.2:5173, letting you test the PWA features.

## Wallaby.js

[![Wallaby.js](https://img.shields.io/badge/wallaby.js-powered-blue.svg?style=for-the-badge&logo=github)](https://wallabyjs.com/oss/)

This repository contributors are welcome to use
[Wallaby.js OSS License](https://wallabyjs.com/oss/) to get
test results immediately as you type, and see the results in
your editor right next to your code.
