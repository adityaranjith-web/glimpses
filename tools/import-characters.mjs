// Imports third-party character sheets, recolours them to the ART.md palette and converts them
// to the project's character sheet layout (see ART.md, "Character sheets").
//
//   node tools/import-characters.mjs <path-to-unzipped-10chars>
//
// 10chars layout (16x16 frames): "<n> walk.png" 48x64 = 3 columns (down, up, right) x 4 walk frames;
// "<n> idle.png" 48x32 = 3 columns x 2 idle frames. Output layout: rows = down, up, right;
// columns = walk 0-3, idle 0-1  ->  96x48 PNG.
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { existsSync } from 'node:fs';
import { readPng, writePng } from './lib/png.mjs';
import { PALETTE, rgb } from './lib/palette.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SRC = process.argv[2];
if (!SRC || !existsSync(join(SRC, 'spritesheets'))) {
  console.error('usage: node tools/import-characters.mjs <folder containing spritesheets/>');
  process.exit(1);
}
const OUT = join(ROOT, 'assets', 'characters', 'tenchars');
const F = 16;

const PAL = PALETTE.map((h) => ({ hex: h, c: rgb(h) }));
// Nearest palette colour ("redmean" weighted RGB distance, a cheap approximation of perceived difference).
const cache = new Map();
function nearest(r, g, b) {
  const k = (r << 16) | (g << 8) | b;
  if (cache.has(k)) return cache.get(k);
  // Warm source colours (skin, blond hair) only match warm palette entries; the palette's
  // lightest colours are teal, which would turn highlights blue.
  const warm = r - b > 30;
  let best = PAL[0], bd = Infinity;
  for (const p of PAL) {
    if (warm && p.c[0] < p.c[2]) continue;
    const dr = r - p.c[0], dg = g - p.c[1], db = b - p.c[2];
    const rm = (r + p.c[0]) / 2;
    const d = (2 + rm / 256) * dr * dr + 4 * dg * dg + (2 + (255 - rm) / 256) * db * db;
    if (d < bd) { bd = d; best = p; }
  }
  cache.set(k, best.c);
  return best.c;
}

// Palette swaps for extra looks: maps one colour family onto another (clothes and hair mostly).
const FAMILIES = {
  green: ['#32453b', '#445d46', '#5b6d4e', '#7a7b59'],
  teal: ['#295555', '#30716f', '#438b88', '#61a19f'],
  plum: ['#48313b', '#553e4d', '#655269', '#6f6d7f'],
  grey: ['#5e5356', '#70706e', '#7e8d87', '#778c96'],
};
const SWAPS = [
  null,
  { green: 'teal', teal: 'plum', plum: 'green' },
  { green: 'plum', teal: 'grey', plum: 'teal' },
];

function swapper(swap) {
  if (!swap) return (c) => c;
  const m = new Map();
  for (const [from, to] of Object.entries(swap))
    FAMILIES[from].forEach((h, i) => m.set(rgb(h).join(','), rgb(FAMILIES[to][i])));
  return (c) => m.get(c.join(',')) ?? c;
}

function frameCopy(dst, dstW, src, sx, sy, dx, dy, recolour) {
  for (let y = 0; y < F; y++)
    for (let x = 0; x < F; x++) {
      const s = ((sy + y) * src.w + sx + x) * 4;
      const a = src.rgba[s + 3];
      if (a < 128) continue;
      const c = recolour(nearest(src.rgba[s], src.rgba[s + 1], src.rgba[s + 2]));
      dst.set([c[0], c[1], c[2], 255], ((dy + y) * dstW + dx + x) * 4);
    }
}

const made = [];
for (let n = 1; n <= 10; n++) {
  const walk = readPng(join(SRC, 'spritesheets', `${n} walk.png`));
  const idle = readPng(join(SRC, 'spritesheets', `${n} idle.png`));
  SWAPS.forEach((swap, v) => {
    const W = 6 * F, H = 3 * F;
    const out = new Uint8Array(W * H * 4);
    const rc = swapper(swap);
    for (let dir = 0; dir < 3; dir++) {
      for (let f = 0; f < 4; f++) frameCopy(out, W, walk, dir * F, f * F, f * F, dir * F, rc);
      for (let f = 0; f < 2; f++) frameCopy(out, W, idle, dir * F, f * F, (4 + f) * F, dir * F, rc);
    }
    const name = `char${n}${v ? '_' + 'ab'[v - 1] : ''}.png`;
    writePng(join(OUT, name), W, H, out);
    made.push(name);
  });
}
console.log(`wrote ${made.length} sheets to assets/characters/tenchars/`);
