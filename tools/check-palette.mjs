// Checks every PNG under assets/ uses only ART.md palette colours (fully transparent pixels are ignored).
//   npm run check:palette
import { readdirSync, statSync } from 'node:fs';
import { join, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readPng } from './lib/png.mjs';
import { isPaletteRgb } from './lib/palette.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const walk = (d) => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)]));
let bad = 0;
for (const file of walk(join(ROOT, 'assets')).filter((f) => f.endsWith('.png'))) {
  const { w, h, rgba } = readPng(file);
  const off = new Map();
  for (let i = 0; i < w * h; i++) {
    const [r, g, b, a] = rgba.subarray(i * 4, i * 4 + 4);
    if (a === 0 || isPaletteRgb(r, g, b)) continue;
    const hex = '#' + [r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('');
    off.set(hex, (off.get(hex) ?? 0) + 1);
  }
  if (off.size) {
    bad++;
    console.log(`${relative(ROOT, file)}: ${[...off].map(([c, n]) => `${c} x${n}`).slice(0, 8).join(', ')}`);
  }
}
console.log(bad ? `${bad} file(s) use colours outside the palette` : 'all PNGs use only palette colours');
process.exit(bad ? 1 : 0);
