// Generates palette-only animal sprite sheets (cats and the campus dog) into assets/placeholder/animals/.
//   npm run gen:animals            -> only writes missing files
//   npm run gen:animals -- --force
//
// Sheet layout (16x16 frames, 96x64): rows = down, up, right, extras.
// Columns for rows 0-2: walk 0-3, idle 0-1. Extras row: sit 0-1, sleep 0-1.
// Left-facing frames are the right row mirrored in-game.
import { existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { writePng } from './lib/png.mjs';
import { C, rgb } from './lib/palette.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'assets', 'placeholder', 'animals');
const FORCE = process.argv.includes('--force');
const F = 16;

// A frame is drawn as a char grid: '.' empty, m main, s shade, l light, e eye, n nose/inner ear, p patch.
// An outline (#262d2f) is added around every drawn pixel.
function frameFromRows(rows) {
  const g = Array.from({ length: F }, (_, y) => (rows[y] ?? '').padEnd(F, '.').slice(0, F).split(''));
  return g;
}
function render(sheet, W, fx, fy, grid, coat) {
  const col = { m: coat.main, s: coat.shade, l: coat.light, e: coat.eye, n: coat.nose, p: coat.patch ?? coat.main };
  const filled = (x, y) => x >= 0 && y >= 0 && x < F && y < F && grid[y][x] !== '.';
  for (let y = 0; y < F; y++)
    for (let x = 0; x < F; x++) {
      let hex = null;
      if (filled(x, y)) hex = col[grid[y][x]];
      else if (filled(x - 1, y) || filled(x + 1, y) || filled(x, y - 1) || filled(x, y + 1)) hex = C.black;
      if (!hex) continue;
      const [r, g, b] = rgb(hex);
      sheet.set([r, g, b, 255], ((fy * F + y) * W + fx * F + x) * 4);
    }
}

// ---------------- cat frames ----------------
// side view, facing right. f = walk frame 0-3
function catSide(f, tailUp = 0) {
  const legs = [
    ['..m..m...m..m...', '..m..m...m..m...'],
    ['...m.m....mm....', '...m.m....mm....'],
    ['..m...m..m...m..', '..m...m..m...m..'],
    ['...mm....m.m....', '...mm....m.m....'],
  ][f];
  const tail = tailUp
    ? ['..m.............', '..m.............', '..m.............', '...m............']
    : ['................', '.m..............', '.m..............', '..m.............'];
  return frameFromRows([
    '', '', '',
    '..........m..m..',
    '..........mnmm..',
    tail[0].slice(0, 9) + '.mmmmm.',
    tail[1].slice(0, 9) + 'mmmmem.',
    tail[2].slice(0, 9) + 'mmmmmn',
    tail[3].slice(0, 3) + 'mlllllmmmm..',
    '...mmmmmmmmm....',
    '...mmpmmmmmm....',
    '...sssssssss....',
    legs[0], legs[1],
  ]);
}
function catDown(f, blink = false) {
  const paws = [
    ['.....m....m.....', '.....m....m.....'],
    ['.....m..........', '.....m....m.....'],
    ['.....m....m.....', '.....m....m.....'],
    ['..........m.....', '.....m....m.....'],
  ][f];
  return frameFromRows([
    '', '',
    '.....m....m.....',
    '.....mn..nm.....',
    '.....mmmmmm.....',
    blink ? '.....mssmssm....'.slice(0, 16) : '.....memmem.....',
    '.....mmnnmm.....',
    '......mmmm......',
    '.....mmllmm.....',
    '.....mmllmm..m..',
    '.....mmmmmm.m...',
    '.....mpmmmmm....',
    '.....ssssss.....',
    paws[0], paws[1],
  ]);
}
function catUp(f) {
  const wag = ['.......m........', '........m.......', '.......m........', '......m.........'][f];
  const paws = [
    ['.....m....m.....'],
    ['.....m....m.....'],
    ['.....m....m.....'],
    ['.....m....m.....'],
  ][f];
  return frameFromRows([
    '', '',
    '.....m....m.....',
    '.....mm..mm.....',
    '.....mmmmmm.....',
    '.....mmmmmm.....',
    '.....mmmmmm.....',
    wag,
    wag.replace('m', 'm'),
    '.....mmmmmm.....',
    '.....mmmmmm.....',
    '.....mmmpmm.....',
    '.....ssssss.....',
    f % 2 ? '.....m......m...' : '......m....m....',
    paws[0],
  ]);
}
function catSit(f) {
  return frameFromRows([
    '', '',
    '.....m....m.....',
    '.....mn..nm.....',
    '.....mmmmmm.....',
    f ? '.....mssmss.....' : '.....memmem.....',
    '.....mmnnmm.....',
    '......mmmm......',
    '.....mmllmm.....',
    '....mmmllmmm....',
    '....mmmmmmmm....',
    '....mmpmmmmm.mm.',
    '....ssssssssmm..',
    '.....m....m.....',
  ]);
}
function catSleep(f) {
  return frameFromRows([
    '', '', '', '', '', '',
    f ? '' : '',
    '.....m.m........',
    '....mnmnmmmm....',
    '...mmmmmmmmmmm..',
    f ? '..mmssmmmmmpmmm.' : '..mmssmmmmmpmm..',
    '..mmmmmmmmmmmmm.',
    '..mlllllllllmmm.',
    '...sssssssssss..',
  ]);
}

// ---------------- dog frames (bigger, floppy ears, longer snout) ----------------
function dogSide(f) {
  const legs = [
    ['...m..m...m..m..', '...m..m...m..m..'],
    ['....mm.....mm...', '....mm.....mm...'],
    ['..m....m.m....m.', '..m....m.m....m.'],
    ['....mm.....mm...', '....mm.....mm...'],
  ][f];
  return frameFromRows([
    '', '',
    '...........mm...',
    '..........mmmm..',
    '..........mmemmm',
    '.m........smmmmn',
    '..m.......smmm..',
    '..mmmmmmmmmmm...',
    '..mmmpmmmmmmm...',
    '..mmmppmmmmmm...',
    '..mlllllllllm...',
    '..sssssssssss...',
    legs[0], legs[1], legs[0],
  ]);
}
function dogDown(f, blink = false) {
  const paws = ['.....mm..mm.....', '.....mm...m.....', '.....mm..mm.....', '.....m...mm.....'][f];
  return frameFromRows([
    '', '',
    '.....mmmmmm.....',
    '....smmmmmms....',
    '....smmmmmms....',
    blink ? '....smssmmss....'.slice(0, 16) : '....smemmems....',
    '.....mmnnmm.....',
    '......mnnm......',
    '.....mmllmm.....',
    '....mmmllmmm....',
    '....mmmmmpmm....',
    '....mmmmmppm....',
    '....ssssssss....',
    paws, paws,
  ]);
}
function dogUp(f) {
  const tail = ['.......m........', '........m.......', '.......m........', '......m.........'][f];
  return frameFromRows([
    '', '',
    '.....mmmmmm.....',
    '....smmmmmms....',
    '....smmmmmms....',
    '.....mmmmmm.....',
    tail,
    tail,
    '....mmmmmmmm....',
    '....mmmmmmmm....',
    '....mmmpmmmm....',
    '....mmmppmmm....',
    '....ssssssss....',
    f % 2 ? '.....m....mm....' : '.....mm....m....',
  ]);
}
function dogSit(f) {
  const g = dogDown(0, f === 1);
  g[13] = '...mmm....mmm...'.split('');
  g[14] = '................'.split('');
  return g;
}
function dogSleep(f) {
  return frameFromRows([
    '', '', '', '', '', '', '',
    '....mmm.........',
    '...smmmmmmmmmm..',
    f ? '..msemmmmmmpmmm.' : '..msmmmmmmmpmmm.',
    '..mmnmmmmmmppmm.',
    '..mmmmmmmmmmmmm.',
    '..mlllllllllmm..',
    '...sssssssssss..',
  ]);
}

function sheetFor(kind, coat) {
  const W = 6 * F, H = 4 * F;
  const sheet = new Uint8Array(W * H * 4);
  const side = kind === 'cat' ? catSide : dogSide;
  const down = kind === 'cat' ? catDown : dogDown;
  const up = kind === 'cat' ? catUp : dogUp;
  const sit = kind === 'cat' ? catSit : dogSit;
  const sleep = kind === 'cat' ? catSleep : dogSleep;
  for (let f = 0; f < 4; f++) {
    render(sheet, W, f, 0, down(f), coat);
    render(sheet, W, f, 1, up(f), coat);
    render(sheet, W, f, 2, side(f), coat);
  }
  render(sheet, W, 4, 0, down(0), coat);
  render(sheet, W, 5, 0, down(0, true), coat);
  render(sheet, W, 4, 1, up(0), coat);
  render(sheet, W, 5, 1, up(2), coat);
  render(sheet, W, 4, 2, side(0, kind === 'cat' ? 1 : 0), coat);
  render(sheet, W, 5, 2, side(0), coat);
  render(sheet, W, 0, 3, sit(0), coat);
  render(sheet, W, 1, 3, sit(1), coat);
  render(sheet, W, 2, 3, sleep(0), coat);
  render(sheet, W, 3, 3, sleep(1), coat);
  return { W, H, sheet };
}

// ---------------- the night entity ("something"): tall, dark, wrong ----------------
function shade(dir, f) {
  const hem = ['m.m.m.mm', '.m.mm.m.', 'mm.m.m.m', 'm.mm.m.m'][f];
  const eyes = dir === 'down' ? '....meemmeem....' : dir === 'up' ? '....mmmmmmmm....' : '.....mmmmmeem...';
  return frameFromRows([
    '.....llmmll.....',
    '....lmmmmmmm....',
    '....mmmmmmmm....',
    eyes,
    '....mmmmmmmm....',
    '.....mmmmmm.....',
    '....smmmmmms....',
    '...smmmmmmmms...',
    '...smmmmmmmms...',
    '..ssmmmmmmmmss..',
    '..smmmmmmmmmms..',
    '..smmmmmmmmmms..',
    '..ssmmmmmmmmss..',
    '...smmmmmmmms...',
    '....' + hem + '....',
  ]);
}
{
  const file = join(ROOT, 'assets', 'placeholder', 'entities', 'shade.png');
  if (!existsSync(file) || FORCE) {
    const W = 6 * F, H = 3 * F;
    const sheet = new Uint8Array(W * H * 4);
    const coat = { main: C.nightTeal, shade: C.black, light: C.tealDeep, eye: C.tealPale, nose: C.black };
    ['down', 'up', 'right'].forEach((dir, row) => {
      for (let f = 0; f < 4; f++) render(sheet, W, f, row, shade(dir, f), coat);
      render(sheet, W, 4, row, shade(dir, 0), coat);
      render(sheet, W, 5, row, shade(dir, 2), coat);
    });
    writePng(file, W, H, sheet);
    console.log('wrote entities/shade');
  }
}

const COATS = {
  cat_ginger: { kind: 'cat', main: C.terracotta, shade: C.rust, light: C.sand, eye: C.seaTeal, nose: C.brick, patch: C.sand },
  cat_grey: { kind: 'cat', main: C.grey, shade: C.greyWarm, light: C.sage, eye: C.olive, nose: C.plum, patch: C.sage },
  cat_black: { kind: 'cat', main: C.nightTeal, shade: C.black, light: C.tealDeep, eye: C.olive, nose: C.plumDeep, patch: C.nightTeal },
  cat_white: { kind: 'cat', main: C.tealPale, shade: C.sage, light: C.tealPale, eye: C.seaTeal, nose: C.terracotta, patch: C.terracotta },
  cat_calico: { kind: 'cat', main: C.sand, shade: C.greyWarm, light: C.tealPale, eye: C.olive, nose: C.brick, patch: C.nightTeal },
  cat_tabby: { kind: 'cat', main: C.olive, shade: C.greyWarm, light: C.sand, eye: C.seaTeal, nose: C.rust, patch: C.greyWarm },
  dog_campus: { kind: 'dog', main: C.sand, shade: C.rust, light: C.tealPale, eye: C.black, nose: C.black, patch: C.terracotta },
  dog_dark: { kind: 'dog', main: C.greyWarm, shade: C.plumDeep, light: C.sand, eye: C.black, nose: C.black, patch: C.nightTeal },
};

const written = [];
for (const [name, coat] of Object.entries(COATS)) {
  const file = join(OUT, `${name}.png`);
  if (existsSync(file) && !FORCE) continue;
  const { W, H, sheet } = sheetFor(coat.kind, coat);
  writePng(file, W, H, sheet);
  written.push(name);
}
console.log(written.length ? `wrote ${written.join(', ')}` : 'nothing written (all exist; --force to regenerate)');
