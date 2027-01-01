// Checks the Android icon safe zones and writes mask previews for review.
// Run `node scripts/check-icon.mjs` after `node scripts/make-icon.mjs`.
// Previews go to screenshots/: round mask, square mask, and both masks over the full icon.
import fs from 'node:fs';
import nodePath from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { PNG } = require('pngjs');

const CANVAS_DP = 108;
const SAFE_DP = 66;
const VISIBLE_DP = 72;
const SIZE = 512;

const root = process.cwd();
const assets = nodePath.join(root, 'assets');
const shots = nodePath.join(root, 'screenshots');

const fg = PNG.sync.read(fs.readFileSync(nodePath.join(assets, 'android-icon-foreground.png')));
const bgPng = fs.existsSync(nodePath.join(assets, 'android-icon-background.png'))
  ? PNG.sync.read(fs.readFileSync(nodePath.join(assets, 'android-icon-background.png')))
  : null;
const paper = bgPng ? [bgPng.data[0], bgPng.data[1], bgPng.data[2]] : [0xf3, 0xf0, 0xe8];

const w = fg.width;
const h = fg.height;
if (w !== h) throw new Error(`foreground must be square, got ${w}x${h}`);

// --- Safe zone check: every visible foreground pixel inside the 66 dp circle ----
const cx = w / 2;
const cy = h / 2;
const safeRadius = (SAFE_DP / CANVAS_DP) * w * 0.5;
let outside = 0;
let maxRadius = 0;
for (let y = 0; y < h; y += 1) {
  for (let x = 0; x < w; x += 1) {
    const alpha = fg.data[(y * w + x) * 4 + 3];
    if (alpha < 16) continue;
    const r = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
    if (r > maxRadius) maxRadius = r;
    if (r > safeRadius) outside += 1;
  }
}
if (outside > 0) {
  console.error(`FAIL: ${outside} foreground pixels sit outside the ${SAFE_DP} dp safe circle (max radius ${maxRadius.toFixed(1)} px, safe ${safeRadius.toFixed(1)} px).`);
  process.exit(1);
}
console.log(
  `safe zone OK: farthest mark pixel ${maxRadius.toFixed(1)} px from center, safe circle ${safeRadius.toFixed(1)} px (${((maxRadius / (w / 2)) * 100).toFixed(1)}% of half canvas, limit ${((SAFE_DP / CANVAS_DP) * 100).toFixed(1)}%).`,
);

// --- Compose the adaptive canvas at preview size ---------------------------------
function adaptiveCanvas(size) {
  const png = new PNG({ width: size, height: size });
  const scaleX = w / size;
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const sx = Math.min(w - 1, Math.floor((x + 0.5) * scaleX));
      const sy = Math.min(h - 1, Math.floor((y + 0.5) * scaleX));
      const a = fg.data[(sy * w + sx) * 4 + 3] / 255;
      const i = (y * size + x) * 4;
      png.data[i] = Math.round(fg.data[(sy * w + sx) * 4] * a + paper[0] * (1 - a));
      png.data[i + 1] = Math.round(fg.data[(sy * w + sx) * 4 + 1] * a + paper[1] * (1 - a));
      png.data[i + 2] = Math.round(fg.data[(sy * w + sx) * 4 + 2] * a + paper[2] * (1 - a));
      png.data[i + 3] = 255;
    }
  }
  return png;
}

const BACKDROP = [34, 38, 36];
const canvas = adaptiveCanvas(SIZE);

function setPixel(png, x, y, rgb, alpha = 1) {
  if (x < 0 || y < 0 || x >= png.width || y >= png.height) return;
  const i = (y * png.width + x) * 4;
  png.data[i] = Math.round(rgb[0] * alpha + png.data[i] * (1 - alpha));
  png.data[i + 1] = Math.round(rgb[1] * alpha + png.data[i + 1] * (1 - alpha));
  png.data[i + 2] = Math.round(rgb[2] * alpha + png.data[i + 2] * (1 - alpha));
  png.data[i + 3] = 255;
}

// Round mask: circle of 72 dp (the visible Android area).
function roundMask() {
  const png = new PNG({ width: SIZE, height: SIZE });
  const radius = ((VISIBLE_DP / CANVAS_DP) * SIZE) / 2;
  const c = SIZE / 2;
  for (let y = 0; y < SIZE; y += 1) {
    for (let x = 0; x < SIZE; x += 1) {
      const i = (y * SIZE + x) * 4;
      const d = Math.hypot(x + 0.5 - c, y + 0.5 - c);
      const inside = Math.max(0, Math.min(1, radius - d + 0.5));
      png.data[i] = Math.round(canvas.data[i] * inside + BACKDROP[0] * (1 - inside));
      png.data[i + 1] = Math.round(canvas.data[i + 1] * inside + BACKDROP[1] * (1 - inside));
      png.data[i + 2] = Math.round(canvas.data[i + 2] * inside + BACKDROP[2] * (1 - inside));
      png.data[i + 3] = 255;
    }
  }
  return png;
}

// Square mask: rounded square of 72 dp, corner radius 18% of the side.
function squareMask() {
  const png = new PNG({ width: SIZE, height: SIZE });
  const side = (VISIBLE_DP / CANVAS_DP) * SIZE;
  const half = side / 2;
  const c = SIZE / 2;
  const rad = side * 0.18;
  const insideRounded = (x, y) => {
    const dx = Math.abs(x + 0.5 - c) - (half - rad);
    const dy = Math.abs(y + 0.5 - c) - (half - rad);
    if (dx <= 0 && dy <= 0) return true;
    const ox = Math.max(dx, 0);
    const oy = Math.max(dy, 0);
    return Math.hypot(ox, oy) <= rad;
  };
  for (let y = 0; y < SIZE; y += 1) {
    for (let x = 0; x < SIZE; x += 1) {
      const i = (y * SIZE + x) * 4;
      const inside = insideRounded(x, y) ? 1 : 0;
      png.data[i] = Math.round(canvas.data[i] * inside + BACKDROP[0] * (1 - inside));
      png.data[i + 1] = Math.round(canvas.data[i + 1] * inside + BACKDROP[1] * (1 - inside));
      png.data[i + 2] = Math.round(canvas.data[i + 2] * inside + BACKDROP[2] * (1 - inside));
      png.data[i + 3] = 255;
    }
  }
  return png;
}

// Overlay: full 108 dp canvas with safe circle (green), round mask edge (light) and square mask edge (orange).
function overlay() {
  const png = new PNG({ width: SIZE, height: SIZE });
  canvas.data.copy(png.data);
  const c = SIZE / 2;
  const safeR = ((SAFE_DP / CANVAS_DP) * SIZE) / 2;
  const visibleR = ((VISIBLE_DP / CANVAS_DP) * SIZE) / 2;
  const half = ((VISIBLE_DP / CANVAS_DP) * SIZE) / 2;
  const rad = (VISIBLE_DP / CANVAS_DP) * SIZE * 0.18;
  const GREEN = [0x2e, 0x5b, 0x45];
  const LIGHT = [0xff, 0xff, 0xff];
  const ORANGE = [0xc9, 0x6a, 0x2c];
  for (let y = 0; y < SIZE; y += 1) {
    for (let x = 0; x < SIZE; x += 1) {
      const px = x + 0.5 - c;
      const py = y + 0.5 - c;
      const d = Math.hypot(px, py);
      if (Math.abs(d - safeR) < 1.2) setPixel(png, x, y, GREEN);
      if (Math.abs(d - visibleR) < 1.2) {
        const ix = Math.abs(px) - (half - rad);
        const iy = Math.abs(py) - (half - rad);
        const edgeDist = Math.abs(Math.hypot(Math.max(ix, 0), Math.max(iy, 0)) - rad);
        if (edgeDist < 1.6 && (Math.abs(px) > half - rad || Math.abs(py) > half - rad)) setPixel(png, x, y, ORANGE);
        else setPixel(png, x, y, LIGHT);
      }
      if (d > visibleR) setPixel(png, x, y, BACKDROP, 0.82);
    }
  }
  // Square mask outline.
  for (let y = 0; y < SIZE; y += 1) {
    for (let x = 0; x < SIZE; x += 1) {
      const px = x + 0.5 - c;
      const py = y + 0.5 - c;
      const ix = Math.abs(px) - (half - rad);
      const iy = Math.abs(py) - (half - rad);
      if (ix <= 0 && iy <= 0) continue;
      const edge = Math.abs(Math.hypot(Math.max(ix, 0), Math.max(iy, 0)) - rad);
      const inBand = Math.abs(px) <= half + 1.5 && Math.abs(py) <= half + 1.5;
      if (edge < 1.6 && inBand && Math.hypot(px, py) > visibleR - 2) setPixel(png, x, y, ORANGE);
    }
  }
  return png;
}

fs.mkdirSync(shots, { recursive: true });
const outputs = [
  ['r3-icon-mask-round.png', roundMask()],
  ['r3-icon-mask-square.png', squareMask()],
  ['r3-icon-mask-overlay.png', overlay()],
];
for (const [name, png] of outputs) {
  fs.writeFileSync(nodePath.join(shots, name), PNG.sync.write(png));
  console.log(`wrote screenshots/${name} (${SIZE}px)`);
}
