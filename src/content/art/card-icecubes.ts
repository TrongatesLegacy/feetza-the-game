// Ice Cubes' card (Common: a still; Common batch 12, the gate's IC3, the berg). The card slows every foot, so the
// picture is a pizza frozen solid: a glass of cola seen at the waterline, one giant ice cube floating in it like an
// iceberg (a corner up out of the cola, its huge bulk below), a pizza frozen into its cloudy heart, bubbles rising
// round it. No foot.
//
// Lit with the kit's lighting pass (keyLight): the one light is a low sun behind the glass, which makes the cube glow
// white-blue from inside, brightest along its edges and its tip; the cube is the brightest thing in the window. The
// cola is the counter-colour: a dark amber, lit red-gold under its surface by the same sun, falling to near-black at
// the foot, so the cool cube stands out of the warm dark.
//
// Far to near: the sunset beyond the glass (above the waterline only: a gold sky round the sun's disc, teal far from
// it); the cola below the waterline (its surface seen from beneath as a silvered band, shafts of sun in it); the cube
// (traced pixel by pixel with march.ts as a rounded box, every edge inked: its faces frosted and glowing, crisp bevels,
// a fracture sheet inside, its cloudy heart, and the pizza frozen in it, painted opaque and inked so it reads); the
// waterline across the cube; the bubbles (crisp rings, rising and clinging to the cube) and the fizz; the glass itself
// (its curved walls at either side, its rim at the top, a hard highlight down it). All still (a Common has no motion:
// the shop's pop on buy is shared code).
//
// Scale: the cube stands about 60% of the frame's height, a little left of the middle.

import { type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { type Sample, type V3, addV, camera, dot, march, norm, normalAt, reflect, sub, traceSolid } from '../../art/scene/march';
import { type RGB, add3, fbm, hash, hex, lerp3, mul3, pixels, put, smooth } from '../../art/scene/pixels';
import { type Ctx, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

/** The colours the shading asks for, parsed once (`hex` parses its string on every call, and these run per sample). */
const HEX: Record<string, RGB> = {};
const hx = (h: string): RGB => (HEX[h] ??= hex(h));

const W = 560;
const H = 300;
const INK = '#06121e';

// ——— the camera (world units: z up, y away from us; the cola's surface at z = 0, seen exactly at its level) ———

/** Where the waterline lies on the card. */
const WL = 112;
const CAM = camera({ cx: 272, cy: WL, k: 600, pitch: 0, dist: 9 });

/** The big cube's middle and half-size; every cube's rounding (a share of its half-size). */
const CUBE_C: V3 = [0, 0, -0.98];
const B = 0.98;
const ROUND = 0.12;
const rot = (ax: number, ay: number, az: number): [V3, V3, V3] => {
  // Rz · Ry · Rx, as the columns (the cube's local x, y and z in the world)
  const [cx, sx, cy, sy, cz, sz] = [Math.cos(ax), Math.sin(ax), Math.cos(ay), Math.sin(ay), Math.cos(az), Math.sin(az)];
  const m = [
    [cz * cy, cz * sy * sx - sz * cx, cz * sy * cx + sz * sx],
    [sz * cy, sz * sy * sx + cz * cx, sz * sy * cx - cz * sx],
    [-sy, cy * sx, cy * cx],
  ];
  return [
    [m[0][0], m[1][0], m[2][0]],
    [m[0][1], m[1][1], m[2][1]],
    [m[0][2], m[1][2], m[2][2]],
  ];
};
/** A cube: its middle, its half-size, its local axes (world vectors). */
interface Cube {
  c: V3;
  b: number;
  a: [V3, V3, V3];
}
/** The cubes: the big one with the pizza in it (the hero), and two smaller ones floating further back on either side. */
const CUBES: Cube[] = [
  { c: CUBE_C, b: B, a: rot(0.5, 0.62, 0.38) },
  { c: [2.35, 3.2, -0.5], b: 0.44, a: rot(0.2, -0.5, 1.1) },
  { c: [-2.6, 3.6, -0.46], b: 0.4, a: rot(-0.4, 0.3, 0.6) },
];
const toCube = (k: Cube, p: V3): V3 => {
  const q = sub(p, k.c);
  return [dot(q, k.a[0]), dot(q, k.a[1]), dot(q, k.a[2])];
};
const dirToCube = (k: Cube, d: V3): V3 => [dot(d, k.a[0]), dot(d, k.a[1]), dot(d, k.a[2])];

/** The pizza frozen in its heart (cube space): its middle, its facing (tilted up to us), its radius. */
const PZ_C: V3 = [0.02, -0.05, 0.04];
const PZ_N: V3 = norm(dirToCube(CUBES[0], norm([0.1, -0.8, 0.55])));
const PZ_R = 0.68;
/** Two directions across the pizza (cube space). */
const PZ_U: V3 = norm([PZ_N[1], -PZ_N[0], 0]);
const PZ_V: V3 = [PZ_N[1] * PZ_U[2] - PZ_N[2] * PZ_U[1], PZ_N[2] * PZ_U[0] - PZ_N[0] * PZ_U[2], PZ_N[0] * PZ_U[1] - PZ_N[1] * PZ_U[0]];

/** The sun behind the glass: towards it (world), and where its disc is on the card. */
const SUN = norm([0.25, 1, 0.32]);
/** The direction whose faces read palest (up, left and to us): the cube's faces in three tones. */
const FACE_KEY = norm([0.5, -0.3, 0.8]);
const SUN_X = 318;
const SUN_Y = 50;

function boxSdf(k: Cube, p: V3): number {
  const q = toCube(k, p);
  const br = k.b * ROUND;
  const dx = Math.abs(q[0]) - k.b + br;
  const dy = Math.abs(q[1]) - k.b + br;
  const dz = Math.abs(q[2]) - k.b + br;
  return Math.hypot(Math.max(dx, 0), Math.max(dy, 0), Math.max(dz, 0)) + Math.min(Math.max(dx, dy, dz), 0) - br;
}
/** The cube nearest the last point `sdf` was asked about. */
let near = 0;
/** All the cubes, each bounded by its circumscribed sphere (measured only near it). */
function sdf(p: V3): number {
  let m = 9;
  for (let i = 0; i < CUBES.length; i++) {
    const k = CUBES[i];
    let d = Math.hypot(p[0] - k.c[0], p[1] - k.c[1], p[2] - k.c[2]) - k.b * 1.74;
    if (d < 0.1) d = boxSdf(k, p);
    if (d < m) {
      m = d;
      near = i;
    }
  }
  return m;
}

/** The ray through the cube (cube space, from its entry point q along e): how far it runs inside (the box's slabs). */
function thickness(q: V3, e: V3, b: number): number {
  let t1 = 9;
  for (let i = 0; i < 3; i++) {
    if (Math.abs(e[i]) < 1e-6) continue;
    const t = ((e[i] > 0 ? b : -b) - q[i]) / e[i];
    t1 = Math.min(t1, t);
  }
  return Math.max(0, t1);
}

// ——— the frozen pizza (its own little picture, in its disc's coordinates) ———

const PEPS: [number, number, number][] = [
  [-0.4, 0.3, 0.17],
  [0.28, 0.42, 0.16],
  [0.42, -0.22, 0.17],
  [-0.2, -0.45, 0.16],
  [0.0, 0.0, 0.14],
  [-0.55, -0.12, 0.12],
];
const BASIL: [number, number, number][] = [
  [-0.12, 0.55, 0.5],
  [0.55, 0.12, 2.0],
  [-0.42, -0.5, 2.7],
];

/** The pizza's colour at (u, v) of its disc (radius 1), and whether it's crust (2), topping (1) or cheese (0). */
function pizzaAt(u: number, v: number): [RGB, number] {
  const r = Math.hypot(u, v);
  // (lit from above in the ice: its upper side brighter)
  const lit = 0.88 + 0.22 * v;
  if (r > 0.8) {
    // the crust: baked gold, its round lit along the top and shaded underneath, a dark crease where it meets the
    // cheese, char flecks
    const b = fbm(u * 8 + 3, v * 8, 3);
    let c = lerp3(hx('#c88434'), hx('#f6c878'), smooth(0.3, 0.75, b));
    const t = (r - 0.8) / 0.2;
    c = mul3(c, 0.6 + 0.65 * Math.sin(Math.PI * Math.min(1, t * 1.1)) * (0.75 + 0.25 * Math.sign(v)));
    if (t < 0.12) c = mul3(c, 0.55);
    if (fbm(u * 24, v * 24, 2) > 0.74) c = lerp3(c, hx('#5a2a10'), 0.6);
    return [mul3(c, lit), 2];
  }
  for (const [pu, pv, pr] of PEPS) {
    const du = u - pu;
    const dv = v - pv;
    const q = Math.hypot(du, dv);
    if (q < pr) {
      // pepperoni: a cupped slice, its rim darker, a glossy crescent on its upper side, flecks of fat
      let c = lerp3(hx('#dc3e22'), hx('#7a1408'), smooth(pr * 0.6, pr, q));
      if (hash(Math.floor(u * 60), Math.floor(v * 60)) > 0.9) c = hx('#e8907a');
      if (dv > 0 && q > pr * 0.55 && q < pr * 0.8 && du < dv) c = add3(c, hx('#ffd0b0'), 0.5);
      return [mul3(c, lit), 1];
    }
  }
  for (const [bu, bv, ba] of BASIL) {
    const cu = (u - bu) * Math.cos(ba) + (v - bv) * Math.sin(ba);
    const cv = -(u - bu) * Math.sin(ba) + (v - bv) * Math.cos(ba);
    if ((cu / 0.16) ** 2 + (cv / 0.075) ** 2 < 1) return [mul3(Math.abs(cv) < 0.01 ? hx('#7ab040') : cv > 0 ? hx('#3a8a28') : hx('#24661a'), lit), 1];
  }
  // the cheese: melted gold over the sauce, browned on its blisters (each a crisp spot with a lit edge)
  const ch = fbm(u * 3 + 5, v * 3 - 2, 4);
  let c = lerp3(hx('#f6d470'), hx('#c0301c'), smooth(0.55, 0.59, ch) * 0.9);
  const bl = fbm(u * 16, v * 16 + 4, 2);
  if (bl > 0.66) c = lerp3(c, hx('#b86a24'), smooth(0.66, 0.7, bl) * 0.75);
  else if (bl > 0.62) c = add3(c, hx('#fff0c0'), 0.25);
  return [mul3(c, lit), 0];
}

// ——— the ice ———

/** The fracture sheets frozen in the ice (cube space): each a plane [normal, offset] and how far it spreads. */
const CRACKS: [V3, number, number][] = [
  [norm([0.8, 0.3, 0.5]), 0.35, 0.55],
  [norm([-0.3, 0.9, -0.4]), -0.42, 0.45],
];

/** The ice at a point of the cube's front face: glowing white-blue from the sun behind (whiter where the ice is thin,
 *  at its edges and corners; a deeper blue through its thick middle), frosted, its cloudy heart, crisp bevels; under
 *  the cola, warmed and dimmed a little. Returns the colour and whether the frozen pizza shows here. */
function shadeIce(ci: number, p: V3, n: V3, d: V3, x: number, y: number): Sample {
  const k0 = CUBES[ci];
  // (cube space scaled to the big cube's size, so the patterns in the ice are the same size in each)
  const q0 = toCube(k0, p);
  const sc = B / k0.b;
  const q: V3 = [q0[0] * sc, q0[1] * sc, q0[2] * sc];
  const e = dirToCube(k0, d);
  const nl = dirToCube(k0, n);
  const nv = Math.max(0, -dot(n, d));
  const th = thickness(q, e, B);
  // the frozen pizza (in the big cube only): met along the ray inside the cube?
  const den = ci === 0 ? dot(e, PZ_N) : 0;
  let pizza: RGB | null = null;
  let pzKind = 0;
  let tp = 9;
  if (Math.abs(den) > 1e-4) {
    tp = dot(sub(PZ_C, q), PZ_N) / den;
    if (tp > 0 && tp < th) {
      const h = addV(q, e, tp);
      const rel = sub(h, PZ_C);
      const u = dot(rel, PZ_U) / PZ_R;
      const v = dot(rel, PZ_V) / PZ_R;
      if (u * u + v * v < 1) {
        const [c, k] = pizzaAt(u, v);
        pizza = c;
        pzKind = k;
      }
    }
  }
  // the ice's faces, each its own tone so the cube reads as a cube: the faces turned up and to us near white, the
  // middle ones a clear cyan, the ones turned away a deep blue; deeper still where the ice is thick
  const fk = smooth(-0.6, 1.0, dot(n, FACE_KEY));
  let c = fk < 0.5 ? lerp3(hx('#2a7ad8'), hx('#7cccff'), fk * 2) : lerp3(hx('#7cccff'), hx('#dcf4ff'), (fk - 0.5) * 2);
  const thick = pizza ? tp : th;
  c = lerp3(c, mul3(hx('#2a6ac8'), 1.1), 0.3 * smooth(0.6, 2.2, thick));
  // what's behind it, bent by the ice and tinted cold: the cola's amber low down, the sunset higher
  const bg = bgAt(x - n[0] * 46, y + n[2] * 46);
  c = lerp3(c, [bg[0] * 0.4, bg[1] * 0.9, bg[2] * 1.2 + 90], 0.16 * nv);
  // thin at the silhouette: the glow whitest there, and on the edges turned up to the sun behind a hard
  // white-blue rim (the sun through the ice)
  c = lerp3(c, hx('#ffffff'), 0.45 * (1 - nv) ** 2);
  c = add3(c, hx('#d8f4ff'), 1.3 * smooth(0.8, 0.95, 1 - nv) * smooth(0.05, 0.5, dot(n, SUN) + 0.3 * n[2]));
  // deeper blue towards its foot, the cola's amber bounced up into the faces turned down
  c = lerp3(c, mul3(hx('#1a5ab8'), 1.2), 0.35 * smooth(-0.3, -2.0, p[2]));
  if (p[2] < 0) c = add3(c, hx('#ff8a3a'), 0.5 * smooth(0.1, -0.8, n[2]));
  // the sun's cyan along the edges of its sun side, deep into its bulk
  c = add3(c, hx('#7ad8ff'), 0.45 * smooth(0.6, 0.9, 1 - nv) * smooth(-0.2, 0.6, dot(n, SUN)));
  // the sun's glow inside it, strongest up at its tip: the ice lit from within, cyan
  c = add3(c, hx('#3ab0ff'), 0.25 * smooth(-0.8, 0.6, p[2]) * nv);
  // the sun behind it: the glow strongest towards the sun's side and its tip
  const sunK = Math.exp(-((x - SUN_X) ** 2 + (y - SUN_Y) ** 2) / (2 * 95 * 95));
  c = add3(c, hx('#fff6e0'), 0.3 * sunK);
  // the cloudy heart: milky white round the middle, feathered with fine radial cracks
  const mid = Math.hypot(q[0] + e[0] * th * 0.5, q[1] + e[1] * th * 0.5, q[2] + e[2] * th * 0.5);
  const cloud = smooth(0.75, 0.3, mid);
  const [hx0, hy0] = CAM.proj(k0.c);
  const ang = Math.atan2(y - hy0, x - hx0);
  const feather = smooth(0.6, 0.95, Math.abs(Math.sin(ang * 23 + 3 * fbm(ang * 4, 1, 2))));
  if (!pizza) c = lerp3(c, hx('#f0faff'), cloud * (0.25 + 0.45 * feather));
  // the face's own coordinates (the two local axes across it)
  const ax = Math.abs(nl[0]) > Math.abs(nl[1]) ? (Math.abs(nl[0]) > Math.abs(nl[2]) ? 0 : 2) : Math.abs(nl[1]) > Math.abs(nl[2]) ? 1 : 2;
  const fu = q[(ax + 1) % 3];
  const fv = q[(ax + 2) % 3];
  // rime: white blotches of frost on the faces, crisp-edged
  const rime = fbm(fu * 5 + ax * 7, fv * 5, 3);
  c = add3(c, hx('#ffffff'), 0.2 * smooth(0.62, 0.66, rime) + 0.06 * smooth(0.5, 0.62, rime));
  // air trapped in the ice: tiny bright beads
  const gi = Math.floor(fu * 14);
  const gj = Math.floor(fv * 14);
  if (hash(gi + ax * 31, gj) > 0.93) {
    const bd = Math.hypot(fu - (gi + 0.5) / 14, fv - (gj + 0.5) / 14);
    if (bd < 0.018) c = add3(c, hx('#ffffff'), 0.9);
  }
  // the gloss: two crisp diagonal glints across each face turned to the light, near its corner
  if (dot(n, FACE_KEY) > -0.25) {
    const g = fu + fv;
    const near0 = Math.max(fu, fv) < 0.1;
    if (near0 && (Math.abs(g + 1.2) < 0.075 || Math.abs(g + 0.94) < 0.03)) c = add3(c, hx('#ffffff'), 0.85);
  }
  // the fracture sheets: a faint shimmer where the ray crosses one, a crisp bright line at its edge
  for (const [cn, off, spread] of CRACKS) {
    const de = dot(e, cn);
    if (Math.abs(de) < 1e-4) continue;
    const tc = (off - dot(q, cn)) / de;
    if (tc <= 0 || tc >= th) continue;
    const h = addV(q, e, tc);
    const rad = Math.hypot(h[0] - cn[0] * off, h[1] - cn[1] * off, h[2] - cn[2] * off);
    const edge = spread * (0.85 + 0.3 * fbm(Math.atan2(h[1], h[0]) * 2 + off * 9, h[2] * 3, 2));
    if (rad < edge) {
      c = add3(c, hx('#d8f0ff'), 0.12);
      if (rad > edge - 0.035) c = add3(c, hx('#ffffff'), 1.1);
    }
  }
  // the bevels: the rounded edges catch the light, crisp white lines along every edge of the cube
  const flat = Math.max(Math.abs(nl[0]), Math.abs(nl[1]), Math.abs(nl[2]));
  c = add3(c, hx('#ffffff'), 0.9 * smooth(0.985, 0.94, flat));
  // a hard glint of the sun off its top faces
  const rr = reflect(d, n);
  c = add3(c, hx('#ffffff'), 1.4 * smooth(0.94, 0.97, dot(rr, SUN)));
  let id = ci === 0 ? 1 : 4 + ci;
  if (pizza) {
    // the pizza frozen in it: opaque, its colours a little cooled by the ice in front of it, frost over it
    const cool = smooth(0.1, 1.2, tp);
    c = lerp3(mul3(pizza, 1.12), mul3(lerp3(pizza, hx('#a8d8ff'), 0.35), 1.12), 0.12 + 0.25 * cool);
    // frost grown over it in patches
    c = add3(c, hx('#e8f6ff'), 0.14 * smooth(0.62, 0.66, rime));
    // the bevels and the glint still lie on the ice in front of it
    c = add3(c, hx('#ffffff'), 0.9 * smooth(0.985, 0.94, flat));
    id = pzKind === 1 ? 3 : 2;
  }
  // under the cola: the ice warmed a little by it and dimmed with depth
  if (p[2] < 0) {
    const k = smooth(0, -2, p[2]);
    c = mul3(c, 0.97 - 0.22 * k);
  } else {
    // the waterline: a crisp bright meniscus where the cola meets the ice
    c = add3(c, hx('#ffffff'), 1.2 * smooth(0.05, 0.0, p[2]));
  }
  return { id, c };
}

/** How much the cola magnifies the cube's bulk below the waterline, and how far it shifts it (card units). */
const MAG = 1.08;
const SHIFT = 9;
/** The cube's middle on the card (for its heart's feathered cracks). */
const [CUBE_X, CUBE_Y] = CAM.proj(CUBE_C);

function inkW(a: number, b: number): number {
  if (!a || !b) return 3.4;
  if (a === 1 || b === 1) return 1.4;
  return 0.9;
}

function paintCube(ctx: Ctx): void {
  const eye = CAM.eye;
  const sample = (x: number, y: number): Sample | null => {
    // under the waterline the cola and the glass bend the view: the cube's bulk below seen a little larger and
    // shifted, so it breaks at the surface as an iceberg does in a split photograph
    const under = y > WL;
    const d = under ? CAM.ray(CUBE_X + (x - CUBE_X) / MAG - SHIFT, WL + (y - WL) / MAG) : CAM.ray(x, y);
    const t = march(sdf, eye, d, 5, 14, 0.0015, 90);
    if (t < 0) return null;
    const p = addV(eye, d, t);
    sdf(p);
    const ci = near;
    const s = shadeIce(ci, p, normalAt((pp) => boxSdf(CUBES[ci], pp), p, 0.003), d, x, y);
    // the waterline across the cube: a crisp bright meniscus
    if (Math.abs(y - WL) < 1.8) s.c = add3(s.c, hx('#ffffff'), 1.4);
    else if (y > WL && y < WL + 5) s.c = mul3(s.c, 0.55 + 0.45 * smooth(WL + 1.8, WL + 5, y));
    return s;
  };
  traceSolid(ctx, { x: 40, y: 10, w: 480, h: 290 }, 2, sample, inkW, hex(INK), 70);
}

// ——— the glass, the sunset beyond it, the cola ———

/** The glass's walls: their inner and outer edges on the card at either side (they curve away there). */
const GL_L = 36;
const GL_R = 528;

/** The sunset beyond the glass and the cola, at a point of the card. */
function bgAt(x: number, y: number): RGB {
  let c: RGB;
  if (y < WL - 1) {
    // above the cola: the sunset beyond the glass, gold round the sun's disc, teal far from it
    const sd = Math.hypot(x - SUN_X, y - SUN_Y);
    c = lerp3(hx('#ffb860'), hx('#2a5a78'), smooth(20, 260, sd));
    c = lerp3(c, hx('#183048'), smooth(140, 330, sd) * 0.7);
    // far off, a dark line of rooftops and a tree against it (the café's terrace, out of focus but crisp-edged)
    const roof = WL - 18 - 8 * Math.sin(x * 0.03) - 6 * (fbm(x * 0.05, 2, 2) - 0.5) - (x > 420 && x < 470 ? 22 * Math.sqrt(Math.max(0, 1 - ((x - 445) / 25) ** 2)) : 0);
    if (y > roof) c = lerp3(hx('#3a2a38'), hx('#5a3a40'), smooth(roof, WL, y));
    if (sd < 17) c = lerp3(hx('#ffffff'), hx('#ffd080'), smooth(8, 17, sd));
    c = add3(c, hx('#ffc070'), 0.8 * Math.exp(-sd / 40));
    // the cola's surface seen from just above it: a thin bright band
    if (y > WL - 4) c = lerp3(c, hx('#ffe8c0'), 0.8);
  } else {
    // the cola: red-gold just under its surface where the sun comes through, falling to near-black at the foot
    const k = (y - WL) / (H - WL);
    c = lerp3(hx('#8a3410'), hx('#2a0a04'), smooth(0, 0.55, k));
    c = lerp3(c, hx('#0c0302'), smooth(0.5, 1, k));
    // the surface from beneath: a silvered band (the cola mirrored in it), rippled
    const sv = y - WL;
    if (sv < 9) c = lerp3(c, hx('#ffc890'), 0.65 * smooth(9, 1, sv + 2 * Math.sin(x * 0.11)));
    // a warm red-gold band under the surface, where the sun comes through the cola most
    c = add3(c, hx('#ff6a20'), 0.35 * smooth(40, 10, sv));
    // shafts of sun slanting down through it, crisp-edged
    const sh = (x - SUN_X) + (y - WL) * 0.45;
    for (const [s0, w0] of [[-60, 18], [-10, 10], [40, 26], [110, 12], [-140, 14]] as [number, number][]) {
      if (Math.abs(sh - s0) < w0) c = add3(c, hx('#ff9a50'), 0.3 * (1 - 0.65 * k) * smooth(w0, w0 - 3, Math.abs(sh - s0)));
    }
    // specks drifting in it, catching the light (fine and crisp, a few)
    if (hash(Math.floor(x / 3), Math.floor(y / 3)) > 0.985) c = add3(c, hx('#ff9a50'), 0.35 * (1 - 0.5 * k));
    // the cola's warmth glowing round the cube under the surface
    const cd = Math.hypot(x - CUBE_X, (y - CUBE_Y) * 0.9);
    c = add3(c, hx('#ff9a50'), 0.25 * Math.exp(-cd / 120) * (1 - k));
  }
  return c;
}

function backPx(x: number, y: number, o: Float32Array): void {
  put(o, bgAt(x, y));
}

/** The glass itself, over everything: its walls curving away at either side (dark, then a hard bright edge), a tall
 *  highlight down its front, its rim across the top. */
function glass(ctx: Ctx): void {
  ctx.save();
  for (const [x0, dir] of [
    [GL_L, -1],
    [GL_R, 1],
  ] as [number, number][]) {
    // the wall turning away: darker and greener towards the edge, a bright line where it turns
    const g = ctx.createLinearGradient(x0, 0, x0 + dir * 36, 0);
    g.addColorStop(0, 'rgba(20, 40, 50, 0)');
    g.addColorStop(0.6, 'rgba(10, 24, 30, 0.55)');
    g.addColorStop(1, 'rgba(6, 14, 20, 0.85)');
    ctx.fillStyle = g;
    ctx.fillRect(Math.min(x0, x0 + dir * 40), 0, 40, H);
    ctx.fillStyle = 'rgba(6, 14, 20, 0.92)';
    ctx.fillRect(dir < 0 ? 0 : x0 + 36, 0, dir < 0 ? x0 - 36 : W - x0 - 36, H);
    // the hard edge: a crisp bright line, warm above the cola and amber below it
    ctx.fillStyle = rgba('#fff0d8', 0.95);
    ctx.fillRect(x0 + dir * 29 - 2.5, 0, 5, WL);
    ctx.fillStyle = rgba('#ffb070', 0.85);
    ctx.fillRect(x0 + dir * 29 - 2.5, WL, 5, H - WL);
    // the glass's thickness inside it: a second, fainter line
    ctx.fillStyle = rgba('#d8f0ff', 0.4);
    ctx.fillRect(x0 + dir * 20 - 1, 0, 2, H);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x0 + dir * 33, 0);
    ctx.lineTo(x0 + dir * 33, H);
    ctx.stroke();
  }
  // a tall highlight down the glass's front, left of the cube: two crisp bars
  ctx.globalCompositeOperation = 'lighter';
  for (const [x, w, a] of [
    [96, 9, 0.32],
    [110, 3, 0.42],
    [470, 4, 0.3],
    [484, 10, 0.16],
  ] as [number, number, number][]) {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, rgba('#ffffff', a));
    g.addColorStop(0.5, rgba('#ffffff', a * 0.6));
    g.addColorStop(1, rgba('#ffffff', a * 0.25));
    ctx.fillStyle = g;
    ctx.fillRect(x, 0, w, H);
  }
  ctx.globalCompositeOperation = 'source-over';
  // the rim: the glass's lip across the top, seen from just below it, a thick bright band with an inked edge
  // (its front lip sags a little towards the middle: a round glass seen from just below its rim)
  const rim = (dy: number): void => {
    ctx.beginPath();
    ctx.moveTo(GL_L - 2, 8 + dy);
    ctx.quadraticCurveTo(W / 2, 22 + dy, GL_R + 2, 8 + dy);
  };
  ctx.lineCap = 'round';
  rim(0);
  ctx.strokeStyle = rgba('#d8f0ff', 0.45);
  ctx.lineWidth = 10;
  ctx.stroke();
  rim(-1.5);
  ctx.strokeStyle = rgba('#ffffff', 0.9);
  ctx.lineWidth = 2.5;
  ctx.stroke();
  rim(5.5);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.restore();
}

/** The bubbles: crisp rings rising through the cola in loose columns, clinging to the cube's under faces, the fizz
 *  breaking at the surface. Each a thin bright ring with an inked rim and a hard glint, never a soft dot. */
function bubble(ctx: Ctx, x: number, y: number, r: number): void {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = rgba('#ffb080', 0.18);
  ctx.fill();
  ctx.lineWidth = Math.max(0.8, r * 0.28);
  ctx.strokeStyle = rgba('#ffe0c0', 0.9);
  ctx.stroke();
  ctx.lineWidth = 0.8;
  ctx.strokeStyle = rgba(INK, 0.8);
  ctx.beginPath();
  ctx.arc(x, y, r + 0.6, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(x - r * 0.35, y - r * 0.35, Math.max(0.7, r * 0.28), 0, Math.PI * 2);
  ctx.fill();
}

function bubbles(ctx: Ctx): void {
  ctx.save();
  // columns rising from below, the bubbles growing as they rise
  const COLS: [number, number, number][] = [
    // [x, phase, how high it rises (card y)]
    [176, 0.2, 168],
    [372, 2.1, 175],
    [470, 1.3, 150],
    [84, 3.3, 150],
    [126, 1.7, 214],
    [505, 4.4, 226],
    [418, 5.2, 200],
  ];
  for (const [cx0, ph, top] of COLS) {
    for (let i = 0; i < 7; i++) {
      const t = i / 6;
      const y = H - 8 - t * (H - top) - 5 * hash(i, cx0);
      const x = cx0 + 5 * Math.sin(t * 6 + ph) + 3 * (hash(cx0, i) - 0.5);
      const r = 1.8 + 4 * t * (0.6 + 0.6 * hash(i + 3, cx0));
      bubble(ctx, x, y, r);
    }
  }
  // clinging to the cube under the cola: along its lower faces
  for (let i = 0; i < 34; i++) {
    const a = Math.PI * (0.15 + 0.7 * hash(i, 41));
    const rr = 0.55 + 0.4 * hash(i, 42);
    const [bx, by] = CAM.proj([CUBE_C[0] + Math.cos(a) * rr * 1.3 * (hash(i, 43) > 0.5 ? 1 : -1), -1.2, CUBE_C[2] - Math.sin(a) * rr * 1.2]);
    if (by < WL + 10) continue;
    bubble(ctx, bx, by, 1.4 + 2.2 * hash(i, 44));
  }
  // the fizz: tiny drops leaping off the surface
  for (let i = 0; i < 16; i++) {
    const x = 60 + 440 * hash(i, 51);
    const y = WL - 3 - 22 * hash(i, 52) ** 2;
    ctx.fillStyle = rgba('#fff0d8', 0.95);
    ctx.beginPath();
    ctx.arc(x, y, 0.9 + 1.1 * hash(i, 53), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

const L = keyLight({ x: SUN_X, y: SUN_Y + 30, col: '#ffd8a0', reach: 330, dark: '#0a0604', fill: '#1a3a5a', hot: '#ffffff', rimCol: '#e8f6ff' });

function back(ctx: Ctx): void {
  pixels(ctx, { x: 0, y: 0, w: W, h: H }, (x, y, o) => backPx(x, y, o));
  L.surround(ctx, 0.5);
  // the cube's own cool glow, lighting the cola round it
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createRadialGradient(CUBE_X, CUBE_Y, 40, CUBE_X, CUBE_Y, 170);
  g.addColorStop(0, rgba('#8ad0ff', 0.35));
  g.addColorStop(0.5, rgba('#4a90d0', 0.12));
  g.addColorStop(1, rgba('#2a60a0', 0));
  ctx.fillStyle = g;
  ctx.fillRect(0, WL, W, H - WL);
  ctx.restore();
}

export const ICECUBES_CARD: CardSceneSpec = {
  id: 'icecubes',
  frame: 'window',
  motion: 'still',
  focus: { x: 272, y: 150, r: 110 },
  budget: 1.5 * 1048576,
  layers: [
    { id: 'back', draw: (ctx) => back(ctx) },
    {
      id: 'cube',
      draw: (ctx) => {
        paintCube(ctx);
        bubbles(ctx);
        glass(ctx);
      },
    },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.08, cool: 0.25, sat: 0.1 }),
  shade: L.shade({ w: W, h: H }, 0.4, 0.45),
};

registerCardScene(ICECUBES_CARD);
