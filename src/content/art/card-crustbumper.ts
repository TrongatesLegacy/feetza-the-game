// Crust Bumper's card (Common: a still; Common batch 26, the gate's CB3, the ring post). The card knocks back and
// stuns whatever stomps the pizza, so the picture is the pizza as a boxing ring's corner pad: in a ring under one spot,
// a pizza with a fat, padded crust strapped to the corner post, and a red boxing glove that has just punched it,
// bouncing back off the bumper with three stun stars spinning over it. No foot.
//
// Lit with the kit's lighting pass (keyLight): the one light is the ring's spot, its lamp above the frame, a soft
// cone down through the arena's haze onto the corner. It lands hard on the crust's top (warm gold, blistered, a hot
// sheen), the cheese and pepperoni, the glove's top (a crisp specular on the red leather), the ropes where they cross
// the cone and the canvas in a pool round the post's foot. Away from it the hall is a deep blue-violet: the crowd's
// tiers rim-lit, camera flashes, the lighting rig, the far side's ropes.
//
// Far to near: the hall (the crowd's tiers, flashes, a lighting truss), the cone of light with dust in it, the ropes
// (red, white, blue, twisted, lit in the cone), the canvas and the ring's apron. Traced pixel by pixel with march.ts as
// solids and inked: the post (chrome, a cap), the pizza (cheese, pepperoni, the crust a fat torus), its two leather
// straps with buckles, and the glove (a fist, a thumb, a cuff with its white band). Then the impact's burst, the
// glove's bounce lines and the stun stars.
//
// Scale: the pizza with its bumper about seven tenths of the clear band's height.

import { type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { glowAt } from '../../art/scene/kit';
import { type Sample, type V3, camera, dot, march, norm, reflect, traceSolid } from '../../art/scene/march';
import { type RGB, add3, fbm, hash, hex, lerp3, mul3, pixels, put, sat, smooth } from '../../art/scene/pixels';
import { type Ctx } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
const TAU = Math.PI * 2;
const INK = '#0c0a14';
/** Colours parsed once (they run per sample). */
const HEX: Record<string, RGB> = {};
const hx = (h: string): RGB => (HEX[h] ??= hex(h));
const len2 = (a: number, b: number): number => Math.sqrt(a * a + b * b);

// ——— the camera (world units: z up, y away from us; the pizza's middle at the origin), low, looking up a little ———

const CAM = camera({ cx: 268, cy: 150, k: 600, pitch: -0.1, dist: 6 });
const EYE = CAM.eye;

/** The spot: its direction from the corner (above, a little in front and to the left). */
const SPOT: V3 = norm([-0.42, -0.4, 0.82]);
/** The hall's cool fill, from behind on the right. */
const HALL: V3 = norm([0.7, 0.5, 0.1]);

/** The pizza: the cheese's radius, the crust's ring (its middle's radius and its tube's). */
const PZ = { r: 0.6, R: 0.63, t: 0.155 };
/** The post behind it: its axis (x, y), radius, its cap's top. */
const POST = { x: 0, y: 0.42, r: 0.11, top: 1.32 };
/** The glove: where it is (its fist's middle), how it's turned (about y, then z). */
const GLOVE: V3 = [1.13, -0.12, 0.2];
const G_ROLL = -0.35;
const G_YAW = 0.25;

/** The pepperoni: their middles on the pizza's face (x, z) and radii. */
const PEPS: [number, number, number][] = [
  [-0.26, 0.24, 0.12],
  [0.18, 0.3, 0.115],
  [0.3, -0.12, 0.12],
  [-0.1, -0.3, 0.115],
  [-0.34, -0.12, 0.105],
  [0.02, 0.04, 0.11],
];

/** A point in the glove's own frame (its knuckles towards -x). */
function gloveLocal(p: V3): V3 {
  let x = p[0] - GLOVE[0];
  const y = p[1] - GLOVE[1];
  let z = p[2] - GLOVE[2];
  const cr = Math.cos(G_ROLL);
  const sr = Math.sin(G_ROLL);
  [x, z] = [x * cr - z * sr, x * sr + z * cr];
  const cy = Math.cos(G_YAW);
  const sy = Math.sin(G_YAW);
  return [x * cy - y * sy, x * sy + y * cy, z];
}
const ellip = (x: number, y: number, z: number, a: number, b: number, c: number): number => {
  const k = Math.sqrt((x / a) ** 2 + (y / b) ** 2 + (z / c) ** 2);
  return (k - 1) * Math.min(a, b, c);
};
const smin = (a: number, b: number, k: number): number => {
  const h = sat(0.5 + (0.5 * (b - a)) / k);
  return b * (1 - h) + a * h - k * h * (1 - h);
};
/** The glove's parts: [distance, part] (1 the leather, 2 the cuff's white band). */
function gloveD(p: V3): [number, number] {
  const [x, y, z] = gloveLocal(p);
  // the fist: a fat rounded mitt, its knuckle end fuller; the thumb along its top front
  let d = ellip(x + 0.02, y, z, 0.36, 0.31, 0.32);
  // the thumb: a fat lobe on the near side, along the fist's top, its tip towards the knuckles
  const th = ellip(x + 0.02, y + 0.22, z - 0.1, 0.2, 0.1, 0.12);
  const thumb = th;
  d = smin(d, thumb, 0.05);
  // the cuff: a padded tube back to the right, narrower than the fist, a rolled white band at its end
  const rc = Math.sqrt(y * y + (z + 0.05) ** 2);
  const cuff = len2(Math.max(rc - 0.2, 0), Math.max(Math.abs(x - 0.44) - 0.22, 0)) - 0.01;
  d = smin(d, cuff, 0.06);
  const band = x > 0.56 ? 2 : thumb < 0.004 && thumb < cuff ? 3 : 1;
  return [d, band];
}

/** Where the glove's knuckles land on the crust (its angle round the pizza). */
const HIT_TH = 0.16;
/** The crust's tube radius at angle th round the pizza: a padded bumper, pillowed in twelve lobes with a crease
 *  between each, dented where the glove has just hit it. */
function crustT(th: number): number {
  const f = (th * 6) / Math.PI;
  const q = Math.abs(f - Math.round(f));
  const crease = Math.exp(-((q / 0.07) ** 2));
  const dh = th - HIT_TH;
  const dent = Math.exp(-(((dh - TAU * Math.round(dh / TAU)) / 0.2) ** 2));
  return PZ.t * (1 - 0.09 * crease - 0.2 * dent);
}

/** The parts: 1 the cheese face, 2 the crust, 3 a pepperoni, 4 the post, 5 a strap, 6 a buckle, 7 the glove, 8 its band. */
const D = [0, 0];
function nearest(p: V3): void {
  const [x, y, z] = p;
  const r = len2(x, z);
  // the pizza: a disc facing us (its face at y = -0.03), the crust a fat torus round it
  let d = Math.max(r - PZ.r, Math.abs(y) - 0.045);
  let id = 1;
  // pepperoni: thin raised discs on the face
  for (const [px, pz, pr] of PEPS) {
    const dp = Math.max(len2(x - px, z - pz) - pr, Math.abs(y + 0.05) - 0.018);
    if (dp < d) {
      d = dp;
      id = 3;
    }
  }
  const dc = len2(r - PZ.R, y * 0.95) - crustT(Math.atan2(z, x));
  if (dc < d) {
    d = dc;
    id = 2;
  }
  // the post: a chrome pole behind, its cap a rounded drum
  const dpost = Math.min(Math.max(len2(x - POST.x, y - POST.y) - POST.r, z - POST.top), Math.max(len2(x - POST.x, y - POST.y) - POST.r * 1.45, Math.abs(z - POST.top + 0.06) - 0.07) - 0.01);
  if (dpost < d) {
    d = dpost;
    id = 4;
  }
  // two leather straps over the crust at the top and the bottom, back round the post; a buckle on each
  for (const sz of [1, -1]) {
    // a ring of leather round the crust's tube where it crosses the top and the bottom, its buckle at the front
    const zc = sz * PZ.R;
    const ds = Math.max(Math.abs(x) - 0.095, Math.abs(len2(y, z - zc) - (PZ.t + 0.02)) - 0.022);
    if (ds < d) {
      d = ds;
      id = 5;
    }
    const db = Math.max(Math.abs(x) - 0.12, Math.abs(z - zc) - 0.065, Math.abs(y + PZ.t + 0.05) - 0.025);
    if (db < d) {
      d = db;
      id = 6;
    }
  }
  const [dg, part] = gloveD(p);
  if (dg < d) {
    d = dg;
    id = part === 2 ? 8 : part === 3 ? 9 : 7;
  }
  D[0] = d;
  D[1] = id;
}
const sdf = (p: V3): number => {
  nearest(p);
  return D[0];
};
function normalAtP(p: V3): V3 {
  const e = 0.0015;
  const a = sdf([p[0] + e, p[1] - e, p[2] - e]);
  const b = sdf([p[0] - e, p[1] - e, p[2] + e]);
  const c = sdf([p[0] - e, p[1] + e, p[2] - e]);
  const d = sdf([p[0] + e, p[1] + e, p[2] + e]);
  return norm([a - b - c + d, -a - b + c + d, -a + b - c + d]);
}

/** A lit colour: the spot's warm key (with a hard specular of `gloss`), the hall's cool fill and rim. */
function lit(alb: RGB, n: V3, rd: V3, gloss: number, tight: number, spotK = 1): RGB {
  const k = Math.max(0, dot(n, SPOT));
  const f = Math.max(0, dot(n, HALL));
  const fr = 1 - Math.abs(dot(n, rd));
  let c = mul3(alb, 0.16 + 0.12 * Math.max(0, -n[1]));
  c = add3(c, [(alb[0] * 255) / 230, (alb[1] * 235) / 230, (alb[2] * 190) / 230], k * 1.55 * spotK);
  c = add3(c, mul3(hx('#4a5aa8'), 0.6), f * 0.6);
  c = add3(c, hx('#7a8ae8'), smooth(0.55, 0.95, fr) * Math.max(0, dot(n, HALL) + 0.3) * 0.55);
  const rf = reflect(rd, n);
  c = add3(c, hx('#fff6e0'), smooth(tight, tight + 0.025, dot(rf, SPOT)) * gloss * spotK);
  return c;
}

function shade(id: number, p: V3, rd: V3): RGB {
  const n = normalAtP(p);
  const [x, y, z] = p;
  // the spot's cone is brightest high on the corner and falls off down it
  const hk = 0.5 + 0.65 * smooth(-0.85, 0.9, z);
  if (id === 1) {
    // the cheese: molten gold with darker bubbles and browned blisters, a few oily sheens
    const b = fbm(x * 9, z * 9, 3);
    let alb = lerp3(hx('#f0a830'), hx('#ffd25a'), b);
    if (fbm(x * 18 + 3, z * 18, 2) > 0.68) alb = lerp3(alb, hx('#b8641c'), 0.6);
    if (len2(x, z) > PZ.r - 0.06) alb = lerp3(alb, hx('#c8401a'), 0.5);
    // the bubbles: a crisp lit lip on their top sides
    const bub = fbm(x * 12 + 7, z * 12, 2);
    let c = lit(alb, n, rd, 0.8, 0.9, hk);
    // each pepperoni's shadow on the cheese just below it (the spot is above)
    for (const [px, pz, pr] of PEPS) {
      const ds = len2(x - px, z - pz + 0.035) - pr;
      if (ds < 0 && len2(x - px, z - pz) > pr) c = mul3(c, 0.62);
    }
    // an oily sheen where the cheese pools: a broad soft highlight high on the face
    c = add3(c, hx('#fff2c8'), smooth(0.55, 0.75, fbm(x * 5 + 11, z * 5, 2)) * smooth(-0.2, 0.4, z) * 0.25 * hk);
    if (bub > 0.62) c = add3(c, hx('#fff0c0'), smooth(0.62, 0.7, bub) * smooth(0.0, 0.05, fbm(x * 12 + 7, (z - 0.01) * 12, 2) - bub + 0.03) * 0.6);
    return c;
  }
  if (id === 3) {
    // pepperoni: deep red, fatty specks, a darker crisped rim, glossy
    let alb = lerp3(hx('#a82418'), hx('#c83a22'), fbm(x * 20, z * 20, 2));
    if (hash(Math.floor(x * 70), Math.floor(z * 70)) > 0.9) alb = lerp3(alb, hx('#e8a080'), 0.5);
    let r = 1;
    for (const [px, pz, pr] of PEPS) r = Math.min(r, len2(x - px, z - pz) / pr);
    if (r > 0.8) alb = lerp3(mul3(alb, 0.55), hx('#4a0c08'), 0.3);
    let c = lit(alb, n, rd, 1.2, 0.93, hk);
    // the cupped slice's glossy fat: a crisp crescent highlight on its upper side
    for (const [px, pz, pr] of PEPS) {
      const u = (x - px) / pr;
      const v = (z - pz) / pr;
      if (u * u + v * v < 1 && v > 0.3 && v < 0.62 && Math.abs(u + 0.15) < 0.42 * Math.sqrt(Math.max(0, 1 - ((v - 0.46) / 0.16) ** 2))) c = add3(c, hx('#fff4e8'), 0.75 * hk);
    }
    return c;
  }
  if (id === 2) {
    // the crust: a fat padded bumper of bread, golden, blistered dark, dusted with flour on its top, a hot sheen
    const th = Math.atan2(z, x);
    const g = fbm(th * 8, y * 6 + len2(x, z) * 6, 3);
    let alb = lerp3(hx('#d07a28'), hx('#f8b850'), g);
    if (fbm(th * 22 + 5, y * 18, 2) > 0.7) alb = lerp3(alb, hx('#5a2408'), 0.65);
    if (n[2] > 0.5 && hash(Math.floor(th * 90), Math.floor(y * 60)) > 0.88) alb = lerp3(alb, hx('#fff4e0'), 0.6);
    // the padding's creases: a darker fold between the lobes, a stitched seam along it and round the outer edge
    const f = (th * 6) / Math.PI;
    const q = Math.abs(f - Math.round(f));
    if (q < 0.05) alb = mul3(alb, 0.55 + 0.45 * (q / 0.05));
    const r = len2(x, z);
    const outer = r > PZ.R && Math.abs(y) < 0.012;
    const seamCrease = q < 0.012 && r > PZ.R - 0.04;
    if ((outer && ((th * 40) % 1 + 1) % 1 < 0.55) || (seamCrease && ((y * 60) % 1 + 1) % 1 < 0.55)) alb = hx('#fff0d0');
    let c = lit(alb, n, rd, 0.9, 0.86, hk);
    // the warm rim where the spot rakes across its top, and a broad glossy sheen (its egg wash) along its upper lobes
    c = add3(c, hx('#ffc060'), smooth(0.5, 0.95, dot(n, SPOT)) * 0.6 * hk);
    c = add3(c, hx('#fff4d8'), smooth(0.86, 0.94, dot(reflect(rd, n), SPOT)) * 0.5 * hk);
    // the dent's shadow where the knuckles press in
    const dh = th - HIT_TH;
    c = mul3(c, 1 - 0.6 * Math.exp(-(((dh - TAU * Math.round(dh / TAU)) / 0.18) ** 2)) * smooth(PZ.R, PZ.R + 0.1, r));
    return c;
  }
  if (id === 4) {
    // chrome: the hall mirrored (dark, a cool band), the spot a hard white line, the crust's gold low on it
    const rf = reflect(rd, n);
    let c = lerp3(hx('#141828'), hx('#5a6a98'), smooth(-0.2, 0.4, rf[2]));
    if (Math.abs(rf[2] - 0.15) < 0.05) c = hx('#c8d4f0');
    c = add3(c, hx('#fffaf0'), smooth(0.9, 0.95, dot(rf, SPOT)) * 1.4);
    c = add3(c, hx('#ffb048'), smooth(0.2, -0.4, rf[2]) * 0.3 * (z < PZ.R + 0.3 ? 1 : 0.3));
    return c;
  }
  if (id === 5) {
    // the straps: black leather, stitched along their edges
    let alb = mul3(hx('#2a1e1c'), 0.9 + 0.2 * fbm(x * 30, z * 30, 2));
    if (Math.abs(Math.abs(x) - 0.058) < 0.006 && hash(Math.floor((y + z) * 60), 1) > 0.4) alb = hx('#b89870');
    return lit(alb, n, rd, 0.9, 0.9);
  }
  if (id === 6) {
    // a steel buckle, polished
    const rf = reflect(rd, n);
    let c = lerp3(hx('#3a3e50'), hx('#c8ccd8'), smooth(-0.1, 0.6, rf[2]));
    c = add3(c, hx('#ffffff'), smooth(0.85, 0.92, dot(rf, SPOT)) * 1.2);
    return c;
  }
  // the glove: glossy red leather (a seam over the knuckles), the cuff's white band
  const [gx, gy, gz] = gloveLocal(p);
  let alb = id === 8 ? hx('#e8e4ec') : lerp3(hx('#b8141a'), hx('#d82424'), fbm(gx * 14, gz * 14, 2));
  if (id === 7 && Math.abs(gy + 0.0) < 0.012 && gx < 0.05) alb = mul3(alb, 0.6);
  if (id === 7 && Math.abs(Math.sqrt(gy * gy + gz * gz) - 0.2) < 0.01 && gx > 0.1) alb = mul3(alb, 0.65);
  let c = lit(alb, n, rd, 1.4, 0.95);
  // its form shadow: the lower right turned away from the spot, deeper; the cuff's band a hard highlight on top
  c = mul3(c, 1 - 0.35 * smooth(0.0, -0.6, dot(n, SPOT)));
  if (id === 8) c = add3(c, hx('#ffffff'), smooth(0.55, 0.8, n[2]) * 0.35);
  return c;
}

/** The traced box: the post, the pizza, the glove. */
const TBOX = { x: 150, y: 14, w: 382, h: 272 };

function sample(x: number, y: number): Sample | null {
  const rd = CAM.ray(x, y);
  const t = march(sdf, EYE, rd, 3.6, 9.5, 0.0012, 110);
  if (t < 0) return null;
  const p: V3 = [EYE[0] + rd[0] * t, EYE[1] + rd[1] * t, EYE[2] + rd[2] * t];
  // the post runs below the frame: keep it, but nothing past the canvas (it stands on it)
  nearest(p);
  const id = D[1];
  return { id, c: shade(id, p, rd) };
}

// ——— the arena: the hall, the cone, the ropes, the canvas and apron ———

const POST_S = CAM.proj([POST.x, POST.y, 0]);
const CANVAS_Y = 252;
const APRON_Y = 274;
/** The spot's cone on the card: its apex above the frame, its edges. */
const CONE = { x: POST_S[0] - 30, y: -120, spread: 0.36 };

/** How far inside the cone (0 outside, 1 on its axis), and its soft edge. */
function coneAt(x: number, y: number): number {
  const dy = y - CONE.y;
  if (dy <= 0) return 0;
  const u = Math.abs(x - CONE.x - dy * 0.06) / (dy * CONE.spread);
  return smooth(1.0, 0.8, u) * 0.75 + smooth(0.8, 0.2, u) * 0.25;
}

/** The ropes: three a side, from the post out to the frame's edges (card units: the post end, the far end, radius,
 *  colour). */
const ROPES: { ax: number; ay: number; bx: number; by: number; r: number; col: string }[] = (() => {
  const out: { ax: number; ay: number; bx: number; by: number; r: number; col: string }[] = [];
  const cols = ['#c82028', '#e8e4ec', '#2850c0'];
  const zs = [0.95, 0.35, -0.25];
  zs.forEach((z, i) => {
    const [px, py] = CAM.proj([POST.x, POST.y, z]);
    // to the left, the rope comes towards us a little (thicker); to the right it runs away
    out.push({ ax: px, ay: py, bx: -20, by: py + 18 + i * 22, r: 5.4, col: cols[i] });
    out.push({ ax: px, ay: py, bx: W + 20, by: py - 22 + i * 8, r: 4.2, col: cols[i] });
  });
  return out;
})();

/** The pizza's shadow on the ropes and the hall behind it: a disc thrown down and right from the spot. */
const PZ_SHADOW = (() => {
  const [x, y] = CAM.proj([0.12, 0.5, -0.15]);
  return { x, y, r: 92 };
})();

/** A rope at (x, y): its colour (a twisted tube, lit in the cone), or null. */
function rope(x: number, y: number): RGB | null {
  let best: RGB | null = null;
  for (const R of ROPES) {
    const vx = R.bx - R.ax;
    const vy = R.by - R.ay;
    const l2 = vx * vx + vy * vy;
    const t = sat(((x - R.ax) * vx + (y - R.ay) * vy) / l2);
    const px = x - R.ax - vx * t;
    const py = y - R.ay - vy * t;
    const l = Math.sqrt(l2);
    const across = (px * -vy + py * vx) / l;
    const r = R.r * (1 + 0.25 * t * (R.bx < 0 ? 1 : -1));
    const a = Math.abs(across);
    if (a > r + 1.3) continue;
    if (a > r) {
      best = hx(INK);
      continue;
    }
    const s = across / r;
    const nz = Math.sqrt(1 - s * s);
    // the twist: diagonal strands, a groove between each
    const along = t * l;
    const tw = ((along + s * r * 1.3) / 6) % 1;
    let alb = hx(R.col);
    alb = mul3(alb, 0.8 + 0.25 * Math.abs(tw - 0.5) * 2);
    if (tw < 0.1) alb = mul3(alb, 0.6);
    // lit: the spot from above in the cone, the hall's blue rim underneath
    // the pizza's shadow thrown down and to the right on the ropes behind it
    const shadow = smooth(PZ_SHADOW.r, PZ_SHADOW.r - 18, len2(x - PZ_SHADOW.x, y - PZ_SHADOW.y));
    const cone = coneAt(x, y) * (1 - 0.85 * shadow);
    let c = mul3(alb, 0.12 + 0.16 * nz);
    c = add3(c, mul3(alb, 1.0), smooth(0.3, -0.7, s) * (0.3 + 1.1 * cone));
    c = add3(c, hx('#fff4d8'), smooth(-0.3, -0.5, s) * smooth(-0.85, -0.6, s) * (0.25 + cone) * 0.8);
    c = add3(c, hx('#5a6ad0'), smooth(0.55, 0.95, s) * 0.45);
    best = mul3(c, 1 - 0.4 * shadow);
  }
  return best;
}

/** The hall: the crowd's tiers (heads and shoulders, rim-lit), camera flashes, a lighting truss, haze. */
function hall(x: number, y: number): RGB {
  let c = lerp3(hx('#0e1030'), hx('#1c1a40'), smooth(0, 200, y));
  c = mul3(c, 0.9 + 0.2 * fbm(x * 0.02, y * 0.03, 3));
  // the truss across the top: two chords with a zigzag web, dark against the haze, lamps hanging off it (off)
  if (y > 12 && y < 34) {
    const top = Math.abs(y - 14) < 1.8;
    const bot = Math.abs(y - 32) < 1.8;
    const web = Math.abs(((x + (y - 14) * 1.1) % 36) - 18) < 1.4 || Math.abs(((x - (y - 14) * 1.1 + 360) % 36) - 18) < 1.4;
    if (top || bot || web) return add3(hx('#1a1c30'), hx('#6a78c0'), top ? 0.3 : 0.1);
  }
  // the crowd: tiers of heads (rounded bumps) and shoulders, each tier a step higher and darker towards the back
  for (let i = 0; i < 5; i++) {
    const ty = 196 - i * 30;
    if (y < ty - 24 || y > ty + 18) continue;
    const sp = 15 - i * 1.4;
    const k = Math.floor((x + i * 7) / sp);
    const cx = (k + 0.5) * sp - i * 7 + (hash(k, i) - 0.5) * 4;
    const hh = 6.5 - i * 0.6;
    const hy = ty - 10 - hash(k, i + 9) * 4;
    const inHead = len2(x - cx, (y - hy) * 0.9) < hh;
    const inBody = y > hy + hh * 0.6 && Math.abs(x - cx) < hh * 1.5 + (y - hy) * 0.35;
    if (inHead || inBody) {
      let cc = lerp3(hx('#141432'), hx('#1e1c44'), hash(k, i + 3));
      cc = mul3(cc, 1 - i * 0.08);
      // a rim from the ring's lights on their tops (towards us)
      if (inHead && y < hy - hh * 0.45) cc = add3(cc, hx('#8a90e0'), 0.4 * (1 - i * 0.15));
      // the near tiers warmer where the spot spills
      cc = add3(cc, hx('#ffb060'), Math.exp(-Math.abs(x - POST_S[0]) / 160) * 0.12 * (1 - i * 0.2));
      // a camera flash, here and there: a crisp four-pointed star
      return cc;
    }
  }
  // flashes: crisp white crosses scattered in the crowd
  const fk = Math.floor(x / 26);
  const fj = Math.floor(y / 22);
  if (y > 60 && y < 210 && hash(fk, fj + 50) > 0.92) {
    const fx = (fk + 0.5) * 26 + (hash(fk, fj) - 0.5) * 12;
    const fy = (fj + 0.5) * 22;
    const dx = Math.abs(x - fx);
    const dy = Math.abs(y - fy);
    const star = (dx < 0.9 && dy < 5) || (dy < 0.9 && dx < 5) || len2(dx, dy) < 1.6;
    if (star) return hx('#f0f4ff');
    c = add3(c, hx('#a0b0ff'), Math.exp(-len2(dx, dy) / 4) * 0.5);
  }
  return c;
}

/** The canvas (a thin band, the spot's pool on it) and the ring's apron under its edge. */
function floor(x: number, y: number): RGB | null {
  if (y < CANVAS_Y) return null;
  if (y < APRON_Y) {
    let c = lerp3(hx('#8a8a98'), hx('#a8a8b8'), fbm(x * 0.1, y * 0.8, 2));
    if (fbm(x * 0.05 + 3, y * 0.5, 2) > 0.66) c = mul3(c, 0.82);
    c = mul3(c, 0.25);
    const pool = Math.exp(-Math.abs(x - POST_S[0] + 20) / 120);
    c = add3(c, hx('#ffe0a8'), pool * 0.75);
    c = add3(c, hx('#4a5aa8'), 0.15);
    if (y > APRON_Y - 1.6) c = add3(c, hx('#fff0d0'), 0.3 + pool * 0.5);
    return c;
  }
  // the apron: dark blue cloth hanging, folds, a printed band, lit near the post
  let c = lerp3(hx('#141a3a'), hx('#1e2650'), 0.5 + 0.5 * Math.sin(x * 0.21 + fbm(x * 0.05, y * 0.05, 2) * 3));
  if (y > APRON_Y + 8 && y < APRON_Y + 12) c = lerp3(c, hx('#c8a030'), 0.7);
  c = add3(c, hx('#ffc070'), Math.exp(-Math.abs(x - POST_S[0] + 20) / 110) * 0.25 * (1 - smooth(APRON_Y, H, y)));
  return c;
}

/** The cone of light in the haze: a soft shaft with crisp drifting dust. */
function coneLight(x: number, y: number, c: RGB): RGB {
  const k = coneAt(x, y);
  if (k <= 0) return c;
  const fade = 1 - 0.45 * smooth(0, CANVAS_Y, y);
  let o = add3(c, hx('#ffe4b0'), k * 0.3 * fade * (0.85 + 0.3 * fbm(x * 0.02, y * 0.01, 2)));
  // the dust: crisp specks in the beam
  const dk = hash(Math.floor(x / 3), Math.floor(y / 3));
  if (dk > 0.988) o = add3(o, hx('#fff6e0'), 0.6 * k);
  return o;
}

function backPx(x: number, y: number, o: Float32Array): void {
  const near = floor(x, y) ?? rope(x, y);
  put(o, near ? (y < CANVAS_Y ? coneLight(x, y, near) : near) : coneLight(x, y, hall(x, y)));
}

// ——— the impact, the bounce, the stars ———

const GLOVE_S = CAM.proj(GLOVE);
const HIT = CAM.proj([PZ.R + PZ.t + 0.06, -0.12, 0.12]);

/** The burst where the glove's knuckles hit the crust: a jagged star, white to gold, inked; squash lines. */
function burst(ctx: Ctx, x: number, y: number, r: number): void {
  glowAt(ctx, x, y, r * 2.6, '#ffe0a0', 0.35);
  ctx.save();
  ctx.beginPath();
  const n = 9;
  for (let i = 0; i < n * 2; i++) {
    const a = (i / (n * 2)) * TAU + 0.2;
    const rr = i % 2 ? r * 0.38 : r * (0.75 + 0.45 * hash(i, 31));
    if (i === 0) ctx.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    else ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  ctx.closePath();
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.55, '#fff2b0');
  g.addColorStop(1, '#ffb040');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
}

/** The glove's bounce: crisp arcs behind it (it's flying back to the right) and a little wobble line off the crust. */
function bounceLines(ctx: Ctx): void {
  ctx.save();
  ctx.lineCap = 'round';
  const [gx, gy] = GLOVE_S;
  for (const [dy, len, w] of [
    [-26, 40, 3],
    [-2, 52, 3.2],
    [22, 38, 2.6],
  ] as const) {
    for (const [lw, col] of [
      [w + 2.6, INK],
      [w, '#fff4dc'],
    ] as const) {
      ctx.beginPath();
      ctx.moveTo(gx + 64, gy + dy);
      ctx.quadraticCurveTo(gx + 64 + len * 0.5, gy + dy - 6, gx + 64 + len, gy + dy + 2);
      ctx.strokeStyle = col;
      ctx.lineWidth = lw;
      ctx.stroke();
    }
  }
  // the crust's wobble: two short curved ticks off its right edge
  for (const [dx, dy] of [
    [6, -34],
    [8, 34],
  ] as const) {
    for (const [lw, col] of [
      [4.4, INK],
      [2, '#fff4dc'],
    ] as const) {
      ctx.beginPath();
      ctx.arc(HIT[0] - 10 + dx, HIT[1] + dy, 10, dy < 0 ? -1.3 : 0.4, dy < 0 ? -0.4 : 1.3);
      ctx.strokeStyle = col;
      ctx.lineWidth = lw;
      ctx.stroke();
    }
  }
  ctx.restore();
}

/** A stun star: five points, gold, inked, a glint. */
function star(ctx: Ctx, x: number, y: number, r: number, rot: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i / 10) * TAU;
    const rr = i % 2 ? r * 0.45 : r;
    if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
    else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.lineJoin = 'round';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4.2;
  ctx.stroke();
  const g = ctx.createLinearGradient(-r, -r, r, r);
  g.addColorStop(0, '#fff8c0');
  g.addColorStop(0.45, '#ffd030');
  g.addColorStop(1, '#e08a10');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(-r * 0.2, -r * 0.3, r * 0.2, r * 0.1, -0.6, 0, TAU);
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.fill();
  ctx.restore();
}

/** The stars: three on an orbit over the glove's knuckles, a dotted path round them. */
function stars(ctx: Ctx): void {
  const cx = HIT[0] + 26;
  const cy = GLOVE_S[1] - 62;
  ctx.save();
  ctx.setLineDash([3, 4]);
  ctx.beginPath();
  ctx.ellipse(cx, cy, 52, 13, -0.1, 0, TAU);
  ctx.strokeStyle = 'rgba(255,240,190,0.7)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.restore();
  for (const [a, r] of [
    [3.5, 16],
    [5.6, 14],
    [1.3, 18],
  ] as const) star(ctx, cx + Math.cos(a) * 52, cy + Math.sin(a) * 13, r, a * 0.5);
}

const L = keyLight({ x: POST_S[0] - 30, y: -40, col: '#ffe0a8', reach: 300, dark: '#0a0a1c', fill: '#2a3068', hot: '#fffaf0', rimCol: '#ffeccc' });

export const CRUSTBUMPER_CARD: CardSceneSpec = {
  id: 'crustbumper',
  frame: 'window',
  motion: 'still',
  focus: { x: 300, y: 150, r: 122 },
  budget: 1.5 * 1048576,
  layers: [
    {
      id: 'back',
      draw: (ctx) => {
        pixels(ctx, { x: 0, y: 0, w: W, h: H }, backPx, 2);
        L.surround(ctx, 0.3);
        // the spot's pool on the canvas round the post's foot, and the post's shadow on it
        L.pool(ctx, POST_S[0] - 20, CANVAS_Y + 6, 190, 12, 0.8);
        L.pool(ctx, POST_S[0] - 24, CANVAS_Y + 8, 80, 6, 0.6);
        L.contact(ctx, POST_S[0], CANVAS_Y + 7, 30, 4, 0.8);
      },
    },
    {
      id: 'solids',
      draw: (ctx) => traceSolid(ctx, TBOX, 2, sample, (a, b) => (a === 0 || b === 0 ? 3.4 : (a === 1 && b === 3) || (a === 3 && b === 1) ? 1.4 : 2), hex(INK), 40),
    },
    {
      id: 'fx',
      draw: (ctx) => {
        bounceLines(ctx);
        burst(ctx, HIT[0] + 2, HIT[1], 20);
        stars(ctx);
      },
    },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.2, cool: 0.28, sat: 0.12 }),
  shade: L.shade({ w: W, h: H }, 0.28, 0.6),
};

registerCardScene(CRUSTBUMPER_CARD);
