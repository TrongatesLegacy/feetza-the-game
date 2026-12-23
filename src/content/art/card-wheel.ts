// Pizza Wheel's card (Rare: a still and one idle beat; the gate's PW4, the orrery, re-pitched foot-free in the feet
// budget re-gate; painted in Rare batch 23, 2026-12-17). The card gives one more pizza cutter and harder cutters, so: a
// brass orrery in a dark study, its sun a pizza glowing inside a pierced brass globe, and riding its arms instead of
// planets, pizza cutters (a steel wheel on its axle, a red lacquered grip); a new arm, carrying the biggest cutter, has
// just clicked into its notch on the column (the +1: a glint on its collar, tick marks, a short arc of its drop).
// Every few seconds the new arm lifts out and drops into its notch again with a click and a glint, and the front arm
// ticks round with it.
//
// Lit with the kit's lighting pass (keyLight): the one light is the pizza-sun inside the globe, warm gold; its light
// leaks out through the globe's holes and throws the holes' own pattern as spots and little stars over the study's
// walls, shelves and desk, and lights the brass and the steel round it from the middle out. The globe is painted pixel by pixel (a brass shell
// pierced in rows of holes, ribs and an equator band; through each hole the pizza glowing inside, or the shell's lit
// inner wall), and so is the orrery's metal (each rod, post, wheel and grip a shape with its own normal, lit by the sun
// as a point light, brass and steel reflecting the warm room), the velvet stand and the desk.
//
// Far to near: the study and the two arms behind the column (still); the column, the globe and its glow
// (still); the arm in front (a sprite); the new arm (a sprite that drops in). Live: the click's glint (top); all loop
// the cutters spin on their axles, the sun breathes and its spots glint (the ambient: loops never pause).

import { type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { glowAt, glowFast } from '../../art/scene/kit';
import { RARE_BUDGET, type RareAmbient, flash, rareLive, spring } from '../../art/scene/rare';
import { twinkle } from '../../art/scene/treasure';
import { type Ctx, makeCanvas, rgba } from '../../art/util';
import { type CardLive, type CardSprite, registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
const TAU = Math.PI * 2;

/** The sun: the pierced globe's middle and radius (the pizza glows inside it). */
const SUN = { x: 280, y: 98, r: 50 };
/** The column: from the stand's top up to under the globe. */
const COL = { x: 280, top: SUN.y + SUN.r - 4, foot: 250 };
/** The velvet stand (a short drum) and the desk's front edge. */
const STAND = { x: 280, y: 250, rx: 72, ry: 13, h: 15 };
/** The desk's back edge (the wall meets it) and its front edge. */
const DESK = 236;
const DESK_FRONT = 292;

/** The one light: the pizza-sun, warm gold. */
const L = keyLight({ x: SUN.x, y: SUN.y, col: '#ffb040', reach: 230, dark: '#06080c', fill: '#24303a', hot: '#fff4cc', rimCol: '#ffd27a' });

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

function fbm(x: number, y: number, oct = 4): number {
  let s = 0;
  let a = 0.5;
  let f = 1;
  for (let o = 0; o < oct; o++) {
    s += a * vnoise(x * f, y * f);
    f *= 2.03;
    a *= 0.5;
  }
  return s / (1 - 0.5 ** oct);
}

const sat = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);
const smooth = (a: number, b: number, x: number): number => {
  const t = sat((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

type RGB = [number, number, number];
type Box = { x: number; y: number; w: number; h: number };

/** Paint a box pixel by pixel in the context's own resolution: `px(x, y, out)` (card units) fills out[0..3] (rgb
 *  0…255, alpha 0…1); the result is laid over what's painted. */
function pixels(ctx: Ctx, box: Box, px: (x: number, y: number, out: Float32Array) => void): void {
  const m = ctx.getTransform();
  const k = Math.hypot(m.a, m.b) || 1;
  const I0 = Math.floor(m.e + box.x * k);
  const J0 = Math.floor(m.f + box.y * k);
  const NI = Math.ceil(box.w * k) + 2;
  const NJ = Math.ceil(box.h * k) + 2;
  const [cv, cx] = makeCanvas(NI, NJ);
  const img = cx.createImageData(NI, NJ);
  const d = img.data;
  const out = new Float32Array(4);
  for (let j = 0; j < NJ; j++) {
    const y = (J0 + j + 0.5 - m.f) / k;
    for (let i = 0; i < NI; i++) {
      const x = (I0 + i + 0.5 - m.e) / k;
      out[3] = 0;
      px(x, y, out);
      if (out[3] <= 0) continue;
      const q = (j * NI + i) * 4;
      d[q] = out[0];
      d[q + 1] = out[1];
      d[q + 2] = out[2];
      d[q + 3] = out[3] * 255;
    }
  }
  cx.putImageData(img, 0, 0);
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(cv, I0, J0);
  ctx.restore();
  cv.width = cv.height = 0;
}

// ——— the orrery's metal: shapes with their own normals, lit by the sun ———

type Mat = 'brass' | 'steel' | 'grip';

/** A rod (a capsule from a to b, radius r) or a wheel (a disc seen face-on: its bevelled edge, its hub). `z`: how far
 *  in front of the sun's plane it is (the light comes from behind what's in front). */
type Prim =
  | { k: 'rod'; a: [number, number]; b: [number, number]; r: number; mat: Mat; z: number }
  | { k: 'wheel'; c: [number, number]; r: number; z: number; hot?: number };

const MATS: Record<Mat, { alb: RGB; refl: number; diff: number; pw: number; spec: number }> = {
  brass: { alb: [0.92, 0.66, 0.3], refl: 0.75, diff: 0.45, pw: 40, spec: 1.2 },
  steel: { alb: [0.8, 0.82, 0.86], refl: 0.9, diff: 0.45, pw: 60, spec: 1.6 },
  grip: { alb: [0.86, 0.12, 0.06], refl: 0.35, diff: 1, pw: 30, spec: 0.9 },
};

/** A shape's signed distance at (x, y) and its normal there (screen: x right, y down, z towards us). */
function primAt(p: Prim, x: number, y: number, n: [number, number, number]): number {
  if (p.k === 'rod') {
    const [ax, ay] = p.a;
    const [bx, by] = p.b;
    const dx = bx - ax;
    const dy = by - ay;
    const t = sat(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1));
    const ox = x - (ax + dx * t);
    const oy = y - (ay + dy * t);
    const d = Math.hypot(ox, oy);
    const w = Math.min(1, d / p.r);
    n[0] = (ox / (d || 1)) * w;
    n[1] = (oy / (d || 1)) * w;
    n[2] = Math.sqrt(Math.max(0, 1 - w * w));
    return d - p.r;
  }
  const ox = x - p.c[0];
  const oy = y - p.c[1];
  const d = Math.hypot(ox, oy);
  const t = d / p.r;
  // the face flat, the bevelled cutting edge turning out, a domed hub
  let tilt = 0;
  if (t > 0.8) tilt = smooth(0.8, 1, t) * 0.85;
  else if (t < 0.2) tilt = (t / 0.2) * 0.6;
  else if (t < 0.26) tilt = -0.3;
  n[0] = (ox / (d || 1)) * tilt;
  n[1] = (oy / (d || 1)) * tilt;
  n[2] = Math.sqrt(Math.max(0.05, 1 - tilt * tilt));
  return d - p.r;
}

/** The warm room the metal reflects: the sun's glow where it is, the desk's pool below, the dark study about. */
function envAt(x: number, y: number, z: number, rx: number, ry: number, rz: number): RGB {
  const fx = SUN.x - x;
  const fy = SUN.y - y;
  const fz = -z;
  const fl = Math.hypot(fx, fy, fz) || 1;
  const c = (rx * fx + ry * fy + rz * fz) / fl;
  const sun = Math.pow(Math.max(0, c), 24) * 2 + Math.pow(Math.max(0, c), 3) * 0.35;
  const desk = smooth(0, 0.8, ry) * 0.18;
  const room = 0.06;
  return [sun + desk + room * 0.7, sun * 0.7 + desk * 0.6 + room * 0.8, sun * 0.32 + desk * 0.3 + room];
}

/** Paint a set of shapes (later ones in front) pixel by pixel inside `box`; a wheel's `hot` brightens its cutting edge. */
function metal(ctx: Ctx, box: Box, prims: Prim[]): void {
  const n: [number, number, number] = [0, 0, 1];
  pixels(ctx, box, (x, y, o) => {
    let hit: Prim | null = null;
    let sd = 1e9;
    for (let i = prims.length - 1; i >= 0; i--) {
      const d = primAt(prims[i], x, y, n);
      if (d < 0.6) {
        hit = prims[i];
        sd = d;
        break;
      }
    }
    if (!hit) return;
    primAt(hit, x, y, n);
    const [sx, sy, sz] = n;
    const mat = MATS[hit.k === 'wheel' ? 'steel' : hit.mat];
    // the sun as a point light (from its depth: behind what's in front of it)
    const lx0 = SUN.x - x;
    const ly0 = SUN.y - y;
    const lz0 = -hit.z;
    const ll = Math.hypot(lx0, ly0, lz0) || 1;
    const lx = lx0 / ll;
    const ly = ly0 / ll;
    const lz = lz0 / ll;
    const fall = 1 / (1 + (ll / 190) ** 2);
    const diff = Math.max(0, sx * lx + sy * ly + sz * lz) * fall;
    const rx = 2 * sz * sx;
    const ry = 2 * sz * sy;
    const rz = 2 * sz * sz - 1;
    const e = envAt(x, y, hit.z, rx, ry, rz);
    let hx = lx;
    let hy = ly;
    let hz = lz + 1;
    const hn = Math.hypot(hx, hy, hz) || 1;
    hx /= hn;
    hy /= hn;
    hz /= hn;
    const spec = Math.pow(Math.max(0, sx * hx + sy * hy + sz * hz), mat.pw) * fall * mat.spec * 2.2;
    // the rim: an edge turned to the sun catches it even from behind
    const edge = 1 - sz;
    const rim = edge * Math.max(0, (sx * lx0 + sy * ly0) / (Math.hypot(lx0, ly0) || 1)) * fall * (hit.k === 'rod' && hit.mat === 'grip' ? 3 : 1.6);
    // the brushed rings on a wheel's face
    let brush = 1;
    if (hit.k === 'wheel') {
      const rr = Math.hypot(x - hit.c[0], y - hit.c[1]);
      const ang = Math.atan2(y - hit.c[1], x - hit.c[0]);
      // brushed rings on the face, and the room's warmth sliding across it (a soft band of the sun's reflection)
      brush = rr / hit.r < 0.8 ? 0.6 + 0.55 * vnoise(rr * 1.8, 0.5) + 0.5 * Math.max(0, Math.cos(ang + 2.4)) ** 3 : 1.2;
      // a steel mirror: the warm-lit room in front of it (the desk, the lit walls) shows in its face, brighter towards
      // its top-left; its polished bevel a bright ring
      const fr = rr / hit.r;
      const sheen = 0.5 + 0.5 * Math.cos(ang + 2.4);
      const bev = smooth(0.8, 0.9, fr) * (1 - smooth(0.96, 1, fr));
      e[0] += 0.15 * brush * (0.3 + sheen) + bev * 0.5;
      e[1] += 0.12 * brush * (0.3 + sheen) + bev * 0.42;
      e[2] += 0.09 * brush * (0.3 + sheen) + bev * 0.32;
    }
    const a = mat.alb;
    const amb: RGB = hit.k === 'wheel' ? [0.1, 0.1, 0.11] : [0.05, 0.06, 0.08];
    let r = a[0] * (amb[0] + diff * mat.diff * 1.2) + e[0] * mat.refl * a[0] * brush + spec * 1 + rim * a[0];
    let g = a[1] * (amb[1] + diff * mat.diff * 0.95) + e[1] * mat.refl * a[1] * brush + spec * 0.85 + rim * a[1] * 0.85;
    let b = a[2] * (amb[2] + diff * mat.diff * 0.6) + e[2] * mat.refl * a[2] * brush + spec * 0.6 + rim * a[2] * 0.6;
    if (hit.k === 'wheel') {
      // every wheel's cutting edge catches the sun where it faces it (a warm rim), its far edge cool and dark; the new
      // wheel's burns brightest
      const rr = Math.hypot(x - hit.c[0], y - hit.c[1]) / hit.r;
      const fc = ((x - hit.c[0]) * lx0 + (y - hit.c[1]) * ly0) / ((Math.hypot(lx0, ly0) || 1) * hit.r);
      const edgeBand = smooth(0.8, 0.97, rr);
      const g2 = edgeBand * Math.max(0, fc) * (hit.hot ? 1.6 : 0.7);
      r += g2 * 1.2;
      g += g2 * 1.0;
      b += g2 * 0.7;
      const cool = edgeBand * Math.max(0, -fc) * 0.35;
      r *= 1 - cool;
      g *= 1 - cool * 0.8;
      b *= 1 - cool * 0.5;
      // the hub's ring
      const ring = smooth(0.03, 0, Math.abs(rr - 0.3));
      r += ring * 0.25;
      g += ring * 0.22;
      b += ring * 0.18;
    }
    // an ink line round each shape
    const ink = smooth(-1.4, -0.4, sd);
    o[0] = Math.min(255, (r * (1 - ink) + 0.04 * ink) * 255);
    o[1] = Math.min(255, (g * (1 - ink) + 0.03 * ink) * 255);
    o[2] = Math.min(255, (b * (1 - ink) + 0.03 * ink) * 255);
    o[3] = sat(0.5 - sd);
  });
}

// ——— the arms and their cutters ———

/** An arm: its height on the column (where it leaves its collar), its reach, its angle round the column (0 to the
 *  right, + towards us), its cutter's wheel radius, which way its grip leans (+1 to the right). The cutter stands on a
 *  short post at the arm's end, its axle just above it. The orbit plane is seen from a little above: depth squashed to 0.3. */
interface Arm {
  id: string;
  y: number;
  r: number;
  a: number;
  wr: number;
  side: number;
  /** The front cutters' grips lie across, in towards the column (under the globe), clear of the cutters behind. */
  across?: boolean;
  hot?: number;
}

const ARMS: Arm[] = [
  { id: 'arm1', y: 168, r: 124, a: (200 * Math.PI) / 180, wr: 21, side: -1 },
  { id: 'arm2', y: 172, r: 128, a: (-20 * Math.PI) / 180, wr: 22, side: 1 },
  { id: 'arm3', y: 208, r: 108, a: (160 * Math.PI) / 180, wr: 28, side: 1, across: true },
  { id: 'armNew', y: 214, r: 110, a: (20 * Math.PI) / 180, wr: 38, side: -1, across: true, hot: 1 },
];

/** Where an arm's end is on screen and how far in front of the sun's plane. */
function armEnd(a: Arm): [number, number, number] {
  return [COL.x + Math.cos(a.a) * a.r, a.y + Math.sin(a.a) * a.r * 0.3, Math.sin(a.a) * a.r];
}

/** An arm's shapes: the rod from its collar out, a knuckle, the post up to the axle, the wheel, the axle's cheek up to
 *  the ferrule, the ferrule, the grip and the axle's nut. */
function armPrims(a: Arm): { prims: Prim[]; wheel: [number, number]; box: Box } {
  const [ex, ey, z] = armEnd(a);
  const zc = z * 0.5;
  // the handle's way: up, leaning a little; the post holds the wheel's axle just above the arm's end
  const hd: [number, number] = a.across ? [0.82 * a.side, -0.57] : [0.3 * a.side, -0.954];
  const Wc: [number, number] = [ex, ey - 6 - a.wr];
  const J: [number, number] = [Wc[0] + hd[0] * (a.wr + 5), Wc[1] + hd[1] * (a.wr + 5)];
  const fe: [number, number] = [J[0] + hd[0] * 6, J[1] + hd[1] * 6];
  const gl = a.across ? a.wr * 0.6 + 17 : a.wr * 1.25 + 18;
  const ge: [number, number] = [J[0] + hd[0] * gl, J[1] + hd[1] * gl];
  const s = a.wr / 16;
  const prims: Prim[] = [
    { k: 'rod', a: [COL.x + Math.cos(a.a) * 6, a.y], b: [ex, ey], r: 4.4, mat: 'brass', z: zc },
    { k: 'rod', a: [ex, ey], b: [ex, ey], r: 5, mat: 'brass', z },
    { k: 'rod', a: [ex, ey], b: [ex, ey - 6 - a.wr], r: 2.2, mat: 'brass', z },
    { k: 'wheel', c: Wc, r: a.wr, z, hot: a.hot },
    // the fork's front cheek from the axle out to the ferrule
    { k: 'rod', a: Wc, b: J, r: 3 * s + 0.8, mat: 'steel', z: z + 2 },
    { k: 'rod', a: J, b: fe, r: 3 * s + 0.8, mat: 'brass', z: z + 2 },
    { k: 'rod', a: fe, b: ge, r: 4.2 * s + 1.4, mat: 'grip', z: z + 2 },
    { k: 'rod', a: Wc, b: Wc, r: 2.4 * s + 0.6, mat: 'brass', z: z + 3 },
  ];
  const xs = [COL.x + Math.cos(a.a) * 6, ex, Wc[0] - a.wr, Wc[0] + a.wr, ge[0] - 8, ge[0] + 8];
  const ys = [a.y, ey + 6, Wc[1] - a.wr, Wc[1] + a.wr, ge[1] - 8, ge[1] + 8];
  const x0 = Math.floor(Math.min(...xs)) - 6;
  const y0 = Math.floor(Math.min(...ys)) - 6;
  return { prims, wheel: Wc, box: { x: x0, y: y0, w: Math.ceil(Math.max(...xs)) + 6 - x0, h: Math.ceil(Math.max(...ys)) + 6 - y0 } };
}

const PARTS = Object.fromEntries(ARMS.map((a) => [a.id, armPrims(a)]));

function arm(ctx: Ctx, a: Arm): void {
  const p = PARTS[a.id];
  metal(ctx, p.box, p.prims);
}

// ——— the sun: a pizza glowing in a pierced brass globe ———

/** The globe's axis tipped towards us (we look down on it a little). */
const TIP = 0.72;
const CT = Math.cos(TIP);
const ST = Math.sin(TIP);

/** The pizza's colour at a point of its disc (u, v in its radius), glowing. */
function pizzaGlow(u: number, v: number): RGB {
  const r = Math.hypot(u, v);
  if (r > 1) return [0, 0, 0];
  let c: RGB = [1, 0.86, 0.52];
  if (r > 0.84) c = [1, 0.62, 0.22];
  else {
    for (let i = 0; i < 7; i++) {
      const a = i * 0.9 + 0.3;
      const rr = i === 0 ? 0 : 0.52;
      if (Math.hypot(u - Math.cos(a) * rr, v - Math.sin(a) * rr) < 0.19) c = [0.78, 0.16, 0.07];
    }
    const melt = fbm(u * 6 + 3, v * 6, 2);
    c = [c[0], c[1] * (0.9 + melt * 0.2), c[2] * (0.8 + melt * 0.3)];
  }
  return c;
}

/** Is a point of the shell (in its own frame, unit) pierced? 0 solid … 1 open; and how near a hole's edge. */
function holeAt(px: number, py: number, pz: number, aa = 0.012): [number, number] {
  const lat = Math.asin(Math.max(-1, Math.min(1, py)));
  const lon = Math.atan2(px, pz);
  // the equator band and the ribs stay solid
  if (Math.abs(lat) < 0.09) return [0, 1];
  const band = Math.floor((lat + Math.PI / 2) / 0.36);
  const fl = ((lat + Math.PI / 2) / 0.36) % 1;
  const cells = Math.max(4, Math.round(14 * Math.cos(lat)));
  const off = band % 2 ? 0.5 : 0;
  const fo = ((((lon / TAU) * cells + off) % 1) + 1) % 1;
  const du = (fo - 0.5) * (TAU / cells) * Math.cos(lat);
  const dv = (fl - 0.5) * 0.36;
  const d = Math.hypot(du, dv);
  const hr = 0.135 + 0.025 * hash(band, Math.floor((lon / TAU) * cells + off));
  return [smooth(hr + aa, hr - aa, d), Math.abs(d - hr)];
}

/** The globe pixel by pixel: the outer shell (dark polished brass, the room's warmth in it, its holes' edges hot),
 *  through each hole the pizza glowing inside or the shell's own inner wall lit gold. */
function globe(ctx: Ctx): void {
  const R = SUN.r;
  pixels(ctx, { x: SUN.x - R - 2, y: SUN.y - R - 2, w: R * 2 + 4, h: R * 2 + 4 }, (x, y, o) => {
    const nx = (x - SUN.x) / R;
    const ny = (y - SUN.y) / R;
    const r2 = nx * nx + ny * ny;
    if (r2 > 1.06) return;
    const a = sat((1 - Math.sqrt(r2)) * R + 0.5);
    const rr = Math.min(0.999, r2);
    const nz = Math.sqrt(1 - rr);
    // into the globe's own frame (its axis tipped towards us)
    const py = ny * CT + nz * ST;
    const pz = -ny * ST + nz * CT;
    const [open, edge] = holeAt(nx, py, pz, Math.min(0.07, 0.014 / Math.max(nz, 0.2)));
    // the outer shell: dark brass with the room in it, a soft highlight high up, a fresnel rim of the sun's own glow
    const fres = Math.pow(1 - nz, 2);
    const hl = Math.pow(Math.max(0, -ny * 0.6 + nz * 0.6 - nx * 0.2), 18) * 0.5;
    let r = 0.26 * 0.92 + fres * 0.9 + hl;
    let g = 0.26 * 0.62 + fres * 0.55 + hl * 0.85;
    let b = 0.26 * 0.26 + fres * 0.18 + hl * 0.6;
    // round each hole the metal's lip glows from the light inside
    const lip = smooth(0.04, 0, edge) * (1 - open) * 1.1;
    r += lip * 1.0;
    g += lip * 0.7;
    b += lip * 0.3;
    if (open > 0) {
      // through the hole: the view ray on into the globe meets the pizza (on its equator plane) or the back wall
      // (the ray: from (nx, ny, nz) along -z, in the globe's frame)
      const s = (ny * CT + nz * ST) / ST;
      const qx = nx;
      const qz = -ny * ST + (nz - s) * CT;
      let c: RGB;
      if (s > 0 && s < 2 * nz && qx * qx + qz * qz < 0.8 * 0.8) {
        const pg = pizzaGlow(qx / 0.8, qz / 0.8);
        c = [pg[0] * 1.35, pg[1] * 1.2, pg[2] * 1.1];
      } else {
        // the inner back wall, lit gold by the pizza, its own holes dark
        const bz = -nz;
        const [bo] = holeAt(nx, ny * CT + bz * ST, -ny * ST + bz * CT, 0.04);
        c = [1.3 * (1 - bo) + 0.42 * bo, 0.85 * (1 - bo) + 0.24 * bo, 0.33 * (1 - bo) + 0.08 * bo];
      }
      r = r * (1 - open) + c[0] * open;
      g = g * (1 - open) + c[1] * open;
      b = b * (1 - open) + c[2] * open;
    }
    o[0] = Math.min(255, r * 255);
    o[1] = Math.min(255, g * 255);
    o[2] = Math.min(255, b * 255);
    o[3] = a;
  });
  // the shell's outline
  ctx.strokeStyle = rgba('#140a04', 0.9);
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.arc(SUN.x, SUN.y, R, 0, TAU);
  ctx.stroke();
}

/** The column: a turned brass pillar from the stand to the globe, a collar for each arm, a toothed wheel under the
 *  collars (the clockwork), a finial cup holding the globe. */
function column(ctx: Ctx): void {
  const prims: Prim[] = [{ k: 'rod', a: [COL.x, COL.foot], b: [COL.x, COL.top], r: 4.6, mat: 'brass', z: 0 }];
  for (const a of ARMS) prims.push({ k: 'rod', a: [COL.x - 8, a.y], b: [COL.x + 8, a.y], r: 3.2, mat: 'brass', z: 2 });
  prims.push({ k: 'rod', a: [COL.x - 12, COL.top + 2], b: [COL.x + 12, COL.top + 2], r: 3.4, mat: 'brass', z: 3 });
  prims.push({ k: 'rod', a: [COL.x - 10, 230], b: [COL.x + 10, 230], r: 4, mat: 'brass', z: 2 });
  prims.push({ k: 'rod', a: [COL.x - 16, COL.foot - 2], b: [COL.x + 16, COL.foot - 2], r: 3.6, mat: 'brass', z: 2 });
  // each collar's shadow on the pillar under it (the sun is above)
  const shade = (y: number): void => {
    const g = ctx.createLinearGradient(0, y + 2.5, 0, y + 8);
    g.addColorStop(0, rgba('#000000', 0.55));
    g.addColorStop(1, rgba('#000000', 0));
    ctx.fillStyle = g;
    ctx.fillRect(COL.x - 4.6, y + 2.5, 9.2, 5.5);
  };
  metal(ctx, { x: COL.x - 24, y: COL.top - 6, w: 48, h: COL.foot - COL.top + 12 }, prims.slice(0, 1));
  ctx.save();
  for (const a of ARMS) shade(a.y);
  shade(COL.top + 2);
  ctx.restore();
  metal(ctx, { x: COL.x - 24, y: COL.top - 6, w: 48, h: COL.foot - COL.top + 12 }, prims.slice(1));
  // the clockwork's teeth round the lowest collar
  ctx.save();
  ctx.fillStyle = rgba('#ffcf70', 0.75);
  for (let i = -5; i <= 5; i++) ctx.fillRect(COL.x + i * 1.8 - 0.4, 226, 0.9, 1.6);
  ctx.restore();
}

/** The velvet stand: a short drum of dark red velvet with a brass band round its top, on the desk. */
function stand(ctx: Ctx): void {
  const { x, y, rx, ry, h } = STAND;
  L.contact(ctx, x, y + ry + h - 1, rx * 1.2, ry * 0.9, 1);
  pixels(ctx, { x: x - rx - 2, y: y - ry - 2, w: rx * 2 + 4, h: ry * 2 + h + 4 }, (px, py, o) => {
    const u = (px - x) / rx;
    if (Math.abs(u) > 1.01) return;
    const yt = y + ry * Math.sqrt(Math.max(0, 1 - u * u));
    const ytop = y - ry * Math.sqrt(Math.max(0, 1 - u * u));
    const a = sat((1 - Math.abs(u)) * rx + 0.5);
    let r: number;
    let g: number;
    let b: number;
    if (py < yt && py > ytop) {
      // the top: velvet, the sun straight above it, its pile catching the light
      const pile = 0.85 + 0.3 * vnoise(px * 0.9, py * 1.8);
      const li = 0.35 + 0.5 * (1 - Math.hypot(u, (py - y) / ry));
      r = 0.6 * li * pile + 0.05;
      g = 0.1 * li * pile + 0.01;
      b = 0.1 * li * pile + 0.02;
    } else if (py >= yt && py < yt + h) {
      // the side: round, its velvet bright at the grazing edges (a sheen), dark facing us; a brass band at its top
      const nz = Math.sqrt(Math.max(0, 1 - u * u));
      const sheen = Math.pow(1 - nz, 2) * 0.5;
      const band = py - yt < 3.2;
      if (band) {
        r = 0.75 * (0.4 + 0.6 * nz) + 0.6 * Math.pow(nz, 8);
        g = 0.52 * (0.4 + 0.6 * nz) + 0.46 * Math.pow(nz, 8);
        b = 0.2 * (0.4 + 0.6 * nz) + 0.24 * Math.pow(nz, 8);
      } else {
        r = 0.16 + sheen * 0.8;
        g = 0.02 + sheen * 0.1;
        b = 0.04 + sheen * 0.16;
      }
    } else return;
    o[0] = Math.min(255, r * 255);
    o[1] = Math.min(255, g * 255);
    o[2] = Math.min(255, b * 255);
    o[3] = a;
  });
}

// ——— the study ———

/** The study: a dark green damask wall, a tall bookcase into the dark on either side, a walnut desk's top in front;
 *  all only lit by the sun's glow, falling away to black. */
function study(ctx: Ctx): void {
  pixels(ctx, { x: 0, y: 0, w: W, h: H }, (x, y, o) => {
    const d = Math.hypot(x - SUN.x, (y - SUN.y) * 1.1);
    const li = 0.75 / (1 + (d / 150) ** 2);
    let r: number;
    let g: number;
    let b: number;
    if (y > DESK) {
      // the desk: polished walnut in perspective (its grain running across, finer far off), the sun's pool on it and
      // its long gloss reflection below the globe; its front edge a lit bevel, the dark face under it
      const t = (y - DESK) / (DESK_FRONT - DESK);
      if (y > DESK_FRONT + 1.5) {
        const v = 0.05 + 0.1 / (1 + ((x - SUN.x) / 160) ** 2);
        r = v * 0.6;
        g = v * 0.34;
        b = v * 0.2;
      } else {
        const zf = 0.25 + t;
        const warp = fbm(x * 0.01, y * 0.05, 2) * 6;
        const grain = fbm((x * 0.012) / zf, (y + warp) * 0.45, 4);
        const ring = 0.5 + 0.5 * Math.sin((y + warp * 2) * 1.3 + grain * 6);
        const pool = 1 / (1 + ((x - SUN.x) / 170) ** 2 + ((y - STAND.y - 6) / 40) ** 2);
        const gloss = Math.exp(-(((x - SUN.x) / (14 + 26 * t)) ** 2)) * smooth(0, 0.35, t) * (1 - smooth(0.6, 1, t) * 0.6);
        const v = (0.07 + pool * 0.85) * (0.6 + grain * 0.5 + ring * 0.18);
        r = v * 0.66 + gloss * 0.42;
        g = v * 0.38 + gloss * 0.28;
        b = v * 0.2 + gloss * 0.1;
        // the back edge's shadow line and the front bevel catching the light
        const back = smooth(0, 3, y - DESK);
        r *= 0.4 + 0.6 * back;
        g *= 0.4 + 0.6 * back;
        b *= 0.4 + 0.6 * back;
        if (y > DESK_FRONT - 1.2) {
          r += 0.4 * pool + 0.06;
          g += 0.26 * pool + 0.04;
          b += 0.1 * pool + 0.02;
        }
      }
    } else {
      const shelf = x < 92 || x > 468;
      if (shelf) {
        // the bookcases: shelves every 52, books of every height and colour on them, their spines' tops catching it
        const sx = x < 92 ? x : W - x;
        const fy = ((y + 8) % 52) / 52;
        const plank = fy > 0.9;
        const bi = Math.floor((x + 400) / 7 + Math.floor((y + 8) / 52) * 13);
        const bh = 0.45 + hash(bi, 5) * 0.4;
        const book = !plank && fy > 0.9 - bh * 0.9;
        const hue = hash(bi, 6);
        let c: RGB = [0.14, 0.08, 0.05];
        if (book) c = hue < 0.33 ? [0.42, 0.1, 0.08] : hue < 0.66 ? [0.12, 0.22, 0.16] : [0.36, 0.28, 0.12];
        else if (plank) c = [0.3, 0.18, 0.1];
        // the spines: lit on their inner edge (towards the sun)
        const fx = ((x + 400) / 7) % 1;
        const side = x < 92 ? fx : 1 - fx;
        const lift = book ? 0.6 + 0.6 * side : 1;
        const fall = smooth(0, 92, sx) * 0.6 + 0.4;
        const v = (0.2 + li * 2.3) * lift * fall;
        r = c[0] * v;
        g = c[1] * v;
        b = c[2] * v;
        // the case's upright, on its inner edge
        if (Math.abs(sx - 90) < 3) {
          r = 0.16 * (0.3 + li * 2);
          g = 0.09 * (0.3 + li * 2);
          b = 0.05 * (0.3 + li * 2);
        }
      } else {
        // the wall: a deep green damask, the dado rail low, the panelling under it
        const dm = Math.abs(Math.sin(x * 0.11 + Math.sin(y * 0.08) * 1.6) * Math.cos(y * 0.11 - Math.sin(x * 0.07) * 1.4));
        const motif = smooth(0.55, 0.75, dm) * 0.25;
        const rail = Math.abs(y - 190) < 3;
        const panel = y > 193;
        let c: RGB = [0.1, 0.2, 0.16];
        if (panel) c = [0.2, 0.12, 0.07];
        if (rail) c = [0.32, 0.2, 0.1];
        const tex = 0.85 + 0.3 * fbm(x * 0.08, y * 0.08, 3);
        const v = (0.12 + li * 1.6) * tex * (1 + (panel ? 0 : motif));
        r = c[0] * v;
        g = c[1] * v;
        b = c[2] * v;
      }
    }
    o[0] = Math.min(255, r * 255);
    o[1] = Math.min(255, g * 255);
    o[2] = Math.min(255, b * 255);
    o[3] = 1;
  });
}

/** The globe's stars on the walls: the sun's light out through each of its holes, thrown onto the wall behind it and
 *  the desk below, the same rows of holes spread wide: near the globe bright, round little stars, further out larger,
 *  fainter, stretched spots. */
/** A spot the globe's holes throw on the study: where it lands, its size and brightness, which way it stretches. */
interface Spot {
  x: number;
  y: number;
  s: number;
  al: number;
  far: number;
  ang: number;
  onDesk: boolean;
  star: boolean;
}

/** The spots the globe's holes throw round the room (each hole's way out, thrown onto the walls, shelves and desk). */
function spotList(): Spot[] {
  const out: Spot[] = [];
  const WALL = 118; // how far out a spot lands per radian the hole faces off the wall
  for (let band = 0; band < 9; band++) {
    const lat = -Math.PI / 2 + (band + 0.5) * 0.36;
    if (Math.abs(lat) < 0.2 || Math.abs(lat) > 1.45) continue;
    const cells = Math.max(4, Math.round(14 * Math.cos(lat)));
    const off = band % 2 ? 0.5 : 0;
    for (let c = 0; c < cells; c++) {
      const lon = ((c + 0.5 - off) / cells) * TAU;
      // the hole's way out in the globe's frame, then into the picture's (its axis tipped towards us)
      const gx = Math.cos(lat) * Math.sin(lon);
      const gy = Math.sin(lat);
      const gz = Math.cos(lat) * Math.cos(lon);
      const dx = gx;
      const dy = gy * CT - gz * ST;
      const dz = gy * ST + gz * CT;
      // thrown out round the room: the further a hole faces from straight back at the wall, the further out its
      // spot lands (the room's walls and shelves wrap round the globe)
      const th = Math.acos(Math.max(-1, Math.min(1, -dz)));
      const dl = Math.hypot(dx, dy) || 1;
      const rr = SUN.r * 0.9 + th * WALL;
      const x = SUN.x + (dx / dl) * rr * 1.15;
      let y = SUN.y + (dy / dl) * rr * 0.85;
      const onDesk = y > DESK;
      if (onDesk) y = DESK + (y - DESK) * 0.3;
      if (x < -10 || x > W + 10 || y < -10 || y > DESK_FRONT) continue;
      const far = Math.min(1, Math.hypot(x - SUN.x, y - SUN.y) / 280);
      const s = (1.6 + far * 2.2 + hash(band, c) * 0.8) * (onDesk ? 0.55 + hash(band, c + 7) * 0.9 : 1);
      const al = (1 - far * 0.4) * (onDesk ? 0.5 + hash(band, c + 9) * 0.5 : 1);
      out.push({ x, y, s, al, far, ang: Math.atan2(y - SUN.y, x - SUN.x), onDesk, star: hash(band, c + 40) > 0.75 });
    }
  }
  return out;
}

function stars(ctx: Ctx): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const { x, y, s, al, far, ang, onDesk, star } of spotList()) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ang);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, s * 2.6);
    g.addColorStop(0, rgba('#ffb040', al * 0.35));
    g.addColorStop(1, rgba('#ff9a30', 0));
    ctx.fillStyle = g;
    ctx.scale(1 + far * 0.6, onDesk ? 0.55 : 1);
    ctx.beginPath();
    ctx.arc(0, 0, s * 2.6, 0, TAU);
    ctx.fill();
    // the spot itself: crisp, the hole's own round shape stretched as it lands further out
    ctx.fillStyle = rgba('#ffe7a8', al);
    ctx.beginPath();
    ctx.arc(0, 0, s, 0, TAU);
    ctx.fill();
    ctx.fillStyle = rgba('#fffbe8', al);
    ctx.beginPath();
    ctx.arc(0, 0, s * 0.45, 0, TAU);
    ctx.fill();
    ctx.restore();
    if (star) twinkle(ctx, x, y, s * 3.2, al * 0.85);
  }
  ctx.restore();
}

/** Each cutter's shadow on the desk (the sun's above them: a soft blot below and out from each). */
function shadows(ctx: Ctx): void {
  for (const a of ARMS) {
    const [ex, , z] = armEnd(a);
    const x = SUN.x + (ex - SUN.x) * 1.25;
    const y = STAND.y + 6 + z * 0.12;
    const g = ctx.createRadialGradient(x, y, 0, x, y, a.wr * 1.5);
    g.addColorStop(0, rgba('#000000', 0.5));
    g.addColorStop(1, rgba('#000000', 0));
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, 0.28);
    ctx.translate(-x, -y);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, a.wr * 1.5, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
}

/** The sun's glow round its globe (over the arms behind it): wide warm haze, the rays through its holes, a hot ring. */
function sunGlow(ctx: Ctx): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  // faint rays out through the holes
  for (let i = 0; i < 26; i++) {
    const a = hash(i, 31) * TAU;
    const len = 60 + hash(i, 32) * 120;
    const x0 = SUN.x + Math.cos(a) * SUN.r * 0.95;
    const y0 = SUN.y + Math.sin(a) * SUN.r * 0.95;
    const g = ctx.createLinearGradient(x0, y0, x0 + Math.cos(a) * len, y0 + Math.sin(a) * len);
    g.addColorStop(0, rgba('#ffc060', 0.16));
    g.addColorStop(1, rgba('#ffc060', 0));
    ctx.strokeStyle = g;
    ctx.lineWidth = 2 + hash(i, 33) * 3;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x0 + Math.cos(a) * len, y0 + Math.sin(a) * len);
    ctx.stroke();
  }
  ctx.restore();
  glowAt(ctx, SUN.x, SUN.y, SUN.r * 3.2, '#ff9a30', 0.22);
  glowAt(ctx, SUN.x, SUN.y, SUN.r * 1.6, '#ffc050', 0.28);
}

function world(ctx: Ctx): void {
  study(ctx);
  L.surround(ctx, 0.7);
  stars(ctx);
  shadows(ctx);
  stand(ctx);
  arm(ctx, ARMS[0]);
  arm(ctx, ARMS[1]);
}

function sun(ctx: Ctx): void {
  sunGlow(ctx);
  column(ctx);
  globe(ctx);
}

/** The new arm's glint at its wheel's edge: the brightest in the picture. */
const NEW = ARMS[3];
const NEW_W = PARTS[NEW.id].wheel;
const GLINT: [number, number] = [NEW_W[0] - NEW.wr * 0.62, NEW_W[1] - NEW.wr * 0.62];
/** Where the new arm's collar has clicked into its notch on the column. */
const NOTCH: [number, number] = [COL.x + Math.cos(NEW.a) * 9, NEW.y + 1];
function newArm(ctx: Ctx): void {
  arm(ctx, NEW);
  // the click: the collar's notch catching the light, three little tick marks round it
  glowAt(ctx, NOTCH[0], NOTCH[1], 18, '#ffd070', 0.8);
  ctx.save();
  ctx.strokeStyle = rgba('#ffe6a0', 0.9);
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  for (const t of [-0.9, -0.2, 0.5]) {
    ctx.beginPath();
    ctx.moveTo(NOTCH[0] + Math.cos(t) * 8, NOTCH[1] + Math.sin(t) * 8);
    ctx.lineTo(NOTCH[0] + Math.cos(t) * 15, NOTCH[1] + Math.sin(t) * 15);
    ctx.stroke();
  }
  // the drop it just made: two short arcs of motion over the wheel
  ctx.strokeStyle = rgba('#ffe0a0', 0.75);
  ctx.lineWidth = 2.6;
  for (const k of [1.18, 1.36]) {
    ctx.beginPath();
    ctx.arc(NEW_W[0], NEW_W[1], NEW.wr * k, -Math.PI * 0.78, -Math.PI * 0.6);
    ctx.stroke();
  }
  ctx.restore();
  glowAt(ctx, GLINT[0], GLINT[1], 30, '#ffd080', 0.55);
  twinkle(ctx, GLINT[0], GLINT[1], 24, 1);
}
const SUN_BOX = { x: SUN.x - SUN.r * 3.2, y: 0, w: SUN.r * 6.4, h: COL.foot + 10 };
const pad = (b: Box, p: number): Box => ({ x: b.x - p, y: b.y - p, w: b.w + 2 * p, h: b.h + 2 * p });

export const WHEEL_CARD: CardSceneSpec = {
  id: 'wheel',
  frame: 'window',
  motion: 'idle',
  focus: { x: 285, y: 165, r: 135 },
  budget: RARE_BUDGET,
  layers: [
    { id: 'world', draw: (ctx) => world(ctx) },
    { id: 'sun', box: SUN_BOX, draw: (ctx) => sun(ctx) },
    { id: 'arm3', motion: 'sprite', box: PARTS.arm3.box, draw: (ctx) => arm(ctx, ARMS[2]) },
    { id: 'armNew', motion: 'sprite', box: pad(PARTS.armNew.box, 14), draw: (ctx) => newArm(ctx) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.24, cool: 0.3, sat: 0.12 }),
  shade: L.shade({ w: W, h: H }, 0.5, 0.3),
};

/** The beat (0…1): the new arm lifts out of its notch and swings back a touch, then drops in at CLICK; the front arm
 *  ticks round with it. */
const CLICK = 0.5;

/** A capsule's outline (a rod from a to b, radius r) on a path. */
function capsule(p: Path2D, a: [number, number], b: [number, number], r: number): void {
  const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
  p.moveTo(a[0] + Math.cos(ang + Math.PI / 2) * r, a[1] + Math.sin(ang + Math.PI / 2) * r);
  p.arc(a[0], a[1], r, ang + Math.PI / 2, ang + Math.PI * 1.5);
  p.arc(b[0], b[1], r, ang - Math.PI / 2, ang + Math.PI / 2);
  p.closePath();
}

/** What stands in front of an arm's wheel (its fork's cheek, the ferrule, the grip, the axle's nut, the post), each as
 *  a clip that leaves it out: the frame with the shape cut from it (even-odd). */
function wheelCovers(a: Arm): Path2D[] {
  return PARTS[a.id].prims
    .filter((p): p is Extract<Prim, { k: 'rod' }> => p.k === 'rod')
    .slice(2)
    .map((p) => {
      const q = new Path2D();
      q.rect(-60, -60, W + 120, H + 120);
      capsule(q, p.a, p.b, p.r + 1);
      return q;
    });
}

/** Lay a sprite's placing on the context (as the page draws it), so what's drawn next rides it. */
function onSprite(ctx: Ctx, sp: CardSprite): void {
  ctx.translate(sp.pivot[0] + sp.x, sp.pivot[1] + sp.y);
  ctx.rotate(sp.rotation);
  ctx.scale(sp.scaleX, sp.scaleY);
  ctx.translate(-sp.pivot[0], -sp.pivot[1]);
}

/** The ambient (all loop, under the beat): every cutter spinning on its axle (a brushed sheen and two gleams on its
 *  bevel turning round each steel wheel, each at its own rate and way round, riding its arm as the beat moves it); the
 *  pizza-sun's glow breathing in the globe like embers; and the spots its holes throw round the study glinting in turn.
 *  Each a whole number of times a loop. */
function wheelAmbient(k: CardLive): RareAmbient {
  const front = k.sprite(ARMS[2].id);
  const nw = k.sprite(NEW.id);
  const spinOf: Record<string, number> = { arm1: 3, arm2: -2, arm3: 2, armNew: -3 };
  const covers = Object.fromEntries(ARMS.map((a) => [a.id, wheelCovers(a)]));
  // the new arm's wheel and grip: in front of the far right arm's wheel
  const newWheel = new Path2D();
  newWheel.rect(-60, -60, W + 120, H + 120);
  newWheel.arc(NEW_W[0], NEW_W[1], NEW.wr + 1.5, 0, TAU);
  // the globe: the sun's breath inside it, less the new arm's grip across its foot
  const globePath = new Path2D();
  globePath.arc(SUN.x, SUN.y, SUN.r * 0.98, 0, TAU);
  // the spots that glint: only those clear of the orrery (its arms, the column, the globe and the stand)
  const boxes = ARMS.map((a) => pad(PARTS[a.id].box, a.id === NEW.id ? 30 : 8));
  const inBox = (x: number, y: number, b: Box) => x > b.x && x < b.x + b.w && y > b.y && y < b.y + b.h;
  const clear = (x: number, y: number) =>
    !boxes.some((b) => inBox(x, y, b)) && Math.hypot(x - SUN.x, y - SUN.y) > SUN.r + 12 && Math.abs(x - COL.x) > 26 && !(Math.abs(x - STAND.x) < STAND.rx + 14 && y > STAND.y - STAND.h - 14);
  const glints = spotList()
    .filter((q) => clear(q.x, q.y))
    .filter((_, i) => i % (k.calm ? 3 : 1) === 0)
    .map((q, i) => ({ ...q, n: 2 + (i % 3), ph: hash(i, 77) }));
  return {
    draw(ctx, p) {
      // the spots glinting round the room
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const q of glints) {
        const a = Math.max(0, Math.sin(TAU * (q.n * p + q.ph))) ** 3 * q.al;
        if (a < 0.03) continue;
        glowFast(ctx, q.x, q.y, q.s * 3.4, '#ffd27a', 0.45 * a);
        if (q.star) twinkle(ctx, q.x, q.y, q.s * (2.4 + 1.6 * a), a * 0.8, p * TAU);
      }
      ctx.restore();
      // the sun breathing in its globe (the pizza's glow through the holes, like embers)
      const br = 0.5 + 0.25 * Math.sin(TAU * 3 * p) + 0.15 * Math.sin(TAU * 7 * p + 1.1) + 0.1 * Math.sin(TAU * 13 * p + 2.3);
      ctx.save();
      ctx.clip(globePath);
      {
        const m = ctx.getTransform();
        onSprite(ctx, nw);
        for (const c of covers[NEW.id]) ctx.clip(c, 'evenodd');
        ctx.setTransform(m);
      }
      glowFast(ctx, SUN.x, SUN.y + 4, SUN.r * 1.2, '#ffb040', 0.16 * br);
      ctx.restore();
      // the cutters spinning on their axles
      for (const a of ARMS) {
        const [cx, cy] = PARTS[a.id].wheel;
        const r = a.wr;
        const sp = a.id === NEW.id ? nw : a.id === ARMS[2].id ? front : null;
        ctx.save();
        if (a.id === 'arm2') {
          // (behind the new arm's wheel where they overlap)
          const m = ctx.getTransform();
          onSprite(ctx, nw);
          ctx.clip(newWheel, 'evenodd');
          ctx.setTransform(m);
        }
        if (sp) onSprite(ctx, sp);
        ctx.beginPath();
        ctx.arc(cx, cy, r - 0.6, 0, TAU);
        ctx.clip();
        for (const c of covers[a.id]) ctx.clip(c, 'evenodd');
        ctx.globalCompositeOperation = 'lighter';
        const th = TAU * spinOf[a.id] * p + hash(a.y, 3) * TAU;
        // the brushed face's sheen: two opposite lobes turning with it
        const g = ctx.createConicGradient(th, cx, cy);
        // (the smaller wheels behind the column a little stronger, so their turn reads too)
        const lobe = (a.across ? 0.16 : 0.2) + (a.hot ?? 0) * 0.06;
        g.addColorStop(0, rgba('#fff2d0', lobe));
        g.addColorStop(0.07, rgba('#fff2d0', 0));
        g.addColorStop(0.43, rgba('#fff2d0', 0));
        g.addColorStop(0.5, rgba('#fff2d0', lobe));
        g.addColorStop(0.57, rgba('#fff2d0', 0));
        g.addColorStop(0.93, rgba('#fff2d0', 0));
        g.addColorStop(1, rgba('#fff2d0', lobe));
        ctx.fillStyle = g;
        ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
        // two gleams running round the bevel, bright at their heads, tapering behind
        ctx.lineCap = 'round';
        const dir = Math.sign(spinOf[a.id]);
        for (const off of [0, Math.PI]) {
          for (let i = 0; i < 6; i++) {
            const a0 = th + off - dir * i * 0.12;
            ctx.strokeStyle = rgba('#fff6e0', 0.85 * (1 - i / 6));
            ctx.lineWidth = Math.max(0.8, r * 0.09 * (1 - i / 8));
            ctx.beginPath();
            ctx.arc(cx, cy, r * 0.9, Math.min(a0, a0 - dir * 0.13), Math.max(a0, a0 - dir * 0.13));
            ctx.stroke();
          }
        }
        ctx.restore();
      }
    },
  };
}

registerCardScene(
  WHEEL_CARD,
  rareLive({
    loop: 5,
    at: 1.2,
    dur: 2,
    sprites: { arm3: 1, armNew: 1 },
    ambient: wheelAmbient,
    setup(k) {
      const front = k.sprite(ARMS[2].id);
      front.pivot = [COL.x, ARMS[2].y];
      const nw = k.sprite(NEW.id);
      nw.pivot = [COL.x, NEW.y];
      let u0 = -1;
      return {
        beat(u) {
          u0 = u;
          // lifted and drawn back, held, then down into the notch with a little bounce
          const up = u < CLICK ? smooth(0, 0.3, u) : 0;
          const bounce = u >= CLICK ? spring((u - CLICK) / (1 - CLICK), 3, 0.04) : 0;
          nw.y = -24 * up + 4 * bounce;
          nw.rotation = -0.05 * up + 0.012 * bounce;
          // the front arm ticks on at the click and settles back
          const tick = u >= CLICK ? spring((u - CLICK) / (1 - CLICK), 2, 0.03) : 0;
          front.rotation = 0.05 * tick;
        },
        rest() {
          u0 = -1;
        },
        draw(ctx) {
          const u = u0;
          if (u < CLICK) return;
          const f = flash(u - CLICK, 0.35);
          if (f > 0) {
            const [cx, cy] = [COL.x + 8, NEW.y];
            glowFast(ctx, cx, cy, 34, '#ffd070', 0.7 * f);
            glowFast(ctx, GLINT[0], GLINT[1], 40, '#fff0c0', 0.6 * f);
            twinkle(ctx, GLINT[0], GLINT[1], 30 * f, f);
          }
        },
      };
    },
  }),
);
