/**
 * Generates the PWA icon set and the complete iOS startup-image set from the
 * vector sources in `src/assets/icons/`.
 *
 * Run with `npm run pwa:assets` after editing `icon.svg` or `icon-maskable.svg`.
 * The iOS splash links in `src/index.html` are rewritten between the
 * `pwa:splash:start` / `pwa:splash:end` markers so devices never drift from the
 * generated files.
 */
import { mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import sharp from 'sharp';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ICONS_DIR = path.join(ROOT, 'src/assets/icons');
const SPLASH_DIR = path.join(ROOT, 'src/assets/splash');
const INDEX_HTML = path.join(ROOT, 'src/index.html');

const ICON_SIZES = [72, 96, 128, 144, 152, 192, 384, 512];
const MASKABLE_SIZES = [192, 512];
const LOGO_SIZE = 640;
const APPLE_TOUCH_SIZE = 180;
const OG_WIDTH = 1200;
const OG_HEIGHT = 630;

/**
 * Logical CSS dimensions + DPR for current iPhones and iPads.
 * Both portrait and landscape startup images are generated for each entry.
 */
const IOS_DEVICES = [
  { label: 'iPhone SE (1st gen)', width: 320, height: 568, dpr: 2 },
  { label: 'iPhone SE (2nd/3rd gen), 7, 8', width: 375, height: 667, dpr: 2 },
  { label: 'iPhone X/XS/11 Pro/12 mini/13 mini', width: 375, height: 812, dpr: 3 },
  { label: 'iPhone XR/11', width: 414, height: 896, dpr: 2 },
  { label: 'iPhone XS Max/11 Pro Max', width: 414, height: 896, dpr: 3 },
  { label: 'iPhone 12/13/14/15/16', width: 390, height: 844, dpr: 3 },
  { label: 'iPhone 12/13 Pro Max, 14 Plus', width: 428, height: 926, dpr: 3 },
  { label: 'iPhone 14 Pro/15/15 Pro/16', width: 393, height: 852, dpr: 3 },
  { label: 'iPhone 14 Pro Max/15 Plus/15 Pro Max/16 Plus', width: 430, height: 932, dpr: 3 },
  { label: 'iPhone 16 Pro', width: 402, height: 874, dpr: 3 },
  { label: 'iPhone 16 Pro Max', width: 440, height: 956, dpr: 3 },
  { label: 'iPad 9.7/mini 5', width: 768, height: 1024, dpr: 2 },
  { label: 'iPad 7/8/9', width: 810, height: 1080, dpr: 2 },
  { label: 'iPad mini 6/7', width: 744, height: 1133, dpr: 2 },
  { label: 'iPad Air 4/5/10/Air 11', width: 820, height: 1180, dpr: 2 },
  { label: 'iPad Pro 11 (1-4)', width: 834, height: 1194, dpr: 2 },
  { label: 'iPad Pro 11 M4', width: 834, height: 1210, dpr: 2 },
  { label: 'iPad Pro 12.9', width: 1024, height: 1366, dpr: 2 },
  { label: 'iPad Pro 13 M4 / Air 13 M2', width: 1032, height: 1376, dpr: 2 },
];

function splashMark(iconSvg) {
  const match = /<!-- mark:start -->([\s\S]*?)<!-- mark:end -->/.exec(iconSvg);
  if (!match) {
    throw new Error('icon.svg must delimit the mark with mark:start / mark:end comments');
  }
  return match[1].trim();
}

function splashSvg({ width, height, dpr, mark }) {
  const pixelWidth = width * dpr;
  const pixelHeight = height * dpr;
  const min = Math.min(width, height);
  // The mark group spans roughly 290x280 user units around (256, 254).
  const markWidth = min * 0.26;
  const scale = markWidth / 290;
  const centerX = width / 2;
  const centerY = height / 2;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${pixelWidth}" height="${pixelHeight}" viewBox="0 0 ${width} ${height}">
  <defs>
    <radialGradient id="glow" cx="50%" cy="50%" r="52%">
      <stop offset="0%" stop-color="#8a2be2" stop-opacity="0.42" />
      <stop offset="48%" stop-color="#3a1550" stop-opacity="0.24" />
      <stop offset="100%" stop-color="#1e1624" stop-opacity="0" />
    </radialGradient>
    <linearGradient id="edge" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#c26bff" />
      <stop offset="48%" stop-color="#6c4bff" />
      <stop offset="100%" stop-color="#4ad4ff" />
    </linearGradient>
    <linearGradient id="body" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#3b2052" />
      <stop offset="100%" stop-color="#241a34" />
    </linearGradient>
  </defs>
  <rect width="${width}" height="${height}" fill="#1e1624" />
  <rect width="${width}" height="${height}" fill="url(#glow)" />
  <g transform="translate(${centerX} ${centerY}) scale(${scale}) translate(-256 -254)">
    ${mark}
  </g>
</svg>
`;
}

function ogImageSvg(mark) {
  const scale = 1.28;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${OG_WIDTH}" height="${OG_HEIGHT}" viewBox="0 0 ${OG_WIDTH} ${OG_HEIGHT}">
  <defs>
    <radialGradient id="og-glow-a" cx="30%" cy="18%" r="65%">
      <stop offset="0%" stop-color="#aa0fe4" stop-opacity="0.42" />
      <stop offset="55%" stop-color="#6c4bff" stop-opacity="0.14" />
      <stop offset="100%" stop-color="#1e1624" stop-opacity="0" />
    </radialGradient>
    <radialGradient id="og-glow-b" cx="88%" cy="95%" r="55%">
      <stop offset="0%" stop-color="#4ad4ff" stop-opacity="0.2" />
      <stop offset="100%" stop-color="#1e1624" stop-opacity="0" />
    </radialGradient>
    <linearGradient id="edge" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#c26bff" />
      <stop offset="48%" stop-color="#6c4bff" />
      <stop offset="100%" stop-color="#4ad4ff" />
    </linearGradient>
    <linearGradient id="body" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#3b2052" />
      <stop offset="100%" stop-color="#241a34" />
    </linearGradient>
  </defs>
  <rect width="${OG_WIDTH}" height="${OG_HEIGHT}" fill="#1e1624" />
  <rect width="${OG_WIDTH}" height="${OG_HEIGHT}" fill="url(#og-glow-a)" />
  <rect width="${OG_WIDTH}" height="${OG_HEIGHT}" fill="url(#og-glow-b)" />
  <circle cx="600" cy="315" r="184" fill="#1e1624" fill-opacity="0.35" stroke="url(#edge)" stroke-opacity="0.18" stroke-width="3" />
  <g transform="translate(600 315) scale(${scale}) translate(-256 -254)">
    ${mark}
  </g>
</svg>
`;
}

async function generateOgImage(mark) {
  await sharp(Buffer.from(ogImageSvg(mark)))
    .flatten({ background: '#1e1624' })
    .jpeg({ quality: 88 })
    .toFile(path.join(ROOT, 'src/assets/og-image.jpg'));
}

async function renderSvg(svg, size) {
  return sharp(svg, { density: 384 })
    .resize(size, size)
    .flatten({ background: '#1e1624' })
    .png()
    .toBuffer();
}

async function generateIcons(iconSvg, maskableSvg) {
  for (const size of ICON_SIZES) {
    await writeFile(
      path.join(ICONS_DIR, `icon-${size}x${size}.png`),
      await renderSvg(iconSvg, size),
    );
  }
  for (const size of MASKABLE_SIZES) {
    await writeFile(
      path.join(ICONS_DIR, `icon-maskable-${size}x${size}.png`),
      await renderSvg(maskableSvg, size),
    );
  }
  await writeFile(
    path.join(ICONS_DIR, 'apple-touch-icon.png'),
    await renderSvg(iconSvg, APPLE_TOUCH_SIZE),
  );
  await sharp(iconSvg, { density: 384 })
    .resize(LOGO_SIZE, LOGO_SIZE)
    .flatten({ background: '#1e1624' })
    .jpeg({ quality: 90 })
    .toFile(path.join(ROOT, 'src/assets/logo.jpg'));
}

async function generateSplash(iconSvg, mark) {
  await rm(SPLASH_DIR, { recursive: true, force: true });
  await mkdir(SPLASH_DIR, { recursive: true });

  const links = [];
  const generated = [];

  for (const device of IOS_DEVICES) {
    for (const orientation of ['portrait', 'landscape']) {
      const portrait = orientation === 'portrait';
      const mediaWidth = portrait ? device.width : device.height;
      const mediaHeight = portrait ? device.height : device.width;
      const pixelWidth = mediaWidth * device.dpr;
      const pixelHeight = mediaHeight * device.dpr;
      const filename = `splash-${mediaWidth}x${mediaHeight}-${device.dpr}x-${orientation}.png`;
      const output = path.join(SPLASH_DIR, filename);
      const svg = splashSvg({
        width: mediaWidth,
        height: mediaHeight,
        dpr: device.dpr,
        mark,
      });

      await sharp(Buffer.from(svg))
        .resize(pixelWidth, pixelHeight)
        .flatten({ background: '#1e1624' })
        .png({ compressionLevel: 9 })
        .toFile(output);

      generated.push({ filename, pixelWidth, pixelHeight });
      links.push(
        `    <link
      rel="apple-touch-startup-image"
      href="assets/splash/${filename}"
      media="screen and (device-width: ${mediaWidth}px) and (device-height: ${mediaHeight}px) and (-webkit-device-pixel-ratio: ${device.dpr}) and (orientation: ${orientation})"
    />`,
      );
    }
  }

  return { links, generated };
}

async function updateIndexHtml(links) {
  const html = await readFile(INDEX_HTML, 'utf8');
  const start = '    <!-- pwa:splash:start -->';
  const end = '    <!-- pwa:splash:end -->';
  const startIndex = html.indexOf(start);
  const endIndex = html.indexOf(end);
  if (startIndex === -1 || endIndex === -1 || endIndex < startIndex) {
    throw new Error('src/index.html must contain pwa:splash:start / pwa:splash:end markers');
  }
  const next =
    html.slice(0, startIndex + start.length) +
    '\n' +
    links.join('\n') +
    '\n' +
    html.slice(endIndex);
  await writeFile(INDEX_HTML, next);
}

async function main() {
  const iconSvg = await readFile(path.join(ICONS_DIR, 'icon.svg'));
  const maskableSvg = await readFile(path.join(ICONS_DIR, 'icon-maskable.svg'));
  const mark = splashMark(iconSvg.toString('utf8'));

  await generateIcons(iconSvg, maskableSvg);
  await generateOgImage(mark);
  const { links, generated } = await generateSplash(iconSvg.toString('utf8'), mark);
  await updateIndexHtml(links);

  // Keep only generated splash files so removed devices do not leave stale art.
  const existing = await readdir(SPLASH_DIR);
  const expected = new Set(generated.map((entry) => entry.filename));
  for (const file of existing) {
    if (!expected.has(file)) {
      await rm(path.join(SPLASH_DIR, file), { force: true });
    }
  }

  console.log(
    `PWA assets: ${ICON_SIZES.length + MASKABLE_SIZES.length + 1} icons, ` +
      `${generated.length} iOS splash images (${IOS_DEVICES.length} device profiles).`,
  );
}

await main();
