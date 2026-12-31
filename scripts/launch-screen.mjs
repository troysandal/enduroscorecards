// Regenerates the iOS launch screen art (Secret flag with "Enduro Score Cards" below it, light and
// dark) into ios/App/App/Assets.xcassets/LaunchLogo.imageset and writes LaunchBackground.colorset.
// Inter is the app's font and launch screens can't load fonts, so the name is rendered into the PNG
// with headless Chrome using the bundled woff2. Needs Google Chrome (macOS path below, or CHROME=...).
// Colors must match --background / --foreground in src/app.css.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const chrome = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const cat = path.join(root, 'ios/App/App/Assets.xcassets');
const font = path.join(root, 'src/assets/fonts/inter-latin-wght-normal.woff2');
const W = 320,
  H = 212; // flag 140 + gap 36 + name line
const modes = {
  light: { bg: '#F6F5F2', fg: '#141413', border: '#141413' },
  dark: { bg: '#121211', fg: '#F2F1EE', border: null }, // the border goes away in dark mode
};

const flag = (
  m,
) => `<svg width="140" height="140" viewBox="0 0 512 512"><clipPath id="c"><rect width="512" height="512" rx="72"/></clipPath>
<g clip-path="url(#c)"><rect width="512" height="512" fill="#fff"/><polygon points="0,0 512,0 512,512" fill="rgb(204,1,51)"/>
<text x="259" y="430.9" text-anchor="middle" font-family="Arial,Helvetica,sans-serif" font-weight="700" font-size="488">S</text></g>
${m.border ? `<rect x="7" y="7" width="498" height="498" rx="65" fill="none" stroke="${m.border}" stroke-width="14"/>` : ''}</svg>`;
const html = (m) => `<!doctype html><meta charset="utf-8"><style>
@font-face{font-family:Inter;src:url('file://${font}') format('woff2-variations');font-weight:100 900}
html,body{margin:0;background:transparent}
body{width:${W}px;height:${H}px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:36px}
svg{display:block} p{margin:0;font:700 30px/36px Inter;letter-spacing:-0.02em;color:${m.fg};white-space:nowrap}
</style>${flag(m)}<p>Enduro Score Cards</p>`;

for (const [what, file] of [
  ['Chrome', chrome],
  ['the Inter font', font],
]) {
  if (!fs.existsSync(file)) {
    console.error(`${what} not found at ${file}${what === 'Chrome' ? ' (set CHROME=...)' : ''}`);
    process.exit(1);
  }
}

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'launch-'));
const imgDir = path.join(cat, 'LaunchLogo.imageset');
fs.mkdirSync(imgDir, { recursive: true });
const images = [];
for (const [mode, m] of Object.entries(modes)) {
  const page = path.join(tmp, `${mode}.html`);
  fs.writeFileSync(page, html(m));
  for (const scale of [1, 2, 3]) {
    const name = `launch-logo${mode === 'dark' ? '-dark' : ''}${scale > 1 ? `@${scale}x` : ''}.png`;
    const shot = path.join(imgDir, name);
    fs.rmSync(shot, { force: true });
    // --virtual-time-budget lets the page finish loading (the Inter @font-face) before the screenshot.
    execFileSync(
      chrome,
      [
        '--headless=new',
        '--disable-gpu',
        '--hide-scrollbars',
        '--default-background-color=00000000',
        '--virtual-time-budget=5000',
        `--force-device-scale-factor=${scale}`,
        `--window-size=${W},${H}`,
        `--screenshot=${shot}`,
        `file://${page}`,
      ],
      { stdio: 'ignore' },
    );
    if (!fs.existsSync(shot)) {
      throw new Error(`Chrome did not write ${shot}`);
    }
    images.push({
      idiom: 'universal',
      filename: name,
      scale: `${scale}x`,
      ...(mode === 'dark' && { appearances: [{ appearance: 'luminosity', value: 'dark' }] }),
    });
  }
}
const json = (o) => JSON.stringify(o, null, 2) + '\n';
fs.writeFileSync(
  path.join(imgDir, 'Contents.json'),
  json({ images, info: { version: 1, author: 'xcode' } }),
);

const rgb = (hex) => ({
  red: (parseInt(hex.slice(1, 3), 16) / 255).toFixed(3),
  green: (parseInt(hex.slice(3, 5), 16) / 255).toFixed(3),
  blue: (parseInt(hex.slice(5, 7), 16) / 255).toFixed(3),
  alpha: '1.000',
});
const color = (hex) => ({ 'color-space': 'srgb', components: rgb(hex) });
const colorDir = path.join(cat, 'LaunchBackground.colorset');
fs.mkdirSync(colorDir, { recursive: true });
fs.writeFileSync(
  path.join(colorDir, 'Contents.json'),
  json({
    colors: [
      { idiom: 'universal', color: color(modes.light.bg) },
      {
        idiom: 'universal',
        appearances: [{ appearance: 'luminosity', value: 'dark' }],
        color: color(modes.dark.bg),
      },
    ],
    info: { version: 1, author: 'xcode' },
  }),
);
fs.rmSync(tmp, { recursive: true, force: true });
console.log('launch screen assets written');
