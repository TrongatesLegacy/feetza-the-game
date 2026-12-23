// Overcharged's card (Rare: a still and one idle beat; the feet budget re-gate's OV6, the fuse box; painted in Rare
// batch 22, 2026-12-17). The card makes chains more likely and one link longer, so the chain itself is the picture: an
// old steel fuse box on a bare garage wall, its door swung wide, five glass cartridge fuses in brass clips on their
// porcelain bases. A blue-white arc spits in from the frayed feed cable and runs through the first four, cap to cap,
// each fuse bridged and blazing inside; then it leaps a gap more than twice as wide, in a high bow, to the
// fifth (the one more: a newer fuse on a clean white base with red cables), whose cap blooms in a starburst and a spray
// of molten sparks. No foot.
//
// Lit with the kit's lighting pass (keyLight): the arc is the one light, blue-white; the box is ray-traced pixel by
// pixel round it (the enamelled steel shell and its rolled rim, the slate board, the porcelain bases, the brass caps
// and clips, the glass, the cables, the door on its hinge, the block wall), every arc and fuse a point light with its
// own hard shadows, so the fuses throw shadows across the board from each hop. A torch somewhere off to the right
// spills a little warm light on the wall and the box's right edge; nothing else.
//
// Far to near: the traced world (still), the arcs' light on the board (still); the feed's spit and the three hops (four
// sprites of light), the leap (a sprite of light), the fifth fuse's bloom (a sprite of light). Live: the beat's
// crackle, flashes and flying sparks (top); and all loop (the ambient) the arcs crackling (their light flickering,
// thin live strands flicking along them in new shapes), current pulsing down the filaments, the fifth's cap still
// spitting molten sparks.

import { type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { glowAt, glowFast } from '../../art/scene/kit';
import { softly } from '../../art/scene/paint';
import { RARE_BUDGET, type RareAmbient, flash, rareLive, rise, spring } from '../../art/scene/rare';
import { twinkle } from '../../art/scene/treasure';
import { type Ctx, makeCanvas, rgba } from '../../art/util';
import { type CardLive, registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
const TAU = Math.PI * 2;

// ——— noise ———

function hash(i: number, j: number): number {
  let n = Math.imul(i, 374761393) + Math.imul(j, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function vnoise(x: number, y: number): number {
  const i = Math.floor(x);
  const j = Math.floor(y);
  const fx = x - i;
  const fy = y - j;
  const u = fx * fx * (3 - 2 * fx);
  const v = fy * fy * (3 - 2 * fy);
  const a = hash(i, j);
  const b = hash(i + 1, j);
  const c = hash(i, j + 1);
  const d = hash(i + 1, j + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

const fbm = (x: number, y: number): number => vnoise(x, y) * 0.5 + vnoise(x * 2.03 + 5, y * 2.03 + 1) * 0.3 + vnoise(x * 4.1 + 3, y * 4.1 + 7) * 0.2;
const sat = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);
const smooth = (a: number, b: number, x: number): number => {
  const t = sat((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
type RGB = [number, number, number];
const hex = (h: string): RGB => {
  const n = parseInt(h.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};

// ——— the scene in 3D: x, y as the card (y down), z out of the wall towards us; the wall is z = 0 ———

/** The camera: straight at the wall from in front of the box's middle. A point at height z is drawn F / (F - z) times
 *  as far from (CX, CY) as it stands; the wall (z 0) is drawn at its own x, y. */
const CX = 288;
const CY = 150;
const F = 900;
const proj = (x: number, y: number, z: number): [number, number] => {
  const s = F / (F - z);
  return [CX + (x - CX) * s, CY + (y - CY) * s];
};

/** The box: its outer shell (x, y), its depth (the rim's face), the shell's thickness, the cavity's floor. */
const BOX = { x0: 112, x1: 452, y0: 46, y1: 266, z: 56, t: 10, floor: 3 };
/** The slate board in it. */
const BOARD = { x0: 132, x1: 432, y0: 64, y1: 248, z: 11 };
/** The fuses' x: four in a row, then the gap, then the fifth (the one more). */
const FX = [166, 212, 258, 304, 410];
/** A fuse: its porcelain base, its caps (brass, top and bottom), its glass between, the cartridge's axis (z). */
const FUSE = { by0: 90, by1: 246, bw: 16, bz: 24, top: [104, 127], bot: [207, 230], axis: 38, capR: 11.5, glassR: 9.4 };
/** The door: hung on the box's left edge, swung wide open towards us. */
const DOOR = { hx: BOX.x0, hz: BOX.z, w: BOX.x1 - BOX.x0, t: 4, ang: (150 * Math.PI) / 180 };
const DC = Math.cos(DOOR.ang);
const DS = Math.sin(DOOR.ang);

/** The arcs (3D): from, to, how far they bow up and out towards us, their width, jaggedness and seed. */
interface Arc {
  a: [number, number, number];
  b: [number, number, number];
  lift: number;
  out: number;
  w: number;
  amp: number;
  seed: number;
  n: number;
}
const capTop = (i: number, side: number): [number, number, number] => [FX[i] + side * 6, FUSE.top[0] + 1.5, FUSE.axis + 8];
/** The feed cable's frayed end, where the arc comes in. */
const FEED = { x: 138, y: 80, z: 30 };
const ARCS: Arc[] = [
  { a: [FEED.x + 1, FEED.y + 7, FEED.z + 2], b: capTop(0, -1), lift: 5, out: 6, w: 2.4, amp: 3, seed: 11, n: 8 },
  { a: capTop(0, 1), b: capTop(1, -1), lift: 24, out: 8, w: 2.9, amp: 3, seed: 21, n: 10 },
  { a: capTop(1, 1), b: capTop(2, -1), lift: 25, out: 8, w: 2.9, amp: 3, seed: 31, n: 10 },
  { a: capTop(2, 1), b: capTop(3, -1), lift: 24, out: 8, w: 2.9, amp: 3, seed: 41, n: 10 },
];
/** The leap: from the fourth to the fifth in a high bow over the empty slate. */
const LEAP: Arc = { a: capTop(3, 1), b: [FX[4] - 5, FUSE.top[0] + 0.5, FUSE.axis + 9], lift: 44, out: 8, w: 6.2, amp: 4.2, seed: 51, n: 19 };
/** Where the fifth fuse's cap is struck (3D) and where that is drawn. */
const STRIKE3: [number, number, number] = [FX[4] - 2, FUSE.top[0] - 1, FUSE.axis + 9];
const STRIKE = proj(...STRIKE3);

/** A point along an arc's bow (3D) at t. */
function arcAt(a: Arc, t: number): [number, number, number] {
  const b = 4 * t * (1 - t);
  return [a.a[0] + (a.b[0] - a.a[0]) * t, a.a[1] + (a.b[1] - a.a[1]) * t - a.lift * b, a.a[2] + (a.b[2] - a.a[2]) * t + a.out * b];
}

/** The lights: every arc (a few points along each), the strike, the glow inside each fuse, and the torch. */
interface PLight {
  p: [number, number, number];
  c: RGB;
  i: number;
  /** Its throw (units): the light falls to a half at this distance. */
  d: number;
  shadow: boolean;
  /** A fuse's own glow: its own glass doesn't shadow it. */
  own?: number;
}
const ARC_C = hex('#b4ccff');
const FIL_C = hex('#e6ecff');
const HOT_C = hex('#e4eeff');
const SPARK_C = hex('#ffb060');
const LIGHTS: PLight[] = [];
LIGHTS.push({ p: arcAt(ARCS[0], 0.5), c: ARC_C, i: 0.55, d: 38, shadow: true });
for (const a of ARCS.slice(1)) LIGHTS.push({ p: arcAt(a, 0.5), c: ARC_C, i: 0.95, d: 44, shadow: true });
for (const t of [0.22, 0.5, 0.78]) LIGHTS.push({ p: arcAt(LEAP, t), c: ARC_C, i: 0.9, d: 60, shadow: true });
LIGHTS.push({ p: STRIKE3, c: HOT_C, i: 1.6, d: 46, shadow: true });
LIGHTS.push({ p: [STRIKE3[0] + 4, STRIKE3[1] + 6, STRIKE3[2] + 4], c: SPARK_C, i: 0.5, d: 50, shadow: false });
FX.forEach((x, i) => LIGHTS.push({ p: [x, (FUSE.top[1] + FUSE.bot[0]) / 2, FUSE.axis], c: FIL_C, i: i === 4 ? 0.9 : 0.75, d: 40, shadow: false, own: i }));
FX.forEach((x, i) => LIGHTS.push({ p: [x, FUSE.bot[0] - 14, FUSE.axis], c: FIL_C, i: 0.45, d: 34, shadow: false, own: i }));
/** The blaze's bounce off the box's floor and the glass: a soft blue fill on the lower board and the bases. */
LIGHTS.push({ p: [290, 236, 70], c: hex('#7a9cff'), i: 0.4, d: 130, shadow: false });
/** The torch off to the right: a warm spot on the wall and the box's right edge. */
const TORCH = { p: [700, 360, 420] as [number, number, number], at: [506, 206, 0] as [number, number, number], cos: Math.cos(0.17), soft: 0.05, c: hex('#ffc27a'), i: 1.15 };

// ——— the prims ———

const M = { WALL: 0, SHELL: 1, CAVITY: 2, BOARD: 3, BASE: 4, CLIP: 5, CAP: 6, GLASS: 7, CABLE: 8, FEED: 9, DOOR: 10, CONDUIT: 11, COPPER: 12 } as const;

interface Prim {
  /** 0 a box, 1 a cylinder upright (along y), 2 the door. */
  k: 0 | 1 | 2;
  b: number[];
  m: number;
  /** Which fuse it belongs to (-1 none). */
  f: number;
  col: RGB;
  shadow: boolean;
  /** Its screen box (from its corners), for a quick reject. */
  sb: [number, number, number, number];
  /** Its id in the traced picture (its place in PRIMS, plus one), for the ink line. */
  id: number;
}

const PRIMS: Prim[] = [];
function screenBox(pts: [number, number, number][]): [number, number, number, number] {
  let x0 = 1e9;
  let y0 = 1e9;
  let x1 = -1e9;
  let y1 = -1e9;
  for (const p of pts) {
    const [sx, sy] = proj(...p);
    x0 = Math.min(x0, sx);
    y0 = Math.min(y0, sy);
    x1 = Math.max(x1, sx);
    y1 = Math.max(y1, sy);
  }
  return [x0 - 2, y0 - 2, x1 + 2, y1 + 2];
}
function addBox(b: [number, number, number, number, number, number], m: number, col: string, f = -1, shadow = true): void {
  const pts: [number, number, number][] = [];
  for (const x of [b[0], b[1]]) for (const y of [b[2], b[3]]) for (const z of [b[4], b[5]]) pts.push([x, y, z]);
  PRIMS.push({ k: 0, b, m, f, col: hex(col), shadow, sb: screenBox(pts), id: PRIMS.length + 1 });
}
function addCyl(cx: number, cz: number, r: number, y0: number, y1: number, m: number, col: string, f = -1, shadow = true): void {
  const pts: [number, number, number][] = [];
  for (const y of [y0, y1]) for (const [dx, dz] of [[-r, -r], [r, -r], [-r, r], [r, r]]) pts.push([cx + dx, y, cz + dz]);
  PRIMS.push({ k: 1, b: [cx, cz, r, y0, y1], m, f, col: hex(col), shadow, sb: screenBox(pts), id: PRIMS.length + 1 });
}

// the shell: four walls with their rolled rim and the cavity's floor
const { x0: BX0, x1: BX1, y0: BY0, y1: BY1, z: BZ, t: BT } = BOX;
addBox([BX0, BX0 + BT, BY0, BY1, 0, BZ], M.SHELL, '#6c8a7c');
addBox([BX1 - BT, BX1, BY0, BY1, 0, BZ], M.SHELL, '#6c8a7c');
addBox([BX0, BX1, BY0, BY0 + BT, 0, BZ], M.SHELL, '#6c8a7c');
addBox([BX0, BX1, BY1 - BT, BY1, 0, BZ], M.SHELL, '#6c8a7c');
addBox([BX0 + BT, BX1 - BT, BY0 + BT, BY1 - BT, 0, BOX.floor], M.CAVITY, '#5a7468', -1, false);
// the slate board
addBox([BOARD.x0, BOARD.x1, BOARD.y0, BOARD.y1, BOX.floor, BOARD.z], M.BOARD, '#3a3c43', -1, false);
// the fuses
FX.forEach((x, i) => {
  const isNew = i === 4;
  addBox([x - FUSE.bw, x + FUSE.bw, FUSE.by0, FUSE.by1, BOARD.z, FUSE.bz], M.BASE, isNew ? '#fdfcf8' : '#d8c8a6', i);
  for (const [y0, y1] of [FUSE.top, FUSE.bot]) {
    const ym = (y0 + y1) / 2;
    addBox([x - 13.5, x + 13.5, ym - 5.5, ym + 5.5, FUSE.bz, FUSE.axis - 2], M.CLIP, isNew ? '#d8b060' : '#b88e3c', i);
    addCyl(x, FUSE.axis, FUSE.capR, y0, y1, M.CAP, isNew ? '#e6bc66' : '#c89848', i);
  }
  addCyl(x, FUSE.axis, FUSE.glassR, FUSE.top[1], FUSE.bot[0], M.GLASS, '#d8e4f0', i, false);
  // the cables: up from the top terminal through the cavity's roof, down from the bottom one through its floor
  const cc = isNew ? '#e8341e' : ['#2a2622', '#5a3420', '#2a2622', '#4a2a1c'][i];
  const cr = isNew ? 5.4 : 4.2;
  addCyl(x, 17.5, cr, BY0 + BT, FUSE.by0 + 6, M.CABLE, cc, i, false);
  addCyl(x, 17.5, cr, FUSE.by1 - 6, BY1 - BT, M.CABLE, cc, i, false);
});
// the feed: a heavy black cable down from the roof at the left, stripped to its copper at the end
addCyl(FEED.x, FEED.z, 6.5, BY0 + BT, FEED.y - 4, M.FEED, '#1e1c1c');
addCyl(FEED.x, FEED.z, 3.4, FEED.y - 4, FEED.y + 5, M.COPPER, '#d8864a', -1, false);
// conduit up the wall from the box's roof, and a trunking down from its floor
addCyl(206, 9, 7.5, -20, BY0, M.CONDUIT, '#7a8288', -1, false);
addCyl(366, 11, 10, BY1, H + 30, M.CONDUIT, '#7a8288', -1, false);
// the door
{
  const pts: [number, number, number][] = [];
  for (const u of [0, DOOR.w]) for (const y of [BY0, BY1]) for (const n of [0, DOOR.t]) pts.push(doorToWorld(u, y, n));
  PRIMS.push({ k: 2, b: [], m: M.DOOR, f: -1, col: hex('#748e82'), shadow: true, sb: screenBox(pts), id: PRIMS.length + 1 });
}

function doorToWorld(u: number, y: number, n: number): [number, number, number] {
  // local u along the door from its hinge, n through its thickness (towards us when shut)
  return [DOOR.hx + u * DC - n * DS, y, DOOR.hz + u * DS + n * DC];
}

// ——— intersection (a ray from o along d; t in (lo, hi)) ———

let HN0 = 0;
let HN1 = 0;
let HN2 = 0;

function hitBox(b: number[], ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, lo: number, hi: number): number {
  let t0 = lo;
  let t1 = hi;
  let ax = -1;
  let sg = 0;
  for (let k = 0; k < 3; k++) {
    const o = k === 0 ? ox : k === 1 ? oy : oz;
    const d = k === 0 ? dx : k === 1 ? dy : dz;
    const mn = b[k * 2];
    const mx = b[k * 2 + 1];
    if (Math.abs(d) < 1e-9) {
      if (o < mn || o > mx) return Infinity;
      continue;
    }
    let ta = (mn - o) / d;
    let tb = (mx - o) / d;
    let s = -1;
    if (ta > tb) {
      const q = ta;
      ta = tb;
      tb = q;
      s = 1;
    }
    if (ta > t0) {
      t0 = ta;
      ax = k;
      sg = s;
    }
    if (tb < t1) t1 = tb;
    if (t0 > t1) return Infinity;
  }
  if (ax < 0) return Infinity;
  HN0 = ax === 0 ? sg : 0;
  HN1 = ax === 1 ? sg : 0;
  HN2 = ax === 2 ? sg : 0;
  return t0;
}

function hitCyl(b: number[], ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, lo: number, hi: number, far = false): number {
  const [cx, cz, r, y0, y1] = b;
  const px = ox - cx;
  const pz = oz - cz;
  const A = dx * dx + dz * dz;
  if (A < 1e-12) return Infinity;
  const B = px * dx + pz * dz;
  const C = px * px + pz * pz - r * r;
  const disc = B * B - A * C;
  if (disc < 0) return Infinity;
  const sq = Math.sqrt(disc);
  const t = far ? (-B + sq) / A : (-B - sq) / A;
  if (t <= lo || t >= hi) return Infinity;
  const y = oy + dy * t;
  if (y < y0 || y > y1) return Infinity;
  HN0 = (px + dx * t) / r;
  HN1 = 0;
  HN2 = (pz + dz * t) / r;
  return t;
}

/** The door in its own frame: a box u 0…w, y, n 0…t. */
function hitDoor(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, lo: number, hi: number): number {
  const rx = ox - DOOR.hx;
  const rz = oz - DOOR.hz;
  const lu = rx * DC + rz * DS;
  const ln = -rx * DS + rz * DC;
  const du = dx * DC + dz * DS;
  const dn = -dx * DS + dz * DC;
  const t = hitBox([0, DOOR.w, BY0, BY1, 0, DOOR.t], lu, oy, ln, du, dy, dn, lo, hi);
  if (t === Infinity) return t;
  // back to the world: u → (DC, 0, DS), n → (-DS, 0, DC)
  const a = HN0;
  const c = HN2;
  HN0 = a * DC - c * DS;
  HN2 = a * DS + c * DC;
  return t;
}

function hitPrim(p: Prim, ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, lo: number, hi: number): number {
  return p.k === 0 ? hitBox(p.b, ox, oy, oz, dx, dy, dz, lo, hi) : p.k === 1 ? hitCyl(p.b, ox, oy, oz, dx, dy, dz, lo, hi) : hitDoor(ox, oy, oz, dx, dy, dz, lo, hi);
}

const SHADOWERS = PRIMS.filter((p) => p.shadow);

/** Is the way from p to the light clear? (0 blocked … 1 clear) */
function clear(px: number, py: number, pz: number, L: PLight | { p: [number, number, number]; own?: number }): number {
  const dx = L.p[0] - px;
  const dy = L.p[1] - py;
  const dz = L.p[2] - pz;
  for (const s of SHADOWERS) {
    if (L.own !== undefined && s.f === L.own) continue;
    if (hitPrim(s, px, py, pz, dx, dy, dz, 0.002, 0.998) !== Infinity) return 0;
  }
  return 1;
}

// ——— materials ———

/** Rounds a box face's normal over its last `r` units towards each edge (a rolled rim, a bevelled porcelain block). */
function bevel(b: number[], x: number, y: number, z: number, n: [number, number, number], r: number): void {
  // the face's two in-plane axes and the distances to its edges along them
  const axes = n[0] !== 0 ? [1, 2] : n[1] !== 0 ? [0, 2] : [0, 1];
  const pos = [x, y, z];
  for (const a of axes) {
    const lo = pos[a] - b[a * 2];
    const hi = b[a * 2 + 1] - pos[a];
    const d = Math.min(lo, hi);
    if (d < r) {
      const k = (1 - d / r) ** 1.5 * 0.95;
      n[a] += (lo < hi ? -1 : 1) * k;
    }
  }
  const l = Math.hypot(n[0], n[1], n[2]);
  n[0] /= l;
  n[1] /= l;
  n[2] /= l;
}

/** The hazard sticker on the door's inside: a yellow triangle with a black border and a bolt (local u, y). */
function sticker(u: number, y: number): number {
  // 0 none, 1 yellow, 2 black
  const cu = 58;
  const cy = 118;
  const s = 32;
  const lu = (u - cu) / s;
  const ly = (y - cy) / s;
  // a triangle point up: inside when below the two sloping sides and above the base
  const tri = (px: number, py: number) => py < 0.85 && py > -1.0 + Math.abs(px) * 1.85;
  if (!tri(lu, ly)) return 0;
  if (!tri(lu * 1.2, (ly - 0.12) * 1.2)) return 2;
  // the bolt
  const bx = lu * 1.6;
  const by = (ly - 0.18) * 1.6;
  const bolt = (by > -0.9 && by < 0.05 && bx > -0.25 + (by + 0.9) * 0.28 - 0.18 && bx < 0.12 + (by + 0.9) * 0.28 - 0.18) || (by >= -0.05 && by < 0.9 && bx > -0.2 + (by + 0.05) * 0.3 && bx < 0.18 + (by + 0.05) * 0.3 - 0.06);
  return bolt ? 2 : 1;
}

interface Surf {
  a: RGB;
  /** Specular strength, its sharpness, and whether it's tinted by the albedo (metal). */
  ks: number;
  sh: number;
  metal: boolean;
  /** Ambient occlusion (0…1). */
  ao: number;
  /** Light it gives off. */
  em: RGB;
}

const S: Surf = { a: [0, 0, 0], ks: 0, sh: 8, metal: false, ao: 1, em: [0, 0, 0] };
const N: [number, number, number] = [0, 0, 1];

/** What the surface is at a hit: its colour, shine and its normal bent by its relief. */
function material(p: Prim | null, x: number, y: number, z: number): void {
  S.ks = 0.15;
  S.sh = 16;
  S.metal = false;
  S.ao = 1;
  S.em[0] = S.em[1] = S.em[2] = 0;
  if (!p) {
    // the wall: painted breeze blocks, scuffed and damp low down
    const by = Math.floor(y / 34);
    const off = by % 2 ? 34 : 0;
    const gx = (((x + off) % 68) + 68) % 68;
    const gy = ((y % 34) + 34) % 34;
    const dm = Math.min(gx, 68 - gx, gy, 34 - gy);
    const groove = smooth(2.4, 0.6, dm);
    const n = fbm(x * 0.06, y * 0.06);
    const pit = vnoise(x * 0.9, y * 0.9);
    const damp = smooth(200, 300, y) * (0.5 + 0.5 * fbm(x * 0.02, y * 0.05));
    const base = 0.52 + 0.16 * n - 0.1 * damp + (pit > 0.82 ? -0.12 : 0);
    S.a[0] = base * 0.86 * (1 - 0.35 * groove);
    S.a[1] = base * 0.92 * (1 - 0.35 * groove);
    S.a[2] = base * 0.88 * (1 - 0.35 * groove);
    S.ks = 0.05;
    S.sh = 6;
    // the grooves' sides and the blocks' bumps
    const e = 0.7;
    const h = (xx: number, yy: number) => {
      const gxx = (((xx + off) % 68) + 68) % 68;
      const gyy = ((yy % 34) + 34) % 34;
      return -smooth(2.4, 0.6, Math.min(gxx, 68 - gxx, gyy, 34 - gyy)) * 1.6 + fbm(xx * 0.3, yy * 0.3) * 0.5;
    };
    const hx = (h(x + e, y) - h(x - e, y)) / (2 * e);
    const hy = (h(x, y + e) - h(x, y - e)) / (2 * e);
    const l = Math.hypot(hx, hy, 1);
    N[0] = -hx / l;
    N[1] = -hy / l;
    N[2] = 1 / l;
    // the box and the door sit on the wall: dark against them
    const dx = Math.max(BX0 - x, 0, x - BX1);
    const dy = Math.max(BY0 - y, 0, y - BY1);
    S.ao = 1 - 0.65 * Math.exp(-Math.hypot(dx, dy) / 9);
    return;
  }
  const c = p.col;
  S.a[0] = c[0];
  S.a[1] = c[1];
  S.a[2] = c[2];
  switch (p.m) {
    case M.SHELL:
    case M.CAVITY: {
      // enamelled steel, chipped to rust on the rim's edges, grimy in the corners
      const onRim = Math.abs(z - BZ) < 0.01 && N[2] > 0.5;
      bevel(p.b, x, y, z, N, onRim ? 4.5 : 0.01);
      const n = fbm(x * 0.12 + z * 0.1, y * 0.12 - z * 0.1);
      let k = 0.85 + 0.25 * n;
      const inside = p.m === M.CAVITY || !onRim;
      if (inside) k *= 0.82;
      // chips: on the rim near its edges, rust round bare steel
      const ch = vnoise(x * 0.35 + z * 0.2, y * 0.35);
      const edge = onRim ? Math.min(x - BX0, BX1 - x, y - BY0, BY1 - y, Math.abs(x - BX0 - BT), Math.abs(x - BX1 + BT), Math.abs(y - BY0 - BT), Math.abs(y - BY1 + BT)) : 9;
      const chip = ch > 0.7 - (edge < 3 ? 0.18 : 0) && onRim;
      S.a[0] *= k;
      S.a[1] *= k;
      S.a[2] *= k;
      if (chip) {
        const st = ch > 0.8;
        S.a[0] = st ? 0.56 : 0.42;
        S.a[1] = st ? 0.56 : 0.22;
        S.a[2] = st ? 0.58 : 0.12;
        S.ks = st ? 0.6 : 0.08;
        S.sh = st ? 30 : 8;
        S.metal = st;
      } else {
        S.ks = 0.32;
        S.sh = 22;
      }
      // grime in the cavity's corners and down the walls
      if (p.m === M.CAVITY || (!onRim && z < BZ - 0.5)) {
        const cx = Math.min(x - BX0 - BT, BX1 - BT - x);
        const cy = Math.min(y - BY0 - BT, BY1 - BT - y);
        const zz = z - BOX.floor;
        const corner = Math.min(p.m === M.CAVITY ? Math.min(cx, cy) : zz, 40);
        S.ao = 1 - 0.55 * Math.exp(-Math.max(0, corner) / 7);
        // cobweb dust in the top left corner
        const web = smooth(30, 0, Math.hypot(x - BX0 - BT, y - BY0 - BT)) * 0.25;
        S.a[0] += web * 0.5;
        S.a[1] += web * 0.5;
        S.a[2] += web * 0.5;
      }
      return;
    }
    case M.BOARD: {
      bevel(p.b, x, y, z, N, 2.5);
      // slate: a fine grain, soot above the caps
      const g = 0.78 + 0.3 * fbm(x * 0.4, y * 0.12) + 0.1 * vnoise(x * 2.2, y * 0.4);
      S.a[0] *= g;
      S.a[1] *= g;
      S.a[2] *= g;
      S.ks = 0.35;
      S.sh = 26;
      // contact: dark round each base and along the board's edge
      let dm = 1e9;
      for (const fx of FX) {
        const dx = Math.max(fx - FUSE.bw - x, 0, x - fx - FUSE.bw);
        const dy = Math.max(FUSE.by0 - y, 0, y - FUSE.by1);
        dm = Math.min(dm, Math.hypot(dx, dy));
      }
      S.ao = 1 - 0.6 * Math.exp(-dm / 5);
      const ex = Math.min(x - BOARD.x0, BOARD.x1 - x, y - BOARD.y0, BOARD.y1 - y);
      S.ao *= 1 - 0.3 * Math.exp(-ex / 4);
      // soot fanned up the board from each cap the arc has struck
      for (let i = 0; i < 5; i++) {
        const d = Math.hypot((x - FX[i]) * 0.8, (y - FUSE.top[0] + 6) * 1.2);
        const soot = Math.exp(-d / 16) * (i === 4 ? 0.7 : 0.45) * (0.6 + 0.4 * fbm(x * 0.2, y * 0.2));
        S.a[0] *= 1 - soot;
        S.a[1] *= 1 - soot;
        S.a[2] *= 1 - soot;
      }
      return;
    }
    case M.BASE: {
      bevel(p.b, x, y, z, N, 5);
      // glazed porcelain, a little crazed and yellowed on the old ones
      const craze = Math.abs(Math.sin(fbm(x * 0.4, y * 0.4) * 22)) < 0.05 ? 0.88 : 1;
      const k = (0.94 + 0.08 * fbm(x * 0.2, y * 0.2)) * craze;
      S.a[0] *= k;
      S.a[1] *= k;
      S.a[2] *= k;
      S.ks = 0.9;
      S.sh = 60;
      // contact under the clips and caps
      if (N[2] > 0.9) {
        const fx = FX[p.f];
        let dm = 1e9;
        for (const [y0, y1] of [FUSE.top, FUSE.bot]) {
          const ym = (y0 + y1) / 2;
          dm = Math.min(dm, Math.hypot(Math.max(Math.abs(x - fx) - 13.5, 0), Math.max(Math.abs(y - ym) - 5.5, 0)));
        }
        const dg = Math.max(Math.abs(x - fx) - FUSE.glassR, 0);
        S.ao = (1 - 0.5 * Math.exp(-dm / 3)) * (1 - 0.35 * Math.exp(-dg / 4));
        // a red band on the new one's foot
        if (p.f === 4 && y > FUSE.by1 - 26 && y < FUSE.by1 - 15) {
          S.a[0] = 0.78;
          S.a[1] = 0.1;
          S.a[2] = 0.08;
        }
      }
      return;
    }
    case M.CLIP:
    case M.CAP:
    case M.COPPER: {
      // brass: tarnished, brighter where it's rubbed; the struck caps blued and scorched on top
      const n = fbm(x * 0.5 + z, y * 0.5);
      const k = 0.75 + 0.35 * n;
      S.a[0] *= k;
      S.a[1] *= k;
      S.a[2] *= k;
      if (p.m === M.CLIP) bevel(p.b, x, y, z, N, 2.5);
      if (p.m === M.CAP) {
        // knurled rings round the cap
        const ring = Math.sin(y * 2.4) > 0.6 ? 0.82 : 1;
        S.a[0] *= ring;
        S.a[1] *= ring;
        S.a[2] *= ring;
        if (y < FUSE.top[1]) {
          const burn = smooth(FUSE.top[0] + 12, FUSE.top[0], y) * 0.6;
          S.a[0] = S.a[0] * (1 - burn) + 0.16 * burn;
          S.a[1] = S.a[1] * (1 - burn) + 0.14 * burn;
          S.a[2] = S.a[2] * (1 - burn) + 0.24 * burn;
        }
      }
      S.ks = 1;
      S.sh = 40;
      S.metal = true;
      return;
    }
    case M.CABLE:
    case M.FEED:
    case M.CONDUIT: {
      const n = fbm(x * 0.3, y * 0.3);
      S.a[0] *= 0.85 + 0.3 * n;
      S.a[1] *= 0.85 + 0.3 * n;
      S.a[2] *= 0.85 + 0.3 * n;
      S.ks = p.m === M.CONDUIT ? 0.5 : p.f === 4 ? 0.7 : 0.3;
      S.sh = p.m === M.CONDUIT ? 24 : 30;
      S.metal = p.m === M.CONDUIT;
      return;
    }
    case M.DOOR: {
      // enamel; the inside face carries the hazard sticker; a dark seal round its edge
      const rx = x - DOOR.hx;
      const rz = z - DOOR.hz;
      const u = rx * DC + rz * DS;
      const n = fbm(u * 0.1, y * 0.1);
      const k = 0.82 + 0.25 * n;
      S.a[0] *= k;
      S.a[1] *= k;
      S.a[2] *= k;
      S.ks = 0.3;
      S.sh = 22;
      const ln = -rx * DS + rz * DC;
      if (ln < 0.05) {
        const edge = Math.min(u, DOOR.w - u, y - BY0, BY1 - y);
        if (edge < 7 && edge > 2) {
          S.a[0] = S.a[1] = S.a[2] = 0.06;
          S.ks = 0.1;
        }
        const st = sticker(u, y);
        if (st === 1) {
          S.a[0] = 0.92;
          S.a[1] = 0.7;
          S.a[2] = 0.06;
          S.ks = 0.4;
        } else if (st === 2) {
          S.a[0] = S.a[1] = S.a[2] = 0.04;
          S.ks = 0.4;
        }
        // a yellowed card of circuits taped below it
        if (u > 34 && u < 92 && y > 168 && y < 236) {
          const line = (y - 176) % 9 < 1.2 && u > 40 && u < 86 && y < 228;
          S.a[0] = line ? 0.3 : 0.82;
          S.a[1] = line ? 0.28 : 0.76;
          S.a[2] = line ? 0.3 : 0.6;
          S.ks = 0.05;
        }
      }
      return;
    }
  }
}

// ——— the trace ———

const AMB: RGB = hex('#1a2448');

/** The nearest hit along a ray: its t, its prim (null the wall), its normal in N. */
let HIT: Prim | null = null;
function cast(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, sx: number, sy: number, skip: Prim | null): number {
  let best = Infinity;
  let bp: Prim | null = null;
  let n0 = 0;
  let n1 = 0;
  let n2 = 1;
  for (const p of PRIMS) {
    if (p === skip) continue;
    if (sx < p.sb[0] || sx > p.sb[2] || sy < p.sb[1] || sy > p.sb[3]) continue;
    const t = hitPrim(p, ox, oy, oz, dx, dy, dz, 1e-4, best);
    if (t < best) {
      best = t;
      bp = p;
      n0 = HN0;
      n1 = HN1;
      n2 = HN2;
    }
  }
  // the wall
  if (dz < 0) {
    const t = -oz / dz;
    if (t > 1e-4 && t < best) {
      best = t;
      bp = null;
      n0 = 0;
      n1 = 0;
      n2 = 1;
    }
  }
  HIT = bp;
  N[0] = n0;
  N[1] = n1;
  N[2] = n2;
  return best;
}

/** Light a hit: every point light (its throw, its hard shadow), the torch's spot, a navy fill. Adds into `out`. */
function shade(x: number, y: number, z: number, vx: number, vy: number, vz: number, out: number[], self: Prim | null): void {
  const n0 = N[0];
  const n1 = N[1];
  const n2 = N[2];
  const a = S.a;
  let r = 0;
  let g = 0;
  let b = 0;
  const vl = Math.hypot(vx, vy, vz);
  const ux = vx / vl;
  const uy = vy / vl;
  const uz = vz / vl;
  const kd = S.metal ? 0.25 : 1;
  const sr = S.metal ? a[0] * 1.3 : 1;
  const sg = S.metal ? a[1] * 1.3 : 1;
  const sb = S.metal ? a[2] * 1.3 : 1;
  const px = x + n0 * 0.25;
  const py = y + n1 * 0.25;
  const pz = z + n2 * 0.25;
  for (const L of LIGHTS) {
    let lx = L.p[0] - x;
    let ly = L.p[1] - y;
    let lz = L.p[2] - z;
    const d = Math.hypot(lx, ly, lz);
    lx /= d;
    ly /= d;
    lz /= d;
    const ndl = n0 * lx + n1 * ly + n2 * lz;
    if (ndl <= 0) continue;
    const fall = L.i / (1 + (d / L.d) ** 2);
    if (fall < 0.004) continue;
    if (self && L.own !== undefined && self.f === L.own && self.m !== M.BASE) continue;
    if ((L.shadow || L.own !== undefined) && clear(px, py, pz, L) === 0) continue;
    const dif = ndl * kd * fall;
    // Blinn's half vector
    let hx = lx + ux;
    let hy = ly + uy;
    let hz = lz + uz;
    const hl = Math.hypot(hx, hy, hz);
    hx /= hl;
    hy /= hl;
    hz /= hl;
    const sp = S.ks * Math.max(0, n0 * hx + n1 * hy + n2 * hz) ** S.sh * fall * 1.4;
    r += L.c[0] * (a[0] * dif + sr * sp);
    g += L.c[1] * (a[1] * dif + sg * sp);
    b += L.c[2] * (a[2] * dif + sb * sp);
  }
  // the torch: a soft-edged spot
  {
    const T = TORCH;
    let lx = T.p[0] - x;
    let ly = T.p[1] - y;
    let lz = T.p[2] - z;
    const d = Math.hypot(lx, ly, lz);
    lx /= d;
    ly /= d;
    lz /= d;
    let ax = T.at[0] - T.p[0];
    let ay = T.at[1] - T.p[1];
    let az = T.at[2] - T.p[2];
    const al = Math.hypot(ax, ay, az);
    ax /= al;
    ay /= al;
    az /= al;
    const cone = -(lx * ax + ly * ay + lz * az);
    const spot = smooth(T.cos - T.soft, T.cos + 0.01, cone) * (0.55 + 0.45 * smooth(T.cos, 1, cone));
    const ndl = n0 * lx + n1 * ly + n2 * lz;
    if (spot > 0 && ndl > 0 && clear(px, py, pz, T) > 0) {
      const f = T.i * spot * ndl;
      r += T.c[0] * a[0] * f * kd;
      g += T.c[1] * a[1] * f * kd;
      b += T.c[2] * a[2] * f * kd;
    }
  }
  // metal mirrors the room: the arcs' blaze above it in a hot streak down each side of a round cap, a dim sheen elsewhere
  if (S.metal) {
    const env = 0.16 + 0.85 * Math.exp(-(((n0 + 0.42) / 0.16) ** 2)) + 0.45 * Math.exp(-(((n0 - 0.5) / 0.14) ** 2)) + 0.5 * sat(-n1);
    r += a[0] * env * 0.9 * ARC_C[0] * 1.1;
    g += a[1] * env * 0.9 * ARC_C[1];
    b += a[2] * env * 0.9 * ARC_C[2] * 0.95;
  }
  // the fill: the room's navy, more on what faces us
  const amb = (0.2 + 0.14 * n2) * S.ao;
  r = r * S.ao + AMB[0] * a[0] * amb + S.em[0];
  g = g * S.ao + AMB[1] * a[1] * amb + S.em[1];
  b = b * S.ao + AMB[2] * a[2] * amb + S.em[2];
  out[0] += r;
  out[1] += g;
  out[2] += b;
}

/** One sample: the ray through the card's point (sx, sy). Returns its prim's id for the edge pass. */
function sample(sx: number, sy: number, out: number[]): number {
  const ox = CX;
  const oy = CY;
  const oz = F;
  const dx = sx - CX;
  const dy = sy - CY;
  const dz = -F;
  const t = cast(ox, oy, oz, dx, dy, dz, sx, sy, null);
  const p = HIT;
  const x = ox + dx * t;
  const y = oy + dy * t;
  const z = oz + dz * t;
  if (p && p.m === M.GLASS) {
    // glass: what's behind it, seen through it a little darker and cooler, the light on its skin, and the surge
    // blazing inside it along the filament
    const nx = N[0];
    const nz = N[2];
    const cosv = Math.abs(nx * -dx + nz * -dz) / Math.hypot(dx, dy, dz);
    const fres = 0.06 + 0.94 * (1 - cosv) ** 4;
    const tf = hitCyl(p.b, ox, oy, oz, dx, dy, dz, t + 1e-3, Infinity, true);
    const t2 = tf === Infinity ? t + 0.02 : tf;
    const ex = ox + dx * t2;
    const ey = oy + dy * t2;
    const ez = oz + dz * t2;
    const back = [0, 0, 0];
    const t3 = cast(ex, ey, ez, dx, dy, dz, sx, sy, p);
    const bp = HIT;
    material(bp, ex + dx * t3, ey + dy * t3, ez + dz * t3);
    shade(ex + dx * t3, ey + dy * t3, ez + dz * t3, -dx, -dy, -dz, back, bp);
    const off = (x - FX[p.f]) / FUSE.glassR;
    const core = Math.exp(-((off / 0.26) ** 2));
    const coil = 0.7 + 0.3 * Math.sin(y * 1.9);
    const body = 1 - off * off;
    const k = p.f === 4 ? 1.25 : 1;
    // each old glass its own: a little more or less blaze, grime in drifts down it
    const grime = p.f === 4 ? 1 : 0.8 + 0.25 * fbm(x * 0.4 + p.f * 7, y * 0.06 + p.f * 3);
    const e = (0.14 + 0.34 * body * body + 1.8 * core * coil) * k * (p.f === 4 ? 1 : 0.86 + 0.2 * hash(p.f, 77)) * grime;
    out[0] += back[0] * 0.55 + fres * 0.5 * ARC_C[0] + e * 0.62;
    out[1] += back[1] * 0.6 + fres * 0.5 * ARC_C[1] + e * 0.8;
    out[2] += back[2] * 0.68 + fres * 0.55 * ARC_C[2] + e * 1.05;
    // the glass's sides catch the arcs above: a crisp strip on its left, a fainter one on its right
    const streak = Math.exp(-(((off + 0.62) / 0.07) ** 2)) * 0.9 + Math.exp(-(((off - 0.74) / 0.06) ** 2)) * 0.25;
    out[0] += streak * 0.8;
    out[1] += streak * 0.9;
    out[2] += streak;
    return 1000 + p.f;
  }
  material(p, x, y, z);
  shade(x, y, z, -dx, -dy, -dz, out, p);
  return p ? p.id : 0;
}

/** Paints the traced world into the context's pixels (in its own scale), supersampled where things meet. */
function traced(ctx: Ctx): void {
  const m = ctx.getTransform();
  const k = Math.hypot(m.a, m.b) || 1;
  const cw = ctx.canvas.width;
  const chh = ctx.canvas.height;
  const I0 = Math.max(0, Math.floor(m.e));
  const J0 = Math.max(0, Math.floor(m.f));
  const I1 = Math.min(cw, Math.ceil(m.e + W * k));
  const J1 = Math.min(chh, Math.ceil(m.f + H * k));
  const Wp = I1 - I0;
  const Hp = J1 - J0;
  if (Wp <= 0 || Hp <= 0) return;
  const col = new Float32Array(Wp * Hp * 3);
  const ids = new Int32Array(Wp * Hp);
  const o = [0, 0, 0];
  for (let j = 0; j < Hp; j++) {
    const y = (J0 + j + 0.5 - m.f) / k;
    for (let i = 0; i < Wp; i++) {
      const x = (I0 + i + 0.5 - m.e) / k;
      o[0] = o[1] = o[2] = 0;
      const q = j * Wp + i;
      ids[q] = sample(x, y, o);
      col[q * 3] = o[0];
      col[q * 3 + 1] = o[1];
      col[q * 3 + 2] = o[2];
    }
  }
  // where two things meet, four samples more
  const SS: [number, number][] = [[-0.25, -0.25], [0.25, -0.25], [-0.25, 0.25], [0.25, 0.25]];
  for (let j = 0; j < Hp; j++) {
    for (let i = 0; i < Wp; i++) {
      const q = j * Wp + i;
      const id = ids[q];
      const edge = (i > 0 && ids[q - 1] !== id) || (i < Wp - 1 && ids[q + 1] !== id) || (j > 0 && ids[q - Wp] !== id) || (j < Hp - 1 && ids[q + Wp] !== id);
      if (!edge) continue;
      let r = col[q * 3];
      let g = col[q * 3 + 1];
      let b = col[q * 3 + 2];
      for (const [ax, ay] of SS) {
        o[0] = o[1] = o[2] = 0;
        sample((I0 + i + 0.5 + ax - m.e) / k, (J0 + j + 0.5 + ay - m.f) / k, o);
        r += o[0];
        g += o[1];
        b += o[2];
      }
      col[q * 3] = r / 5;
      col[q * 3 + 1] = g / 5;
      col[q * 3 + 2] = b / 5;
    }
  }
  // an ink line where one thing ends in front of another (the cards' outline), lighter round the glass
  const ink = new Float32Array(Wp * Hp).fill(1);
  for (let j = 1; j < Hp - 1; j++) {
    for (let i = 1; i < Wp - 1; i++) {
      const q = j * Wp + i;
      const id = ids[q];
      let e = 0;
      for (const nq of [q - 1, q + 1, q - Wp, q + Wp]) {
        const o2 = ids[nq];
        if (o2 === id) continue;
        // only the nearer side of the edge takes the line: the thing in front
        if (id === 0) continue;
        e = Math.max(e, o2 === 0 || id > o2 ? 1 : 0.5);
      }
      if (e > 0) ink[q] = id >= 1000 ? 0.75 : 1 - 0.55 * e;
    }
  }
  for (let q = 0; q < Wp * Hp; q++) {
    col[q * 3] *= ink[q];
    col[q * 3 + 1] *= ink[q];
    col[q * 3 + 2] *= ink[q];
  }
  const [cv, cx] = makeCanvas(Wp, Hp);
  const img = cx.createImageData(Wp, Hp);
  const d = img.data;
  for (let q = 0; q < Wp * Hp; q++) {
    // a soft shoulder: the blaze rolls off to white rather than clipping
    for (let c = 0; c < 3; c++) d[q * 4 + c] = 255 * (1 - Math.exp(-col[q * 3 + c] * 1.6));
    d[q * 4 + 3] = 255;
  }
  cx.putImageData(img, 0, 0);
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(cv, I0, J0);
  ctx.restore();
  cv.width = cv.height = 0;
}

// ——— the arcs ———

/** An arc's jagged path on the card, and its forks. */
function arcPath(a: Arc, seed = a.seed): { pts: [number, number][]; forks: [number, number][][] } {
  const base: [number, number][] = [];
  for (let i = 0; i <= a.n; i++) base.push(proj(...arcAt(a, i / a.n)));
  const pts: [number, number][] = base.map(([x, y], i) => {
    if (i === 0 || i === a.n) return [x, y];
    const t = i / a.n;
    const [px, py] = base[i - 1];
    const [qx, qy] = base[i + 1];
    const tl = Math.hypot(qx - px, qy - py) || 1;
    const nx = -(qy - py) / tl;
    const ny = (qx - px) / tl;
    const j = (hash(i, seed) - 0.5) * 2 * a.amp * Math.sin(t * Math.PI) ** 0.6;
    const s = (hash(i, seed + 7) - 0.5) * a.amp * 0.4;
    return [x + nx * j + (qx - px) / tl * s, y + ny * j + (qy - py) / tl * s];
  });
  const forks: [number, number][][] = [];
  const nf = a.n > 14 ? 5 : 1;
  for (let f = 0; f < nf; f++) {
    const at = 2 + Math.floor(hash(f, seed + 3) * (a.n - 3));
    const [x0, y0] = pts[at];
    const ang = Math.atan2(pts[at + 1][1] - pts[at - 1][1], pts[at + 1][0] - pts[at - 1][0]) + (hash(f, seed + 4) < 0.5 ? -1 : 1) * (0.6 + hash(f, seed + 5) * 0.7);
    const len = a.amp * (1.6 + hash(f, seed + 6) * 1.8);
    const fk: [number, number][] = [[x0, y0]];
    for (let s = 1; s <= 3; s++) {
      const j = (hash(s, seed + f * 13) - 0.5) * len * 0.5;
      fk.push([x0 + Math.cos(ang) * len * (s / 3) - Math.sin(ang) * j, y0 + Math.sin(ang) * len * (s / 3) + Math.cos(ang) * j]);
    }
    forks.push(fk);
  }
  return { pts, forks };
}

function strokePts(ctx: Ctx, pts: [number, number][], w: number, col: string): void {
  ctx.lineWidth = w;
  ctx.strokeStyle = col;
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.stroke();
}

/** The box round an arc's strands, padded for its glow. */
function arcGlowBox(strands: { pts: [number, number][] }[], w: number): { x: number; y: number; w: number; h: number } {
  let x0 = 1e9;
  let y0 = 1e9;
  let x1 = -1e9;
  let y1 = -1e9;
  for (const s of strands) for (const [x, y] of s.pts) {
    x0 = Math.min(x0, x);
    y0 = Math.min(y0, y);
    x1 = Math.max(x1, x);
    y1 = Math.max(y1, y);
  }
  const pad = w * 9;
  return { x: x0 - pad, y: y0 - pad, w: x1 - x0 + pad * 2, h: y1 - y0 + pad * 2 };
}

/**
 * An arc, painted: a wide soft blue glow, a pale body and a white heart, forked. Added light. `soft: false` lays the
 * glow on as two wide faint strokes instead of through an offscreen (for the beat's live streamer: no canvas a frame).
 */
function drawArc(ctx: Ctx, a: Arc, o: { a?: number; seed?: number; strands?: number; glow?: number; soft?: boolean } = {}): void {
  const al = o.a ?? 1;
  const gl = al * (o.glow ?? 1);
  const strands: { pts: [number, number][]; forks: [number, number][][]; w: number }[] = [];
  const main = arcPath(a, o.seed ?? a.seed);
  strands.push({ ...main, w: a.w });
  for (let s = 1; s < (o.strands ?? 1); s++) {
    const sub = arcPath({ ...a, lift: a.lift * (1 + (s % 2 ? 0.16 : -0.14)), out: a.out * 0.9, amp: a.amp * 1.3 }, (o.seed ?? a.seed) + s * 101);
    strands.push({ ...sub, w: a.w * 0.32, forks: [] });
  }
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.globalCompositeOperation = 'lighter';
  if (o.soft === false) {
    for (const s of strands) {
      strokePts(ctx, s.pts, s.w * 8, rgba('#2a5cff', 0.12 * gl));
      strokePts(ctx, s.pts, s.w * 4.5, rgba('#5a8cff', 0.22 * gl));
    }
  } else {
    softly(ctx, arcGlowBox(strands, a.w), (c) => {
      c.lineCap = 'round';
      c.lineJoin = 'round';
      for (const s of strands) {
        strokePts(c, s.pts, s.w * 11, rgba('#2a5cff', 0.32 * gl));
        strokePts(c, s.pts, s.w * 5, rgba('#5a8cff', 0.45 * gl));
        for (const f of s.forks) strokePts(c, f, s.w * 4, rgba('#3a6cff', 0.3 * gl));
      }
    }, 0.3, 'lighter');
  }
  for (const s of strands) {
    strokePts(ctx, s.pts, s.w * 2.6, rgba('#7aa6ff', 0.55 * gl));
    for (const f of s.forks) strokePts(ctx, f, s.w * 1.2, rgba('#7aa6ff', 0.5 * al));
    strokePts(ctx, s.pts, s.w * 1.25, rgba('#d4e4ff', 0.95 * al));
    for (const f of s.forks) strokePts(ctx, f, s.w * 0.5, rgba('#d4e4ff', 0.85 * al));
    strokePts(ctx, s.pts, s.w * 0.55, rgba('#ffffff', al));
  }
  ctx.restore();
}

/** An arc's box on the card (with room for its glow): an upper bound, the extra strands taken at their highest lift. */
function arcBox(a: Arc, strands = 1): { x: number; y: number; w: number; h: number } {
  let x0 = 1e9;
  let y0 = 1e9;
  let x1 = -1e9;
  let y1 = -1e9;
  for (let s = 0; s < strands; s++) {
    const p = arcPath(s ? { ...a, lift: a.lift * 1.16, amp: a.amp * 1.3 } : a, a.seed + s * 101);
    for (const pts of [p.pts, ...p.forks]) for (const [x, y] of pts) {
      x0 = Math.min(x0, x);
      y0 = Math.min(y0, y);
      x1 = Math.max(x1, x);
      y1 = Math.max(y1, y);
    }
  }
  const pad = a.w * 7 + 6;
  return { x: Math.floor(x0 - pad), y: Math.floor(y0 - pad), w: Math.ceil(x1 - x0 + pad * 2), h: Math.ceil(y1 - y0 + pad * 2) };
}

/** Where each arc lands: a hot spot on the cap. */
function landings(ctx: Ctx): void {
  for (const a of [...ARCS, LEAP]) {
    for (const p of [a.a, a.b]) {
      const [x, y] = proj(...p);
      glowAt(ctx, x, y, 16, '#6a9cff', 0.55);
      glowAt(ctx, x, y, 5, '#ffffff', 0.9);
    }
  }
}

/** The arcs' light on the board and the box: soft blue haze round each, the leap's spill out over the rim. */
function spill(ctx: Ctx): void {
  for (const a of ARCS) {
    const [x, y] = proj(...arcAt(a, 0.5));
    glowAt(ctx, x, y + 6, 46, '#3a6aff', 0.3);
  }
  // its light on the empty slate under it: the gap it jumps
  const [gx] = proj(...arcAt(LEAP, 0.5));
  glowAt(ctx, gx, 118, 46, '#4a7aff', 0.32, 0.8);
  // each fuse's glass glowing out over its base
  FX.forEach((fx, i) => {
    const [x, y] = proj(fx, (FUSE.top[1] + FUSE.bot[0]) / 2, FUSE.axis);
    glowAt(ctx, x, y, 34, '#5a8aff', i === 4 ? 0.34 : 0.26, 1.9);
  });
  landings(ctx);
}

/** The fuses' filaments, white-hot coils down the middle of each glass. */
function filaments(ctx: Ctx): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  FX.forEach((fx, i) => {
    const pts: [number, number][] = [];
    const y0 = FUSE.top[1] + 2;
    const y1 = FUSE.bot[0] - 2;
    for (let s = 0; s <= 40; s++) {
      const y = y0 + ((y1 - y0) * s) / 40;
      pts.push(proj(fx + Math.sin(s * 1.7 + i) * 1.6, y, FUSE.axis + Math.cos(s * 1.7 + i)));
    }
    strokePts(ctx, pts, 3.4, rgba('#6a9cff', 0.5));
    strokePts(ctx, pts, 1.5, rgba('#e8f0ff', 0.9));
    strokePts(ctx, pts, 0.7, '#ffffff');
  });
  ctx.restore();
}

/** The brass terminal screws on each base, and the circuit labels on the board. */
function fittings(ctx: Ctx): void {
  FX.forEach((fx, i) => {
    for (const y of [FUSE.by1 - 8]) {
      const [x, yy] = proj(fx, y, FUSE.bz);
      const r = 4.2;
      ctx.fillStyle = '#1a140c';
      ctx.beginPath();
      ctx.arc(x, yy + 0.6, r + 0.8, 0, TAU);
      ctx.fill();
      const g = ctx.createRadialGradient(x - 1.2, yy - 1.4, 0.5, x, yy, r);
      g.addColorStop(0, i === 4 ? '#fff0c0' : '#e8c880');
      g.addColorStop(0.5, i === 4 ? '#c89a48' : '#9a7838');
      g.addColorStop(1, '#3a2a14');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, yy, r, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = rgba('#1a1008', 0.9);
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(x - r * 0.7, yy + r * 0.3);
      ctx.lineTo(x + r * 0.7, yy - r * 0.3);
      ctx.stroke();
    }
  });
}

// ——— the bloom on the fifth ———

/** The fifth fuse's cap struck: a starburst, a hot core, the brass glowing, molten sparks thrown up and out. */
function bloom(ctx: Ctx, k = 1): void {
  const [x, y] = STRIKE;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  glowAt(ctx, x, y, 52 * k, '#3a6aff', 0.45);
  glowAt(ctx, x, y, 26 * k, '#a8c8ff', 0.75);
  glowAt(ctx, x, y, 12 * k, '#ffffff', 1);
  // the starburst: long thin rays, a few much longer
  ctx.lineCap = 'round';
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * TAU + hash(i, 3) * 0.3;
    const len = (14 + hash(i, 5) * 22 + (i % 5 === 0 ? 26 : 0)) * k;
    const g = ctx.createLinearGradient(x, y, x + Math.cos(a) * len, y + Math.sin(a) * len);
    g.addColorStop(0, rgba('#ffffff', 0.95));
    g.addColorStop(0.4, rgba('#b8d4ff', 0.6));
    g.addColorStop(1, rgba('#4a7aff', 0));
    ctx.strokeStyle = g;
    ctx.lineWidth = i % 5 === 0 ? 2.4 : 1.4;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
    ctx.stroke();
  }
  // molten sparks: arcs of hot brass thrown up and out, falling, each a streak with a bright head
  for (let i = 0; i < 26; i++) {
    const a = -Math.PI / 2 + (hash(i, 9) - 0.5) * 2.9;
    const sp = (44 + hash(i, 10) * 60) * k;
    const pts: [number, number][] = [];
    const t1 = 0.55 + hash(i, 11) * 0.45;
    for (let s = 0; s <= 8; s++) {
      const t = (t1 * s) / 8;
      pts.push([x + Math.cos(a) * sp * t, y + Math.sin(a) * sp * t + 46 * t * t * k]);
    }
    const tail = pts.slice(Math.max(0, pts.length - 6));
    strokePts(ctx, tail, 4, rgba('#ff4a00', 0.35));
    strokePts(ctx, tail, 2, rgba('#ff8a1a', 0.9));
    strokePts(ctx, tail.slice(-2), 1, rgba('#ffd890', 0.9));
    const [hx, hy] = pts[pts.length - 1];
    glowAt(ctx, hx, hy, 5, '#ff8a20', 0.5);
    ctx.fillStyle = '#ffe8b0';
    ctx.beginPath();
    ctx.arc(hx, hy, 1.6, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
  twinkle(ctx, x + 4, y - 4, 22 * k, 1);
}

const BLOOM_BOX = { x: STRIKE[0] - 82, y: STRIKE[1] - 78, w: 164, h: 150 };

// ——— the picture ———

/** The one light: the arc, blue-white, in the middle of its run. */
const L = keyLight({ x: 300, y: 92, col: '#8ab4ff', reach: 240, dark: '#04060f', fill: '#22305e', hot: '#f2f6ff', rimCol: '#dce8ff' });

function world(ctx: Ctx): void {
  traced(ctx);
  L.surround(ctx, 0.4);
  fittings(ctx);
  filaments(ctx);
}

const HOP_BOX = ARCS.map((a) => arcBox(a));
const LEAP_BOX = arcBox(LEAP, 3);

export const OVERCHARGED_CARD: CardSceneSpec = {
  id: 'overcharged',
  frame: 'window',
  motion: 'idle',
  focus: { x: 306, y: 128, r: 136 },
  budget: RARE_BUDGET,
  layers: [
    { id: 'world', draw: (ctx) => world(ctx) },
    { id: 'spill', draw: (ctx) => spill(ctx) },
    ...ARCS.map((a, i) => ({ id: `hop${i}`, motion: 'sprite' as const, blend: 'lighter' as const, box: HOP_BOX[i], draw: (ctx: Ctx) => drawArc(ctx, a) })),
    { id: 'leap', motion: 'sprite', blend: 'lighter', box: LEAP_BOX, draw: (ctx) => drawArc(ctx, LEAP, { strands: 3, glow: 0.75 }) },
    { id: 'bloom', motion: 'sprite', blend: 'lighter', box: BLOOM_BOX, draw: (ctx) => bloom(ctx) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.12, cool: 0.2, sat: 0.12 }),
  shade: L.shade({ w: W, h: H }, 0.5, 0.34),
};

/** The beat (0…1): the arc drops out; it crackles back along the four fuses one hop at a time; a streamer reaches
 *  from the fourth; it leaps the gap, the fifth blooms and throws its sparks. */
const HOP_AT = [0.1, 0.17, 0.24, 0.31];
const LEAP_AT = 0.48;

/** The beat's length (s): its ramps at the edges are 0.1 s of it. */
const DUR = 2;

// ——— live: the current never stops (the ambient) ———

/** An arc's crackle (about −1…1) at the loop's phase p: quick whole-cycle waves, each arc its own. */
const crackle = (p: number, i: number): number => 0.4 * Math.sin(TAU * (13 * p + hash(i, 61))) + 0.35 * Math.sin(TAU * (29 * p + hash(i, 62))) + 0.25 * Math.sin(TAU * (47 * p + hash(i, 63)));
/** A fuse's filament's hum (0…1). */
const hum = (p: number, i: number): number => 0.5 + 0.3 * Math.sin(TAU * (6 * p + hash(i, 64))) + 0.2 * Math.sin(TAU * (19 * p + hash(i, 65)));

/** The ambient (all loop, under the beat): every arc crackling (its light flickering and shivering a hair, thin live
 *  strands flicking along it in new shapes that flare and die, the same every loop), current pulsing down each fuse's
 *  filament, the fifth's struck cap spitting molten sparks that arc out and fall as they cool. A function of the
 *  loop's phase p only, so the loop is seamless. */
function overchargedAmbient(k: CardLive): RareAmbient {
  const hops = ARCS.map((_, i) => k.sprite(`hop${i}`));
  const leap = k.sprite('leap');
  const bl = k.sprite('bloom');
  const all = [...hops, leap];
  const arcs = [...ARCS, LEAP];
  /** Each arc's own light this frame (the beat's or the rest's, before the crackle), for its strands. */
  const on = all.map(() => 1);
  const fil = FX.map((fx, i) => {
    const pts: [number, number][] = [];
    const y0 = FUSE.top[1] + 2;
    const y1 = FUSE.bot[0] - 2;
    for (let s = 0; s <= 40; s++) {
      const y = y0 + ((y1 - y0) * s) / 40;
      pts.push(proj(fx + Math.sin(s * 1.7 + i) * 1.6, y, FUSE.axis + Math.cos(s * 1.7 + i)));
    }
    return pts;
  });
  const NS = k.calm ? 4 : 12;
  const spits = Array.from({ length: NS }, (_, i) => ({ f0: i / NS + hash(i, 71) * 0.04, ang: -Math.PI / 2 + (hash(i, 72) - 0.5) * 2.8, sp: 50 + hash(i, 73) * 60 }));
  /** Spits a loop each, and the strands' reshapes a loop (whole numbers). */
  const SPIT_C = 5;
  const SNAPS = 25;
  return {
    update(p) {
      all.forEach((s, i) => {
        on[i] = s.alpha;
        s.alpha *= 0.84 + 0.16 * crackle(p, i);
        s.x += 0.5 * Math.sin(TAU * (23 * p + hash(i, 66)));
      });
      bl.alpha *= 0.9 + 0.1 * crackle(p, 7);
    },
    draw(ctx, p) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      // current pulsing down each filament: the coil a little dimmer between bright bands that run down it (scaled,
      // so the coil's turns stay drawn), a halo in the glass round each band, the hum flickering under them
      fil.forEach((pts, i) => {
        const h = hum(p, i);
        for (let s = 0; s < pts.length - 2; s += 2) {
          const band = Math.max(0, Math.sin(TAU * (s / 40 - 3 * p + hash(i, 67)))) ** 2;
          const seg = pts.slice(s, s + 3);
          ctx.globalCompositeOperation = 'multiply';
          const dim = 0.12 * (1 - band) * (0.7 + 0.3 * h);
          if (dim > 0.02) strokePts(ctx, seg, 5, rgba('#7a8cc8', dim));
          ctx.globalCompositeOperation = 'lighter';
          if (band > 0.05) strokePts(ctx, seg, 12, rgba('#3a6cff', 0.3 * band));
        }
        const [mx, my] = pts[20];
        glowFast(ctx, mx, my, 26, '#6a9cff', 0.1 * h);
      });
      ctx.restore();
      // the strands: thin live arcs along each, two at a time, each a new shape that flares and dies
      arcs.forEach((a, i) => {
        if (on[i] < 0.05) return;
        for (const off of [0, 0.5]) {
          const q = p * SNAPS + off + hash(i, 68);
          const fr = q - Math.floor(q);
          const al = on[i] * Math.sin(Math.PI * fr) * 0.8;
          if (al < 0.03) continue;
          const seed = 300 + i * 97 + (Math.floor(q) % SNAPS) * 13 + off * 7;
          drawArc(ctx, { ...a, w: a.w * (i === 4 ? 0.36 : 0.55), amp: a.amp * 1.8, lift: a.lift * (1 + 0.12 * Math.sin(seed)) }, { a: al, seed, soft: false });
        }
      });
      // the fifth's cap spitting: molten streaks thrown up and out, falling as they cool
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      const lit = bl.alpha;
      for (const s of spits) {
        const f = (s.f0 + SPIT_C * p) % 1;
        const t = f / 0.6;
        if (t >= 1) continue;
        const life = Math.min(1, t / 0.08) * (1 - t) * lit;
        if (life < 0.02) continue;
        const at = (tt: number): [number, number] => [STRIKE[0] + Math.cos(s.ang) * s.sp * tt, STRIKE[1] + Math.sin(s.ang) * s.sp * tt + 90 * tt * tt];
        const seg = [at(Math.max(0, t - 0.1)), at(t)];
        strokePts(ctx, seg, 3.4, rgba('#ff4a00', 0.4 * life));
        strokePts(ctx, seg, 1.7, rgba('#ff9a2a', 0.95 * life));
        const [hx, hy] = seg[1];
        ctx.fillStyle = rgba('#fff0c0', life);
        ctx.beginPath();
        ctx.arc(hx, hy, 1.3, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
    },
  };
}

registerCardScene(
  OVERCHARGED_CARD,
  rareLive({
    loop: 5,
    at: 1.5,
    dur: DUR,
    sprites: { hop0: 1, hop1: 1, hop2: 1, hop3: 1, leap: 1, bloom: 1 },
    setup(k) {
      const hops = ARCS.map((_, i) => k.sprite(`hop${i}`));
      const leap = k.sprite('leap');
      const bl = k.sprite('bloom');
      bl.pivot = [STRIKE[0], STRIKE[1]];
      let u0 = -1;
      return {
        beat(u) {
          u0 = u;
          const fr = Math.floor(u * 90);
          // (the still's arcs die down over the beat's first 0.18 s, not in one frame: the first hop is back at 0.2 s)
          const out = rise(u, 0.18 / DUR);
          // each hop: out as the arc drops, back with a crackle at its time, flickering a little after
          hops.forEach((s, i) => {
            const on = u >= HOP_AT[i];
            const fl = on ? 0.75 + 0.25 * hash(fr, i + 3) : 1 - 0.96 * out;
            s.alpha = u > 0.9 ? fl + (1 - fl) * ((u - 0.9) / 0.1) : fl;
            s.x = on && u < 0.9 ? (hash(fr, i + 9) - 0.5) * 1.6 : 0;
          });
          leap.alpha = u >= LEAP_AT ? Math.min(1, 0.8 + 0.2 * hash(fr, 17) + (u > 0.9 ? 1 : 0)) : 1 - out;
          bl.alpha = u >= LEAP_AT ? 1 : 1 - 0.95 * out;
          const v = u >= LEAP_AT ? (u - LEAP_AT) / (1 - LEAP_AT) : 0;
          const sc = 1 + 0.3 * Math.max(0, spring(v, 2, 0.04));
          bl.scaleX = bl.scaleY = sc;
        },
        rest() {
          u0 = -1;
        },
        draw(ctx) {
          const u = u0;
          if (u < 0) return;
          // a crackle flash at each hop as it comes back
          ARCS.forEach((a, i) => {
            const f = flash(Math.max(0, u - HOP_AT[i]), 0.12);
            if (f > 0) {
              const [x, y] = proj(...arcAt(a, 0.5));
              glowFast(ctx, x, y, 34, '#8ab4ff', 0.55 * f);
            }
          });
          // the streamer reaching out from the fourth towards the fifth before the leap
          if (u > 0.36 && u < LEAP_AT) {
            const g = (u - 0.36) / (LEAP_AT - 0.36);
            const fr = Math.floor(u * 90);
            drawArc(ctx, { ...LEAP, b: arcAt(LEAP, 0.2 + 0.35 * g), lift: LEAP.lift * 0.35 * (0.6 + g), out: LEAP.out * 0.4, w: 2, amp: 5, n: 8 }, { a: 0.7, seed: fr, soft: false });
          }
          // the leap: a flash over the whole box, the fifth's bloom, its sparks flying
          const f = flash(Math.max(0, u - LEAP_AT), 0.3);
          if (f > 0) {
            const [mx, my] = proj(...arcAt(LEAP, 0.5));
            glowFast(ctx, mx, my, 150, '#5a8aff', 0.4 * f);
            glowFast(ctx, STRIKE[0], STRIKE[1], 40, '#dce8ff', 0.45 * f);
          }
          const v = u >= LEAP_AT ? (u - LEAP_AT) / (1 - LEAP_AT) : -1;
          if (v >= 0) {
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            ctx.lineCap = 'round';
            for (let i = 0; i < 16; i++) {
              const a = -Math.PI / 2 + (hash(i, 41) - 0.5) * 3;
              const sp = 60 + hash(i, 42) * 70;
              const tt = v * (0.9 + hash(i, 43) * 0.5);
              const life = 1 - tt;
              if (life <= 0) continue;
              const px = (t: number) => STRIKE[0] + Math.cos(a) * sp * t;
              const py = (t: number) => STRIKE[1] + Math.sin(a) * sp * t + 120 * t * t;
              const t0 = Math.max(0, tt - 0.06);
              ctx.strokeStyle = rgba('#ffb050', 0.9 * life);
              ctx.lineWidth = 1.6;
              ctx.beginPath();
              ctx.moveTo(px(t0), py(t0));
              ctx.lineTo(px(tt), py(tt));
              ctx.stroke();
              ctx.fillStyle = rgba('#fff2c8', life);
              ctx.beginPath();
              ctx.arc(px(tt), py(tt), 1.4, 0, TAU);
              ctx.fill();
            }
            ctx.restore();
          }
        },
      };
    },
    ambient: overchargedAmbient,
  }),
);
