// One-off bootstrap that builds the campus blockout and the interior maps as Tiled JSON.
//
//   npm run gen:maps
//
// Output: src/maps/tileset.png (logic colours), src/maps/campus.json, src/maps/interiors/*.json
// Art comes from assets/placeholder/ (npm run gen:art). Tile slots: tools/lib/layout.mjs.
//
// WARNING: this OVERWRITES those files. Once you start editing the maps in Tiled, stop
// running this script (or copy your edits somewhere first).
//
// Geometry below is written in "reference pixels" (x/y on reference/campus-layout.png,
// 1672x940) and converted to 16px tiles with SCALE. The reference is only a rough guide;
// shapes are simplified, merged and compressed (see CLAUDE.md, Map rules).

import { writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { writePng } from './lib/png.mjs';
import { rgb } from './lib/palette.mjs';
import { T, ANIMATIONS, PROPS, SHEET_COLUMNS, SHEET_ROWS } from './lib/layout.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'src', 'maps');
const TS = 16; // tile size in px
const PLAYER_SPEED = 70; // keep in sync with src/config.ts

// ---- logic tiles (layer "ground": gameplay only, hidden in game) ------------------
// gid = id + 1. Collision comes from this layer. The visible art is on the other layers.
const GRASS = 1, PATH = 2, WALL = 3, FLOOR = 4, COURT = 5, DOOR = 6, FOREST = 7, PROP = 8;
const TILES = [
  { name: 'grass', hex: '#445d46', collides: false },
  { name: 'path', hex: '#a18463', collides: false },
  { name: 'wall', hex: '#655269', collides: true },
  { name: 'floor', hex: '#70706e', collides: false },
  { name: 'courtyard', hex: '#5b6d4e', collides: false },
  { name: 'door', hex: '#a56850', collides: false },
  { name: 'forest', hex: '#262d2f', collides: true },
  { name: 'prop', hex: '#904a40', collides: true },
];

// ---- tilesets -------------------------------------------------------------------
const LOGIC_FIRSTGID = 1;
const ART_FIRSTGID = LOGIC_FIRSTGID + TILES.length; // campus_tiles.png
const ART_COUNT = SHEET_COLUMNS * SHEET_ROWS;
const PROPS_FIRSTGID = ART_FIRSTGID + ART_COUNT; // image collection, one PNG per prop
const PROP_NAMES = Object.keys(PROPS);
const art = (id) => ART_FIRSTGID + id;
const propGid = (name) => PROPS_FIRSTGID + PROP_NAMES.indexOf(name);

const logicTileset = () => ({
  columns: TILES.length, firstgid: LOGIC_FIRSTGID, image: 'tileset.png', imageheight: TS, imagewidth: TS * TILES.length,
  margin: 0, name: 'placeholder', spacing: 0, tilecount: TILES.length, tileheight: TS, tilewidth: TS,
  tiles: TILES.map((t, id) => ({ id, type: t.name, properties: [{ name: 'collides', type: 'bool', value: t.collides }] })),
});

// Corner wang sets ("terrain sets" in Tiled): paint them with Tiled's Terrain Brush.
const wangset = (name, color, tileOf) => ({
  name, type: 'corner', tile: -1, properties: [],
  colors: [{ color, name, probability: 1, tile: tileOf(15), properties: [] }],
  wangtiles: Array.from({ length: 15 }, (_, i) => {
    const m = i + 1;
    const c = (bit) => (m & bit ? 1 : 0);
    return { tileid: tileOf(m), wangid: [0, c(2), 0, c(4), 0, c(8), 0, c(1)] };
  }),
});
const artTileset = () => ({
  columns: SHEET_COLUMNS, firstgid: ART_FIRSTGID, image: '../../assets/placeholder/tiles/campus_tiles.png',
  imageheight: SHEET_ROWS * TS, imagewidth: SHEET_COLUMNS * TS, margin: 0, name: 'campus_tiles', spacing: 0,
  tilecount: ART_COUNT, tileheight: TS, tilewidth: TS,
  tiles: ANIMATIONS.map((a) => ({ id: a.tile, animation: a.frames.map((f) => ({ tileid: f, duration: a.duration })) })),
  wangsets: [
    wangset('Path', '#a18463', T.path),
    wangset('Courtyard', '#5b6d4e', T.court),
    wangset('Forest', '#262d2f', T.forest),
    wangset('Roof', '#655269', T.roof),
  ],
});
const propsTileset = () => {
  const maxW = Math.max(...PROP_NAMES.map((n) => PROPS[n].w)), maxH = Math.max(...PROP_NAMES.map((n) => PROPS[n].h));
  return {
    columns: 0, firstgid: PROPS_FIRSTGID, grid: { height: 1, orientation: 'orthogonal', width: 1 }, margin: 0, name: 'props',
    spacing: 0, tilecount: PROP_NAMES.length, tileheight: maxH, tilewidth: maxW,
    tiles: PROP_NAMES.map((n, id) => ({
      id, image: `../../assets/placeholder/props/${n}.png`, imagewidth: PROPS[n].w, imageheight: PROPS[n].h, type: n,
      properties: [{ name: 'solid', type: 'bool', value: PROPS[n].solid }],
    })),
  };
};

const P = (name, value) => ({
  name,
  type: typeof value === 'number' ? 'int' : typeof value === 'boolean' ? 'bool' : 'string',
  value,
});
// tileLayers: [{ name, data, visible }] bottom to top
function tiledMap({ w, h, tileLayers, objectLayers, props, withProps }) {
  let nextId = 1;
  const layers = tileLayers.map((l) => ({
    data: l.data, height: h, id: nextId++, name: l.name, opacity: 1, type: 'tilelayer', visible: l.visible ?? true, width: w, x: 0, y: 0,
  }));
  let nextObj = 1;
  for (const [name, objs] of Object.entries(objectLayers)) {
    layers.push({
      draworder: 'topdown', id: nextId++, name,
      objects: objs.map((o) => ({ id: nextObj++, rotation: 0, visible: true, ...o })),
      opacity: 1, type: 'objectgroup', visible: true, x: 0, y: 0,
    });
  }
  return {
    compressionlevel: -1, height: h, infinite: false, layers, nextlayerid: nextId, nextobjectid: nextObj,
    orientation: 'orthogonal', properties: props, renderorder: 'right-down', tiledversion: '1.10.2', tileheight: TS,
    tilesets: [logicTileset(), artTileset(), ...(withProps ? [propsTileset()] : [])],
    tilewidth: TS, type: 'map', version: '1.10', width: w,
  };
}
const rectObj = (name, type, x, y, w, h, properties = []) => ({ name, type, x, y, width: w, height: h, properties });
const pointObj = (name, type, x, y, properties = []) => ({ name, type, x, y, width: 0, height: 0, point: true, properties });
const rngOf = (seed) => () => {
  seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
  let q = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  q = (q + Math.imul(q ^ (q >>> 7), 61 | q)) ^ q;
  return ((q ^ (q >>> 14)) >>> 0) / 4294967296;
};

// ---- visual layers from a logic grid ----------------------------------------------
// Builds: base (grass / floors), paths, courtyards, forest (corner autotiles), decor (tufts, flowers,
// diyas; animated) and buildings (roof autotile + 3/4 front face + doors).
function buildVisual(g, w, h, { oob, seed, interior = false, diyas = [] }) {
  const R = rngOf(seed);
  const at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? oob : g[y * w + x]);
  const layer = () => new Array(w * h).fill(0);
  const base = layer(), paths = layer(), courts = layer(), forest = layer(), decor = layer(), bld = layer();
  const anyAround = (vx, vy, v) => at(vx - 1, vy - 1) === v || at(vx, vy - 1) === v || at(vx - 1, vy) === v || at(vx, vy) === v;
  const cornerMask = (x, y, test) => (test(x, y) ? 1 : 0) | (test(x + 1, y) ? 2 : 0) | (test(x + 1, y + 1) ? 4 : 0) | (test(x, y + 1) ? 8 : 0);
  const isFacade = (x, y) => at(x, y) === WALL && at(x, y + 1) !== WALL && at(x, y + 1) !== DOOR;
  const isRoof = (x, y) => at(x, y) === WALL && !isFacade(x, y);
  const allRoof = (vx, vy) => isRoof(vx - 1, vy - 1) && isRoof(vx, vy - 1) && isRoof(vx - 1, vy) && isRoof(vx, vy);
  const walkableLogic = (c) => c === GRASS || c === PATH || c === COURT || c === FLOOR || c === PROP;

  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x, c = at(x, y);
      if (c === FLOOR) base[i] = art(interior ? T.interiorFloor : T.corridorFloor);
      else if (interior) base[i] = art(T.interiorFloor);
      else {
        const r = R();
        base[i] = art(T.grass[r < 0.62 ? 0 : r < 0.82 ? 1 : r < 0.95 ? 2 : 3]);
      }
      if (!interior && c !== FLOOR) {
        const pm = cornerMask(x, y, (vx, vy) => anyAround(vx, vy, PATH));
        const cm = cornerMask(x, y, (vx, vy) => anyAround(vx, vy, COURT));
        const fm = cornerMask(x, y, (vx, vy) => anyAround(vx, vy, FOREST));
        if (pm) paths[i] = art(T.path(pm));
        if (cm) courts[i] = art(T.court(cm));
        if (fm) forest[i] = art(T.forest(fm));
        if ((c === GRASS || c === PROP) && !pm && !cm && !fm) {
          const r = R();
          if (r < 0.05) decor[i] = art(T.tuftA);
          else if (r < 0.08) decor[i] = art(T.tuftB);
          else if (r < 0.1) decor[i] = art(T.flowers[r < 0.09 ? 0 : 1]);
          else if (r < 0.115) decor[i] = art(T.leaves[r < 0.107 ? 0 : 1]);
        }
      }
      if (c === WALL) {
        if (isFacade(x, y)) {
          const left = !isFacade(x - 1, y), right = !isFacade(x + 1, y);
          bld[i] = art(left && right ? T.facadeSingle : left ? T.facadeLeft : right ? T.facadeRight : x % 3 === 1 ? T.facadeWindow : T.facadeMid);
        } else {
          const m = cornerMask(x, y, allRoof);
          bld[i] = art(m ? T.roof(m) : T.roofCap);
        }
      } else if (c === DOOR) {
        const southFacing = at(x, y - 1) === WALL && walkableLogic(at(x, y + 1));
        bld[i] = art(southFacing ? (at(x - 1, y) === DOOR ? T.doorRight : T.doorLeft) : T.doorSide);
      }
    }
  for (const [x, y] of diyas) decor[y * w + x] = art(T.diya);
  return [
    { name: 'base', data: base },
    { name: 'paths', data: paths },
    { name: 'courtyards', data: courts },
    { name: 'forest', data: forest },
    { name: 'decor', data: decor },
    { name: 'buildings', data: bld },
  ];
}

// ---- logic tileset image (minimap colours) --------------------------------------
function writeLogicTileset() {
  const png = Buffer.alloc(TS * TILES.length * TS * 4);
  TILES.forEach((tile, i) => {
    const [r, g, b] = rgb(tile.hex);
    for (let y = 0; y < TS; y++)
      for (let x = 0; x < TS; x++) png.set([r, g, b, 255], (y * TS * TILES.length + i * TS + x) * 4);
  });
  writePng(join(OUT, 'tileset.png'), TS * TILES.length, TS, png);
}

// =====================================================================================
// CAMPUS
// =====================================================================================
const W = 300, H = 170;
const SCALE = W / 1672; // reference px -> tiles
const t = (v) => Math.round(v * SCALE);

const grid = new Uint8Array(W * H).fill(FOREST);
const pathMask = new Uint8Array(W * H);
const bldMask = new Uint8Array(W * H); // any building / ring tile (for the grass apron)
const bldId = new Int16Array(W * H); // which building owns a wall tile (0 = none)
const idx = (x, y) => y * W + x;
const inside = (x, y) => x >= 0 && y >= 0 && x < W && y < H;

function thickLine(mask, ax, ay, bx, by, width) {
  // endpoints in reference px, width in tiles
  const [x0, y0, x1, y1] = [ax * SCALE, ay * SCALE, bx * SCALE, by * SCALE];
  const r = width / 2;
  const minX = Math.floor(Math.min(x0, x1) - r - 1), maxX = Math.ceil(Math.max(x0, x1) + r + 1);
  const minY = Math.floor(Math.min(y0, y1) - r - 1), maxY = Math.ceil(Math.max(y0, y1) + r + 1);
  const dx = x1 - x0, dy = y1 - y0, len2 = dx * dx + dy * dy || 1;
  for (let y = minY; y <= maxY; y++)
    for (let x = minX; x <= maxX; x++) {
      if (!inside(x, y)) continue;
      const px = x + 0.5, py = y + 0.5;
      const u = Math.max(0, Math.min(1, ((px - x0) * dx + (py - y0) * dy) / len2));
      const d = Math.hypot(px - (x0 + u * dx), py - (y0 + u * dy));
      if (d <= r) mask[idx(x, y)] = 1;
    }
}
const polyline = (pts, width) => {
  for (let i = 0; i < pts.length - 1; i++) thickLine(pathMask, ...pts[i], ...pts[i + 1], width);
};

// ---- roads (reference px) ----
const R_SOUTH = [[1478, 590], [1450, 600], [1400, 645], [1300, 695], [1190, 725], [1100, 740], [900, 748], [700, 740], [580, 722], [535, 695], [525, 660], [545, 620], [570, 560], [580, 456]];
const R_WEST = [[535, 695], [400, 652], [310, 590], [240, 515], [200, 450], [190, 390], [205, 335], [235, 300], [245, 276]];
const R_NORTH = [[150, 265], [350, 282], [520, 305], [700, 330], [850, 350], [1050, 372], [1090, 352]];
const R_MID = [[580, 456], [850, 465], [975, 466]];
const R_LOOP = [[1478, 590], [1470, 520], [1445, 440], [1395, 380], [1320, 338], [1235, 322], [1135, 335], [1090, 368], [1030, 420], [985, 468]];
const R_LOOP_W = [[985, 468], [1000, 525], [1055, 600], [1075, 690], [1100, 740]];
for (const r of [R_SOUTH, R_WEST, R_NORTH, R_MID, R_LOOP, R_LOOP_W]) polyline(r, 3);
for (const r of [[[850, 350], [850, 466]], [[760, 466], [760, 525]], [[900, 466], [900, 525]]]) polyline(r, 2);

// ---- helpers for buildings ----
let nextBldId = 1;
const buildings = []; // { id, key, name, type, zone, tiles:[idx], door:{...} }

function addBuilding(key, name, type, zone) {
  const b = { id: nextBldId++, key, name, type, zone, door: null };
  buildings.push(b);
  return b;
}
function paintBld(b, x, y, gid) {
  if (!inside(x, y)) return;
  grid[idx(x, y)] = gid;
  bldMask[idx(x, y)] = 1;
  if (gid === WALL) bldId[idx(x, y)] = b.id;
}
function rectBld(b, x0, y0, x1, y1) {
  for (let y = t(y0); y < Math.max(t(y1), t(y0) + 2); y++)
    for (let x = t(x0); x < Math.max(t(x1), t(x0) + 2); x++) paintBld(b, x, y, WALL);
}

// Door on a building edge. `at` is the reference coordinate along the face (x for N/S, y for E/W).
// The door is 2 tiles wide, placed on the outermost wall tiles of that face.
const doorsToCarve = [];
function placeDoor(b, side, at) {
  const horiz = side === 'N' || side === 'S';
  const a = t(at) - 1; // first of the two door tiles along the face
  let edge = null;
  const lineOf = (k) => {
    // outermost tile of this building along the cross-axis
    let best = null;
    if (horiz) {
      for (let y = 0; y < H; y++) if (bldId[idx(k, y)] === b.id && (best === null || (side === 'S' ? y > best : y < best))) best = y;
    } else {
      for (let x = 0; x < W; x++) if (bldId[idx(x, k)] === b.id && (best === null || (side === 'E' ? x > best : x < best))) best = x;
    }
    return best;
  };
  const e0 = lineOf(a), e1 = lineOf(a + 1);
  if (e0 === null || e1 === null) throw new Error(`door for ${b.key}: no wall on that face`);
  edge = side === 'S' || side === 'E' ? Math.min(e0, e1) : Math.max(e0, e1);
  const tiles = [];
  for (const k of [a, a + 1]) tiles.push(horiz ? [k, edge] : [edge, k]);
  for (const [x, y] of tiles) grid[idx(x, y)] = DOOR;
  const [first] = tiles;
  const outward = { N: [0, -1], S: [0, 1], E: [1, 0], W: [-1, 0] }[side];
  b.door = { side, tiles, outward, first };
  doorsToCarve.push(b);
}

// ---- hostel blocks (north row) ----
const hostelBlocks = [
  ['h1', 'Girls\' Hostel 1', [175, 203, 355, 243], 'S', 265],
  ['h2', 'Girls\' Hostel 2', [385, 225, 500, 278], 'S', 440],
  ['h3', 'Hostel Block 3', [500, 245, 700, 295], 'S', 600],
  ['h4', 'Mess (Hostel Block 4)', [730, 262, 845, 322], 'S', 790],
  ['h5', 'Hostel Block 5', [865, 280, 1080, 322], 'S', 970],
];
for (const [key, name, r, side, at] of hostelBlocks) {
  const b = addBuilding(key, name, key === 'h4' ? 'mess' : 'hostel5', 'Hostel Blocks');
  rectBld(b, ...r);
  placeDoor(b, side, at);
}

// ---- hostel complex (west) ----
{
  const b = addBuilding('hc1', 'Hostel Complex A', 'hostel3', 'Hostel Complex');
  rectBld(b, 215, 325, 360, 380);
  rectBld(b, 215, 380, 262, 470);
  rectBld(b, 262, 430, 330, 472);
  placeDoor(b, 'W', 420);
}
{
  const b = addBuilding('hc2', 'Hostel Complex B', 'hostel3', 'Hostel Complex');
  rectBld(b, 420, 380, 568, 428);
  rectBld(b, 420, 428, 470, 500);
  rectBld(b, 450, 490, 558, 548);
  placeDoor(b, 'E', 520);
}
{
  const b = addBuilding('hc3', 'Hostel Complex C', 'hostel3', 'Hostel Complex');
  rectBld(b, 315, 472, 415, 575);
  placeDoor(b, 'S', 365);
}

// ---- academic blocks (south) ----
const courtRects = []; // lawn / courtyard rects (reference px), painted COURT after buildings
{
  const west = addBuilding('a1', 'Academic West', 'classroom', 'Academic Blocks');
  const south = addBuilding('a2', 'Academic Central', 'classroom', 'Academic Blocks');
  const east = addBuilding('a3', 'Academic East', 'classroom', 'Academic Blocks');
  rectBld(west, 590, 565, 700, 720); // west wing
  rectBld(south, 700, 675, 905, 722); // south wing (centre)
  rectBld(east, 905, 565, 1035, 722); // east wing
  rectBld(south, 640, 565, 975, 612); // north bar closes the courtyard
  rectBld(south, 790, 523, 865, 612); // north tower
  courtRects.push([700, 612, 905, 675]);
  placeDoor(west, 'S', 640);
  placeDoor(south, 'S', 800);
  placeDoor(east, 'S', 970);
}

// ---- main gate ----
{
  const b = addBuilding('gate', 'Gate House', 'gatehouse', 'Main Gate');
  rectBld(b, 1478, 572, 1532, 606);
  placeDoor(b, 'W', 589);
}

// ---- central complex ----
const C = [t(1225), t(497)]; // centre tile
const polar = (x, y) => {
  const dx = x + 0.5 - C[0], dy = y + 0.5 - C[1];
  return { r: Math.hypot(dx, dy), a: Math.atan2(dy, dx), dx, dy };
};
const RING = { court: 8.6, innerWall: 9.6, corridorOut: 13.7, outerWall: 14.9, plazaOut: 27.6, wingIn: 18, wingOut: 27 };
const deg = (d) => (d * Math.PI) / 180;
const norm = (a) => ((a % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);

const wings = [];
for (let k = 0; k < 8; k++) {
  const centre = deg(22.5 + 45 * k);
  wings.push({ centre, b: addBuilding(`w${k + 1}`, `Central Wing ${k + 1}`, 'hall', 'Central Complex') });
}
const ringBld = addBuilding('ring', 'Central Ring', null, 'Central Complex'); // not enterable: walkable ring corridor
const ringDoorAngles = (list, a, halfWidth = 1.0) => list.some((d) => {
  const ang = deg(d);
  const al = Math.cos(ang) * Math.cos(a.a) + Math.sin(ang) * Math.sin(a.a); // cos of angle between
  if (al <= 0) return false;
  return a.r * Math.sqrt(Math.max(0, 1 - al * al)) <= halfWidth;
});
const ringTiles = []; // [x,y,gid]
const plazaTiles = [];
for (let y = 0; y < H; y++)
  for (let x = 0; x < W; x++) {
    const p = polar(x, y);
    if (p.r > RING.plazaOut + 1) continue;
    if (p.r <= RING.court) ringTiles.push([x, y, COURT]);
    else if (p.r <= RING.innerWall) ringTiles.push([x, y, ringDoorAngles([45, 135, 225, 315], p) ? DOOR : WALL]);
    else if (p.r <= RING.corridorOut) ringTiles.push([x, y, FLOOR]);
    else if (p.r <= RING.outerWall) ringTiles.push([x, y, ringDoorAngles([0, 90, 180, 270], p) ? DOOR : WALL]);
    else if (p.r <= RING.wingOut + 0.5) {
      // plaza + spokes, wings drawn on top
      let wingOf = null;
      if (p.r >= RING.wingIn) {
        const delta = Math.atan2(2.2, p.r);
        for (const w of wings) {
          const d = Math.abs(((norm(p.a) - w.centre + Math.PI * 3) % (2 * Math.PI)) - Math.PI);
          if (d <= deg(22.5) - delta) wingOf = w;
        }
      }
      if (wingOf) ringTiles.push([x, y, WALL, wingOf.b]);
      else plazaTiles.push([x, y]);
    }
  }
for (const [x, y] of plazaTiles) pathMask[idx(x, y)] = 1;
for (const [x, y, gid, owner] of ringTiles) {
  bldMask[idx(x, y)] = 1;
  if (owner) bldId[idx(x, y)] = owner.id;
  else if (gid === WALL) bldId[idx(x, y)] = ringBld.id;
}

// wing doors: on the outer arc, facing outwards
const CREF = [1225, 497];
for (const w of wings) {
  const c = Math.cos(w.centre), s = Math.sin(w.centre);
  if (Math.abs(c) > Math.abs(s)) placeDoor(w.b, c > 0 ? 'E' : 'W', CREF[1] + s * 135);
  else placeDoor(w.b, s > 0 ? 'S' : 'N', CREF[0] + c * 135);
}

// ---- paint order: forest -> grass apron -> paths -> buildings -> courtyards ----
const open = new Uint8Array(W * H);
const APRON = 3;
for (let y = 0; y < H; y++)
  for (let x = 0; x < W; x++) {
    if (!pathMask[idx(x, y)] && !bldMask[idx(x, y)]) continue;
    for (let dy = -APRON; dy <= APRON; dy++)
      for (let dx = -APRON; dx <= APRON; dx++) if (inside(x + dx, y + dy)) open[idx(x + dx, y + dy)] = 1;
  }
for (let i = 0; i < W * H; i++) if (open[i]) grid[i] = GRASS;
for (let i = 0; i < W * H; i++) if (pathMask[i]) grid[i] = PATH;

// The grass/path passes above overwrote anything painted earlier: repaint walls from bldId,
// then ring tiles, then doors.
for (let i = 0; i < W * H; i++) if (bldId[i]) grid[i] = WALL;
for (const [x, y, gid] of ringTiles) grid[idx(x, y)] = gid;
for (const b of buildings) if (b.door) for (const [x, y] of b.door.tiles) grid[idx(x, y)] = DOOR;
for (const r of courtRects)
  for (let y = t(r[1]); y < t(r[3]); y++) for (let x = t(r[0]); x < t(r[2]); x++) grid[idx(x, y)] = COURT;
// hostel complex notch lawn
for (let y = t(380); y < t(430); y++) for (let x = t(262); x < t(336); x++) if (grid[idx(x, y)] !== WALL) grid[idx(x, y)] = COURT;
// fountain in the central courtyard (2x2 solid)
for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) grid[idx(C[0] - 1 + dx, C[1] - 1 + dy)] = WALL;
// passages through the academic wings into the courtyard (building floor, 3 tiles wide),
// with an open door tile at each outer end
const passages = [
  { x0: t(590), x1: t(700), outer: t(590), outward: [-1, 0] },
  { x0: t(905), x1: t(1035), outer: t(1035) - 1, outward: [1, 0] },
];
for (const p of passages) {
  for (let y = t(640); y < t(640) + 3; y++) {
    for (let x = p.x0; x < p.x1; x++) grid[idx(x, y)] = FLOOR;
    grid[idx(p.outer, y)] = DOOR;
  }
}

// door stubs: carve a 2-wide path outward from every door until it meets an existing PATH tile
function carveStub(tiles, outward) {
  const [ox, oy] = outward;
  const start = tiles.map(([x, y]) => [x + ox, y + oy]);
  for (let step = 0; step < 40; step++) {
    let hit = false;
    for (const [x, y] of start) {
      const nx = x + ox * step, ny = y + oy * step;
      if (!inside(nx, ny)) continue;
      if (grid[idx(nx, ny)] === PATH) hit = true;
      if (grid[idx(nx, ny)] !== DOOR) grid[idx(nx, ny)] = PATH;
    }
    if (hit) break;
  }
}
for (const b of doorsToCarve) carveStub(b.door.tiles, b.door.outward);
for (const p of passages) carveStub([0, 1, 2].map((k) => [p.outer, t(640) + k]), p.outward);

// ---- objects ----
const zoneDefs = [
  ['Main Gate', [1440, 540, 1560, 640]],
  ['Central Complex', [1000, 310, 1450, 685]],
  ['Academic Blocks', [530, 480, 1050, 765]],
  ['Hostel Complex', [190, 300, 580, 600]],
  ['Hostel Blocks', [150, 190, 1095, 345]],
];
const zones = zoneDefs.map(([name, [x0, y0, x1, y1]]) =>
  rectObj(name, 'zone', t(x0) * TS, t(y0) * TS, (t(x1) - t(x0)) * TS, (t(y1) - t(y0)) * TS),
);

const doors = [];
for (const b of buildings) {
  if (!b.door) continue;
  const { tiles, outward, side } = b.door;
  const xs = tiles.map((p) => p[0]), ys = tiles.map((p) => p[1]);
  const x0 = Math.min(...xs), y0 = Math.min(...ys);
  const w = Math.max(...xs) - x0 + 1, h = Math.max(...ys) - y0 + 1;
  // return point: centre of the door, 2 tiles outside
  const cx = (x0 + w / 2) * TS, cy = (y0 + h / 2) * TS;
  const exitX = cx + outward[0] * 2.5 * TS, exitY = cy + outward[1] * 2.5 * TS;
  doors.push(
    rectObj(`door_${b.key}`, 'door', x0 * TS, y0 * TS, w * TS, h * TS, [
      P('interior', b.key), P('title', b.name), P('zone', b.zone), P('side', side), P('exitX', Math.round(exitX)), P('exitY', Math.round(exitY)),
    ]),
  );
}

// start point: on the road just west of the gate house
const gateDoor = buildings.find((b) => b.key === 'gate').door;
const spawn = { x: (gateDoor.first[0] - 3) * TS + TS / 2, y: (gateDoor.first[1] + 1) * TS };
const spawns = [pointObj('player_start', 'spawn', spawn.x, spawn.y)];

// NPCs (day only) and the task item. Positions in reference px, snapped to a tile centre.
// `id` matches an entry in src/data/npcs.ts.
const placeOnTile = (name, type, refX, refY, props) => {
  const tx = t(refX), ty = t(refY);
  if (grid[idx(tx, ty)] === WALL || grid[idx(tx, ty)] === FOREST) throw new Error(`${name} is on a solid tile`);
  return pointObj(name, type, tx * TS + TS / 2, ty * TS + TS / 2, props);
};
const npcs = [
  placeOnTile('Pip', 'npc', 1425, 622, [P('id', 'pip')]), // near the Main Gate
  placeOnTile('Moss', 'npc', 870, 746, [P('id', 'moss')]), // outside the Academic Blocks
  placeOnTile('Wren', 'npc', 660, 323, [P('id', 'wren')]), // along the Hostel Blocks road
];
const items = [
  placeOnTile('lost_file', 'item', 800, 628, [P('id', 'lost_file')]), // Academic courtyard
  // Floppy disks: only visible at night. disk = which tape (src/data/tapes.ts)
  placeOnTile('floppy_1', 'floppy', 450, 296, [P('disk', 1)]), // Hostel Blocks road
  placeOnTile('floppy_2', 'floppy', 760, 640, [P('disk', 2)]), // Academic courtyard
  pointObj('floppy_3', 'floppy', (C[0] - 11) * TS + TS / 2, C[1] * TS + TS / 2, [P('disk', 3)]), // ring corridor
  placeOnTile('floppy_4', 'floppy', 300, 405, [P('disk', 4)]), // Hostel Complex lawn
  placeOnTile('floppy_5', 'floppy', 1450, 470, [P('disk', 5)]), // east loop road
];

// ---- props, lamps and diyas (deterministic scatter) ----
const R = rngOf(20251021);
const occ = new Uint8Array(W * H); // any prop or diya already here
const doorCells = [];
for (const b of buildings) if (b.door) doorCells.push(...b.door.tiles);
for (let i = 0; i < W * H; i++) if (grid[i] === DOOR) doorCells.push([i % W, (i / W) | 0]);
const nearDoor = (x, y, d) => doorCells.some(([dx, dy]) => Math.abs(dx - x) <= d && Math.abs(dy - y) <= d);
const cell = (x, y) => (inside(x, y) ? grid[idx(x, y)] : FOREST);
const free = (x, y) => inside(x, y) && cell(x, y) === GRASS && !occ[idx(x, y)];
const touchesPath = (x, y) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => cell(x + dx, y + dy) === PATH);
const nearWall = (x, y) => [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]].some(([dx, dy]) => cell(x + dx, y + dy) === WALL);
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

const propObjs = [];
const counts = {};
// x, y = bottom-left foot cell
function placeProp(name, x, y) {
  const def = PROPS[name];
  const [fw] = def.foot;
  for (let k = 0; k < fw; k++) {
    occ[idx(x + k, y)] = 1;
    if (def.solid) grid[idx(x + k, y)] = PROP;
  }
  propObjs.push({ gid: propGid(name), name, type: 'prop', x: x * TS, y: (y + 1) * TS, width: def.w, height: def.h, properties: [] });
  counts[name] = (counts[name] ?? 0) + 1;
}
const fits = (x, y, fw, upCells = 0) => {
  for (let k = 0; k < fw; k++) {
    if (!free(x + k, y)) return false;
    for (let u = 1; u <= upCells; u++) if (cell(x + k, y - u) === WALL || cell(x + k, y - u) === DOOR) return false;
  }
  return true;
};

const roadside = [];
for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) if (free(x, y) && touchesPath(x, y) && !nearDoor(x, y, 2) && !nearWall(x, y)) roadside.push([x, y]);

// street lamps along the roads
const lamps = [];
for (const [x, y] of shuffle([...roadside])) {
  if (!free(x, y) || lamps.some(([lx, ly]) => Math.max(Math.abs(lx - x), Math.abs(ly - y)) < 10)) continue;
  if (cell(x, y - 1) === WALL) continue;
  placeProp('streetlamp', x, y);
  lamps.push([x, y]);
}
// benches beside paths
const benches = [];
for (const [x, y] of shuffle([...roadside])) {
  if (benches.length >= 28) break;
  if (!fits(x, y, 2) || !touchesPath(x + 1, y) || nearDoor(x + 1, y, 2)) continue;
  if (benches.some(([bx, by]) => Math.max(Math.abs(bx - x), Math.abs(by - y)) < 16)) continue;
  placeProp('bench', x, y);
  benches.push([x, y]);
}
// helpers for things placed near a building's door
const outsideOf = (b) => b.door.tiles.map(([x, y]) => [x + b.door.outward[0], y + b.door.outward[1]]);
function nearestFree(b, fw, radius, upCells = 0, minDist = 2) {
  const [ox, oy] = outsideOf(b)[0];
  let best = null, bestD = Infinity;
  for (let y = oy - radius; y <= oy + radius; y++)
    for (let x = ox - radius; x <= ox + radius; x++) {
      if (!fits(x, y, fw, upCells) || nearDoor(x, y, minDist - 1)) continue;
      const d = Math.abs(x - ox) + Math.abs(y - oy) + R() * 2;
      if (d < bestD) { bestD = d; best = [x, y]; }
    }
  return best;
}
const isHostel = (b) => b.key.startsWith('h');
const isAcademic = (b) => b.key.startsWith('a');
const withDoor = buildings.filter((b) => b.door);
for (const b of withDoor) {
  // chappals outside hostel doors (not solid, on the step)
  if (isHostel(b)) {
    const [x, y] = outsideOf(b)[R() < 0.5 ? 0 : 1];
    occ[idx(x, y)] = 1;
    propObjs.push({ gid: propGid('chappals'), name: 'chappals', type: 'prop', x: x * TS, y: (y + 1) * TS, width: 16, height: 16, properties: [] });
    counts.chappals = (counts.chappals ?? 0) + 1;
  }
  // bicycles: a short row near hostels and academic blocks
  if (isHostel(b) || isAcademic(b)) {
    const spot = nearestFree(b, 3, 7, 0, 3);
    if (spot) for (let k = 0; k < 2 + (R() < 0.5 ? 1 : 0); k++) if (free(spot[0] + k, spot[1])) placeProp(R() < 0.5 ? 'bicycle_teal' : 'bicycle_red', spot[0] + k, spot[1]);
  }
  // notice boards outside hostel blocks, academic blocks and the gate house
  if (/^(h\d|a\d|gate)$/.test(b.key)) {
    const spot = nearestFree(b, 2, 6, 1, 3);
    if (spot) placeProp('notice_board', ...spot);
  }
  // clotheslines near hostels
  if (isHostel(b)) {
    const spot = nearestFree(b, 3, 10, 1, 4);
    if (spot) placeProp('clothesline', ...spot);
  }
}
// potted plants and diyas flanking doors
const diyas = [];
const flank = (b) => {
  const { tiles, outward } = b.door;
  const [[x0, y0], [x1, y1]] = [tiles[0], tiles[tiles.length - 1]];
  const along = outward[0] === 0 ? [1, 0] : [0, 1];
  return [
    [x0 - along[0] + outward[0], y0 - along[1] + outward[1]],
    [x1 + along[0] + outward[0], y1 + along[1] + outward[1]],
  ];
};
for (const b of withDoor) {
  for (const [x, y] of flank(b)) {
    if (!inside(x, y) || occ[idx(x, y)]) continue;
    const c = cell(x, y);
    if ((b.key.startsWith('a') || b.key.startsWith('w')) && c === GRASS) placeProp('potted_plant', x, y);
    else if (c === GRASS || c === PATH) { diyas.push([x, y]); occ[idx(x, y)] = 1; }
  }
}
// diyas in a circle around the central courtyard (the crossing point, Act 3)
for (let k = 0; k < 12; k++) {
  const a = (k / 12) * Math.PI * 2;
  const x = Math.round(C[0] - 0.5 + Math.cos(a) * 6.5), y = Math.round(C[1] - 0.5 + Math.sin(a) * 6.5);
  if (cell(x, y) === COURT && !occ[idx(x, y)]) { diyas.push([x, y]); occ[idx(x, y)] = 1; }
}
counts.diya = diyas.length;

// ---- walk-time check (BFS on 4-neighbour tile grid, the way the player moves) ----
const walkable = (i) => grid[i] !== WALL && grid[i] !== FOREST && grid[i] !== PROP;
function bfs(sx, sy) {
  const dist = new Int32Array(W * H).fill(-1);
  const q = [idx(sx, sy)];
  dist[q[0]] = 0;
  for (let h = 0; h < q.length; h++) {
    const i = q[h], x = i % W, y = (i / W) | 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (!inside(nx, ny)) continue;
      const j = idx(nx, ny);
      if (dist[j] === -1 && walkable(j)) { dist[j] = dist[i] + 1; q.push(j); }
    }
  }
  return dist;
}
const dist = bfs(Math.floor(spawn.x / TS), Math.floor(spawn.y / TS));
const report = [];
let unreachable = 0;
for (const b of buildings) {
  if (!b.door) continue;
  const [x, y] = b.door.first;
  const d = dist[idx(x, y)];
  if (d < 0) unreachable++;
  report.push(`${b.key.padEnd(5)} ${d < 0 ? 'UNREACHABLE' : `${d} tiles = ${((d * TS) / PLAYER_SPEED).toFixed(0)} s`}`);
}
const ringProbe = dist[idx(C[0] + 11, C[1])];
report.push(`ring corridor ${ringProbe < 0 ? 'UNREACHABLE' : `${ringProbe} tiles = ${((ringProbe * TS) / PLAYER_SPEED).toFixed(0)} s`}`);
for (const o of [...npcs, ...items]) if (dist[idx(Math.floor(o.x / TS), Math.floor(o.y / TS))] < 0) { unreachable++; report.push(`${o.name} UNREACHABLE`); }

// ---- write campus ----
mkdirSync(OUT, { recursive: true });
writeLogicTileset();
writeFileSync(
  join(OUT, 'campus.json'),
  JSON.stringify(
    tiledMap({
      w: W, h: H,
      tileLayers: [{ name: 'ground', data: Array.from(grid), visible: false }, ...buildVisual(grid, W, H, { oob: FOREST, seed: 7, diyas })],
      objectLayers: { zones, doors, spawns, npcs, items, props: propObjs.sort((a, b) => a.y - b.y) },
      props: [P('title', 'GLIMPSES campus')],
      withProps: true,
    }),
  ),
);

// =====================================================================================
// INTERIORS
// =====================================================================================
rmSync(join(OUT, 'interiors'), { recursive: true, force: true });
mkdirSync(join(OUT, 'interiors'), { recursive: true });

function interior(key, title, type) {
  let w, h, g, exit, spawnPt;
  const make = (ww, hh) => { w = ww; h = hh; g = new Uint8Array(w * hh).fill(WALL); };
  const set = (x, y, gid) => { g[y * w + x] = gid; };
  const fill = (x0, y0, x1, y1, gid) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) set(x, y, gid); };

  if (type === 'hostel5' || type === 'hostel3') {
    const rooms = type === 'hostel5' ? 5 : 3;
    make(1 + rooms * 6, 14);
    fill(1, 6, w - 2, 8, FLOOR); // corridor
    for (let i = 0; i < rooms; i++) {
      const x0 = 1 + 6 * i;
      fill(x0, 1, x0 + 4, 4, FLOOR); // north room
      fill(x0, 10, x0 + 4, 12, FLOOR); // south room
      fill(x0 + 2, 5, x0 + 3, 5, FLOOR); // doorways
      fill(x0 + 2, 9, x0 + 3, 9, FLOOR);
    }
    fill(0, 6, 0, 7, DOOR); // exit on the west end of the corridor
    exit = [0, 6 * TS, TS, 2 * TS];
    spawnPt = [3 * TS, 7 * TS];
  } else if (type === 'classroom') {
    make(26, 16);
    fill(1, 1, w - 2, h - 2, FLOOR);
    for (let row = 0; row < 3; row++) for (let col = 0; col < 4; col++) fill(3 + col * 5, 3 + row * 3, 5 + col * 5, 3 + row * 3, WALL); // desks
    fill(11, h - 1, 12, h - 1, DOOR);
    exit = [11 * TS, (h - 1) * TS, 2 * TS, TS];
    spawnPt = [12 * TS, (h - 3) * TS];
  } else if (type === 'hall') {
    make(22, 14);
    fill(1, 1, w - 2, h - 2, FLOOR);
    for (const [px, py] of [[5, 4], [15, 4], [5, 8], [15, 8]]) fill(px, py, px + 1, py + 1, WALL); // pillars
    fill(10, h - 1, 11, h - 1, DOOR);
    exit = [10 * TS, (h - 1) * TS, 2 * TS, TS];
    spawnPt = [11 * TS, (h - 3) * TS];
  } else if (type === 'mess') {
    make(26, 16);
    fill(1, 1, w - 2, h - 2, FLOOR);
    fill(11, h - 1, 12, h - 1, DOOR);
    exit = [11 * TS, (h - 1) * TS, 2 * TS, TS];
    spawnPt = [12 * TS, (h - 3) * TS];
  } else if (type === 'gatehouse') {
    make(12, 8);
    fill(1, 1, w - 2, h - 2, FLOOR);
    fill(3, 2, 8, 2, WALL); // counter
    fill(5, h - 1, 6, h - 1, DOOR);
    exit = [5 * TS, (h - 1) * TS, 2 * TS, TS];
    spawnPt = [6 * TS, (h - 3) * TS];
  } else throw new Error(`unknown interior type ${type}`);

  // Furniture you can use: your bed (Hostel Block 3 is your block) and TVs for floppy disks.
  const messTables = [];
  for (const y of [5, 8, 11]) for (const x of [3, 8, 15, 20]) messTables.push(['mess_table', x, y]);
  const furniture = {
    h3: [['bed', 1, 1], ['tv', 13, 1], ['bucket', 27, 2]], // your room, the common TV room, the bathroom
    h4: [['serving_counter', 10, 1], ...messTables],
    gate: [['tv', 9, 1]], a2: [['tv', 12, 1]], w3: [['tv', 10, 1]],
  }[key] ?? [];
  const propObjs = furniture.map(([name, x, y]) => {
    for (let k = 0; k < PROPS[name].foot[0]; k++) set(x + k, y, PROP);
    return { gid: propGid(name), name, type: 'prop', x: x * TS, y: (y + 1) * TS, width: PROPS[name].w, height: PROPS[name].h, properties: [] };
  });

  const map = tiledMap({
    w, h, withProps: true,
    tileLayers: [{ name: 'ground', data: Array.from(g), visible: false }, ...buildVisual(g, w, h, { oob: WALL, seed: key.length * 31, interior: true })],
    objectLayers: {
      props: propObjs,
      exits: [rectObj('exit', 'exit', ...exit)],
      spawns: [pointObj('player_start', 'spawn', spawnPt[0], spawnPt[1])],
    },
    props: [P('title', key === 'h3' ? 'Hostel Block 3 - your room' : title), P('interiorType', type)],
  });
  writeFileSync(join(OUT, 'interiors', `${key}.json`), JSON.stringify(map));
}
for (const b of buildings) if (b.door) interior(b.key, b.name, b.type);

// ---- report ----
console.log(`campus ${W}x${H} tiles (${W * TS}x${H * TS}px), ${buildings.filter((b) => b.door).length} interiors`);
console.log(`props: ${Object.entries(counts).map(([k, v]) => `${k} ${v}`).join(', ')}`);
console.log(`player speed ${PLAYER_SPEED}px/s; walking time from the Main Gate spawn:`);
console.log(report.join('\n'));
if (unreachable) { console.error(`${unreachable} unreachable target(s)`); process.exit(1); }
