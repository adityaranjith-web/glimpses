// One-off bootstrap that builds the campus blockout and the interior maps as Tiled JSON.
//
//   npm run gen:maps
//
// Output: src/maps/tileset.png, src/maps/campus.json, src/maps/interiors/*.json
//
// WARNING: this OVERWRITES those files. Once you start editing the maps in Tiled, stop
// running this script (or copy your edits somewhere first).
//
// Geometry below is written in "reference pixels" (x/y on reference/campus-layout.png,
// 1672x940) and converted to 16px tiles with SCALE. The reference is only a rough guide;
// shapes are simplified, merged and compressed (see CLAUDE.md, Map rules).

import { writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'src', 'maps');
const TS = 16; // tile size in px
const PLAYER_SPEED = 70; // keep in sync with src/config.ts

// ---- tiles (gid = tileset id + 1) -------------------------------------------------
const GRASS = 1, PATH = 2, WALL = 3, FLOOR = 4, COURT = 5, DOOR = 6, FOREST = 7;
const TILES = [
  { name: 'grass', rgb: [0x2e, 0x5a, 0x2c], collides: false },
  { name: 'path', rgb: [0x9a, 0x92, 0x7c], collides: false },
  { name: 'wall', rgb: [0x5a, 0x4e, 0x6e], collides: true },
  { name: 'floor', rgb: [0x7a, 0x66, 0x55], collides: false },
  { name: 'courtyard', rgb: [0x6f, 0x93, 0x58], collides: false },
  { name: 'door', rgb: [0xd0, 0x92, 0x38], collides: false },
  { name: 'forest', rgb: [0x14, 0x26, 0x18], collides: true },
];

// ---- PNG writer (no dependencies) -------------------------------------------------
const crcTable = new Uint32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = (buf) => {
  let c = 0xffffffff;
  for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
const chunk = (type, data) => {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
};
function writePng(file, w, h, rgba) {
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * 4 + 1)] = 0;
    rgba.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; ihdr[9] = 6; // 8-bit RGBA
  writeFileSync(
    file,
    Buffer.concat([
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
      chunk('IHDR', ihdr),
      chunk('IDAT', deflateSync(raw)),
      chunk('IEND', Buffer.alloc(0)),
    ]),
  );
}

// ---- Tiled JSON helpers -----------------------------------------------------------
const tilesetJson = () => ({
  columns: TILES.length,
  firstgid: 1,
  image: 'tileset.png',
  imageheight: TS,
  imagewidth: TS * TILES.length,
  margin: 0,
  name: 'placeholder',
  spacing: 0,
  tilecount: TILES.length,
  tileheight: TS,
  tilewidth: TS,
  tiles: TILES.map((t, id) => ({ id, type: t.name, properties: [{ name: 'collides', type: 'bool', value: t.collides }] })),
});
const P = (name, value) => ({
  name,
  type: typeof value === 'number' ? 'int' : typeof value === 'boolean' ? 'bool' : 'string',
  value,
});
function tiledMap({ w, h, data, objectLayers, props }) {
  let nextId = 1;
  const layers = [
    { data, height: h, id: nextId++, name: 'ground', opacity: 1, type: 'tilelayer', visible: true, width: w, x: 0, y: 0 },
  ];
  let nextObj = 1;
  for (const [name, objs] of Object.entries(objectLayers)) {
    layers.push({
      draworder: 'topdown',
      id: nextId++,
      name,
      objects: objs.map((o) => ({ id: nextObj++, rotation: 0, visible: true, ...o })),
      opacity: 1,
      type: 'objectgroup',
      visible: true,
      x: 0,
      y: 0,
    });
  }
  return {
    compressionlevel: -1,
    height: h,
    infinite: false,
    layers,
    nextlayerid: nextId,
    nextobjectid: nextObj,
    orientation: 'orthogonal',
    properties: props,
    renderorder: 'right-down',
    tiledversion: '1.10.2',
    tileheight: TS,
    tilesets: [tilesetJson()],
    tilewidth: TS,
    type: 'map',
    version: '1.10',
    width: w,
  };
}
const rectObj = (name, type, x, y, w, h, properties = []) => ({ name, type, x, y, width: w, height: h, properties });
const pointObj = (name, type, x, y, properties = []) => ({ name, type, x, y, width: 0, height: 0, point: true, properties });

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
  ['h1', 'Hostel Block 1', [175, 203, 355, 243], 'S', 265],
  ['h2', 'Hostel Block 2', [385, 225, 500, 278], 'S', 440],
  ['h3', 'Hostel Block 3', [500, 245, 700, 295], 'S', 600],
  ['h4', 'Hostel Block 4', [730, 262, 845, 322], 'S', 790],
  ['h5', 'Hostel Block 5', [865, 280, 1080, 322], 'S', 970],
];
for (const [key, name, r, side, at] of hostelBlocks) {
  const b = addBuilding(key, name, 'hostel5', 'Hostel Blocks');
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
const items = [placeOnTile('lost_file', 'item', 800, 628, [P('id', 'lost_file')])]; // Academic courtyard

// ---- walk-time check (BFS on 4-neighbour tile grid, the way the player moves) ----
const walkable = (i) => grid[i] !== WALL && grid[i] !== FOREST;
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
for (const b of buildings) {
  if (!b.door) continue;
  const [x, y] = b.door.first;
  const d = dist[idx(x, y)];
  report.push(`${b.key.padEnd(5)} ${d < 0 ? 'UNREACHABLE' : `${d} tiles = ${((d * TS) / PLAYER_SPEED).toFixed(0)} s`}`);
}
const ringProbe = dist[idx(C[0] + 11, C[1])];
report.push(`ring corridor ${ringProbe < 0 ? 'UNREACHABLE' : `${ringProbe} tiles = ${((ringProbe * TS) / PLAYER_SPEED).toFixed(0)} s`}`);

// ---- write campus ----
mkdirSync(OUT, { recursive: true });
const png = Buffer.alloc(TS * TILES.length * TS * 4);
TILES.forEach((tile, i) => {
  for (let y = 0; y < TS; y++)
    for (let x = 0; x < TS; x++) {
      const o = (y * TS * TILES.length + i * TS + x) * 4;
      png[o] = tile.rgb[0]; png[o + 1] = tile.rgb[1]; png[o + 2] = tile.rgb[2]; png[o + 3] = 255;
    }
});
writePng(join(OUT, 'tileset.png'), TS * TILES.length, TS, png);
writeFileSync(
  join(OUT, 'campus.json'),
  JSON.stringify(tiledMap({ w: W, h: H, data: Array.from(grid), objectLayers: { zones, doors, spawns, npcs, items }, props: [P('title', 'GLIMPSES campus')] })),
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
  } else if (type === 'gatehouse') {
    make(12, 8);
    fill(1, 1, w - 2, h - 2, FLOOR);
    fill(3, 2, 8, 2, WALL); // counter
    fill(5, h - 1, 6, h - 1, DOOR);
    exit = [5 * TS, (h - 1) * TS, 2 * TS, TS];
    spawnPt = [6 * TS, (h - 3) * TS];
  } else throw new Error(`unknown interior type ${type}`);

  const map = tiledMap({
    w, h, data: Array.from(g),
    objectLayers: {
      exits: [rectObj('exit', 'exit', ...exit)],
      spawns: [pointObj('player_start', 'spawn', spawnPt[0], spawnPt[1])],
    },
    props: [P('title', title), P('interiorType', type)],
  });
  writeFileSync(join(OUT, 'interiors', `${key}.json`), JSON.stringify(map));
}
for (const b of buildings) if (b.door) interior(b.key, b.name, b.type);

// ---- report ----
console.log(`campus ${W}x${H} tiles (${W * TS}x${H * TS}px), ${buildings.filter((b) => b.door).length} interiors`);
console.log(`player speed ${PLAYER_SPEED}px/s; walking time from the Main Gate spawn:`);
console.log(report.join('\n'));
