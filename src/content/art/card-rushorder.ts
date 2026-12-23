// Rush Order's card (Rare: a still and one idle beat; the Rare gate's RO1, the rocket, rebuilt in Rare fix run 4,
// 2026-12-22). The card makes the counter's pizzas cheaper (and its rerolls dearer), so: a pizza box parcel-taped to a
// big firework rocket roars up out of a suburban back garden at a violet dusk, a SALE sticker slapped on its lid (−30%):
// the order rushed out, and cheaper. No foot.
//
// Lit with the kit's lighting pass (keyLight): the one light is the motor's flame, white-hot at the nozzle under the
// box, the hot spot of the picture. It lights the box's underside gold (a hard terminator where the bottom turns to
// the lid), the tube and the fins from below, the smoke's bellies orange and the fence and lawn round where it climbs
// from; the dusk is the fill (violet from above) and the moon a cool rim on the left.
//
// Far to near, per pixel: the sky (stars, a crescent moon), the rooftops and trees, the fence's boards, the hedge, the
// lawn; the smoke trail, each billow a lit lump with a crisp edge; then traced pixel by pixel with march.ts and inked:
// the rocket (a red paper tube with a gold spiral, a gold cone, three fins and its guide stick) and the pizza box taped
// to it (corrugated kraft card, a grease spot, two bands of parcel tape); its print and the sticker laid on the lid; the
// flame and the sparks. The beat (top): the motor kicks: the flame flares long, a spit of sparks, a fresh puff of smoke.

import { type CardSceneSpec } from '../../art/scene/card';
import { cardCache } from '../../art/scene/cardCache';
import { fireOver } from '../../art/scene/cardLive';
import { billows, fireJet } from '../../art/scene/fx';
import { keyLight } from '../../art/scene/keyLight';
import { glowFast } from '../../art/scene/kit';
import { type Sample, type V3, camera, cross, dot, march, norm, normalAt, reflect, traceSolid } from '../../art/scene/march';
import { type RGB, add3, fbm, hash, hex, lerp3, mul3, pixels, put, sat, smooth, vnoise } from '../../art/scene/pixels';
import { RARE_BUDGET, bump, rareLive, rise } from '../../art/scene/rare';
import { type Ctx, rgba } from '../../art/util';
import { type CardLive, registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
const INK = '#0a0614';
const HEX: Record<string, RGB> = {};
const hx = (h: string): RGB => (HEX[h] ??= hex(h));
const len2 = (a: number, b: number): number => Math.sqrt(a * a + b * b);

// ——— the camera (world: z up, y away; the box's middle at the origin), looking a little up at the rocket ———

const CAM = camera({ cx: 290, cy: 158, k: 610, pitch: -0.32, dist: 10 });
const EYE = CAM.eye;

/** The rocket's frame: its axis (A, nose up and leaning right), across the box (X) and the box's face normal (F,
 *  towards us, turned a little left so the box's right side shows). */
const TILT = 0.26;
const YAW = 0.2;
const A: V3 = norm([Math.sin(TILT), 0, Math.cos(TILT)]);
const X0: V3 = norm([Math.cos(TILT) * Math.cos(YAW), Math.sin(YAW), -Math.sin(TILT) * Math.cos(YAW)]);
const F: V3 = norm(cross(X0, A));
const X: V3 = norm(cross(A, F));
const PL = [0, 0, 0];
/** p in the rocket's frame: PL = [across, out of the box's face (towards us), along the axis]. */
function local(p: V3): void {
  PL[0] = dot(p, X);
  PL[1] = dot(p, F);
  PL[2] = dot(p, A);
}
const world = (x: number, f: number, a: number): V3 => [X[0] * x + F[0] * f + A[0] * a, X[1] * x + F[1] * f + A[1] * a, X[2] * x + F[2] * f + A[2] * a];

/** The tube (taped across the lid's left, in front of it: its axis at x = TUBE_X, f = TUBE_F), its radius and its
 *  ends; the cone; the box. */
const TUBE_R = 0.25;
const TUBE_X = -0.44;
const TUBE_F = 0.25 + 0.17 + 0.005;
const TUBE_Z0 = -1.36;
const TUBE_Z1 = 1.12;
const CONE_Z = 1.78;
const BOX = { hx: 0.96, hf: 0.17, hz: 0.96 };
const TAPE_Z = [-0.56, 0.58];
const NOZ: V3 = world(TUBE_X, TUBE_F, TUBE_Z0 - 0.04);
/** The flame's heart a little under the nozzle: the light. */
const FLAME: V3 = world(TUBE_X, TUBE_F, TUBE_Z0 - 0.38);

function boxD(x: number, f: number, z: number, g = 0): number {
  const qx = Math.abs(x) - BOX.hx - g + 0.025;
  const qy = Math.abs(f) - BOX.hf - g + 0.025;
  const qz = Math.abs(z) - BOX.hz - g + 0.025;
  return Math.sqrt(Math.max(qx, 0) ** 2 + Math.max(qy, 0) ** 2 + Math.max(qz, 0) ** 2) + Math.min(Math.max(qx, qy, qz), 0) - 0.025;
}
function tubeD(x: number, f: number, z: number, g = 0): number {
  const r = len2(x - TUBE_X, f - TUBE_F) - TUBE_R - g;
  return Math.max(r, TUBE_Z0 - z, z - TUBE_Z1);
}
function coneD(x: number, f: number, z: number): number {
  const h = CONE_Z - TUBE_Z1;
  const t = sat((z - TUBE_Z1) / h);
  const rr = (TUBE_R + 0.03) * (1 - t) ** 0.85;
  return Math.max(len2(x - TUBE_X, f - TUBE_F) - rr, TUBE_Z1 - 0.02 - z, z - CONE_Z) * 0.8;
}
/** The fins: three thin plates round the tube's foot, a third of a turn apart (one towards us). */
const FINS = [Math.PI / 2, Math.PI / 2 + (Math.PI * 2) / 3, Math.PI / 2 - (Math.PI * 2) / 3];
function finD(x: number, f: number, z: number): number {
  const fx = x - TUBE_X;
  const ff = f - TUBE_F;
  let d = 1e9;
  for (const a of FINS) {
    const c = Math.cos(a);
    const s = Math.sin(a);
    const rad = fx * c + ff * s;
    const th = Math.abs(-fx * s + ff * c) - 0.018;
    // a swept triangle: from the tube out to 0.42 at its foot, up to nothing at z −0.7
    const zz = z - (TUBE_Z0 - 0.06);
    const out = rad - TUBE_R;
    const reach = 0.42 * sat(1 - zz / 0.66) - 0.1 * sat(-zz / 0.1);
    const tri = Math.max(-out, out - reach, -zz, zz - 0.66);
    d = Math.min(d, Math.max(tri, th));
  }
  return d;
}
/** The guide stick: down from the tube's left side, out of the bottom of the picture. */
const STICK_A: V3 = [TUBE_X - TUBE_R - 0.05, TUBE_F - 0.04, -0.2];
const STICK_B: V3 = [TUBE_X - TUBE_R - 0.05, TUBE_F - 0.04, -5.2];
function stickD(x: number, f: number, z: number): number {
  const t = sat((z - STICK_A[2]) / (STICK_B[2] - STICK_A[2]));
  return len2(x - STICK_A[0], f - STICK_A[1]) - 0.04 + 0 * t;
}
function tapeD(x: number, f: number, z: number): number {
  let d = 1e9;
  for (const tz of TAPE_Z) {
    const hull = Math.min(boxD(x, f, z, 0.014), tubeD(x, f, z, 0.014), Math.max(Math.abs(x - TUBE_X) - 0.22, f - TUBE_F, -f) - 0.014);
    d = Math.min(d, Math.max(hull, Math.abs(z - tz) - 0.075));
  }
  return d;
}

const DD = [0, 0];
/** The rocket's distance; DD gets [distance, part]: 1 box, 2 tube, 3 cone, 4 fins, 5 stick, 6 tape. */
function sdf(p: V3): number {
  local(p);
  const x = PL[0];
  const f = PL[1];
  const z = PL[2];
  const bound = Math.max(len2(x, f - 0.2) - 1.6, Math.abs(z - 0.2) - 1.9);
  if (bound > 0.3 && z > -1.6) {
    DD[0] = bound;
    DD[1] = 0;
    return bound;
  }
  let best = boxD(x, f, z);
  let id = 1;
  const parts = [tubeD(x, f, z), coneD(x, f, z), finD(x, f, z), z < -0.1 ? stickD(x, f, z) : 1e9, tapeD(x, f, z)];
  for (let i = 0; i < parts.length; i++) {
    if (parts[i] < best) {
      best = parts[i];
      id = i + 2;
    }
  }
  DD[0] = best;
  DD[1] = id;
  return best;
}

// ——— light ———

const FIRE_C: RGB = [1.6, 0.95, 0.42];
const DUSK_C: RGB = [0.34, 0.26, 0.6];
const MOON: V3 = norm([-0.75, 0.25, 0.55]);
const MOON_C: RGB = [0.55, 0.62, 0.95];
/** The fire's bounce off the smoke it lights, below and in front: warm on everything turned down towards us. */
const BOUNCE: V3 = norm([-0.25, -0.75, -0.6]);
const BOUNCE_C: RGB = [1.0, 0.5, 0.22];

/** The flame's light at p (normal n): a point light, a crisp terminator, falling with distance. */
function fireAt(p: V3, n: V3): number {
  const dx = FLAME[0] - p[0];
  const dy = FLAME[1] - p[1];
  const dz = FLAME[2] - p[2];
  const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
  const nl = (n[0] * dx + n[1] * dy + n[2] * dz) / d;
  const k = sat((nl + 0.03) / 0.08);
  if (k <= 0) return 0;
  return k * (0.3 + 0.7 * Math.max(0, nl)) * (2.6 / (1 + d * d * 0.8)) * fireShadow(p, n, [dx / d, dy / d, dz / d], d);
}

/** The rocket's own shadow from the flame: 1 lit … 0 shaded (the tube's and the fins' shadows up the lid). */
function fireShadow(p: V3, n: V3, l: V3, dist: number): number {
  const o: V3 = [p[0] + n[0] * 0.01, p[1] + n[1] * 0.01, p[2] + n[2] * 0.01];
  let res = 1;
  let t = 0.02;
  const save0 = PL[0];
  const save1 = PL[1];
  const save2 = PL[2];
  for (let i = 0; i < 36 && t < dist - 0.15; i++) {
    const h = sdf([o[0] + l[0] * t, o[1] + l[1] * t, o[2] + l[2] * t]);
    if (h < 0.0008) {
      res = 0;
      break;
    }
    res = Math.min(res, (14 * h) / t);
    t += Math.max(0.01, h);
  }
  PL[0] = save0;
  PL[1] = save1;
  PL[2] = save2;
  return smooth(0, 1, res);
}

function lightUp(alb: RGB, p: V3, n: V3, rd: V3, gloss = 0): RGB {
  const fire = fireAt(p, n);
  const dusk = 0.22 + 0.36 * Math.max(0, n[2]);
  const nv = Math.max(0, -dot(n, rd));
  const moon = (1 - nv) ** 2 * Math.max(0, dot(n, MOON)) * 1.3;
  const bn = (0.2 + 0.8 * Math.max(0, dot(n, BOUNCE))) * (1.25 / (1 + ((p[2] + 1.5) * 0.9) ** 2));
  let c: RGB = [
    255 * (alb[0] * (FIRE_C[0] * fire + DUSK_C[0] * dusk + BOUNCE_C[0] * bn) + MOON_C[0] * moon * 0.5),
    255 * (alb[1] * (FIRE_C[1] * fire + DUSK_C[1] * dusk + BOUNCE_C[1] * bn) + MOON_C[1] * moon * 0.5),
    255 * (alb[2] * (FIRE_C[2] * fire + DUSK_C[2] * dusk + BOUNCE_C[2] * bn) + MOON_C[2] * moon * 0.5),
  ];
  // the flame's rim: a hot line along the edges turned towards it
  const toF = norm([FLAME[0] - p[0], FLAME[1] - p[1], FLAME[2] - p[2]]);
  const near = 2.2 / (1 + ((p[2] - FLAME[2]) * 0.8) ** 2);
  c = add3(c, [255, 170, 80], (1 - nv) ** 2.5 * Math.max(0, dot(n, toF)) * near);
  if (gloss) {
    const rf = reflect(rd, n);
    const s = Math.max(0, dot(rf, toF));
    c = add3(c, [255, 200, 130], gloss * smooth(0.9, 0.97, s));
    c = add3(c, [150, 160, 230], gloss * 0.4 * smooth(0.85, 0.95, dot(rf, MOON)));
  }
  return c;
}

// ——— shading ———

function shadeBox(p: V3, rd: V3, n: V3): Sample {
  const x = PL[0];
  const f = PL[1];
  const z = PL[2];
  const nf = dot(n, F);
  const nz = dot(n, A);
  const face = nf > 0.7;
  // the lid white card (fibres, blotches), the box's sides bare kraft with the corrugation's flutes
  let alb: RGB = face ? lerp3(hx('#e6dccb'), hx('#f6f0e4'), fbm(x * 3 + 4, z * 3, 3)) : lerp3(hx('#b8844c'), hx('#d0a060'), fbm(x * 3 + 4, z * 3, 3));
  alb = mul3(alb, 0.9 + 0.16 * fbm(x * 40, z * 6, 2));
  if (!face) {
    const along = Math.abs(nz) > 0.7 ? x : z;
    const across = Math.abs(nz) > 0.7 ? f : f;
    // the corrugated card's flutes, showing at its cut edges: ridges across the edge, a liner either side
    const flute = Math.abs(Math.sin(along * 95));
    const liner = Math.abs(across) > BOX.hf * 0.72;
    alb = liner ? mul3(alb, 1.08) : mul3(alb, 0.62 + 0.5 * flute);
    void nz;
  }
  // the lid's seam: a crease 0.12 in from its edge, and the grease spot that soaked through
  if (face) {
    const e = Math.min(BOX.hx - Math.abs(x), BOX.hz - Math.abs(z));
    if (Math.abs(e - 0.1) < 0.008) alb = mul3(alb, 0.72);
    const gs = len2((x + 0.55) / 1.2, z + 0.68) + 0.04 * vnoise(x * 12, z * 12);
    alb = lerp3(alb, hx('#b88a50'), 0.7 * smooth(0.22, 0.14, gs));
    alb = lerp3(alb, hx('#9a6a38'), 0.5 * smooth(0.16, 0.13, gs) * smooth(0.12, 0.16, gs));
    // the tube's own contact: a dark line where it lies on the lid
    alb = mul3(alb, 1 - 0.55 * smooth(TUBE_R + 0.12, TUBE_R - 0.02, Math.abs(x - TUBE_X)));
    // the lid's edges: dented and grubby
    alb = mul3(alb, 1 - 0.12 * smooth(0.12, 0.0, e) * vnoise(x * 20, z * 20));
    // scuffs
    if (vnoise(x * 18, z * 18 + 7) > 0.8) alb = mul3(alb, 0.9);
  }
  alb = mul3(alb, 1 / 255);
  const c = lightUp(alb, p, n, rd);
  return { id: 1, c };
}

function shadeTube(p: V3, rd: V3, n: V3, cone: boolean): Sample {
  const x = PL[0];
  const f = PL[1] - TUBE_F;
  const z = PL[2];
  const ang = Math.atan2(f, x - TUBE_X);
  let alb: RGB;
  let gloss = 0.5;
  if (cone) {
    // gold foil, crinkled
    alb = lerp3(hx('#d89a28'), hx('#ffe08a'), fbm(ang * 3, z * 9, 3));
    gloss = 0.9;
  } else {
    // red paper wound in a spiral, a gold band spiralling with it, its seam
    const sp = ((ang / (Math.PI * 2) + z * 0.9) % 1 + 1) % 1;
    alb = sp < 0.18 ? lerp3(hx('#e8b030'), hx('#ffd868'), sp / 0.18) : lerp3(hx('#c8201c'), hx('#e03a2a'), fbm(ang * 4, z * 7, 2));
    if (Math.abs(sp - 0.18) < 0.012 || sp < 0.012) alb = mul3(alb, 0.6);
    // scorch at its foot
    alb = lerp3(alb, hx('#2a120a'), smooth(TUBE_Z0 + 0.25, TUBE_Z0, z) * 0.85);
    alb = mul3(alb, 0.92 + 0.12 * fbm(ang * 30, z * 4, 2));
  }
  return { id: cone ? 3 : 2, c: lightUp(mul3(alb, 1 / 255), p, n, rd, gloss) };
}

function sample(x: number, y: number): Sample | null {
  const rd = CAM.ray(x, y);
  const t = march(sdf, EYE, rd, 6, 16, 0.0009, 160);
  if (t < 0) return null;
  const p: V3 = [EYE[0] + rd[0] * t, EYE[1] + rd[1] * t, EYE[2] + rd[2] * t];
  sdf(p);
  const id = DD[1];
  const n = normalAt(sdf, p, 0.0015);
  local(p);
  if (id === 1) return shadeBox(p, rd, n);
  if (id === 2 || id === 3) return shadeTube(p, rd, n, id === 3);
  if (id === 4) {
    // the fins: card painted gold-and-red, scorched at their roots
    const alb = lerp3(hx('#e8b030'), hx('#3a1a0a'), smooth(TUBE_Z0 + 0.3, TUBE_Z0, PL[2]) * 0.7);
    return { id, c: lightUp(mul3(alb, 1 / 255), p, n, rd, 0.3) };
  }
  if (id === 5) {
    const alb = lerp3(hx('#8a6a42'), hx('#b8925a'), fbm(PL[2] * 6, 3, 2));
    return { id, c: lightUp(mul3(alb, 1 / 255), p, n, rd) };
  }
  // parcel tape: glossy tan film, its edge a little darker, a stretch crease or two
  const z = PL[2];
  const tz = Math.abs(z - TAPE_Z[0]) < 0.12 ? TAPE_Z[0] : TAPE_Z[1];
  const edge = smooth(0.06, 0.075, Math.abs(z - tz));
  let alb: RGB = lerp3(hx('#c89048'), hx('#9a6428'), edge * 0.7);
  // stretch creases across it, and the card's colour through the film
  if (Math.abs(((PL[0] * 7 + z * 3) % 1 + 1) % 1 - 0.5) < 0.04) alb = mul3(alb, 0.82);
  let c = lightUp(mul3(alb, 1 / 255), p, n, rd, 1.6);
  // the film's sheen: a broad glossy band along it
  c = add3(c, [255, 220, 170], 0.22 * smooth(0.04, 0.0, Math.abs(z - tz + 0.03)));
  return { id: 6, c };
}

function inkW(a: number, b: number): number {
  if (a === 0 || b === 0) return 2.4;
  if (a === 6 || b === 6) return 1.1;
  return 1.6;
}

// ——— the garden at dusk, per pixel ———

const HZ = 196;
const FENCE_TOP = 168;
const LAWN = 214;
/** The flame on the card (the light), and the nozzle. */
const FL = CAM.proj(FLAME);
const NZ = CAM.proj(NOZ);
/** The rocket's axis on the card, from the nozzle back along the flame (unit). */
const AX = (() => {
  const a = CAM.proj(world(0, TUBE_F, TUBE_Z0));
  const b = CAM.proj(world(0, TUBE_F, TUBE_Z0 - 1));
  const l = len2(b[0] - a[0], b[1] - a[1]);
  return [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
})();
/** The flame's light on the scenery round it (0…1), by distance on the card. */
const fireK = (x: number, y: number, reach = 190): number => 1 / (1 + ((x - FL[0]) ** 2 + ((y - FL[1]) * 1.3) ** 2) / (reach * reach));

/** The rooftops' height across the card: gables of the houses beyond the fence. */
function roofY(x: number): number {
  const HOUSES = [
    [-20, 90, 128],
    [80, 150, 142],
    [170, 230, 120],
    [250, 330, 136],
    [340, 400, 126],
    [410, 480, 146],
    [490, 580, 132],
  ];
  let y = HZ;
  for (const [a, b, top] of HOUSES) {
    if (x < a || x > b) continue;
    const m = (a + b) / 2;
    const half = (b - a) / 2;
    const yy = top + (Math.abs(x - m) / half) * 22;
    y = Math.min(y, yy);
  }
  return y;
}

function gardenPx(x: number, y: number, o: Float32Array): void {
  let c: RGB;
  const fk = fireK(x, y);
  if (y < LAWN) {
    // the sky: deep indigo overhead to violet, a rose band at the horizon; stars
    const t = sat(y / HZ);
    c = t < 0.6 ? lerp3(hx('#120a30'), hx('#3a2470'), t / 0.6) : lerp3(hx('#3a2470'), hx('#b06088'), (t - 0.6) / 0.4);
    const st = hash(Math.floor(x), Math.floor(y));
    if (st > 0.996 && y < 130) c = add3(c, [255, 250, 230], (st - 0.996) * 200 * (1 - t));
    // a long thin cloud lit rose from below
    const cl = fbm(x * 0.012, y * 0.06, 4) * smooth(40, 90, y) * smooth(150, 110, y);
    c = lerp3(c, hx('#7a4a90'), smooth(0.5, 0.6, cl) * 0.6);
    // the trees beyond: two round crowns
    const tr = Math.min(len2((x - 60) / 1.1, y - 150) - 44, len2((x - 520) / 1.2, y - 140) - 40) + 8 * (fbm(x * 0.08, y * 0.08, 3) - 0.5);
    if (tr < 0) c = lerp3(hx('#140c22'), hx('#2a1a3a'), fbm(x * 0.2, y * 0.2, 2) * 0.6);
    // the rooftops: dark gables, a chimney or two, warm windows
    const ry = roofY(x);
    const chim = (Math.abs(x - 112) < 6 && y > 118) || (Math.abs(x - 300) < 5 && y > 116) || (Math.abs(x - 455) < 6 && y > 124);
    if (y > ry || chim) {
      c = lerp3(hx('#1a1030'), hx('#261840'), fbm(x * 0.1, y * 0.1, 2));
      // tiles in rows
      if (y > ry && ((y - ry) % 5) < 0.9) c = mul3(c, 0.8);
      const wx = ((x + 8) % 38) - 19;
      const wy = y - (ry + 14);
      if (Math.abs(wx) < 5 && wy > 0 && wy < 9 && hash(Math.floor((x + 8) / 38), 3) > 0.45 && y < FENCE_TOP) c = lerp3(hx('#ffc860'), hx('#ff9a40'), wy / 9);
    }
    // the fence: weathered boards, grain and knots, their tops cut to a point, lit by the fire
    if (y > FENCE_TOP - 4) {
      const bw = 15;
      const bi = Math.floor(x / bw);
      const bx = x - bi * bw;
      const tip = FENCE_TOP - 4 + Math.abs(bx - bw / 2) * 0.6;
      if (y > tip) {
        const grain = fbm(bx * 0.6 + bi * 13, y * 0.05, 3);
        let alb = lerp3(hx('#6a5048'), hx('#8a6e5a'), hash(bi, 7) * 0.6 + grain * 0.5);
        if (Math.abs(((grain * 9) % 1) - 0.5) < 0.06) alb = mul3(alb, 0.82);
        const knot = len2(bx - 7, y - (182 + hash(bi, 9) * 20));
        if (knot < 2.2 && hash(bi, 11) > 0.6) alb = mul3(alb, 0.55);
        if (bx < 1.2) alb = mul3(alb, 0.35);
        if (bx > bw - 2) alb = mul3(alb, 0.75);
        // the rail behind
        if (Math.abs(y - 192) < 3) alb = mul3(alb, 0.8);
        c = [alb[0] * (0.28 + 1.0 * fk), alb[1] * (0.24 + 0.72 * fk), alb[2] * (0.38 + 0.45 * fk)];
        if (y < tip + 1.5) c = add3(c, [255, 170, 90], 0.5 * fk);
      }
    }
    // the hedge along the fence's foot: a bumpy top, leaves catching the fire
    const ht = 200 + 6 * fbm(x * 0.05, 3, 3) + 4 * Math.sin(x * 0.09);
    if (y > ht) {
      const lf = fbm(x * 0.35, y * 0.35, 3);
      const alb = lerp3(hx('#1a3a22'), hx('#3e6a34'), lf);
      c = [alb[0] * (0.4 + 1.1 * fk), alb[1] * (0.45 + 0.7 * fk), alb[2] * (0.6 + 0.4 * fk)];
      if (lf > 0.66) c = add3(c, [255, 160, 80], 0.25 * fk);
    }
  } else {
    // the lawn: blades in stripes, the fire's pool on it under the rocket
    const t = (y - LAWN) / (H - LAWN);
    const blade = fbm(x * 0.9, y * 0.12, 2);
    const stripe = Math.floor((x - 280) / (40 + t * 60) + 50) % 2;
    let alb = lerp3(hx('#2e4a2a'), hx('#4a6a36'), 0.4 + 0.4 * blade);
    if (stripe) alb = mul3(alb, 0.88);
    alb = mul3(alb, 0.85 + 0.25 * fbm(x * 0.05, y * 0.1, 2));
    const pool = fireK(x, y, 230);
    c = [alb[0] * (0.42 + 1.4 * pool), alb[1] * (0.48 + 0.95 * pool), alb[2] * (0.75 + 0.45 * pool)];
    // the scorched patch where it left, at the lawn's foot, under the stick
    const sc = len2((x - 200) / 2.2, y - 300) + 6 * vnoise(x * 0.1, y * 0.1);
    if (sc < 22) c = mul3(c, 0.55);
  }
  put(o, c);
}

/** The crescent moon, high at the left, with a soft halo. */
function moon(ctx: Ctx): void {
  glowFast(ctx, 86, 58, 40, '#c8c0ff', 0.25);
  pixels(ctx, { x: 70, y: 42, w: 32, h: 32 }, (x, y, o) => {
    const a = len2(x - 86, y - 58);
    const b = len2(x - 93, y - 53);
    if (a > 12 || b < 11) return;
    const e = Math.min(12 - a, b - 11);
    put(o, lerp3(hx('#fff8e0'), hx('#d8d0f0'), sat((x - 74) / 20)), sat(e * 2));
  }, 3);
}

// ——— the smoke: billows along the trail, each lit by the fire on the side towards it ———

interface Puff {
  x: number;
  y: number;
  r: number;
  z: number;
}
/** The smoke: a column of billows down from the flame's tip into the launch cloud it has raised, a bank of big
 *  lumps rolling out both ways along the lawn's foot (biggest under the flame, lit orange there). */
const PUFFS: Puff[] = (() => {
  const out: Puff[] = [];
  const sx = NZ[0] + AX[0] * 50;
  const sy = NZ[1] + AX[1] * 50;
  for (let i = 0; i < 5; i++) {
    const t = i / 4;
    out.push({ x: sx + AX[0] * 30 * t + (hash(i, 1) - 0.5) * 6, y: sy + 4 + t * 26, r: 8 + t * 12, z: 1 - t * 0.3 });
  }
  for (let i = 0; i < 17; i++) {
    const t = i / 16;
    const x = 40 + t * 470 + (hash(i, 2) - 0.5) * 20;
    const near = Math.exp(-(((x - sx) / 150) ** 2));
    out.push({ x, y: 302 - near * 16 + (hash(i, 3) - 0.5) * 10, r: 16 + near * 20 + hash(i, 4) * 18, z: hash(i, 5) * 0.8 - 0.4 + near * 0.4 });
    // a lump riding on its back
    if (hash(i, 6) > 0.45) out.push({ x: x + (hash(i, 7) - 0.5) * 26, y: 284 - near * 20 + hash(i, 8) * 8, r: 10 + near * 12 + hash(i, 9) * 8, z: -0.6 + hash(i, 10) * 0.4 });
  }
  return out.sort((a, b) => a.z - b.z);
})();
const SMOKE_BOX = { x: 0, y: 220, w: W, h: H - 220 };

function smokePx(x: number, y: number, o: Float32Array): void {
  // the nearest billow surface here (the one in front)
  let best = -1;
  let bz = -1e9;
  let nx = 0;
  let ny = 0;
  let nz = 0;
  let edge = 0;
  for (let i = 0; i < PUFFS.length; i++) {
    const p = PUFFS[i];
    const dx = x - p.x;
    const dy = y - p.y;
    if (Math.abs(dx) > p.r * 1.25 || Math.abs(dy) > p.r * 1.25) continue;
    const a = Math.atan2(dy, dx);
    const rr = p.r * (1 + 0.07 * Math.sin(a * 6 + i) + 0.05 * Math.sin(a * 11 + i * 2));
    const d2 = dx * dx + dy * dy;
    if (d2 >= rr * rr) continue;
    const h = Math.sqrt(rr * rr - d2);
    const zz = p.z * 30 + h;
    if (zz > bz) {
      bz = zz;
      best = i;
      nx = dx / rr;
      ny = dy / rr;
      nz = h / rr;
      edge = rr - Math.sqrt(d2);
    }
  }
  if (best < 0) return;
  // a soft cauliflower surface: small bumps over the lump
  const bmp = fbm(x * 0.14 + best, y * 0.14, 3) - 0.5;
  const n = norm([nx + bmp * 0.35, ny + bmp * 0.35, nz]);
  const p = PUFFS[best];
  // the fire: from the flame's tip, out of the picture plane a little
  const lx = FL[0] - x;
  const ly = FL[1] + 20 - y;
  const ll = len2(lx, ly) + 1e-6;
  const L3 = norm([lx / ll, ly / ll, 0.6]);
  const nl = dot(n, L3);
  const fire = sat((nl + 0.05) / 0.15) * (0.35 + 0.65 * Math.max(0, nl)) * fireK(x, y, 110) * 3.2;
  // the dusk from above (violet), the lawn's dark below
  const sky = 0.18 + 0.4 * Math.max(0, -n[1]) + 0.12 * n[2];
  const alb: RGB = [0.78, 0.76, 0.84];
  let c: RGB = [255 * alb[0] * (FIRE_C[0] * fire + 0.5 * sky), 255 * alb[1] * (FIRE_C[1] * fire + 0.44 * sky), 255 * alb[2] * (FIRE_C[2] * fire + 0.78 * sky)];
  // the older smoke thinner, the sky through it
  const old = sat(Math.abs(p.x - NZ[0]) / 260);
  // a crisp but soft edge (antialiased over a unit), a faint darker line where a lump overlaps the one behind
  c = lerp3(c, hx('#4a3a66'), 0.18 * sat(1 - edge * 0.5));
  // its heart glowing where the flame is inside it
  c = add3(c, [255, 150, 60], 0.6 * fireK(x, y, 60) * nz);
  put(o, c, sat(edge * 0.9) * (0.97 - 0.3 * old));
}

// ——— the flame, the sparks ———


/** The flame along the rocket's axis down from the nozzle (card units), `k` its length (1 at rest). */
function flame(ctx: Ctx, k: number, a = 1, seed = 0): void {
  const len = 58 * k;
  const wid = 19 * (0.85 + 0.15 * k);
  const box = { x: NZ[0] - 40, y: NZ[1] - 6, w: 80, h: len + 16 };
  pixels(ctx, box, (x, y, o) => {
    const dx = x - NZ[0];
    const dy = y - NZ[1];
    const along = (dx * AX[0] + dy * AX[1]) / len;
    const across = (dx * -AX[1] + dy * AX[0]) / wid;
    if (along < -0.08 || along > 1.05) return;
    // a teardrop: widest a quarter down, tapering to a flickering tip
    const prof = Math.sqrt(sat(along + 0.08)) * (1 - along) ** 0.9 * 1.5;
    const flick = 0.12 * (vnoise(along * 8 + seed, across * 2) - 0.5);
    const e = prof + flick - Math.abs(across);
    if (e < -0.05) return;
    const core = sat(1 - Math.abs(across) / (prof * 0.45 + 0.01)) * (1 - along);
    let c: RGB = lerp3(hx('#ff4a10'), hx('#ffb030'), sat(e * 3));
    c = lerp3(c, [330, 300, 240], core);
    put(o, c, sat((e + 0.05) * 12) * a * (1 - 0.6 * smooth(0.6, 1.05, along)));
  }, 2);
}

/** Sparks in the still: gold streaks thrown off the flame, falling and cooling along the trail. */
function sparks(ctx: Ctx): void {
  ctx.lineCap = 'round';
  for (let i = 0; i < 26; i++) {
    // thrown out of the flame's tip on an arc, falling as it cools: its point at time t along the arc, and a moment
    // before (its tail)
    const a = (hash(i, 22) - 0.5) * 2.4;
    const v = 60 + hash(i, 23) * 90;
    const t = 0.15 + hash(i, 21) * 0.85;
    const dx = AX[0] * Math.cos(a) - AX[1] * Math.sin(a);
    const dy = AX[0] * Math.sin(a) + AX[1] * Math.cos(a);
    const at = (tt: number): [number, number] => [NZ[0] + AX[0] * 50 + dx * v * tt, NZ[1] + AX[1] * 50 + dy * v * tt + 70 * tt * tt];
    const [sx, sy] = at(t);
    const [qx, qy] = at(t - 0.06);
    const hot = 1 - t;
    glowFast(ctx, sx, sy, 4 + hot * 6, '#ffa040', 0.25 + 0.3 * hot);
    ctx.strokeStyle = rgba('#ff9a30', 0.7);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(qx, qy);
    ctx.lineTo(sx, sy);
    ctx.stroke();
    ctx.fillStyle = hot > 0.4 ? '#fff6d0' : '#ffc060';
    ctx.beginPath();
    ctx.arc(sx, sy, 0.9 + hot * 0.9, 0, Math.PI * 2);
    ctx.fill();
  }
}

// ——— the lid's print and the sticker, laid on the box's face ———

/** The box's face on the card, as an affine map from its own (x, z) in −1…1 (the face's corners). */
function onFace(ctx: Ctx, fn: () => void): void {
  const o = CAM.proj(world(0, BOX.hf, 0));
  const ex = CAM.proj(world(BOX.hx, BOX.hf, 0));
  const ez = CAM.proj(world(0, BOX.hf, BOX.hz));
  ctx.save();
  ctx.transform(ex[0] - o[0], ex[1] - o[1], -(ez[0] - o[0]), -(ez[1] - o[1]), o[0], o[1]);
  // (the face's own units now: x across, y down its face, both −1…1)
  fn();
  ctx.restore();
}

function print(ctx: Ctx): void {
  // the printed lid: a red roundel with a pizza in it and PIZZA under, multiplied into the lit card
  onFace(ctx, () => {
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    const RX = 0.42;
    const RY = -0.56;
    ctx.fillStyle = '#d0402a';
    ctx.beginPath();
    ctx.arc(RX, RY, 0.34, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f4e8d0';
    ctx.beginPath();
    ctx.arc(RX, RY, 0.25, 0, Math.PI * 2);
    ctx.fill();
    // a slice in the roundel, point down, its crust across the top
    ctx.fillStyle = '#d0402a';
    ctx.beginPath();
    ctx.moveTo(RX - 0.2, RY - 0.13);
    ctx.lineTo(RX + 0.2, RY - 0.13);
    ctx.lineTo(RX, RY + 0.22);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#e8a040';
    ctx.fillRect(RX - 0.22, RY - 0.2, 0.44, 0.08);
    ctx.font = 'bold 0.26px Fredoka, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#b0281c';
    ctx.fillText('PIZZA', RX, -0.12);
    ctx.restore();
  });
}

/** The SALE sticker: a gold starburst slapped on the lid's right, −30% on it, its edge lifting a little. */
const STICKER = { x: 0.46, y: 0.5, r: 0.46, rot: -0.2 };
function sticker(ctx: Ctx): void {
  onFace(ctx, () => {
    ctx.translate(STICKER.x, STICKER.y);
    ctx.rotate(STICKER.rot);
    const R = STICKER.r;
    const star = new Path2D();
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * Math.PI * 2;
      const r = i % 2 ? R * 0.84 : R;
      if (i) star.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      else star.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    star.closePath();
    // its shadow on the card, then the paper: lit warm from below by the flame, cooler up top
    ctx.save();
    ctx.translate(0.03, 0.04);
    ctx.fillStyle = 'rgba(30, 10, 0, 0.45)';
    ctx.fill(star);
    ctx.restore();
    const g = ctx.createLinearGradient(0, -R, 0, R);
    g.addColorStop(0, '#d89a10');
    g.addColorStop(0.5, '#ffc81a');
    g.addColorStop(1, '#fff080');
    ctx.fillStyle = g;
    ctx.fill(star);
    ctx.lineWidth = 0.055;
    ctx.strokeStyle = INK;
    ctx.stroke(star);
    // a red ring and the price cut
    ctx.strokeStyle = '#b8100c';
    ctx.lineWidth = 0.045;
    ctx.beginPath();
    ctx.arc(0, 0, R * 0.7, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#b8100c';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 0.12px Fredoka, sans-serif';
    ctx.fillText('SALE', 0, -0.17);
    ctx.font = 'bold 0.24px Fredoka, sans-serif';
    ctx.fillText('30%', 0.035, 0.07);
    // the minus, drawn (a font's minus sign can fall back to another face)
    ctx.fillRect(-0.27, 0.05, 0.075, 0.035);
    // a glint along its lower edge, lit by the flame
    ctx.strokeStyle = 'rgba(255, 250, 220, 0.8)';
    ctx.lineWidth = 0.025;
    ctx.beginPath();
    ctx.arc(0, 0, R * 0.9, 0.5, 2.3);
    ctx.stroke();
  });
}

/** The rocket's sprite: it and its stick (run on past the frame's foot, so a jolt up shows no end), its flame. */
const ROCKET_BOX = { x: 150, y: 22, w: 270, h: 296 };

const L = keyLight({ x: FL[0], y: FL[1], col: '#ffa040', reach: 260, dark: '#0a0618', fill: '#3a2a6a', hot: '#fff6d8', rimCol: '#ffd090' });

export const RUSHORDER_CARD: CardSceneSpec = {
  id: 'rushorder',
  frame: 'window',
  motion: 'idle',
  focus: { x: 290, y: 150, r: 122 },
  budget: RARE_BUDGET,
  layers: [
    {
      id: 'garden',
      draw: (ctx) => {
        pixels(ctx, { x: 0, y: 0, w: W, h: H }, gardenPx, 1);
        moon(ctx);
        L.surround(ctx, 0.75);
      },
    },
    {
      id: 'smoke',
      draw: (ctx) => {
        pixels(ctx, SMOKE_BOX, smokePx, 2);
        L.bloom(ctx, 0.55, 60);
        glowFast(ctx, NZ[0] + AX[0] * 14, NZ[1] + AX[1] * 14, 34, '#fff0c0', 0.7);
      },
    },
    // the sparks as the still holds them, over the smoke (live they fly: rushAmbient)
    { id: 'sparks', motion: 'sprite', stillOnly: true, box: { x: 60, y: 150, w: 360, h: 150 }, draw: (ctx) => sparks(ctx) },
    {
      id: 'rocket',
      motion: 'sprite',
      box: ROCKET_BOX,
      draw: (ctx) => {
        traceSolid(ctx, { x: ROCKET_BOX.x, y: ROCKET_BOX.y, w: ROCKET_BOX.w, h: H - ROCKET_BOX.y }, 2, sample, inkW, hex(INK), 40);
        print(ctx);
        sticker(ctx);
        flame(ctx, 1);
      },
    },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.12, cool: 0.18, sat: 0.1 }),
  shade: L.shade({ w: W, h: H }, 0.4, 0.4),
};

// ——— the ambient: the motor roaring all loop ———

const TAU = Math.PI * 2;
/** The fire's billows: the card's own (counted in its budget, let go with its caches), small. */
const C = cardCache('rushorder');
const BILLOWS = { cache: C.map<string, HTMLCanvasElement[]>(), size: 32 };
/** The exhaust's colours, white-hot at the nozzle to deep red (the still's flame's). */
const EXHAUST = ['#fffbe8', '#ffe8a0', '#ffb030', '#ff6a18', '#c8320e'];
/** The guide stick on the card (from the tube down out of the frame): the smoke keeps off it (it's in front). */
const STICK = [CAM.proj(world(STICK_A[0], STICK_A[1], STICK_A[2])), CAM.proj(world(STICK_B[0], STICK_B[1], STICK_B[2]))];
/** A soft round puff of smoke (a radial fade, squashed to `sq` tall). */
function softPuff(ctx: Ctx, x: number, y: number, r: number, sq: number, col: string, a: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, sq);
  const g = ctx.createRadialGradient(0, -r * 0.2, 0, 0, 0, r);
  g.addColorStop(0, rgba(col, a));
  g.addColorStop(0.6, rgba(col, a * 0.75));
  g.addColorStop(1, rgba(col, 0));
  ctx.fillStyle = g;
  ctx.fillRect(-r, -r, r * 2, r * 2);
  ctx.restore();
}

/** The ambient (all loop, under the beat): the motor roaring: its exhaust a live jet of fire (fx.ts's fireJet) rolling
 *  out of the nozzle over the painted flame, the rocket shivering with it; sparks streaming off the flame's tip,
 *  arcing out and falling as they cool; the smoke under it churning, billows rolling out either way along the lawn,
 *  their bellies lit by the flame (kept off the stick and the flame, which are in front); a few stars twinkling. */
function rushAmbient(k: CardLive) {
  const rk = k.sprite('rocket');
  const over = fireOver({ x: NZ[0] - 80, y: NZ[1] - 20, w: 160, h: 140 }, { res: 0.6, glow: 0.6 });
  const NS = k.calm ? 10 : 26;
  const sparkList = Array.from({ length: NS }, (_, i) => ({ a: (hash(i, 122) - 0.5) * 2.4, v: 60 + hash(i, 123) * 90, c: 1 + Math.floor(hash(i, 124) * 2), ph: hash(i, 121), w: hash(i, 125) }));
  const NP = k.calm ? 6 : 14;
  const puffs = Array.from({ length: NP }, (_, i) => {
    const side = i % 2 ? 1 : -1;
    return { side, ph: hash(i, 131), out: 110 + hash(i, 132) * 130, r: 16 + hash(i, 133) * 12, dy: hash(i, 134) * 18 };
  });
  const stars = Array.from({ length: k.calm ? 4 : 9 }, (_, i) => {
    const right = i % 2 === 1;
    return { x: right ? 400 + hash(i, 141) * 150 : 130 + hash(i, 141) * 40 + (hash(i, 145) > 0.5 ? -110 : 0), y: 10 + hash(i, 142) * 60, c: 1 + Math.floor(hash(i, 143) * 3), ph: hash(i, 144) };
  }).filter((q) => Math.hypot(q.x - 85, q.y - 58) > 26);
  // (the stick and the flame on the card, which the smoke keeps off: a band round each)
  const offFront = (ox: number, oy: number) => {
    const p = new Path2D();
    p.rect(-20, -20, W + 40, H + 40);
    const band = (ax: number, ay: number, bx: number, by: number, w0: number, w1: number) => {
      const dx = bx - ax;
      const dy = by - ay;
      const l = Math.hypot(dx, dy) || 1;
      const nx = -dy / l;
      const ny = dx / l;
      p.moveTo(ax + nx * w0, ay + ny * w0);
      p.lineTo(bx + nx * w1, by + ny * w1);
      p.lineTo(bx - nx * w1, by - ny * w1);
      p.lineTo(ax - nx * w0, ay - ny * w0);
      p.closePath();
    };
    band(STICK[0][0] + ox, STICK[0][1] + oy, STICK[1][0] + ox, STICK[1][1] + oy, 5, 5);
    band(NZ[0] + ox, NZ[1] + oy, NZ[0] + AX[0] * 66 + ox, NZ[1] + AX[1] * 66 + oy, 16, 10);
    return p;
  };
  return {
    update(p: number) {
      // the motor's shiver (on top of the beat's jolt): a quick tremble round and round (the same speed every frame, so it
      // never lurches a whole pixel in one frame between two still ones), roughened by two slower wobbles
      rk.x += Math.cos(TAU * 37 * p) * 0.45 + Math.sin(TAU * 23 * p + 1) * 0.15;
      rk.y += Math.sin(TAU * 37 * p) * 0.4 + Math.sin(TAU * 41 * p + 2) * 0.12;
    },
    draw(ctx: Ctx, p: number) {
      const ox = rk.x;
      const oy = rk.y;
      const ax = AX[0];
      const ay = AX[1];
      // stars twinkling
      for (const q of stars) {
        const a = Math.max(0, Math.sin(TAU * (q.c * p + q.ph))) ** 3;
        if (a < 0.02) continue;
        glowFast(ctx, q.x, q.y, 4, '#d8d0ff', 0.5 * a);
        ctx.fillStyle = rgba('#ffffff', 0.85 * a);
        ctx.fillRect(q.x - 0.6, q.y - 0.6, 1.2, 1.2);
      }
      // the smoke churning: billows rolling out from under the flame either way along the lawn
      ctx.save();
      ctx.clip(offFront(ox, oy), 'evenodd');
      for (const q of puffs) {
        const f = (p + q.ph) % 1;
        const a = Math.sin(Math.PI * f) ** 1.2;
        if (a < 0.01) continue;
        const v = 1 - (1 - f) ** 1.5;
        const x = NZ[0] + ax * 70 + q.side * (16 + q.out * v);
        const y = NZ[1] + ay * 70 + 6 - q.dy * v - 10 * v;
        const r = q.r * (0.8 + 0.9 * v);
        // (a shaded lump: its shade side under, its top lit by the dusk and the flame)
        softPuff(ctx, x, y + r * 0.15, r, 0.7, '#7a6080', 0.4 * a);
        softPuff(ctx, x - r * 0.1, y - r * 0.2, r * 0.7, 0.6, '#fff2e4', 0.6 * a);
        // (its belly lit by the flame, less as it rolls away)
        glowFast(ctx, x, y + r * 0.25, r * 0.9, '#ff9a50', 0.28 * a * fireK(x, y, 150));
      }
      ctx.restore();
      // the exhaust: a jet of fire rolling out of the nozzle, flaring and dying a little with the motor's roar
      const roar = 0.85 + 0.1 * Math.sin(TAU * 9 * p) + 0.05 * Math.sin(TAU * 17 * p + 1);
      over(ctx, (g) => {
        g.translate(ox, oy);
        fireJet(g, NZ[0] + ax * 4, NZ[1] + ay * 4, Math.atan2(ay, ax), 78 * roar, 15, 26, (5 * p) % 1, { cols: EXHAUST, n: 18, a: 1, stretch: 1.6, seed: 9, billows: BILLOWS });
      });
      // sparks streaming off the flame's tip, arcing out and falling as they cool
      ctx.save();
      ctx.lineCap = 'round';
      for (const s0 of sparkList) {
        const t = (s0.ph + s0.c * p) % 1;
        const fa = sat(t / 0.08) * sat((1 - t) / 0.3);
        if (fa < 0.01) continue;
        const c = Math.cos(s0.a);
        const sn = Math.sin(s0.a);
        const dx = ax * c - ay * sn;
        const dy = ax * sn + ay * c;
        const at = (tt: number): [number, number] => [NZ[0] + ox + ax * 50 + dx * s0.v * tt, NZ[1] + oy + ay * 50 + dy * s0.v * tt + 70 * tt * tt];
        const [sx, sy] = at(t);
        const [qx, qy] = at(Math.max(0, t - 0.09));
        const hot = 1 - t;
        glowFast(ctx, sx, sy, 4 + hot * 6, '#ffa040', (0.25 + 0.3 * hot) * fa);
        ctx.strokeStyle = rgba('#ff7a20', 0.85 * fa);
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(qx, qy);
        ctx.lineTo(sx, sy);
        ctx.stroke();
        ctx.fillStyle = rgba(hot > 0.4 ? '#fff6d0' : '#ffc060', fa);
        ctx.beginPath();
        ctx.arc(sx, sy, 0.9 + hot * 0.9, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
    },
  };
}

/** The beat's spit of sparks: their way out from the nozzle (an angle off the flame's) and speed. */
const SPIT = Array.from({ length: 22 }, (_, i) => ({ a: (hash(i, 31) - 0.5) * 1.8, v: 70 + hash(i, 32) * 90, w: hash(i, 33) }));

registerCardScene(
  RUSHORDER_CARD,
  rareLive({
    loop: 5,
    at: 2.4,
    dur: 1.6,
    sprites: { rocket: 1 },
    ambient: rushAmbient,
    setup(k) {
      const rk = k.sprite('rocket');
      let ox = 0;
      let oy = 0;
      return {
        *prepare() {
          for (const col of EXHAUST) {
            billows(col, false, BILLOWS);
            yield;
          }
        },
        beat(u) {
          // the motor stutters (a shiver), then kicks: a jolt up along its heading and a settle back
          const sh = u < 0.2 ? Math.sin(u * 190) * 2 * rise(u, 0.08) * rise(0.2 - u, 0.05) : 0;
          const kick = bump(sat((u - 0.16) / 0.84), 0.14) * 13;
          ox = -AX[0] * kick + AX[1] * sh;
          oy = -AX[1] * kick - AX[0] * sh;
          rk.x = ox;
          rk.y = oy;
        },
        draw(ctx, u) {
          // the motor kicks: the flame flares long and bright, the glow reaching the box and the fence, then settles
          const f = bump(sat((u - 0.12) / 0.88), 0.2);
          const ax = AX[0];
          const ay = AX[1];
          // (where the rocket is now: the beat's jolt and the ambient's shiver)
          const nx = NZ[0] + rk.x;
          const ny = NZ[1] + rk.y;
          if (f > 0.01) {
            glowFast(ctx, nx, ny - 30, 150 * f + 20, '#ff9a40', 0.2 * f);
            glowFast(ctx, nx + ax * 30, ny + ay * 30, 50 + 60 * f, '#ffb050', 0.45 * f);
            ctx.save();
            ctx.translate(rk.x, rk.y);
            flame(ctx, 1 + 0.8 * f, f, 3);
            ctx.restore();
            glowFast(ctx, nx + ax * 12, ny + ay * 12, 30 * f, '#ffffff', 0.9 * f);
          }
          // a spit of sparks thrown out of the flame, falling and cooling
          const v = sat((u - 0.08) / 0.85);
          if (v > 0) {
            const fa = rise(v, 0.06) * (1 - v) ** 1.1;
            ctx.lineCap = 'round';
            for (const s of SPIT) {
              const c = Math.cos(s.a);
              const sn = Math.sin(s.a);
              const dx = ax * c - ay * sn;
              const dy = ax * sn + ay * c;
              const x = NZ[0] + ax * 40 + dx * s.v * v;
              const y = NZ[1] + ay * 40 + dy * s.v * v + 80 * v * v;
              ctx.strokeStyle = rgba(s.w > 0.5 ? '#fff6c8' : '#ffb040', 0.95 * fa);
              ctx.lineWidth = 1.8;
              ctx.beginPath();
              ctx.moveTo(x, y);
              ctx.lineTo(x - dx * 7, y - dy * 7 - 4 * v);
              ctx.stroke();
            }
          }
          // a fresh puff of smoke billowing out under it
          const pv = sat((u - 0.12) / 0.88);
          if (pv > 0) {
            const pa = bump(pv, 0.25);
            const px = NZ[0] + ax * 80 - 20 * pv;
            const py = NZ[1] + ay * 80 + 20 * pv;
            glowFast(ctx, px, py, 36 + 30 * pv, '#ff9a50', 0.35 * pa);
            ctx.fillStyle = rgba('#c8a0b8', 0.55 * pa);
            ctx.beginPath();
            ctx.arc(px, py, 14 + 22 * pv, 0, Math.PI * 2);
            ctx.fill();
          }
        },
      };
    },
  }),
);
