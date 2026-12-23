// Thin Crust's card (Rare: a still and one idle beat; the gate's TN2, the crisp, with the pilot's re-check: a peel at
// a wood oven's mouth, the oven's glow the light; painted in Rare batch 10, restaged in Rare batch 17, 2026-12-16,
// looking out of the mouth so the fire lights the foot from our side). The card trades area for a big hit and a chance of an extra stomp, so the crust is thin
// and crisp: we look out of a wood-fired oven's mouth at night, a Margherita just out of it on its peel on the stone
// hearth slab, hanging out over the slab's front edge, and Barefoot Bob has stamped on the overhang: SNAP, a slice has
// broken off along a bright crack-line and drops off the edge, leaning down to the floor, big crumbs flying. Every few
// seconds he stamps again: the crack flares and the crumbs burst.
//
// Lit with the kit's lighting pass (keyLight): the fire behind us is the one light, coming in low from the left, so it
// falls on the side of the foot we see (batch 10's foot stood in front of the oven, backlit, orange on orange); the
// arch's firebrick underside rings the top corners, flames rolling out along it; past the hearth the courtyard falls
// away into a blue night (a crescent moon, cypresses, the village), the dark the foot and leg stand against. The
// pizza, the peel, the slab and the floor are ray-marched pixel by pixel as one height field in a real perspective: the
// crust's blistered rim, its leopard char, sauce, cheese pools and basil, the thin crisp edge, the dark slot where the
// slice broke away, the slab's lit front face, each lit by the fire with shadows marched towards it; the travertine
// dusted with flour, ash and embers by the mouth. Bob is lit on his front with a warm rim on the fire's side, a cool
// rim from the night on the other and the kit's hard terminator down his far side.
//
// Far to near: the night, the hearth and the pizza, the slice's contact, the steam, the crack's glow and the crumbs,
// the two big crumbs, the arch round the mouth (all still); Bob (a sprite that stamps). Live: the stamp's flare at the
// crack and its burst of crumbs (top).
//
// The still's per-pixel march paints in about 2.8 s (at 2 texels a unit): paint time only, in the prebuild's packs; the
// live fallback (no packs) would pay it once on the main thread, as Shiny Radar's 1.6 s does.

import { type CardSceneSpec } from '../../art/scene/card';
import { cardCache } from '../../art/scene/cardCache';
import { fireOver } from '../../art/scene/cardLive';
import { billows, fireJet } from '../../art/scene/fx';
import { keyLight } from '../../art/scene/keyLight';
import { glowAt, glowFast } from '../../art/scene/kit';
import { type FootLight, drawLegColumn, drawLitFoot, legTop, litFoot, shapedLeg, terminatorOn } from '../../art/scene/litFoot';
import { RARE_BUDGET, bump, flash, rareLive, spring, squash } from '../../art/scene/rare';
import { pxPerUnit } from '../../art/style/kit';
import { STANCES } from '../../art/style/figure';
import { type Ctx, makeCanvas, mix, rgba } from '../../art/util';
import { type CardLive, registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
const TAU = Math.PI * 2;

// ——— the camera (world units: the pizza's radius is 1; x right, y down, z away from us; the eye at the origin) ———

/** The vanishing point's x, the horizon's y and the focal length (card units). */
const CX = 280;
const HY = -40;
const FL = 582;
/** The eye's height over the floor. */
const HC = 1.117;
/** The pizza's centre on the landing. */
const XC = -0.02;
const Z0 = 3.065;
/** The landing's far end, where the courtyard's low wall stands (we look out of the oven's mouth, so the landing runs
 *  away from us into the night). */
const ZFAR = 5.6;
/** The peel's blade (its thickness), the crust's thickness and its rim's rise. */
const PT = 0.055;
const TH = 0.009;
const RIM = 0.022;
/** The peel's blade in the pizza's own frame (px, pz from its centre): a rounded rectangle; the pizza hangs over its
 *  front edge, and there the slice snapped. */
const BLADE = { x0: -1.06, x1: 1.04, z0: -0.3, z1: 1.42, r: 0.22 };
/** The handle: lying on the slab from the blade's far edge away from us, towards the baker outside. */
const HANDLE = { x0: 0.12, z0: 1.3, x1: 0.3, z1: 2.45, r: 0.042 };
/** The snapped slice: the crack along the blade's edge (pz) under the toes and down its two sides (px) to the rim; it
 *  has dropped off the slab's edge, a rigid plate leaning down to the floor (`sliceDrop`), moved a little off the rest and
 *  turned. */
const HINGE = -0.3;
const RIGHT = 0.6;
const LEFT = 0.0;
/** The stone hearth slab the peel lies on, its front edge just under the blade's (the floor in front of it lower): the
 *  pizza hangs out over the edge, and the snapped slice leans down off it to the floor, a flat plate at a tilt. */
const SLAB = 0.12;

/** How far the slice has dropped at sz (its own frame): a rigid plate pivoting at the crack, its tip on the floor. */
const sliceDrop = (sz: number): number => (PT + SLAB - 0.004) * Math.min(1, Math.max(0, HINGE - sz) / 0.5) + 0.003;
const GAP = 0.03;
const SHIFT: [number, number] = [0.025, -0.075];
const YAW = 0.09;
const PIVOT: [number, number] = [(LEFT + RIGHT) / 2, HINGE];

/** The slab's front edge (world z). */
const ZE = Z0 + HINGE + 0.004;

/** Screen point of a world point. */
const proj = (x: number, y: number, z: number): [number, number] => [CX + (FL * x) / z, HY + (FL * y) / z];

/** The landing's far end on screen (the courtyard wall's foot). */
const FAR_Y = HY + (FL * HC) / ZFAR;
/** The oven's mouth round the picture (we are inside it, looking out): the opening's ellipse on screen; outside it, in
 *  the top corners, the arch's firebrick underside. */
const MOUTH = { cx: 280, cy: 214, rx: 300, ry: 248 };
/** The fire behind us on the oven floor, low on the left, and the hot dome's glow over the mouth (world). */
const FIRE_W: [number, number, number] = [-0.7, HC - 0.4, -0.2];
const MOUTH_W: [number, number, number] = [0.15, HC - 1.05, 1.5];

/** Barefoot Bob: his sole on the pizza just behind the crack, his toes over the snapped slice. */
const BOB_AT = proj(XC + 0.3, HC - SLAB - PT - TH, Z0 + HINGE + 0.02);
const BOB = { id: 'bob', x: BOB_AT[0], y: BOB_AT[1], w: 112 };
/** The leg run on up out of the frame (card units, over the foot's own). */
const LEG = 230;
/** Where the snap is brightest on screen (the crack under his toes). */
const SNAP = proj(XC + 0.3, HC - SLAB - PT, Z0 + HINGE - 0.02);

/** The one light: the oven's fire behind us, low on the left (its glow coming in at the picture's lower left); the
 *  courtyard a deep night blue, the shade a cool blue. */
const L = keyLight({ x: 190, y: 340, col: '#ff963a', reach: 300, dark: '#070a1c', fill: '#2c3462', hot: '#fff0c8', rimCol: '#ffd08a' });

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
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const a = hash(i, j);
  const b = hash(i + 1, j);
  const c = hash(i, j + 1);
  const d = hash(i + 1, j + 1);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}
const fbm = (x: number, y: number): number => vnoise(x, y) * 0.5 + vnoise(x * 2.03 + 5, y * 2.03 + 1) * 0.3 + vnoise(x * 4.1 + 3, y * 4.1 + 7) * 0.2;
const sat = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);
const smooth = (a: number, b: number, x: number): number => {
  const t = sat((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const hex = (h: string): [number, number, number] => {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
type RGB = [number, number, number];
const lerp3 = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

// ——— the height field: the floor (0), the hearth slab (`SLAB`), the peel's blade and handle, the pizza, its slice ———

const enum Id {
  Ledge,
  Blade,
  Handle,
  Pizza,
  Slice,
}

/** The crack's two runs (negative inside the slice): along the blade's edge, and up its side. */
const crackA = (px: number, pz: number): number => pz - (HINGE + 0.016 * Math.sin(px * 37 + 1) + 0.009 * Math.sin(px * 93 + 2) + 0.006 * Math.sin(px * 171));
const crackB = (px: number, pz: number): number => px - (RIGHT + 0.02 * Math.sin(pz * 41 + 3) + 0.008 * Math.sin(pz * 117));
const crackC = (px: number, pz: number): number => LEFT + 0.018 * Math.sin(pz * 47 + 1) + 0.008 * Math.sin(pz * 129 + 2) - px;
/** Inside the slice (grown by `g`: the gap round it). */
const inSlice = (px: number, pz: number, g: number): boolean => crackA(px, pz) < g && crackB(px, pz) < g && crackC(px, pz) < g;

/** The crust's edge radius at an angle (a little out of round, hand-stretched). */
const edgeR = (ang: number): number => 1 + 0.012 * Math.sin(ang * 3 + 0.4) + 0.007 * Math.sin(ang * 7 + 2) + 0.004 * Math.sin(ang * 17 + 1);

/** The pizza's top over the slab at its own (px, pz) (−1 off it); `full` adds the blisters, toppings and cuts. */
function pizzaTop(px: number, pz: number, full: boolean): number {
  const r = Math.hypot(px, pz);
  if (r > 1.03) return -1;
  const ang = Math.atan2(pz, px);
  const re = edgeR(ang);
  if (r > re) return -1;
  // the rim: a low puffed ring, blistered
  let rim = RIM * Math.exp(-(((r - re + 0.05) / 0.034) ** 2));
  let top = TH;
  if (full) {
    const bl = vnoise(ang * 38, r * 22) * 0.6 + vnoise(ang * 90, r * 50) * 0.4;
    rim *= 0.75 + bl * 0.6;
    // inside the rim: cheese pools standing a little proud, basil, the cutter's grooves
    if (r < re - 0.09) {
      const ch = fbm(px * 3.4 + 7, pz * 3.4 + 2);
      top += smooth(0.52, 0.6, ch) * 0.005 + (vnoise(px * 30, pz * 30) - 0.5) * 0.0012;
      const cut = Math.abs(((ang + 0.2) / (TAU / 8)) % 1);
      const cd = Math.min(cut, 1 - cut) * r * (TAU / 8);
      if (cd < 0.008 && r > 0.04) top -= 0.004 * (1 - cd / 0.008);
    }
  }
  // the top edge rounded over into the crisp side
  const e = smooth(0, 0.018, re - r);
  return PT + (top + rim) * (0.35 + 0.65 * e);
}

/** The blade's signed distance (its rounded rectangle) in the pizza's frame. */
function bladeSdf(px: number, pz: number): number {
  const cx = (BLADE.x0 + BLADE.x1) / 2;
  const cz = (BLADE.z0 + BLADE.z1) / 2;
  const hx = (BLADE.x1 - BLADE.x0) / 2 - BLADE.r;
  const hz = (BLADE.z1 - BLADE.z0) / 2 - BLADE.r;
  const qx = Math.abs(px - cx) - hx;
  const qz = Math.abs(pz - cz) - hz;
  return Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0) - BLADE.r;
}

/** The handle's distance from its axis (in the landing's plane) and how far along it. */
function handleD(px: number, pz: number): number {
  const ax = HANDLE.x1 - HANDLE.x0;
  const az = HANDLE.z1 - HANDLE.z0;
  const l2 = ax * ax + az * az;
  const t = Math.max(0, Math.min(1.4, ((px - HANDLE.x0) * ax + (pz - HANDLE.z0) * az) / l2));
  return Math.hypot(px - HANDLE.x0 - ax * t, pz - HANDLE.z0 - az * t);
}

/** A point of the stone's plane (the pizza's frame) in the snapped slice's own frame: moved back and turned back. */
function sliceLocal(px: number, pz: number): [number, number] {
  const x = px - SHIFT[0] - PIVOT[0];
  const z = pz - SHIFT[1] - PIVOT[1];
  const c = Math.cos(-YAW);
  const s = Math.sin(-YAW);
  return [PIVOT[0] + x * c - z * s, PIVOT[1] + x * s + z * c];
}

interface Hit {
  a: number;
  id: Id;
  /** The underside of what is there (the pizza's sits on the blade; the slice's bends down with it). */
  bot: number;
  /** The blade's top there (0 off it). */
  blade: number;
}
const hitTmp: Hit = { a: 0, id: Id.Ledge, bot: 0, blade: 0 };
/** The height over the floor at world (x, z), and what is there. */
function heightAt(x: number, z: number, full: boolean, out: Hit = hitTmp): Hit {
  const px = x - XC;
  const pz = z - Z0;
  // the slab's top behind its front edge (a small arris), the floor in front of it
  const base = SLAB * smooth(ZE - 0.012, ZE, z);
  out.a = base;
  out.id = Id.Ledge;
  out.bot = 0;
  out.blade = 0;
  if (px < -1.6 || px > 1.2 || pz < -2.2 || pz > 4.2) return out;
  const bd = bladeSdf(px, pz);
  if (bd < 0) {
    out.a = SLAB + PT * (0.55 + 0.45 * smooth(0, 0.016, -bd));
    out.id = Id.Blade;
    out.blade = out.a;
  }
  const hd = handleD(px, pz);
  if (hd < HANDLE.r) {
    const a = SLAB + HANDLE.r + Math.sqrt(HANDLE.r * HANDLE.r - hd * hd);
    if (a > out.a) {
      out.a = a;
      out.id = Id.Handle;
    }
  }
  // the rest of the pizza, the snapped slice cut out of it with a gap
  if (!inSlice(px, pz, GAP)) {
    const t = pizzaTop(px, pz, full);
    if (t > 0 && t + SLAB > out.a) {
      out.a = t + SLAB;
      out.id = Id.Pizza;
      out.bot = PT + SLAB;
    }
  }
  // the slice: moved off and bent down from the crack onto the stone
  const [sx, sz] = sliceLocal(px, pz);
  if (inSlice(sx, sz, 0)) {
    const t = pizzaTop(sx, sz, full);
    if (t > 0) {
      // bent down over the blade's edge: steeply at the crack, then lying on the stone
      const drop = sliceDrop(sz);
      const a = t + SLAB - drop;
      if (a > out.a) {
        out.a = a;
        out.id = Id.Slice;
        out.bot = PT + SLAB - drop;
      }
    }
  }
  return out;
}

// ——— materials ———

const CRUST: [RGB, RGB] = [hex('#eebc6c'), hex('#b06a2c')];
const CHAR = hex('#24130a');
const SAUCE: [RGB, RGB] = [hex('#b02c12'), hex('#d8481e')];
const CHEESE: [RGB, RGB] = [hex('#f6e8c2'), hex('#cf9244')];
const BASIL = hex('#2e6a22');
const CRUMB = hex('#f4d48c');
const BEECH: [RGB, RGB] = [hex('#d2a26a'), hex('#9a6a3a')];
const FLOUR = hex('#efe6d4');
const STONE: [RGB, RGB] = [hex('#bcac92'), hex('#8a7a66')];

/** Basil leaves on the pizza (its frame): centre, length, turn. */
const LEAVES: [number, number, number, number][] = [
  [-0.32, 0.22, 0.16, 0.6],
  [0.18, 0.42, 0.14, -0.9],
  [-0.1, -0.28, 0.15, 2.1],
  [0.46, 0.02, 0.13, 1.2],
  [-0.58, -0.16, 0.12, -0.3],
];

interface Mat {
  c: RGB;
  /** Specular strength and sharpness; light it gives off (the crack's hot crumb). */
  ks: number;
  p: number;
  emit: number;
}

/** The pizza's surface colour at its own (px, pz): top or side (`wall`), near the crack or not. */
function pizzaMat(px: number, pz: number, wall: boolean, slice: boolean, m: Mat): void {
  const r = Math.hypot(px, pz);
  const ang = Math.atan2(pz, px);
  const re = edgeR(ang);
  const crackD = Math.min(Math.abs(crackA(px, pz)), Math.abs(crackB(px, pz)), Math.abs(crackC(px, pz)));
  m.emit = 0;
  if (wall) {
    if (crackD < 0.05 && r < re - 0.012) {
      // the snapped edge: the crisp crumb inside, honeycombed, hot
      const hole = vnoise(px * 90 + pz * 40, ang * 3 + r * 70);
      m.c = lerp3(CRUMB, hex('#b07a3a'), smooth(0.55, 0.8, hole));
      m.ks = 0.1;
      m.p = 10;
      m.emit = 0.55 * (1 - smooth(0.6, 0.85, hole) * 0.6);
      return;
    }
    // the crust's thin crisp side: browned, char-flecked, a dusting of semolina
    const t = fbm(ang * 30, r * 4);
    m.c = lerp3(CRUST[0], CRUST[1], sat(0.3 + t * 0.7));
    if (vnoise(ang * 120, 3) > 0.8) m.c = lerp3(m.c, CHAR, 0.7);
    m.ks = 0.15;
    m.p = 14;
    return;
  }
  // the rim
  const rimT = smooth(re - 0.12, re - 0.08, r);
  // inside: sauce, cheese pools browned in spots, basil
  const s = fbm(px * 6 + 11, pz * 6 + 4);
  let c = lerp3(SAUCE[0], SAUCE[1], s);
  // caramelised flecks in the sauce
  if (vnoise(px * 50, pz * 50) > 0.83) c = lerp3(c, hex('#5a160a'), 0.6);
  let ks = 0.75;
  let p = 40;
  const ch = fbm(px * 3.4 + 7, pz * 3.4 + 2);
  const pool = smooth(0.52, 0.6, ch);
  if (pool > 0) {
    const brown = smooth(0.6, 0.75, fbm(px * 9 + 2, pz * 9 + 8));
    let cc = lerp3(CHEESE[0], CHEESE[1], brown * 0.8);
    if (fbm(px * 14, pz * 14) > 0.74) cc = lerp3(cc, hex('#7a4418'), 0.6);
    c = lerp3(c, cc, pool);
    ks = 0.75 + pool * 0.3;
    p = 30;
  }
  for (const [lx, lz, len, rot] of LEAVES) {
    const dx = px - lx;
    const dz = pz - lz;
    const u = dx * Math.cos(rot) + dz * Math.sin(rot);
    const v = -dx * Math.sin(rot) + dz * Math.cos(rot);
    const e = (u / len) ** 2 + (v / (len * 0.42)) ** 2;
    if (e < 1) {
      // a wilted leaf, its vein lighter, its edge crisped dark
      let lc = lerp3(BASIL, hex('#14380e'), smooth(0.6, 1, e));
      if (Math.abs(v) < 0.006 && Math.abs(u) < len * 0.85) lc = lerp3(lc, hex('#7ab050'), 0.6);
      c = lc;
      ks = 1.1;
      p = 60;
    }
  }
  // the crust: golden, browned to the edge, leopard-spotted char, flour
  const t = fbm(ang * 9, r * 14);
  let cr = lerp3(CRUST[0], CRUST[1], sat(0.15 + t * 0.7 + smooth(re - 0.04, re, r) * 0.3));
  const spot = vnoise(ang * 46 + 3, r * 40);
  if (spot > 0.78) cr = lerp3(cr, CHAR, smooth(0.78, 0.88, spot) * 0.85);
  if (vnoise(ang * 160, r * 120) > 0.82) cr = lerp3(cr, FLOUR, 0.45);
  m.c = lerp3(c, cr, rimT);
  m.ks = ks * (1 - rimT) + 0.25 * rimT;
  m.p = p * (1 - rimT) + 16 * rimT;
  // hairline cracks spidering out from the snap, their lips catching the heat
  if (!slice && crackD < 0.16) {
    const hl = Math.abs(fbm(px * 22 + 5, pz * 22 + 9) - 0.5);
    if (hl < 0.014) {
      const k = (1 - hl / 0.014) * (1 - crackD / 0.16);
      m.c = lerp3(m.c, hex('#2a1408'), k * 0.8);
      m.emit = k * 0.25;
    }
  }
}

function bladeMat(px: number, pz: number, m: Mat): void {
  // beech: its grain running along the blade, a scorched back edge (it goes into the oven), flour
  const g = vnoise(px * 26 + fbm(px * 2, pz * 2) * 3, pz * 1.5) * 0.6 + vnoise(px * 70, pz * 3) * 0.4;
  let c = lerp3(BEECH[0], BEECH[1], sat(g * 0.8));
  const burn = smooth(0.9, 1.4, pz) + smooth(-0.5, -0.6, pz) * 0.35;
  c = lerp3(c, hex('#2a160c'), burn * (0.6 + vnoise(px * 12, pz * 12) * 0.4));
  const fl = smooth(0.55, 0.75, fbm(px * 4 + 3, pz * 4 + 1));
  c = lerp3(c, FLOUR, fl * 0.55);
  m.c = c;
  m.ks = 0.2;
  m.p = 18;
  m.emit = 0;
}

function handleMat(px: number, pz: number, m: Mat): void {
  const g = vnoise(px * 8, pz * 40);
  m.c = lerp3(hex('#c08a50'), hex('#7a4c26'), g * 0.7);
  m.ks = 0.5;
  m.p = 40;
  m.emit = 0;
}

function ledgeMat(x: number, z: number, m: Mat): void {
  // travertine: its bedding veins running across, pits, a dusting of flour round the peel, ash by the mouth
  const v = fbm(x * 1.2, z * 9);
  let c = lerp3(STONE[0], STONE[1], sat(v * 0.9));
  if (vnoise(x * 30, z * 30) > 0.86) c = lerp3(c, hex('#4a3e30'), 0.4);
  const vein = Math.abs(fbm(x * 0.8 + 4, z * 6) - 0.5);
  if (vein < 0.02) c = lerp3(c, hex('#d8ccb4'), (1 - vein / 0.02) * 0.5);
  const fl = smooth(0.5, 0.72, fbm(x * 3 + 9, z * 3 + 2)) * smooth(2.4, 1.2, Math.hypot(x - XC, (z - Z0) * 1.4));
  c = lerp3(c, FLOUR, fl * 0.6);
  // ash and soot by the oven's mouth, near us
  c = lerp3(c, hex('#3a3434'), smooth(2.5, 1.95, z) * 0.6);
  // laid in big slabs: their joints, dark, with a worn lip catching the light on the far side
  const sx = x / 0.95 + (Math.floor(z / 0.7) % 2) * 0.5;
  const sz = z / 0.7;
  const jx = Math.abs(sx - Math.round(sx)) * 0.95;
  const jz = Math.abs(sz - Math.round(sz)) * 0.7;
  const jd = Math.min(jx, jz);
  if (jd < 0.012) c = lerp3(c, hex('#1e1410'), 0.75 * (1 - jd / 0.012));
  else if (jd < 0.024) c = lerp3(c, hex('#e8dcc4'), 0.25 * (1 - (jd - 0.012) / 0.012));
  m.c = c;
  m.ks = 0.15;
  m.p = 20;
  // embers and ash raked out of the mouth onto the stone, the nearest still glowing
  m.emit = 0;
  const raked = smooth(2.6, 2.0, z);
  if (raked > 0) {
    const sp = vnoise(x * 26, z * 26);
    if (sp > 0.8) m.c = lerp3(m.c, hex('#2a2422'), raked * 0.5);
    if (sp > 0.9) m.emit = raked * smooth(0.86, 0.95, sp) * 0.9;
  }
}

// ——— the march ———

/** A soft shoulder on a channel (0…255 in, any brightness): linear in the darks, rolling off to white. */
const tone = (v: number): number => (v < 150 ? v : 255 - 105 * Math.exp(-(v - 150) / 105));

const norm3 = (v: [number, number, number]): [number, number, number] => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
const FILL_DIR = norm3([0.35, -0.85, 0.5]);
const FIRE_COL: RGB = [1, 0.62, 0.28];
const MOUTH_COL: RGB = [1, 0.7, 0.4];
const FILL_COL: RGB = [0.36, 0.42, 0.7];

/** How much of a light at `to` reaches world point p (its top at height `a`): a short march towards it over the height
 *  field. */
function lightVis(x: number, a: number, z: number, to: [number, number, number]): number {
  const ly = HC - to[1];
  const dx = to[0] - x;
  const dy = ly - a;
  const dz = to[2] - z;
  const l = Math.hypot(dx, dy, dz);
  let vis = 1;
  for (let i = 1; i <= 7; i++) {
    const s = i * 0.022;
    const qa = a + (dy / l) * s + 0.0015;
    const h = heightAt(x + (dx / l) * s, z + (dz / l) * s, false).a;
    if (h > qa) vis -= 0.2 * (1 - i / 9);
  }
  return Math.max(0, vis);
}

/**
 * The landing, the peel and the pizza, ray-marched pixel by pixel through the camera: the front-most surface of the
 * height field along each ray, its normal by differences, lit by the fire and the mouth (with shadows marched towards
 * them) and the night's cool fill, a specular towards us, the crack's crumb glowing.
 */
function hearth(ctx: Ctx): void {
  const k = Math.min(2, pxPerUnit(ctx));
  const y0 = Math.floor(FAR_Y);
  const w = Math.ceil(W * k);
  const h = Math.ceil((H - y0) * k);
  const [cv, cg] = makeCanvas(w, h);
  const img = cg.createImageData(w, h);
  const d = img.data;
  // what each texel shows (its surface and whether a wall), to find the edges worth sampling again
  const code = new Uint8Array(w * h);
  const rgb: RGB = [0, 0, 0];
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const c = shadeAt((i + 0.5) / k, y0 + (j + 0.5) / k, rgb);
      code[j * w + i] = c;
      const q = (j * w + i) * 4;
      d[q] = rgb[0];
      d[q + 1] = rgb[1];
      d[q + 2] = rgb[2];
      d[q + 3] = 255;
    }
  }
  // the edges (the crust's rim, the crack, the slice, the peel's edge) sampled again 3 × 3, so they are clean
  for (let j = 1; j < h - 1; j++) {
    for (let i = 1; i < w - 1; i++) {
      const c = code[j * w + i];
      if (c === code[j * w + i - 1] && c === code[j * w + i + 1] && c === code[(j - 1) * w + i] && c === code[(j + 1) * w + i]) continue;
      let r = 0;
      let g = 0;
      let b = 0;
      for (let sj = 0; sj < 3; sj++) {
        for (let si = 0; si < 3; si++) {
          shadeAt((i + (si + 0.5) / 3) / k, y0 + (j + (sj + 0.5) / 3) / k, rgb);
          r += rgb[0];
          g += rgb[1];
          b += rgb[2];
        }
      }
      const q = (j * w + i) * 4;
      d[q] = r / 9;
      d[q + 1] = g / 9;
      d[q + 2] = b / 9;
    }
  }
  cg.putImageData(img, 0, 0);
  ctx.drawImage(cv, 0, y0, W, H - y0);
  cv.width = cv.height = 0;
}

const hit: Hit = { a: 0, id: Id.Ledge, bot: 0, blade: 0 };
const tmp: Hit = { a: 0, id: Id.Ledge, bot: 0, blade: 0 };
const mat: Mat = { c: [0, 0, 0], ks: 0, p: 1, emit: 0 };
/** The band of heights a ray is marched down through (from over the pizza to the floor), in this many levels. */
const AMAX = 0.3;
const LEVELS = 80;

/** One ray through screen (x, y): its colour into `out` (0…255), and a code for what it met (its surface, a wall). */
function shadeAt(x: number, y: number, out: RGB): number {
  const dy = (y - HY) / FL;
  const dx = (x - CX) / FL;
  // march down through the band of heights: from AMAX to the floor
  let prevA = AMAX;
  let hitA = 0;
  let found = false;
  for (let s = 1; s <= LEVELS && !found; s++) {
    const a = AMAX * (1 - s / LEVELS);
    const t = (HC - a) / dy;
    // (the plain surface, with room for the blisters and toppings it leaves out)
    const hh = heightAt(t * dx, t, false, tmp).a;
    if (hh + 0.012 >= a) {
      // walk the full surface across this step, then refine between the two levels that straddle it
      let up = prevA;
      for (let ss = 1; ss <= 4; ss++) {
        const lv = prevA - ((prevA - a) * ss) / 4;
        const tl = (HC - lv) / dy;
        if (heightAt(tl * dx, tl, true, tmp).a >= lv) {
          let lo = lv;
          let hi = up;
          for (let b = 0; b < 6; b++) {
            const mid = (lo + hi) / 2;
            const tm = (HC - mid) / dy;
            if (heightAt(tm * dx, tm, true, tmp).a >= mid) lo = mid;
            else hi = mid;
          }
          hitA = lo;
          found = true;
          break;
        }
        up = lv;
      }
    }
    prevA = a;
  }
  let t = (HC - hitA) / dy;
  let X = t * dx;
  let Z = t;
  heightAt(X, Z, true, hit);
  const wall = hit.a - hitA > 0.003;
  // under the slice where it is levered up (or the pizza where it hangs over the blade): through to the stone below,
  // in the slice's shadow, lit only by the crack's glow
  let under = 0;
  if (wall && (hit.id === Id.Pizza || hit.id === Id.Slice) && hitA < hit.bot - 0.003 && hit.blade >= hitA - 0.002) {
    // the blade's own front edge under the pizza
    hit.id = Id.Blade;
  } else if (wall && (hit.id === Id.Pizza || hit.id === Id.Slice) && hitA < hit.bot - 0.003) {
    under = 1;
    t = HC / dy;
    hitA = 0;
    if (t > ZE) {
      // past the slab's edge: its top, or (where the ray meets its height still in front of the edge) its front face
      t = (HC - SLAB) / dy;
      hitA = SLAB;
      if (t < ZE) {
        t = ZE - 0.001;
        hitA = HC - dy * t;
      }
    }
    X = t * dx;
    Z = t;
    heightAt(X, Z, true, hit);
    if (hit.id === Id.Pizza || hit.id === Id.Slice) {
      hit.id = Id.Ledge;
      hit.a = hitA;
    }
  }
  const px = X - XC;
  const pz = Z - Z0;
  // the normal: by differences of the surface; a wall where the ray met a step below the top
  const e = 0.0035;
  const gx = (heightAt(X + e, Z, true, tmp).a - heightAt(X - e, Z, true, tmp).a) / (2 * e);
  const gz = (heightAt(X, Z + e, true, tmp).a - heightAt(X, Z - e, true, tmp).a) / (2 * e);
  const isWall = wall && !under;
  let n: [number, number, number];
  if (isWall) {
    const gl = Math.hypot(gx, gz) || 1;
    n = [-gx / gl, -0.15, -gz / gl];
    if (n[2] > 0) n = [n[0], -0.15, -Math.abs(n[2]) - 0.2];
    n = norm3(n);
  } else if (under) n = [0, -1, 0];
  else n = norm3([-gx, -1, -gz]);
  const m = mat;
  if (hit.id === Id.Pizza || hit.id === Id.Slice) {
    const sp = hit.id === Id.Slice;
    const [qx, qz] = sp ? sliceLocal(px, pz) : [px, pz];
    pizzaMat(qx, qz, isWall, sp, m);
  } else if (hit.id === Id.Blade) bladeMat(px, pz, m);
  else if (hit.id === Id.Handle) handleMat(px, pz, m);
  else ledgeMat(X, Z, m);
  if (hit.id === Id.Ledge && !under && Z < ZE + 0.002 && Z > ZE - 0.03 && hitA > 0.004) {
    // (the slab's front face: a wall facing us, whatever the march's steps made of its arris)
    n = norm3([0, -0.12, -1]);
    // the slab's front face: rough-dressed stone, its tooling running across, a worn arris lit along its top
    const f = fbm(X * 3, hitA * 30) * 0.7 + vnoise(X * 60, hitA * 20) * 0.3;
    m.c = lerp3(hex('#7a6a58'), hex('#3e3228'), sat(f));
    if (hitA > SLAB - 0.014) m.c = lerp3(m.c, hex('#f0e0c0'), 0.85);
    m.emit = 0;
  }
  // light: the fire and the mouth (shadowed), the night's fill, a little ambient
  const P: [number, number, number] = [X, HC - hitA, Z];
  let lr = 0.1;
  let lg = 0.08;
  let lb = 0.1;
  let sr = 0;
  let sg = 0;
  let sb = 0;
  const vdir = norm3([-P[0], -P[1], -P[2]]);
  for (const [pos, col, I, rad] of [
    [FIRE_W, FIRE_COL, 5.4, 2.3],
    [MOUTH_W, MOUTH_COL, 1.6, 2.2],
  ] as const) {
    const lv: [number, number, number] = [pos[0] - P[0], pos[1] - P[1], pos[2] - P[2]];
    const dist = Math.hypot(...lv);
    const l = norm3(lv);
    const nl = n[0] * l[0] + n[1] * l[1] + n[2] * l[2];
    const fall = I / (1 + (dist / rad) ** 2);
    // (the bent slice is turned from the fire and half in the break's shadow, but the oven's glow still wraps onto it)
    const vis = under ? 0.7 : isWall ? 1 : hit.id === Id.Slice ? 0.45 + 0.55 * lightVis(X, hitA, Z, pos) : lightVis(X, hitA, Z, pos);
    // a soft wrap, so the faces turned a little away still catch the glow
    const diff = (Math.max(0, nl) * 0.8 + 0.2 * sat((nl + 0.4) / 1.4)) * fall * vis;
    lr += diff * col[0];
    lg += diff * col[1];
    lb += diff * col[2];
    const hv = norm3([l[0] + vdir[0], l[1] + vdir[1], l[2] + vdir[2]]);
    const ndh = Math.max(0, n[0] * hv[0] + n[1] * hv[1] + n[2] * hv[2]);
    const spec = ndh ** m.p * m.ks * fall * vis * 1.6;
    sr += spec * col[0];
    sg += spec * col[1];
    sb += spec * col[2];
  }
  const ndf = Math.max(0, n[0] * FILL_DIR[0] + n[1] * FILL_DIR[1] + n[2] * FILL_DIR[2]) * (under ? 0.5 : 1);
  lr += ndf * 0.55 * FILL_COL[0];
  lg += ndf * 0.55 * FILL_COL[1];
  lb += ndf * 0.55 * FILL_COL[2];
  // the crevices: where the surface round it stands higher (the rim over the sauce, the pizza over the peel)
  let ao = 0;
  if (!isWall && !under) {
    for (const [ox, oz] of [[0.03, 0], [-0.03, 0], [0, 0.03], [0, -0.03]] as const) ao += Math.max(0, heightAt(X + ox, Z + oz, false, tmp).a - hitA);
    ao = Math.min(0.55, ao * 9);
  }
  if (isWall && (hit.id === Id.Pizza || hit.id === Id.Slice)) {
    // the crust's thin side, facing us and the fire: a little of the lit stone's bounce
    lr += 0.1;
    lg += 0.06;
    lb += 0.03;
  }
  let ak = 1 - ao;
  // the landing falling away into the night past the fire's reach
  if (hit.id === Id.Ledge) ak *= (1 - 0.6 * smooth(3.6, 5.6, Z)) * (1 - 0.6 * smooth(1.05, 2.1, Math.abs(px - 0.1)));
  if (hit.id === Id.Blade || hit.id === Id.Ledge) {
    // the gap the slice broke away from: a dark slot between the two, in their shadow
    if (px > LEFT - 0.08 && px < RIGHT + 0.08 && pz < HINGE + 0.08) {
      const cd = Math.min(Math.abs(crackA(px, pz)), px > (LEFT + RIGHT) / 2 ? Math.abs(crackB(px, pz)) : Math.abs(crackC(px, pz)));
      ak *= 0.18 + 0.82 * smooth(GAP * 0.4, GAP + 0.06, cd);
    }
  }
  let r = m.c[0] * lr * ak + sr * 255;
  let g = m.c[1] * lg * ak + sg * 235;
  let b = m.c[2] * lb * ak + sb * 200;
  if (m.emit > 0) {
    r += 255 * m.emit;
    g += 190 * m.emit;
    b += 110 * m.emit;
  }
  if (hit.id === Id.Slice && !isWall) {
    // the hot break's light on the slice bent away from it, strongest at the crack
    const gl = Math.exp(-Math.max(0, HINGE - pz) * 5);
    r += m.c[0] * 0.55 * gl + 30 * gl;
    g += m.c[1] * 0.35 * gl + 14 * gl;
    b += m.c[2] * 0.15 * gl;
  }
  if (under) {
    // the crack's warm light spilling under the lifted slice
    const gl = Math.max(0, 1 - Math.hypot(px - 0.3, (pz - HINGE) * 2) / 0.5) ** 2;
    r += 120 * gl;
    g += 60 * gl;
    b += 20 * gl;
  }
  // (a soft shoulder, so the brightest of it keeps its detail)
  out[0] = tone(r);
  out[1] = tone(g);
  out[2] = tone(b);
  return hit.id * 4 + (isWall ? 1 : 0) + under * 2;
}

// ——— out of the mouth: the night courtyard, and the oven's arch round us ———

/** The courtyard at night past the landing's end: a deep blue sky with its first stars and a crescent moon, the dark
 *  shapes of a cypress, an olive and the village's roofs, and the low stone wall at the landing's end, its coping
 *  catching the fire's light from the mouth. */
function night(ctx: Ctx): void {
  const yb = FAR_Y + 2;
  /** The wall's coping, the roofs' and the trees' feet. */
  const wy = yb - 14;
  const g = ctx.createLinearGradient(0, 0, 0, yb);
  g.addColorStop(0, '#0a1030');
  g.addColorStop(0.7, '#1a2450');
  g.addColorStop(1, '#2a3060');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, yb);
  for (let i = 0; i < 34; i++) {
    ctx.fillStyle = rgba('#e8ecff', 0.3 + hash(i, 81) * 0.5);
    ctx.fillRect(hash(i, 82) * W, hash(i, 83) * (wy - 20), 1.1, 1.1);
  }
  // the moon: a thin crescent, its glow
  const [mx, my] = [404, 30];
  glowAt(ctx, mx, my, 46, '#9ab0ff', 0.3);
  ctx.fillStyle = '#eef0ff';
  ctx.beginPath();
  ctx.arc(mx, my, 10, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#121a40';
  ctx.beginPath();
  ctx.arc(mx + 5, my - 3, 9.2, 0, TAU);
  ctx.fill();
  // the village's roofs and the trees, dark against the sky, a cool edge where the moon catches them
  ctx.fillStyle = '#0a0c1e';
  ctx.beginPath();
  ctx.moveTo(0, yb);
  let x = 0;
  let i = 0;
  while (x < W) {
    const w = 30 + hash(i, 84) * 40;
    const y = wy - 10 + hash(i, 85) * 6;
    ctx.lineTo(x, y + 4);
    ctx.lineTo(x + w * 0.5, y - 4 - hash(i, 86) * 4);
    ctx.lineTo(x + w, y + 4);
    x += w;
    i++;
  }
  ctx.lineTo(W, yb);
  ctx.closePath();
  ctx.fill();
  for (const [cx, h, wd] of [
    [176, 52, 10],
    [222, 40, 8],
    [462, 46, 9],
  ] as const) {
    // a cypress
    ctx.fillStyle = '#070918';
    ctx.beginPath();
    ctx.moveTo(cx, wy - h);
    ctx.quadraticCurveTo(cx + wd, wy - h * 0.4, cx + wd * 0.6, wy + 2);
    ctx.lineTo(cx - wd * 0.6, wy + 2);
    ctx.quadraticCurveTo(cx - wd, wy - h * 0.4, cx, wy - h);
    ctx.fill();
    ctx.strokeStyle = rgba('#7a8ad0', 0.4);
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(cx + 0.5, wy - h + 2);
    ctx.quadraticCurveTo(cx + wd * 0.95, wy - h * 0.4, cx + wd * 0.6, wy);
    ctx.stroke();
  }
  // a warm window or two in the village
  for (const [wx, dy] of [
    [96, -7],
    [520, -6],
    [300, -8],
  ] as const) {
    ctx.fillStyle = '#ffb860';
    ctx.fillRect(wx, wy + dy, 3, 3.5);
    glowAt(ctx, wx + 1.5, wy + dy + 2, 7, '#ffa040', 0.3);
  }
  // the low wall at the landing's end: its stone face in the dark, its coping lit by the mouth
  ctx.fillStyle = '#16141e';
  ctx.fillRect(0, wy, W, yb - wy);
  ctx.fillStyle = rgba('#000000', 0.5);
  for (let j = 0; j < 14; j++) ctx.fillRect(j * 42 + (j % 2) * 9, wy + 3, 1, yb - wy - 3);
  const cg = ctx.createLinearGradient(0, wy - 2, 0, wy + 2);
  cg.addColorStop(0, '#8a6a52');
  cg.addColorStop(1, '#3a2c28');
  ctx.fillStyle = cg;
  ctx.fillRect(0, wy - 2, W, 4);
}

/** The arch's underside round the top of the picture: we look out of the oven's mouth, so its firebrick voussoirs
 *  ring the top corners, lit from below by the fire behind us (hot at the opening's edge, sooted towards the corners),
 *  flames rolling out along the edge under the crown. */
function mouth(ctx: Ctx): void {
  const k = Math.min(2, pxPerUnit(ctx));
  const w = Math.ceil(W * k);
  const h = Math.ceil(150 * k);
  const [cv, cg] = makeCanvas(w, h);
  const img = cg.createImageData(w, h);
  const d = img.data;
  const brick: [RGB, RGB] = [hex('#b0603a'), hex('#5e2c1e')];
  for (let j = 0; j < h; j++) {
    const y = (j + 0.5) / k;
    for (let i = 0; i < w; i++) {
      const x = (i + 0.5) / k;
      const ex = (x - MOUTH.cx) / MOUTH.rx;
      const ey = (y - MOUTH.cy) / MOUTH.ry;
      const e = Math.hypot(ex, ey);
      if (e < 1 || y > MOUTH.cy) continue;
      // its depth out from the opening's edge (card units, roughly), and the voussoir it falls in
      const dEdge = (e - 1) * 260;
      const ang = Math.atan2(ey, ex);
      const seg = ang / (Math.PI / 30);
      const jx = Math.abs(seg - Math.round(seg)) * 14;
      const ring = dEdge / 16;
      const jy = Math.abs(ring - Math.round(ring)) * 16;
      const bi = Math.round(seg) * 7 + Math.round(ring);
      let c = lerp3(brick[0], brick[1], sat(fbm(x * 0.1, y * 0.1) * 0.8 + (hash(bi, 3) > 0.8 ? 0.3 : 0)));
      const tint = 0.8 + hash(bi, 5) * 0.35;
      c = [c[0] * tint, c[1] * tint, c[2] * tint];
      if (jx < 1 || jy < 1) c = lerp3(c, hex('#2a1610'), 0.7);
      // soot further from the edge
      c = lerp3(c, hex('#1a0c08'), sat(smooth(10, 90, dEdge) * (0.35 + fbm(x * 0.04, y * 0.05) * 0.4)));
      // the fire's light from below: hot along the opening's edge, strongest low down (nearer the fire)
      const heat = Math.exp(-dEdge / 26) * (0.6 + 0.6 * sat(y / 140)) + 0.15;
      const lit = 0.35 + heat * 1.8;
      const q = (j * w + i) * 4;
      d[q] = Math.min(255, c[0] * lit + 90 * heat);
      d[q + 1] = Math.min(255, c[1] * lit * 0.9 + 34 * heat);
      d[q + 2] = Math.min(255, c[2] * lit * 0.75);
      d[q + 3] = 255;
    }
  }
  cg.putImageData(img, 0, 0);
  // the opening's edge softened a touch (a worn arris)
  ctx.save();
  ctx.filter = 'drop-shadow(0px 2px 2px rgba(10,4,2,0.8))';
  ctx.drawImage(cv, 0, 0, W, 150);
  ctx.restore();
  cv.width = cv.height = 0;
}

/** The still's flames rolling out of the mouth along the arch's edge on each side, licking in towards the crown (live
 *  the fire burns there: crustAmbient). */
function tongues(ctx: Ctx): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const side of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      const h = hash(i + (side > 0 ? 10 : 0), 91);
      const a0 = -Math.PI / 2 + side * (1.25 - i * 0.1 - h * 0.06);
      const spine: [number, number][] = [];
      for (let q = 0; q <= 12; q++) {
        const u = q / 12;
        const a = a0 - side * u * (0.22 + h * 0.18);
        const inset = 1 - (2 + u * 10 + Math.sin(u * 9 + h * 7) * 3) / 260;
        spine.push([MOUTH.cx + Math.cos(a) * MOUTH.rx * inset, MOUTH.cy + Math.sin(a) * MOUTH.ry * inset]);
      }
      tongue(ctx, spine, 4 + h * 4, i + (side > 0 ? 30 : 0), 0.55);
    }
  }
  ctx.restore();
}

/** One tongue of flame along a spine (screen points, root first): its width tapering from `wd` to a point, its edges
 *  licking (a wobble along it), filled from a hot root to a fading orange tip. */
function tongue(ctx: Ctx, spine: [number, number][], wd: number, seed: number, a: number): void {
  const n = spine.length;
  const left: [number, number][] = [];
  const right: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    const [x, y] = spine[i];
    const [x0, y0] = spine[Math.max(0, i - 1)];
    const [x1, y1] = spine[Math.min(n - 1, i + 1)];
    const tx = x1 - x0;
    const ty = y1 - y0;
    const tl = Math.hypot(tx, ty) || 1;
    const u = i / (n - 1);
    const w = wd * Math.sin(Math.min(1, (u + 0.08) * 1.15) * Math.PI) ** 0.7 * (1 - u * 0.3);
    const wob = 1 + 0.35 * Math.sin(u * 17 + seed * 3) + 0.2 * Math.sin(u * 37 + seed);
    left.push([x - (ty / tl) * w * wob, y + (tx / tl) * w * wob]);
    right.push([x + (ty / tl) * w * (2 - wob) * 0.8, y - (tx / tl) * w * (2 - wob) * 0.8]);
  }
  const [rx, ry] = spine[0];
  const [ex, ey] = spine[n - 1];
  const g = ctx.createLinearGradient(rx, ry, ex, ey);
  g.addColorStop(0, rgba('#fff4c8', 0.9 * a));
  g.addColorStop(0.22, rgba('#ffcc58', 0.85 * a));
  g.addColorStop(0.55, rgba('#ff8420', 0.6 * a));
  g.addColorStop(0.85, rgba('#d84a12', 0.3 * a));
  g.addColorStop(1, rgba('#a02a0a', 0));
  ctx.fillStyle = g;
  ctx.beginPath();
  left.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  for (let i = n - 1; i >= 0; i--) ctx.lineTo(right[i][0], right[i][1]);
  ctx.closePath();
  ctx.fill();
}

/** The snap: the crack's glow along the break and big crumbs thrown up from it, lit from behind by the oven. */
function snapFx(ctx: Ctx): void {
  // the crack-line: the gap's floor lit through from the oven and the hot crumb either side, a white-gold core in an
  // orange glow, along both runs of the break
  const pts = crackLine();
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const [wd, col, a] of [[8, '#ff7a20', 0.28], [4, '#ffb050', 0.6], [2, '#fff6d8', 1]] as const) {
    ctx.strokeStyle = rgba(col, a);
    ctx.lineWidth = wd;
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.stroke();
  }
  for (let i = 0; i < pts.length; i += 3) glowFast(ctx, pts[i][0], pts[i][1], 18, '#ffa040', 0.26);
  // the hot flash where his toes came down on the break
  glowFast(ctx, SNAP[0], SNAP[1] + 2, 46, '#ffc060', 0.4);
  ctx.restore();
  // crumbs: big chunks of crisp crust in the air round the toes, each lit on its upper side by the oven
  for (let i = 0; i < 16; i++) {
    const side = i % 2 ? 1 : -1;
    const a = -Math.PI / 2 + side * (0.5 + hash(i, 1) * 1.0);
    const dd = 26 + hash(i, 2) * 70;
    const x = SNAP[0] + Math.cos(a) * dd * 1.3;
    const y = SNAP[1] - 4 + Math.sin(a) * dd * 0.7;
    const s = 3.4 + hash(i, 3) * 6;
    const rot = hash(i, 4) * TAU;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.beginPath();
    const nv = 5 + Math.floor(hash(i, 5) * 3);
    for (let v = 0; v < nv; v++) {
      const aa = (v / nv) * TAU;
      const rr = s * (0.65 + hash(i * 7 + v, 6) * 0.5);
      if (v) ctx.lineTo(Math.cos(aa) * rr, Math.sin(aa) * rr * 0.75);
      else ctx.moveTo(Math.cos(aa) * rr, Math.sin(aa) * rr * 0.75);
    }
    ctx.closePath();
    const g = ctx.createLinearGradient(0, -s, 0, s);
    g.addColorStop(0, '#fff0b8');
    g.addColorStop(0.45, '#c8823a');
    g.addColorStop(1, '#4a2410');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = rgba('#1a0c06', 0.7);
    ctx.lineWidth = 0.7;
    ctx.stroke();
    ctx.restore();
    // its rim towards the oven
    ctx.strokeStyle = rgba('#fff0c0', 0.7);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(x, y, s * 0.7, -2.6, -1.2);
    ctx.stroke();
  }
  // crumbs come to rest on the slice and the landing, each on its shadow
  for (let i = 0; i < 10; i++) {
    const px = LEFT + 0.06 + hash(i, 11) * (RIGHT - LEFT);
    const pz = HINGE - 0.08 - hash(i, 12) * 0.4;
    if (Math.hypot(px, pz) > 0.95) continue;
    const [x, y] = proj(XC + px, HC - SLAB - PT + sliceDrop(sliceLocal(px, pz)[1]), Z0 + pz);
    const s = 1.6 + hash(i, 13) * 2.4;
    ctx.fillStyle = rgba('#140806', 0.6);
    ctx.beginPath();
    ctx.ellipse(x + 1, y + 1.2, s * 1.2, s * 0.5, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = mix('#c8823a', '#ffd890', hash(i, 14));
    ctx.beginPath();
    ctx.ellipse(x, y - s * 0.4, s, s * 0.7, hash(i, 15) * 3, 0, TAU);
    ctx.fill();
  }
}

/** One big chunk of crust thrown clear and landed on the stone in front, near us: a jagged shard of the crisp edge (its
 *  browned top, the pale crumb of its broken face, the rim's char), on a firm shadow, rimmed by the oven behind it. */
function bigCrumb(ctx: Ctx, x: number, y: number, s: number, rot: number): void {
  L.contact(ctx, x + 2, y + s * 0.35, s * 1.25, s * 0.32, 0.95);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  const top = new Path2D();
  top.moveTo(-s, -s * 0.1);
  top.lineTo(-s * 0.55, -s * 0.5);
  top.lineTo(s * 0.1, -s * 0.42);
  top.lineTo(s * 0.4, -s * 0.62);
  top.lineTo(s * 1.05, -s * 0.2);
  top.lineTo(s * 0.7, s * 0.05);
  top.lineTo(-s * 0.2, s * 0.02);
  top.closePath();
  // its broken face towards us, pale crumb with holes
  ctx.beginPath();
  ctx.moveTo(-s, -s * 0.1);
  ctx.lineTo(-s * 0.2, s * 0.02);
  ctx.lineTo(s * 0.7, s * 0.05);
  ctx.lineTo(s * 0.68, s * 0.32);
  ctx.lineTo(-s * 0.18, s * 0.3);
  ctx.lineTo(-s * 0.96, s * 0.14);
  ctx.closePath();
  const fg = ctx.createLinearGradient(0, 0, 0, s * 0.3);
  fg.addColorStop(0, '#e8b868');
  fg.addColorStop(1, '#8a5428');
  ctx.fillStyle = fg;
  ctx.fill();
  ctx.fillStyle = rgba('#5a2e12', 0.8);
  for (let i = 0; i < 6; i++) {
    ctx.beginPath();
    ctx.ellipse(-s * 0.8 + i * s * 0.28, s * (0.12 + hash(i, 71) * 0.1), s * 0.05, s * 0.035, 0, 0, TAU);
    ctx.fill();
  }
  // its top: browned crust, a char spot, the oven's glow along its back edge
  const tg = ctx.createLinearGradient(0, -s * 0.6, 0, 0);
  tg.addColorStop(0, '#ffc870');
  tg.addColorStop(0.5, '#c07a34');
  tg.addColorStop(1, '#8a4c20');
  ctx.fillStyle = tg;
  ctx.fill(top);
  ctx.fillStyle = rgba('#2a1408', 0.75);
  ctx.beginPath();
  ctx.ellipse(s * 0.3, -s * 0.28, s * 0.14, s * 0.07, 0.3, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = rgba('#1a0c06', 0.85);
  ctx.lineWidth = 1;
  ctx.stroke(top);
  ctx.strokeStyle = rgba('#fff0c0', 0.85);
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-s * 0.55, -s * 0.5);
  ctx.lineTo(s * 0.1, -s * 0.42);
  ctx.lineTo(s * 0.4, -s * 0.62);
  ctx.lineTo(s * 1.0, -s * 0.22);
  ctx.stroke();
  ctx.restore();
}

/** The break on screen: up the slice's right-hand side from the rim to under the toes, along the blade's edge, and down
 *  its left-hand side to the rim again. */
function crackLine(): [number, number][] {
  const out: [number, number][] = [];
  const at = (px: number, pz: number) => {
    if (Math.hypot(px, pz) < edgeR(Math.atan2(pz, px)) - 0.012) out.push(proj(XC + px, HC - SLAB - PT - TH * 0.5, Z0 + pz));
  };
  // (along the rest of the pizza's broken edge, its hot crumb, just past the gap)
  for (let pz = -1; pz <= HINGE; pz += 0.012) at(RIGHT + 0.02 * Math.sin(pz * 41 + 3) + 0.008 * Math.sin(pz * 117) + GAP * 1.1, pz);
  for (let px = RIGHT; px >= LEFT; px -= 0.012) at(px, HINGE + 0.016 * Math.sin(px * 37 + 1) + 0.009 * Math.sin(px * 93 + 2) + 0.006 * Math.sin(px * 171) + GAP * 1.1);
  for (let pz = HINGE; pz >= -1; pz -= 0.012) at(LEFT + 0.018 * Math.sin(pz * 47 + 1) + 0.008 * Math.sin(pz * 129 + 2) - GAP * 1.1, pz);
  return out;
}

/** The heat off the fresh pizza: a few wisps of steam, lit from behind. */
function steam(ctx: Ctx): void {
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < 6; i++) {
    const [x, y] = proj(XC - 0.6 + i * 0.22, HC - 0.05, Z0 + 0.2 + hash(i, 31) * 0.4);
    ctx.strokeStyle = rgba('#ffe0b8', 0.1 + hash(i, 32) * 0.08);
    ctx.lineWidth = 3 + hash(i, 33) * 3;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.bezierCurveTo(x - 10, y - 18, x + 12, y - 30, x + 2 - hash(i, 34) * 8, y - 46);
    ctx.stroke();
  }
  ctx.restore();
}

function world(ctx: Ctx): void {
  night(ctx);
  hearth(ctx);
  // the slice's tip resting on the floor: a firm contact where it leans
  const [tx, ty] = proj(XC + 0.3, HC - 0.004, Z0 - 0.94);
  L.contact(ctx, tx, ty + 1, 46, 5, 0.9);
  snapFx(ctx);
  bigCrumb(ctx, 226, 278, 19, -0.15);
  bigCrumb(ctx, 458, 266, 11, 0.4);
  L.surround(ctx, 0.8);
  // the fire's glow coming in past us at the lower left
  L.bloom(ctx, 0.3, 90);
  mouth(ctx);
}

// ——— Bob ———

/** Bob in the oven's light: the fire behind us lights the side of him we see, from low on the left; the night's blue
 *  in his shade on the right; a cool rim from the night sky behind him along his right and top edges, so he stands off
 *  the warm pizza. */
const BOB_LIGHT: FootLight = {
  key: { from: [-0.6, 0.5], lit: '#ffd4a8', shade: '#4a4488' },
  wash: '#ffe6d2',
  bounce: { col: '#ffb070', a: 0.25, h: 0.3 },
  rims: [
    { from: [-0.9, 0.3], col: '#ffc070', a: 1, w: 5 },
    { from: [0.9, -0.4], col: '#b8ccff', a: 1, w: 6.5 },
    { from: [0.2, -1], col: '#8aa0e8', a: 0.7, w: 3 },
  ],
};

/** Bob's sprite box: his foot and the leg up out of the frame. */
const BOB_BOX = { x: BOB.x - 72, y: 0, w: 144, h: BOB.y + 10 };

function bob(ctx: Ctx): void {
  const f = legTop(litFoot(BOB.id, STANCES.stomp.pose, BOB.w, { leg: 100, light: BOB_LIGHT, res: 2 }));
  // the hard terminator down his far side, away from the fire
  terminatorOn(f.canvas, { at: 0.6, depth: 0.62, shade: [0.4, 0.4, 0.82], lift: 0.3 });
  const st = { tilt: 0.04, sx: STANCES.stomp.sx, sy: STANCES.stomp.sy, lift: 0 };
  const col = shapedLeg(f, LEG, {
    key: -1,
    lit: '#ffb060',
    litA: 0.65,
    shade: '#141028',
    shadeA: 0.6,
    rim: { col: '#9aaae8', a: 0.8 },
    dark: { col: '#0c0610', a: 0.45 },
    skin: { col: '#e0a070', a: 0.25 },
    calf: 0.14,
  });
  // his contact on the crust, pressing it: a firm dark core under the toes, the crust's dent round them
  L.contact(ctx, BOB.x + 6, BOB.y + 1, BOB.w * 0.48, 7, 1);
  L.contact(ctx, BOB.x + 2, BOB.y, BOB.w * 0.36, 3.5, 1);
  drawLegColumn(ctx, f, col, st, BOB.x, BOB.y, BOB.w, LEG);
  // his ink line, as the game draws its feet, so his toes stand off the cheese
  ctx.save();
  ctx.filter = 'drop-shadow(0px 0px 0.7px #12060a) drop-shadow(0px 0px 0.7px #12060a)';
  drawLitFoot(ctx, f, st, BOB.x, BOB.y, BOB.w);
  ctx.restore();
  col.width = col.height = 0;
}

export const THINCRUST_CARD: CardSceneSpec = {
  id: 'thincrust',
  frame: 'window',
  motion: 'idle',
  focus: { x: 320, y: 190, r: 120 },
  budget: RARE_BUDGET,
  layers: [
    { id: 'world', draw: (ctx) => world(ctx) },
    // the steam off the pizza and the flames along the arch as the still holds them (live they rise and burn:
    // crustAmbient)
    {
      id: 'stillFire',
      motion: 'sprite',
      stillOnly: true,
      box: { x: 0, y: 0, w: W, h: 220 },
      draw: (ctx) => {
        steam(ctx);
        tongues(ctx);
      },
    },
    { id: 'bob', motion: 'sprite', box: BOB_BOX, draw: (ctx) => bob(ctx) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.2 }),
  shade: L.shade({ w: W, h: H }, 0.5, 0.3),
};

/** When in the beat (0…1) he comes down again. */
const LAND = 0.45;

// ——— the ambient: the oven's fire, its light and its sparks, the pizza's steam ———

/** The fire's billows: the card's own (counted in its budget, let go with its caches), small. */
const C = cardCache('thincrust');
const BILLOWS = { cache: C.map<string, HTMLCanvasElement[]>(), size: 32 };
/** The fire's colours, from the root's heat to the tips (the still's flames'). */
const ARCH_FIRE = ['#ffd468', '#ffa038', '#f06a1c', '#c03a10', '#7a1e0c'];
/** Bob's foot and leg on the card, with room for the stamp's lift and squash: the ambient's sparks and steam keep off
 *  it (he stands in front of them). */
const BOB_CLEAR = { x0: BOB.x - BOB.w / 2 - 10, x1: BOB.x + BOB.w / 2 + 10, y1: BOB.y + 6 };
/** Everything but Bob (even-odd with the card). */
const OFF_BOB = (() => {
  const p = new Path2D();
  p.rect(-20, -20, W + 40, H + 40);
  p.rect(BOB_CLEAR.x0, -20, BOB_CLEAR.x1 - BOB_CLEAR.x0, BOB_CLEAR.y1 + 20);
  return p;
})();

/** A wisp's stroke: faint at its root, fading out at its top, in soft bands that run up it as `ph` grows (a whole
 *  band each 1 of `ph`, so whole numbers a loop come round seamlessly). */
function wispGrad(ctx: Ctx, y0: number, y1: number, col: string, a: number, ph: number, nb = 3): CanvasGradient {
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  for (let j = 0; j <= 16; j++) {
    const o = j / 16;
    const env = sat(o / 0.15) * (1 - o) ** 1.2;
    const band = 0.3 + 0.7 * (0.5 + 0.5 * Math.cos(TAU * (o * nb - ph)));
    g.addColorStop(o, rgba(col, a * env * band));
  }
  return g;
}

/** A point on the arch's edge at angle a (from the mouth's middle), `inset` units in from it into the opening. */
function archAt(a: number, inset: number): [number, number] {
  const k = 1 - inset / 260;
  return [MOUTH.cx + Math.cos(a) * MOUTH.rx * k, MOUTH.cy + Math.sin(a) * MOUTH.ry * k];
}

/** The ambient (all loop, under the beat): the fire rolling out of the mouth along the arch's underside in the top
 *  corners, licking in towards the crown; the fire behind us flickering, its light on everything breathing with it;
 *  sparks blown out of the mouth past us, drifting up and away into the night (never across Bob); and steam rising off
 *  the hot pizza (behind his foot). */
function crustAmbient(k: CardLive) {
  // the flames: rooted along each corner's visible run of the arch, from low on the side up towards the top edge
  const NF = k.calm ? 4 : 7;
  const flames = [-1, 1].flatMap((side) =>
    Array.from({ length: NF }, (_, i) => {
      const u = (i + 0.3 + 0.4 * hash(i + (side > 0 ? 20 : 0), 95)) / NF;
      // (the left corner's edge runs from a -2.78 at the card's side to -2.12 at its top; the right's mirrors it)
      const a = side < 0 ? -2.78 + u * 0.62 : -0.36 - u * 0.62;
      const [x, y] = archAt(a, 2);
      // along the edge towards the crown, turned a little in off it, and up (the heat lifting it)
      let dx = side < 0 ? -Math.sin(a) * MOUTH.rx : Math.sin(a) * MOUTH.rx;
      let dy = side < 0 ? Math.cos(a) * MOUTH.ry : -Math.cos(a) * MOUTH.ry;
      const l = Math.hypot(dx, dy);
      dx = dx / l + (MOUTH.cx - x) * 0.0024;
      dy = dy / l + 0.3;
      const h = hash(i + (side > 0 ? 40 : 0), 96);
      return { x, y, ang: Math.atan2(dy, dx), len: 70 + h * 30 - u * 12, w0: 28 + h * 8, ph: hash(i + (side > 0 ? 60 : 0), 97), seed: 7 + i + (side > 0 ? 10 : 0) };
    }),
  );
  const over = fireOver({ x: 0, y: 0, w: W, h: 160 }, { res: 0.5, glow: 0.2 });
  // sparks: blown out of the mouth from low behind us, drifting up and away, smaller as they go; on the fire's side,
  // left of Bob, and a few on the right
  const NS = k.calm ? 8 : 22;
  const sparks = Array.from({ length: NS }, (_, i) => {
    const right = i % 4 === 3;
    const x0 = right ? BOB_CLEAR.x1 + 20 + hash(i, 101) * 120 : 10 + hash(i, 101) * 190;
    const x1 = right ? Math.max(BOB_CLEAR.x1 + 14, x0 - 30 - hash(i, 102) * 40) : Math.min(BOB_CLEAR.x0 - 14, x0 + 30 + hash(i, 102) * 70);
    return { x0, y0: 300 + hash(i, 103) * 20, x1, y1: 40 + hash(i, 104) * 90, c: 1 + Math.floor(hash(i, 105) * 2), ph: hash(i, 106), sw: 2 + Math.floor(hash(i, 107) * 3), s: 1 + hash(i, 108) * 0.8 };
  });
  // steam off the pizza: wisps rising off its top, as the still's
  const steamAt = Array.from({ length: k.calm ? 3 : 6 }, (_, i) => {
    const [x, y] = proj(XC - 0.6 + i * 0.22, HC - 0.05, Z0 + 0.2 + hash(i, 31) * 0.4);
    return { x, y, w: 5 + hash(i, 33) * 4, a: 0.12 + hash(i, 32) * 0.08, end: 2 - hash(i, 34) * 8, ph: hash(i, 35) };
  });
  return {
    draw(ctx: Ctx, p: number) {
      // the fire behind us flickering: its light on the hearth and on Bob breathing (whole cycles a loop)
      const fl = 0.5 + 0.22 * Math.sin(TAU * 3 * p) + 0.16 * Math.sin(TAU * 7 * p + 1.3) + 0.12 * Math.sin(TAU * 13 * p + 0.4);
      glowFast(ctx, L.x, L.y - 40, 300, '#ff963a', 0.03 + 0.07 * fl);
      // the flames along the arch, rolling in towards the crown
      over(ctx, (g) => {
        for (const f of flames) fireJet(g, f.x, f.y, f.ang, f.len * (0.9 + 0.2 * fl), f.w0, 4, (5 * p + f.ph) % 1, { cols: ARCH_FIRE, n: 16, a: 0.9, stretch: 1.3, rise: 14, seed: f.seed, billows: BILLOWS });
      });
      // steam rising off the pizza (behind Bob's foot), its dashes running up it
      ctx.save();
      ctx.clip(OFF_BOB, 'evenodd');
      ctx.lineCap = 'round';
      for (const q of steamAt) {
        const sw = Math.sin(TAU * (p + q.ph)) * 6;
        ctx.strokeStyle = wispGrad(ctx, q.y, q.y - 46, '#ffe0b8', q.a * 4, 3 * p + q.ph);
        ctx.lineWidth = q.w;
        ctx.beginPath();
        ctx.moveTo(q.x, q.y);
        ctx.bezierCurveTo(q.x - 10 + sw, q.y - 18, q.x + 12 - sw, q.y - 30, q.x + q.end + sw, q.y - 46);
        ctx.stroke();
      }
      ctx.restore();
      // the sparks
      for (const e of sparks) {
        const f = (e.ph + e.c * p) % 1;
        const a = sat(f / 0.08) * sat((1 - f) / 0.35);
        if (a < 0.01) continue;
        // (fast out of the mouth, slowing as they float off; shrinking with the distance)
        const v = 1 - (1 - f) ** 1.6;
        const x = e.x0 + (e.x1 - e.x0) * v + Math.sin(TAU * (e.sw * p + e.ph)) * 5 * v;
        const y = e.y0 + (e.y1 - e.y0) * v;
        const sz = e.s * (1.3 - 0.8 * v);
        glowFast(ctx, x, y, 2 + sz * 2, '#ff7a24', 0.6 * a);
        ctx.fillStyle = rgba(mix('#ff9a40', '#fff4d0', 1 - v), a);
        ctx.beginPath();
        ctx.arc(x, y, sz * 0.5, 0, TAU);
        ctx.fill();
      }
    },
  };
}

registerCardScene(
  THINCRUST_CARD,
  rareLive({
    loop: 5,
    at: 1.6,
    dur: 1.5,
    sprites: { bob: 1 },
    ambient: crustAmbient,
    setup(k) {
      const s = k.sprite('bob');
      s.pivot = [BOB.x, BOB.y];
      const crack = crackLine();
      return {
        *prepare() {
          for (const col of ARCH_FIRE) {
            billows(col, false, BILLOWS);
            yield;
          }
        },
        beat(u) {
          // he lifts and stamps again: up, down hard, the landing's squash and wobble
          s.y = -26 * bump(u / LAND, 0.55);
          squash(s, u < LAND ? -0.35 * bump(u / LAND, 0.5) : spring((u - LAND) / (1 - LAND), 3, 0.05), 0.14);
        },
        draw(ctx, u) {
          const f = flash(Math.max(0, u - LAND + 0.01), 0.5);
          const v = (u - LAND) / (1 - LAND);
          if (v <= 0) return;
          // the crack flares all along the break
          if (f > 0) {
            ctx.save();
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            for (const [wd, col, a] of [[14, '#ff8a28', 0.3], [5, '#fff0c0', 0.8]] as const) {
              ctx.strokeStyle = rgba(col, a * f);
              ctx.lineWidth = wd;
              ctx.beginPath();
              crack.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
              ctx.stroke();
            }
            ctx.restore();
            glowFast(ctx, SNAP[0], SNAP[1] + 6, 110, '#ffa040', 0.4 * f);
          }
          // a burst of crumbs thrown up from under the toes, arcing and falling
          const fade = Math.min(1, (1 - v) * 2);
          for (let i = 0; i < 14; i++) {
            const a = -Math.PI / 2 + (hash(i, 41) - 0.5) * 2.8;
            const sp = 60 + hash(i, 42) * 70;
            const x = SNAP[0] + Math.cos(a) * sp * v * 1.3;
            const y = SNAP[1] + Math.sin(a) * sp * v + 120 * v * v;
            const sz = 2.2 + hash(i, 43) * 3.2;
            ctx.fillStyle = rgba('#5a2a10', fade);
            ctx.beginPath();
            ctx.ellipse(x + 0.6, y + 0.6, sz, sz * 0.72, hash(i, 44) * 3 + v * 6, 0, TAU);
            ctx.fill();
            ctx.fillStyle = rgba('#ffd890', fade);
            ctx.beginPath();
            ctx.ellipse(x, y, sz * 0.8, sz * 0.55, hash(i, 44) * 3 + v * 6, 0, TAU);
            ctx.fill();
          }
        },
      };
    },
  }),
);
