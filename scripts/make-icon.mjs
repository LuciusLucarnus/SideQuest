// Generates the SideQuest app icon set: warm paper background, one accent trail with a dot.
// The mark is centered by its own bounds. The Android foreground stays inside the 66 dp safe circle.
// Run `node scripts/make-icon.mjs`.
import fs from 'node:fs';
import nodePath from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { PNG } = require('pngjs');

const PAPER = [0xf3, 0xf0, 0xe8];
const ACCENT = [0x2e, 0x5b, 0x45];
const BLACK = [0x00, 0x00, 0x00];

// Android adaptive icon: 108 dp canvas, 66 dp safe circle for the content.
export const ANDROID_CANVAS_DP = 108;
export const ANDROID_SAFE_DP = 66;
export const ANDROID_VISIBLE_DP = 72;
export const SAFE_MARGIN = 8; // px on a 1024 canvas

// Trail in a 1024 base grid: an S-curve from bottom-left to top-right, ending in a dot.
const P0 = [318, 716];
const C1 = [318, 430];
const C2 = [566, 760];
const P3 = [668, 352];
const STROKE = 88;
const DOT = { x: 706, y: 330, r: 82 };
const STEPS = 700;

function bezier(t) {
  const u = 1 - t;
  return [
    u * u * u * P0[0] + 3 * u * u * t * C1[0] + 3 * u * t * t * C2[0] + t * t * t * P3[0],
    u * u * u * P0[1] + 3 * u * u * t * C1[1] + 3 * u * t * t * C2[1] + t * t * t * P3[1],
  ];
}

// Bounds of the unscaled mark, so every icon centers the mark instead of the raw curve box.
function markBounds() {
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  const add = (x, y, r) => {
    minX = Math.min(minX, x - r);
    maxX = Math.max(maxX, x + r);
    minY = Math.min(minY, y - r);
    maxY = Math.max(maxY, y + r);
  };
  for (let i = 0; i <= STEPS; i += 1) {
    const [x, y] = bezier(i / STEPS);
    add(x, y, STROKE / 2);
  }
  add(DOT.x, DOT.y, DOT.r);
  return {
    cx: (minX + maxX) / 2,
    cy: (minY + maxY) / 2,
    halfDiag: Math.hypot((maxX - minX) / 2, (maxY - minY) / 2),
  };
}

const BOUNDS = markBounds();

// Scale so the farthest mark pixel sits `fraction` of the canvas half width from the center.
export function fitScale(halfWidthFraction) {
  return (halfWidthFraction * 1024) / BOUNDS.halfDiag;
}

// Returns the coverage mask (0..1) of the centered mark at the given base size, scaled to `scale`.
function markMask(size, scale) {
  const out = new Float32Array(size * size);
  const factor = size >= 512 ? 2 : 8;
  const big = size * factor;
  const mask = new Float32Array(big * big);
  const k = (big / 1024) * scale;
  const cx = big / 2;
  const cy = big / 2;
  const stamp = (x, y, r) => {
    const px = cx + (x - BOUNDS.cx) * k;
    const py = cy + (y - BOUNDS.cy) * k;
    const rr = r * k;
    const x0 = Math.max(0, Math.floor(px - rr));
    const x1 = Math.min(big - 1, Math.ceil(px + rr));
    const y0 = Math.max(0, Math.floor(py - rr));
    const y1 = Math.min(big - 1, Math.ceil(py + rr));
    for (let yy = y0; yy <= y1; yy += 1) {
      for (let xx = x0; xx <= x1; xx += 1) {
        const dx = xx + 0.5 - px;
        const dy = yy + 0.5 - py;
        if (dx * dx + dy * dy <= rr * rr) mask[yy * big + xx] = 1;
      }
    }
  };
  for (let i = 0; i <= STEPS; i += 1) {
    const [x, y] = bezier(i / STEPS);
    stamp(x, y, STROKE / 2);
  }
  stamp(DOT.x, DOT.y, DOT.r);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      let sum = 0;
      for (let sy = 0; sy < factor; sy += 1) {
        for (let sx = 0; sx < factor; sx += 1) {
          sum += mask[(y * factor + sy) * big + x * factor + sx];
        }
      }
      out[y * size + x] = sum / (factor * factor);
    }
  }
  return out;
}

function writePng(file, size, { background, ink, scale = 1 }) {
  const png = new PNG({ width: size, height: size });
  const mask = markMask(size, scale);
  for (let i = 0; i < size * size; i += 1) {
    const a = mask[i];
    let r = ink[0];
    let g = ink[1];
    let b = ink[2];
    let alpha = a;
    if (background) {
      r = Math.round(ink[0] * a + background[0] * (1 - a));
      g = Math.round(ink[1] * a + background[1] * (1 - a));
      b = Math.round(ink[2] * a + background[2] * (1 - a));
      alpha = 1;
    }
    png.data[i * 4] = r;
    png.data[i * 4 + 1] = g;
    png.data[i * 4 + 2] = b;
    png.data[i * 4 + 3] = Math.round(alpha * 255);
  }
  fs.writeFileSync(file, PNG.sync.write(png));
  console.log(`${nodePath.basename(file)}: ${size}px, ${fs.statSync(file).size} bytes`);
}

function writeSolid(file, size, rgb) {
  const png = new PNG({ width: size, height: size });
  for (let i = 0; i < size * size; i += 1) {
    png.data[i * 4] = rgb[0];
    png.data[i * 4 + 1] = rgb[1];
    png.data[i * 4 + 2] = rgb[2];
    png.data[i * 4 + 3] = 255;
  }
  fs.writeFileSync(file, PNG.sync.write(png));
  console.log(`${nodePath.basename(file)}: ${size}px, ${fs.statSync(file).size} bytes`);
}

const isMain = process.argv[1] && nodePath.resolve(process.argv[1]) === nodePath.resolve(new URL(import.meta.url).pathname);

if (isMain) {
  const dir = nodePath.join(process.cwd(), 'assets');
  fs.mkdirSync(dir, { recursive: true });
  // Main icon: mark fills about half the canvas, centered.
  writePng(nodePath.join(dir, 'icon.png'), 1024, { background: PAPER, ink: ACCENT });
  // Adaptive foreground: the farthest mark pixel stays inside the 66 dp safe circle with a margin.
  const safeHalf = ((ANDROID_SAFE_DP / ANDROID_CANVAS_DP) * 1024) / 2 - SAFE_MARGIN;
  const adaptiveScale = fitScale(safeHalf / 1024);
  writePng(nodePath.join(dir, 'android-icon-foreground.png'), 1024, { background: null, ink: ACCENT, scale: adaptiveScale });
  writeSolid(nodePath.join(dir, 'android-icon-background.png'), 1024, PAPER);
  writePng(nodePath.join(dir, 'android-icon-monochrome.png'), 1024, { background: null, ink: BLACK, scale: adaptiveScale });
  writePng(nodePath.join(dir, 'favicon.png'), 64, { background: PAPER, ink: ACCENT });
  // Splash mark: about a fifth of the canvas half width, centered.
  writePng(nodePath.join(dir, 'splash-icon.png'), 1024, { background: PAPER, ink: ACCENT, scale: fitScale(0.2) });
}
