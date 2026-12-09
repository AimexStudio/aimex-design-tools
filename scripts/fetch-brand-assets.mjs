// Downloads the AIMEX Studio logo from aimexstudio.co.za and builds the platform's brand assets:
//   public/brand/aimex-logo.png   trimmed logo, 640px wide (shown at ~160px, sharp on retina)
//   public/brand/aimex-mark.png   the "A" mark alone, 192px square (favicon / app icon)
//   public/favicon.png            32px favicon
// Run once (and again if the logo changes):  npm run brand:assets
// Offline, from a saved copy of the logo:      npm run brand:assets -- path/to/logo.png
import sharp from 'sharp';
import { mkdir, readFile, writeFile } from 'node:fs/promises';

const LOGO_URL = 'https://assets.cdn.filesafe.space/cAIWtmcRgDvt2IPeA18p/media/673313db70d7a39583198f44.png';
const out = (p) => new URL(`../public/${p}`, import.meta.url);

async function loadSource() {
  const local = process.argv[2];
  if (local) return readFile(local);
  const res = await fetch(LOGO_URL);
  if (!res.ok) throw new Error(`Logo download failed: HTTP ${res.status}`);
  return Buffer.from(await res.arrayBuffer());
}
const source = await loadSource();

await mkdir(out('brand/'), { recursive: true });

// 1. Trim the transparent margin and scale to 640px wide.
const trimmed = await sharp(source).trim().png().toBuffer();
await sharp(trimmed)
  .resize({ width: 640 })
  .png({ compressionLevel: 9 })
  .toFile(out('brand/aimex-logo.png').pathname);

// 2. Find the "A": the first fully transparent column gap after the left edge of the trimmed logo.
const { data, info } = await sharp(trimmed).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const colFilled = (x) => {
  for (let y = 0; y < info.height; y++) if (data[(y * info.width + x) * info.channels + 3] > 24) return true;
  return false;
};
let gap = -1;
for (let x = Math.round(info.width * 0.08); x < info.width * 0.5; x++) {
  if (!colFilled(x)) {
    gap = x;
    break;
  }
}
if (gap > 0) {
  const mark = await sharp(trimmed)
    .extract({ left: 0, top: 0, width: gap, height: info.height })
    .trim()
    .toBuffer();
  const square = (size) =>
    sharp(mark)
      .resize({ width: size, height: size, fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .png();
  await square(192).toFile(out('brand/aimex-mark.png').pathname);
  await square(32).toFile(out('favicon.png').pathname);
  console.log(`Logo and mark written (mark cut at x=${gap}px of ${info.width}px).`);
} else {
  await writeFile(
    out('brand/MARK-NOT-FOUND.txt'),
    'No gap found after the A; favicon.svg is used instead.\n',
  );
  console.log('Logo written. Could not isolate the A mark; keeping public/favicon.svg as the favicon.');
}
