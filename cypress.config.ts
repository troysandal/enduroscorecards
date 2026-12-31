import { defineConfig } from 'cypress';
import { loadEnv } from 'vite';

// Same .env the dev server reads, so specs can tell which feature flags the app under test was built with.
const env = loadEnv('development', process.cwd(), '');
const scannerEnabled = ['true', '1', 'yes', 'on'].includes(
  (env.VITE_ENABLE_CARD_SCANNER ?? '').trim().toLowerCase(),
);

export default defineConfig({
  defaultBrowser: 'chrome',
  expose: { ENABLE_CARD_SCANNER: scannerEnabled },
  e2e: {
    baseUrl: 'https://localhost:5173',
  },
});
