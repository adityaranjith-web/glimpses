// Generates palette-only placeholder pixel art into assets/placeholder/.
//
//   npm run gen:art            -> writes only files that don't exist yet (your own art is never overwritten)
//   npm run gen:art -- --force -> regenerates everything
//
// Every colour comes from tools/lib/palette.mjs (the ART.md palette). Tile slots: tools/lib/layout.mjs.
import { existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { writePng } from './lib/png.mjs';
import { C, rgb } from './lib/palette.mjs';
import { T, SHEET_COLUMNS, SHEET_ROWS, PROPS } from './lib/layout.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'assets', 'placeholder');
const FORCE = process.argv.includes('--force');

// ---------- tiny raster ----------
class Img {
  constructor(w, h) { this.w = w; this.h = h; this.data = new Uint8Array(w * h * 4); }
  px(x, y, hex, a = 255) {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const [r, g, b] = rgb(hex);
    this.data.set([r, g, b, a], (y * this.w + x) * 4);
  }
  rect(x, y, w, h, hex, a) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.px(x + i, y + j, hex, a); }
  blit(src, dx, dy) {
    for (let y = 0; y < src.h; y++) for (let x = 0; x < src.w; x++) {
      const o = (y * src.w + x) * 4;
      if (src.data[o + 3] === 0) continue;
      const tx = dx + x, ty = dy + y;
      if (tx < 0 || ty < 0 || tx >= this.w || ty >= this.h) continue;
      this.data.set(src.data.subarray(o, o + 4), (ty * this.w + tx) * 4);
    }
  }
}
const rng = (seed) => () => {
  seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const hash = (x, y, s) => rng((x * 73856093) ^ (y * 19349663) ^ (s * 83492791))();

const written = [];
function save(rel, img) {
  const file = join(OUT, rel);
  if (existsSync(file) && !FORCE) return;
  writePng(file, img.w, img.h, img.data);
  written.push(rel);
}

// ---------- tiles ----------
const S = 16;
const tile = () => new Img(S, S);

// Corner field for wang tiles: 1 inside the terrain, 0 outside, bilinear between corners.
function field(mask, x, y) {
  const tl = mask & 1 ? 1 : 0, tr = mask & 2 ? 1 : 0, br = mask & 4 ? 1 : 0, bl = mask & 8 ? 1 : 0;
  const u = (x + 0.5) / S, v = (y + 0.5) / S;
  return tl * (1 - u) * (1 - v) + tr * u * (1 - v) + br * u * v + bl * (1 - u) * v;
}

function grassTile(variant) {
  const t = tile();
  const weights = [
    { light: 0.16, dark: 0.08, tip: 0.02 },
    { light: 0.26, dark: 0.06, tip: 0.03 },
    { light: 0.12, dark: 0.2, tip: 0.01 },
    { light: 0.18, dark: 0.1, tip: 0.06 },
  ][variant];
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const r = hash(x, y, 11 + variant);
    let c = C.leaf;
    if (r < weights.tip) c = C.olive;
    else if (r < weights.tip + weights.light) c = C.moss;
    else if (r < weights.tip + weights.light + weights.dark) c = C.greenDark;
    t.px(x, y, c);
  }
  if (variant === 3) for (const [x, y] of [[3, 4], [10, 9], [6, 12]]) { t.px(x, y, C.olive); t.px(x, y + 1, C.moss); t.px(x + 1, y + 1, C.greenDark); }
  return t;
}

function tuftTile(kind, frame) {
  const t = tile();
  const sway = kind === 0 ? [0, 1, 0, -1][frame] : [0, 1, 1, 0][frame];
  const blades = kind === 0 ? [[5, 6], [7, 8], [9, 5], [11, 7]] : [[4, 5], [6, 7], [8, 4], [10, 6], [12, 5]];
  for (const [bx, height] of blades) {
    const base = 14;
    t.px(bx, base + 1, C.greenDark);
    for (let k = 0; k < height; k++) {
      const yy = base - k;
      const xx = bx + (k >= height - 2 ? sway : k >= height - 4 ? Math.sign(sway) * (Math.abs(sway) > 0 && k === height - 3 ? 1 : 0) : 0);
      t.px(xx, yy, k === height - 1 ? C.olive : C.moss);
    }
  }
  return t;
}

function flowerTile(v) {
  const t = tile();
  const spots = v === 0 ? [[4, 5], [11, 9], [7, 12]] : [[5, 10], [10, 4]];
  for (const [x, y] of spots) {
    const petal = v === 0 ? C.terracotta : C.tealPale;
    t.px(x, y - 1, petal); t.px(x - 1, y, petal); t.px(x + 1, y, petal); t.px(x, y + 1, petal);
    t.px(x, y, C.sand); t.px(x, y + 2, C.greenDark);
  }
  return t;
}

function leavesTile(v) {
  const t = tile();
  const spots = v === 0 ? [[3, 4], [10, 7], [6, 12]] : [[8, 3], [4, 9], [12, 12]];
  spots.forEach(([x, y], i) => {
    const c = i % 2 ? C.rust : C.sand;
    t.px(x, y, c); t.px(x + 1, y, c); t.px(x + 1, y + 1, i % 2 ? C.brick : C.terracotta);
  });
  return t;
}

function pathTile(mask) {
  const t = tile();
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const v = field(mask, x, y) + (hash(x, y, 3) - 0.5) * 0.1;
    if (v > 0.52) {
      const r = hash(x, y, 4);
      t.px(x, y, r < 0.06 ? C.grey : r < 0.12 ? C.terracotta : r < 0.16 ? C.sage : C.sand);
    } else if (v > 0.36) {
      // edge stones: light top, dark underside
      const stone = hash(x >> 1, y >> 1, 5) < 0.75;
      if (stone) t.px(x, y, (y & 1) ? C.greyWarm : hash(x, y, 6) < 0.5 ? C.sage : C.grey);
      else t.px(x, y, C.greenDark);
    }
  }
  return t;
}

function courtTile(mask) {
  const t = tile();
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const v = field(mask, x, y);
    if (v > 0.5) t.px(x, y, (x >> 2) & 1 ? C.moss : (hash(x, y, 7) < 0.15 ? C.olive : C.moss));
    if (v > 0.5 && ((x >> 2) & 1) && hash(x, y, 8) < 0.25) t.px(x, y, C.leaf);
    else if (v > 0.38 && v <= 0.5) t.px(x, y, v > 0.44 ? C.sage : C.greyWarm);
  }
  return t;
}

function forestTile(mask) {
  const t = tile();
  // round leaf clumps on a fixed grid so neighbouring tiles line up
  const clumps = [[3, 3], [11, 4], [6, 10], [14, 12], [0, 12], [9, 15]];
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const v = field(mask, x, y) + (hash(x, y, 9) - 0.5) * 0.12;
    if (v <= 0.36) continue;
    if (v <= 0.46) { t.px(x, y, C.black); continue; }
    let c = C.greenDark;
    for (const [cx, cy] of clumps) {
      const dx = x - cx, dy = y - cy, d = dx * dx + dy * dy;
      if (d < 10) c = dx + dy < -2 ? C.moss : d > 6 && dx + dy > 1 ? C.black : C.leaf;
    }
    t.px(x, y, c);
  }
  return t;
}

function roofTile(mask, cap = false) {
  const t = tile();
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    let c = y % 4 === 3 ? C.plumDark : C.plum;
    if (y % 4 === 0 && hash(x, y, 12) < 0.2) c = C.dusk;
    t.px(x, y, c);
  }
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    let v;
    if (cap) v = Math.min(x + 0.5, y + 0.5, S - x - 0.5, S - y - 0.5) / 8;
    else v = field(mask, x, y);
    if (v < 0.12) t.px(x, y, C.plumDeep);
    else if (v < 0.3) t.px(x, y, C.rust);
    else if (v < 0.36) t.px(x, y, C.terracotta);
  }
  return t;
}

function facadeTile(kind) {
  const t = tile();
  for (let x = 0; x < S; x++) {
    t.px(x, 0, C.plumDeep);
    t.px(x, 1, C.terracotta);
    t.px(x, 2, C.rust);
    for (let y = 3; y < 14; y++) {
      const course = Math.floor((y - 3) / 3);
      const mortar = (y - 3) % 3 === 2 || (x + (course % 2) * 4) % 8 === 0;
      t.px(x, y, mortar ? C.grey : C.sage);
    }
    t.px(x, 14, C.greyWarm);
    t.px(x, 15, C.plumDeep);
  }
  if (kind === 'window') {
    t.rect(4, 5, 8, 7, C.plumDeep);
    t.rect(5, 6, 6, 5, C.nightTeal);
    t.px(6, 7, C.seaTeal); t.px(7, 6, C.seaTeal); t.px(9, 9, C.tealDeep);
    t.px(6, 6, C.tealPale);
    t.rect(4, 12, 8, 1, C.sand);
  }
  const pilaster = (x0, dir) => {
    for (let y = 1; y < 15; y++) { t.px(x0, y, C.plumDeep); t.px(x0 + dir, y, C.greyWarm); t.px(x0 + 2 * dir, y, C.grey); }
  };
  if (kind === 'left' || kind === 'single') pilaster(0, 1);
  if (kind === 'right' || kind === 'single') pilaster(15, -1);
  return t;
}

function doorPair() {
  const left = facadeTile('left'), right = facadeTile('right');
  const both = new Img(32, 16);
  both.blit(left, 0, 0); both.blit(right, 16, 0);
  both.rect(5, 3, 22, 2, C.rust); // lintel
  both.rect(6, 5, 20, 9, C.plumDeep); // frame
  both.rect(8, 6, 16, 8, C.black); // opening
  both.rect(9, 7, 14, 6, C.nightTeal);
  both.rect(8, 13, 16, 1, C.greyWarm);
  both.rect(6, 14, 20, 2, C.grey); // step
  both.px(10, 8, C.tealDeep); both.px(21, 8, C.tealDeep);
  const a = tile(), b = tile();
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    a.data.set(both.data.subarray((y * 32 + x) * 4, (y * 32 + x) * 4 + 4), (y * 16 + x) * 4);
    b.data.set(both.data.subarray((y * 32 + x + 16) * 4, (y * 32 + x + 16) * 4 + 4), (y * 16 + x) * 4);
  }
  return [a, b];
}

function sideDoorTile() {
  const t = tile();
  t.rect(0, 0, 16, 16, C.greyWarm);
  t.rect(1, 1, 14, 14, C.grey);
  t.rect(3, 3, 10, 10, C.rust);
  for (let y = 4; y < 12; y += 2) t.rect(4, y, 8, 1, C.brick);
  t.rect(0, 0, 16, 1, C.plumDeep); t.rect(0, 15, 16, 1, C.plumDeep);
  return t;
}

function floorTile(kind) {
  const t = tile();
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    if (kind === 'corridor') {
      const grout = x % 8 === 0 || y % 8 === 0;
      t.px(x, y, grout ? C.greyWarm : ((x >> 3) + (y >> 3)) % 2 ? C.grey : C.sage);
    } else if (kind === 'interior') {
      const row = y >> 2;
      const seam = y % 4 === 3 || (x + row * 5) % 12 === 0;
      t.px(x, y, seam ? C.rust : hash(x, y, 20) < 0.06 ? C.terracotta : C.sand);
    } else {
      const crack = hash(x >> 2, y >> 2, 21) < 0.2 && (x + y) % 5 === 0;
      t.px(x, y, crack ? C.greyWarm : (x % 8 === 0 || y % 8 === 0) ? C.plum : C.dusk);
    }
  }
  return t;
}

function diyaTile(frame) {
  const t = tile();
  // clay bowl
  t.rect(4, 11, 8, 1, C.terracotta);
  t.rect(5, 12, 6, 1, C.rust);
  t.rect(6, 13, 4, 1, C.brick);
  t.px(4, 11, C.rust); t.px(11, 11, C.rust);
  // flame: [height, lean]
  const [h, lean] = [[4, 0], [5, 1], [3, 0], [5, -1]][frame];
  for (let k = 0; k < h; k++) {
    const y = 10 - k;
    const x = 8 + (k >= h - 2 ? lean : 0);
    t.px(x, y, k < h - 1 ? C.terracotta : C.rust);
    if (k < h - 2) { t.px(x - 1, y, C.rust); }
  }
  t.px(8, 10, C.sand);
  return t;
}

// sheet
const sheet = new Img(SHEET_COLUMNS * S, SHEET_ROWS * S);
const put = (id, img) => sheet.blit(img, (id % SHEET_COLUMNS) * S, Math.floor(id / SHEET_COLUMNS) * S);
T.grass.forEach((id, i) => put(id, grassTile(i)));
for (let f = 0; f < 4; f++) { put(T.tuftA + f, tuftTile(0, f)); put(T.tuftB + f, tuftTile(1, f)); }
T.flowers.forEach((id, i) => put(id, flowerTile(i)));
T.leaves.forEach((id, i) => put(id, leavesTile(i)));
for (let m = 1; m < 16; m++) {
  put(T.path(m), pathTile(m));
  put(T.court(m), courtTile(m));
  put(T.forest(m), forestTile(m));
  put(T.roof(m), roofTile(m));
}
put(T.roofCap, roofTile(0, true));
put(T.corridorFloor, floorTile('corridor'));
put(T.interiorFloor, floorTile('interior'));
put(T.stoneFloor, floorTile('stone'));
put(T.facadeLeft, facadeTile('left'));
put(T.facadeMid, facadeTile('mid'));
put(T.facadeWindow, facadeTile('window'));
put(T.facadeRight, facadeTile('right'));
put(T.facadeSingle, facadeTile('single'));
const [dl, dr] = doorPair();
put(T.doorLeft, dl);
put(T.doorRight, dr);
put(T.doorSide, sideDoorTile());
for (let f = 0; f < 4; f++) put(T.diya + f, diyaTile(f));
save('tiles/campus_tiles.png', sheet);

// ---------- props (one PNG each, drawn 3/4 view, bottom = where it stands) ----------
const shadow = (img, x, y, w) => { for (let i = 0; i < w; i++) img.px(x + i, y, C.black, 110); };

function bench() {
  const p = new Img(32, 16);
  shadow(p, 2, 15, 28);
  p.rect(2, 4, 28, 2, C.rust); p.rect(2, 4, 28, 1, C.terracotta); // backrest
  p.rect(2, 7, 28, 1, C.brick);
  p.rect(1, 9, 30, 3, C.rust); p.rect(1, 9, 30, 1, C.terracotta); // seat
  p.rect(1, 12, 30, 1, C.brick);
  for (const x of [3, 27]) { p.rect(x, 5, 2, 10, C.plumDeep); }
  return p;
}
function bicycle(color) {
  const p = new Img(16, 16);
  shadow(p, 1, 15, 14);
  const wheel = (cx) => {
    for (const [dx, dy] of [[-2, -1], [-1, -2], [0, -2], [1, -1], [-2, 0], [1, 0], [-1, 1], [0, 1]]) p.px(cx + dx, 12 + dy, C.black);
    p.px(cx, 11, C.grey);
  };
  wheel(4); wheel(12);
  for (let i = 0; i < 6; i++) p.px(4 + i, 11 - Math.floor(i / 2), color);
  for (let i = 0; i < 5; i++) p.px(9 + Math.floor(i / 2), 8 + i % 3, color);
  p.rect(8, 8, 4, 1, color);
  p.rect(3, 7, 3, 1, C.plumDeep); // saddle
  p.rect(11, 6, 3, 1, C.greyWarm); // handlebar
  return p;
}
function noticeBoard() {
  const p = new Img(32, 32);
  shadow(p, 3, 31, 26);
  for (const x of [5, 25]) p.rect(x, 18, 2, 13, C.plumDeep);
  p.rect(1, 3, 30, 17, C.maroon);
  p.rect(2, 4, 28, 15, C.sand);
  p.rect(1, 2, 30, 1, C.rust);
  const papers = [[4, 6, 7, 8, C.tealPale], [13, 5, 6, 6, C.sage], [21, 7, 7, 9, C.tealPale], [12, 12, 8, 5, C.greyBlue]];
  for (const [x, y, w, h, c] of papers) {
    p.rect(x, y, w, h, c);
    for (let k = 2; k < h - 1; k += 2) p.rect(x + 1, y + k, w - 2, 1, C.grey);
    p.px(x + (w >> 1), y, C.brick); // pin
  }
  return p;
}
function chappals() {
  const p = new Img(16, 16);
  const pair = (x, y, c, strap) => {
    for (const ox of [0, 4]) {
      p.rect(x + ox, y, 3, 6, c); p.px(x + ox, y, C.black, 0); p.px(x + ox + 2, y, C.black, 0);
      p.rect(x + ox, y + 2, 3, 1, strap);
      p.px(x + ox + 1, y + 1, strap);
    }
  };
  pair(1, 3, C.rust, C.plumDeep);
  pair(8, 8, C.seaTeal, C.tealDeep);
  // fix transparent corners
  for (let i = 0; i < p.data.length; i += 4) if (p.data[i] === 0x26 && p.data[i + 3] === 0) p.data[i + 3] = 0;
  return p;
}
function clothesline() {
  const p = new Img(48, 32);
  shadow(p, 2, 31, 4); shadow(p, 42, 31, 4);
  for (const x of [3, 44]) { p.rect(x, 6, 2, 25, C.greyWarm); p.px(x, 6, C.grey); }
  for (let x = 5; x < 44; x++) p.px(x, 8 + (x > 14 && x < 34 ? 1 : 0), C.grey);
  const clothes = [[8, 10, 7, 9, C.brick], [17, 10, 6, 7, C.seaTeal], [25, 10, 8, 10, C.sand], [35, 9, 5, 6, C.tealPale]];
  for (const [x, y, w, h, c] of clothes) {
    p.rect(x, y, w, h, c);
    p.rect(x, y + h - 1, w, 1, c === C.tealPale ? C.sage : C.plumDeep);
    p.px(x + 1, y - 1, C.plumDeep); p.px(x + w - 2, y - 1, C.plumDeep);
  }
  return p;
}
function pottedPlant() {
  const p = new Img(16, 24);
  shadow(p, 3, 23, 10);
  p.rect(4, 15, 8, 2, C.terracotta);
  p.rect(5, 17, 6, 5, C.rust);
  p.rect(6, 22, 4, 1, C.brick);
  const leaves = [[8, 4], [5, 7], [11, 7], [3, 10], [13, 11], [7, 10], [9, 12], [6, 13], [10, 14]];
  for (const [x, y] of leaves) {
    p.px(x, y, C.moss); p.px(x - 1, y + 1, C.leaf); p.px(x, y + 1, C.leaf); p.px(x + 1, y + 1, C.greenDark);
  }
  for (let y = 6; y < 15; y++) p.px(8, y, C.greenDark);
  return p;
}
function streetlamp() {
  const p = new Img(16, 32);
  shadow(p, 5, 31, 6);
  p.rect(7, 8, 2, 23, C.plumDeep);
  p.px(7, 8, C.greyWarm);
  p.rect(5, 29, 6, 2, C.greyWarm);
  p.rect(4, 2, 8, 2, C.grey); // hood
  p.rect(3, 4, 10, 1, C.greyWarm);
  p.rect(5, 5, 6, 2, C.terracotta); // lamp
  p.rect(6, 5, 4, 1, C.sand);
  p.rect(6, 7, 4, 1, C.plumDeep);
  return p;
}
function bed() {
  const p = new Img(32, 16);
  shadow(p, 1, 15, 30);
  p.rect(0, 2, 32, 12, C.maroon); // frame
  p.rect(1, 3, 30, 9, C.tealPale); // sheet
  p.rect(2, 4, 7, 6, C.sage); p.rect(2, 4, 7, 1, C.tealPale); // pillow
  p.rect(11, 3, 20, 9, C.seaTeal); // blanket
  for (let x = 13; x < 31; x += 4) p.rect(x, 4, 1, 7, C.teal);
  p.rect(11, 3, 1, 9, C.tealPale); // folded edge
  p.rect(0, 12, 32, 2, C.plumDeep);
  for (const x of [1, 29]) p.rect(x, 14, 2, 1, C.plumDeep);
  return p;
}
function tv() {
  const p = new Img(16, 24);
  shadow(p, 2, 23, 12);
  p.rect(4, 15, 8, 8, C.greyWarm); p.rect(4, 15, 8, 1, C.grey); // table
  p.px(5, 1, C.grey); p.px(6, 2, C.grey); p.px(10, 1, C.grey); p.px(9, 2, C.grey); // antenna
  p.rect(1, 3, 14, 12, C.plumDeep); // case
  p.rect(2, 4, 10, 9, C.nightTeal); // screen
  p.px(3, 5, C.tealLight); p.px(4, 5, C.seaTeal); p.px(3, 6, C.seaTeal);
  p.rect(13, 5, 1, 1, C.terracotta); p.rect(13, 8, 1, 3, C.greyWarm); // knob, slot
  return p;
}
function floppy() {
  const p = new Img(10, 10);
  p.rect(0, 0, 10, 10, C.black);
  p.rect(1, 1, 8, 8, C.teal);
  p.rect(3, 1, 4, 3, C.sage); p.rect(5, 1, 1, 2, C.greyWarm); // shutter
  p.rect(2, 5, 6, 3, C.sand); p.rect(3, 6, 4, 1, C.rust); // label
  p.px(8, 8, C.black);
  return p;
}
function bucket() {
  const p = new Img(16, 16);
  shadow(p, 2, 15, 12);
  p.rect(3, 5, 10, 10, C.teal); p.rect(3, 5, 10, 2, C.seaTeal); p.rect(4, 7, 8, 1, C.tealDeep);
  p.rect(4, 6, 8, 1, C.tealPale); // water
  for (let x = 3; x < 13; x++) p.px(x, 4 - Math.round(Math.sin(((x - 3) / 9) * Math.PI) * 2), C.grey); // handle
  p.rect(12, 9, 3, 4, C.brick); p.px(15, 10, C.brick); // the mug
  return p;
}
function messTable() {
  const p = new Img(32, 16);
  shadow(p, 1, 15, 30);
  p.rect(0, 3, 32, 8, C.sage); p.rect(0, 3, 32, 1, C.tealPale); p.rect(0, 10, 32, 1, C.greyWarm);
  for (const x of [5, 19]) { p.rect(x, 4, 8, 5, C.grey); p.rect(x + 1, 5, 6, 3, C.sage); } // steel plates
  for (const x of [2, 28]) p.rect(x, 11, 2, 4, C.greyWarm);
  return p;
}
function servingCounter() {
  const p = new Img(48, 24);
  shadow(p, 1, 23, 46);
  p.rect(0, 10, 48, 13, C.greyWarm); p.rect(0, 10, 48, 2, C.sage);
  p.rect(4, 2, 12, 9, C.grey); p.rect(5, 1, 10, 2, C.sage); // idli pot
  p.rect(20, 4, 10, 7, C.grey); p.rect(21, 3, 8, 2, C.sage); p.rect(22, 5, 6, 2, C.terracotta); // sambar
  p.rect(34, 6, 10, 5, C.grey); p.rect(35, 6, 8, 2, C.tealPale); // chutney
  for (let i = 0; i < 3; i++) p.px(9 + i * 2, 0, C.tealPale, 140); // steam
  return p;
}
const propArt = {
  bench, bicycle_teal: () => bicycle(C.teal), bicycle_red: () => bicycle(C.brick), notice_board: noticeBoard,
  chappals, clothesline, potted_plant: pottedPlant, streetlamp, bed, tv, floppy,
  bucket, mess_table: messTable, serving_counter: servingCounter,
};
for (const [name, def] of Object.entries(PROPS)) {
  const img = propArt[name]();
  if (img.w !== def.w || img.h !== def.h) throw new Error(`${name} size mismatch`);
  save(`props/${name}.png`, img);
}

// ---------- particles ----------
{
  const dust = new Img(2, 2); dust.px(0, 0, C.sand); dust.px(1, 0, C.sand, 160); dust.px(0, 1, C.sand, 160);
  save('particles/dust.png', dust);
  const moth = new Img(6, 3); // two 3x3 frames: wings open / closed
  moth.px(0, 0, C.sand); moth.px(2, 0, C.sand); moth.px(1, 1, C.greyWarm); moth.px(0, 1, C.sand, 180); moth.px(2, 1, C.sand, 180);
  moth.px(4, 0, C.sand); moth.px(4, 1, C.greyWarm); moth.px(4, 2, C.sand, 120);
  save('particles/moth.png', moth);
  const spark = new Img(2, 2); spark.px(0, 0, C.terracotta); spark.px(1, 1, C.rust); spark.px(1, 0, C.sand); spark.px(0, 1, C.rust);
  save('particles/spark.png', spark);
}

console.log(written.length ? `wrote ${written.length} file(s):\n  ${written.join('\n  ')}` : 'nothing written (all files exist; use --force to regenerate)');
