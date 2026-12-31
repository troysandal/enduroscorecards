// Regenerates every app icon from resources/icon-*.svg: iOS, Android, and the web/PWA files.
// Usage: node scripts/app-icons.mjs   (sharp is a devDependency)
// @capacitor/assets can't be used: v4 reads assets/, not resources/, and writes its own XML.
//
// The S in resources/icon-*.svg is live <text> in Arial Bold, and its baseline is placed from
// Arial's cap height (see the comment in icon-only.svg). Run this where Arial is installed
// (macOS has it); another font would shift the S off center, so the script refuses to run
// without it. Set SKIP_FONT_CHECK=1 to override.
import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';

const arial = [
  '/System/Library/Fonts/Supplemental/Arial Bold.ttf',
  '/Library/Fonts/Arial Bold.ttf',
  '/usr/share/fonts/truetype/msttcorefonts/Arial_Bold.ttf',
];
if (!process.env.SKIP_FONT_CHECK && !arial.some((f) => fs.existsSync(f))) {
  console.error(
    'Arial Bold not found. The icons would be generated with a different S and off center. See the header of this script.',
  );
  process.exit(1);
}

const root = path.resolve(import.meta.dirname, '..');
const res = (f) => path.join(root, 'resources', f);
const out = (f) => path.join(root, f);
// Render at the SVG's own 1024px size, then scale. A different density scales the CSS font-size
// separately from the viewBox, which pushes the S off center.
const svg = (f, size) => sharp(res(f)).resize(size, size);
const write = async (img, file) => {
  fs.mkdirSync(path.dirname(out(file)), { recursive: true });
  await img.png().toFile(out(file));
};
const circle = (size) =>
  Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}"><circle cx="${size / 2}" cy="${size / 2}" r="${size / 2}"/></svg>`,
  );

// iOS: one 1024 universal icon. iOS 18 derives the dark and tinted looks itself.
await write(
  svg('icon-only.svg', 1024).flatten({ background: '#fff' }),
  'ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png',
);

// Android: legacy icons are 48dp; adaptive layers are 108dp (only the middle 72dp shows).
const res_ = 'android/app/src/main/res';
const dpi = { ldpi: 0.75, mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };
for (const [d, k] of Object.entries(dpi)) {
  const legacy = Math.round(48 * k),
    layer = Math.round(108 * k);
  await write(svg('icon-only.svg', legacy), `${res_}/mipmap-${d}/ic_launcher.png`);
  await write(
    svg('icon-only.svg', legacy).composite([{ input: circle(legacy), blend: 'dest-in' }]),
    `${res_}/mipmap-${d}/ic_launcher_round.png`,
  );
  await write(svg('icon-foreground.svg', layer), `${res_}/mipmap-${d}/ic_launcher_foreground.png`);
  await write(svg('icon-background.svg', layer), `${res_}/mipmap-${d}/ic_launcher_background.png`);
  await write(svg('icon-monochrome.svg', layer), `${res_}/mipmap-${d}/ic_launcher_monochrome.png`);
}
// Splash icon for API 26-30 only. The compat splash there draws the adaptive icon unmasked and
// oversized, so give it an image instead. Like an adaptive icon, the library shows only the central
// two thirds of it, as a circle, so this is the whole flag on white at 240dp (160dp visible),
// matching what API 31+ draws itself. Referenced by values/styles.xml.
const splashBase = await sharp({
  create: { width: 1024, height: 1024, channels: 4, background: '#fff' },
})
  .composite([{ input: await svg('icon-foreground.svg', 1024).png().toBuffer() }])
  .png()
  .toBuffer();
for (const [d, k] of Object.entries({ mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 })) {
  await write(sharp(splashBase).resize(240 * k, 240 * k), `${res_}/drawable-${d}/splash_icon.png`);
}

const adaptive = `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@mipmap/ic_launcher_background" />
    <foreground android:drawable="@mipmap/ic_launcher_foreground" />
    <monochrome android:drawable="@mipmap/ic_launcher_monochrome" />
</adaptive-icon>
`;
for (const f of ['ic_launcher', 'ic_launcher_round']) {
  fs.writeFileSync(out(`${res_}/mipmap-anydpi-v26/${f}.xml`), adaptive);
}

// Web / PWA
const opaque = (size) => svg('icon-only.svg', size).flatten({ background: '#fff' });
await write(opaque(180), 'public/apple-touch-icon.png');
await write(opaque(152), 'public/apple-touch-icon-ipad.png');
await write(opaque(167), 'public/apple-touch-icon-ipad-retina.png');
await write(opaque(192), 'public/images/android-chrome-192x192.png');
await write(opaque(512), 'public/images/android-chrome-512x512.png');
await write(opaque(16), 'public/images/favicon-16x16.png');
await write(opaque(32), 'public/images/favicon-32x32.png');
await write(svg('icon-only.svg', 128), 'public/images/mstile-70x70.png');
await write(svg('icon-only.svg', 144), 'public/images/mstile-144x144.png');
await write(svg('icon-only.svg', 270), 'public/images/mstile-150x150.png');
await write(svg('icon-only.svg', 558), 'public/images/mstile-310x310.png');
await write(
  sharp({
    create: { width: 558, height: 270, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
  }).composite([{ input: await svg('icon-only.svg', 270).png().toBuffer(), left: 144, top: 0 }]),
  'public/images/mstile-310x150.png',
);

// favicon.ico: 16, 32, 48 as PNG-in-ICO.
const sizes = [16, 32, 48];
const pngs = await Promise.all(sizes.map((s) => opaque(s).png().toBuffer()));
const head = Buffer.alloc(6 + 16 * sizes.length);
head.writeUInt16LE(1, 2);
head.writeUInt16LE(sizes.length, 4);
let offset = head.length;
sizes.forEach((s, i) => {
  const o = 6 + 16 * i;
  head.writeUInt8(s, o);
  head.writeUInt8(s, o + 1);
  head.writeUInt16LE(1, o + 4);
  head.writeUInt16LE(32, o + 6);
  head.writeUInt32LE(pngs[i].length, o + 8);
  head.writeUInt32LE(offset, o + 12);
  offset += pngs[i].length;
});
fs.writeFileSync(out('public/favicon.ico'), Buffer.concat([head, ...pngs]));

// Safari pinned tab: alpha mask, so the monochrome silhouette.
fs.copyFileSync(res('icon-monochrome.svg'), out('public/images/safari-pinned-tab.svg'));
console.log('icons regenerated');
