import type { CapacitorConfig } from '@capacitor/cli';
import os from 'os';

declare const process: { env: Record<string, string | undefined> };

// Plain-http dev server for the native app: `npm run dev:cap`. The PWA's https
// server (`npm run dev`) uses 5173.
const CAP_DEV_PORT = 5174;
const isDev = process.env.CAP_DEV === 'true';

function getLocalIp(): string {
  const interfaces = os.networkInterfaces();
  for (const name of Object.keys(interfaces)) {
    for (const iface of interfaces[name] || []) {
      if (iface.family === 'IPv4' && !iface.internal) {
        return iface.address;
      }
    }
  }
  return 'localhost';
}

const config: CapacitorConfig = {
  appId: 'com.troysandal.enduroscorecards',
  appName: 'Enduro Score Cards',
  webDir: 'dist',
  // The page never scrolls, only its lists do. With the main scroll view off, the Keyboard
  // plugin also pins its offset to 0, so switching keyboards can't leave the page pushed
  // down (issue #15). See DESIGN.md "Zoom, keyboard and full-screen height".
  ios: { scrollEnabled: false },
  // Tips are closed with the store by src/lib/tips.svelte.ts, only after they are saved.
  plugins: { NativePurchases: { autoFinishTransactions: false } },
  // `cap sync` writes the Xcode project's iOS 18 minimum into Package.swift as `.v18`, which
  // needs Swift tools 6.0. Capacitor's default is 5.9.
  experimental: { ios: { spm: { swiftToolsVersion: '6.0' } } },
  ...(isDev && {
    server: {
      url: `http://${getLocalIp()}:${CAP_DEV_PORT}`,
      cleartext: true,
    },
  }),
};

export default config;
