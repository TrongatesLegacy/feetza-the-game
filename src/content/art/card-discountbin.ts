// Discount Bin's card (Common: a still; Common batch 27, the gate's DB2, the wheelie bin). The card makes the shop
// 15% cheaper but deals one card fewer, so the picture is the shop's back door at dusk: a green wheelie bin so full of
// marked-down toppings that the heap has pushed its lid up, a "15% OFF" banner taped across its front. No foot.
//
// Lit with the kit's lighting pass (keyLight): the one light is the heap itself, glowing warm gold out of the bin's
// mouth. Its light floods the underside of the propped lid, rims the bin's lip, lands on the banner across its top
// and warms the bricks behind and above it; the dusk alley round it is a blue-violet, the bin's far side and its body
// low down lit only by the cool sky from the left.
//
// Far to near: a dusk sky over the rooftops (crisp cloud bands, a wire), the alley's brick wall (crisp mortar, every
// brick its own tone, the heap's warmth on it), a drainpipe and its brackets at the right, the shop's steel back door
// at the left, a vent and a torn poster, a strip of wet cobbles, a flattened pizza box; then traced pixel by pixel with
// march.ts, every edge inked: the bin (a tapered green body with ribs and a recessed front panel, a thick lip, a handle
// bar, wheels), its lid propped up on the heap, the banner, and the heap (a wedge of cheese, a tomato, a mushroom, a
// salami), each a lit solid glowing.
//
// Scale: the bin's body about 65% of the clear band's height, its lid above it; all inside the shop's 1.3:1 crop.

import { type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { type Sample, type V3, addV, camera, dot, march, norm, normalAt, reflect, traceSolid } from '../../art/scene/march';
import { type RGB, add3, fbm, hash, hex, lerp3, mul3, pixels, put, smooth } from '../../art/scene/pixels';
import { type Ctx, makeCanvas } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const HEX: Record<string, RGB> = {};
const hx = (h: string): RGB => (HEX[h] ??= hex(h));
const len2 = (a: number, b: number): number => Math.sqrt(a * a + b * b);
const len3 = (a: number, b: number, c: number): number => Math.sqrt(a * a + b * b + c * c);
const TAU = Math.PI * 2;

const W = 560;
const H = 300;
const INK = '#0a0712';

// ——— the camera (world units: z up, y away from us; the bin's foot at the origin) ———

const CAM = camera({ cx: 262, cy: 272, k: 950, pitch: (15 * Math.PI) / 180, dist: 9.5 });

/** The bin turned a little to the right (its front faces us and a little right; its left side shows). */
const YAW = (22 * Math.PI) / 180;
const CY = Math.cos(YAW);
const SY = Math.sin(YAW);
/** A world point in the bin's frame (x across its front, y towards its back, z up). */
function local(p: V3): V3 {
  return [p[0] * CY + p[1] * SY, -p[0] * SY + p[1] * CY, p[2]];
}
/** A direction in the bin's frame back to the world. */
function world(v: V3): V3 {
  return [v[0] * CY - v[1] * SY, v[0] * SY + v[1] * CY, v[2]];
}

// ——— the bin ———

/** Its height to the lip, the lip's band, its half width and depth at its foot and at its top. */
const BH = 1.6;
const LIP0 = 1.46;
const HW0 = 0.46;
const HW1 = 0.56;
const HD0 = 0.52;
const HD1 = 0.64;
/** The heap's floor inside the bin (its mouth filled to here). */
const FLOOR = 1.5;

function rbox2(x: number, y: number, hx_: number, hy: number, r: number): number {
  const qx = Math.abs(x) - hx_ + r;
  const qy = Math.abs(y) - hy + r;
  return len2(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
}

function binD(q: V3): number {
  const [x, y, z] = q;
  const k = Math.max(0, Math.min(1, z / BH));
  const hw = HW0 + (HW1 - HW0) * k;
  const hd = HD0 + (HD1 - HD0) * k;
  // the body: a tapered rounded box from just off the ground to its mouth
  const body = Math.max(rbox2(x, y, hw, hd, 0.07), 0.1 - z, z - FLOOR) * 0.92;
  // the lip: a thick band round the mouth, standing proud of the body
  const lip = Math.max(rbox2(x, y, HW1 + 0.04, HD1 + 0.04, 0.08), LIP0 - z, z - BH) * 0.92;
  // its foot at the front: a moulded skid
  const skid = Math.max(rbox2(x, y + 0.2, hw - 0.04, 0.3, 0.05), 0.02 - z, z - 0.14);
  return Math.min(body, lip, skid);
}

/** The handle bar across the back and its two arms, and the wheels' axle line. */
const HANDLE_Y = HD1 + 0.13;
const HANDLE_Z = 1.46;
function handleD(q: V3): number {
  const [x, y, z] = q;
  const bar = len2(y - HANDLE_Y, z - HANDLE_Z) - 0.05;
  const barD = Math.max(bar, Math.abs(x) - 0.46);
  const arm = Math.max(len2(Math.abs(x) - 0.42, z - HANDLE_Z) - 0.045, y - HANDLE_Y, HD1 - 0.05 - y);
  return Math.min(barD, arm);
}
const WHEEL_Y = HD0 - 0.02;
const WHEEL_Z = 0.21;
const WHEEL_R = 0.21;
function wheelD(q: V3): number {
  const [x, y, z] = q;
  const ax = Math.abs(x) - (HW0 + 0.06);
  const r = len2(y - WHEEL_Y, z - WHEEL_Z);
  return len2(Math.max(r - WHEEL_R + 0.03, 0), Math.max(Math.abs(ax) - 0.07 + 0.03, 0)) - 0.03;
}

/** The lid: hinged along the back of the lip, propped up by the heap at LID_A, a lip round its front edge. */
const HINGE_Y = HD1 + 0.06;
const HINGE_Z = BH + 0.02;
const LID_A = (33 * Math.PI) / 180;
const LID_L = 1.3;
const CA = Math.cos(LID_A);
const SA = Math.sin(LID_A);
/** A point in the lid's frame: [across, along it from the hinge to its front, up from its top]. */
function lidLocal(q: V3): V3 {
  const y = q[1] - HINGE_Y;
  const z = q[2] - HINGE_Z;
  return [q[0], -y * CA + z * SA, y * SA + z * CA];
}
function lidD(q: V3): number {
  const [x, s, t] = lidLocal(q);
  const slab = Math.max(rbox2(x, s - LID_L / 2, HW1 + 0.06, LID_L / 2, 0.06), Math.abs(t) - 0.035);
  // the front lip, turned down (towards the bin) along its front edge
  const lip = Math.max(rbox2(x, s - LID_L + 0.05, HW1 + 0.06, 0.05, 0.03), t, -t - 0.13);
  // a moulded rib across its top
  const rib = Math.max(Math.abs(s - LID_L * 0.55) - 0.04, Math.abs(x) - HW1 + 0.06, t - 0.065, -t);
  return Math.min(slab, lip, rib);
}

// ——— the heap ———

/** The cheese wedge: its middle, its turn, its half length, width and its tall end's height. */
const CH_C: V3 = [-0.24, -0.36, 1.72];
const CH_A = Math.PI + 0.45;
const CH_CA = Math.cos(CH_A);
const CH_SA = Math.sin(CH_A);
function cheeseLocal(q: V3): V3 {
  const x = q[0] - CH_C[0];
  const y = q[1] - CH_C[1];
  return [x * CH_CA + y * CH_SA, -x * CH_SA + y * CH_CA, q[2] - CH_C[2]];
}
function cheeseD(q: V3): number {
  const [x, y, z] = cheeseLocal(q);
  // a wedge: a box whose top slopes from its tall back (x −) to its thin tip (x +)
  const box = Math.max(Math.abs(x) - 0.48, Math.abs(y) - 0.3, -z - 0.16);
  const slope = (z - 0.36 + (x + 0.48) * 0.55) * 0.88;
  return Math.max(box, slope);
}
/** The tomato, the mushroom (cap and stem), the salami (a capsule, its cut end to the front). */
const TOM: V3 = [0.36, -0.36, 1.8];
const TOM_R = 0.34;
const MUSH: V3 = [-0.02, 0.08, 1.8];
const SAL_A: V3 = [-0.56, -0.24, 1.84];
const SAL_B: V3 = [0.15, 0.42, 1.8];
const SAL_R = 0.17;

function tomatoD(q: V3): number {
  return (len3(q[0] - TOM[0], q[1] - TOM[1], (q[2] - TOM[2]) * 1.18) - TOM_R) * 0.85;
}
function mushD(q: V3): number {
  const x = q[0] - MUSH[0];
  const y = q[1] - MUSH[1];
  const z = q[2] - MUSH[2];
  const cap = Math.max(len3(x, y, (z - 0.05) * 1.6) - 0.34, -z + 0.02) * 0.62;
  const stem = Math.max(len2(x, y) - 0.13 - 0.02 * z, z - 0.06, -z - 0.3);
  return Math.min(cap, stem);
}
function salamiD(q: V3): number {
  const bx = SAL_B[0] - SAL_A[0];
  const by = SAL_B[1] - SAL_A[1];
  const bz = SAL_B[2] - SAL_A[2];
  const px = q[0] - SAL_A[0];
  const py = q[1] - SAL_A[1];
  const pz = q[2] - SAL_A[2];
  const ll = bx * bx + by * by + bz * bz;
  const t = (px * bx + py * by + pz * bz) / ll;
  const r = len3(px - bx * t, py - by * t, pz - bz * t) - SAL_R;
  // its near end cut flat (showing its slice), its far end rounded
  const l = Math.sqrt(ll);
  return Math.min(Math.max(r, -t * l, (t - 1) * l), len3(q[0] - SAL_B[0], q[1] - SAL_B[1], q[2] - SAL_B[2]) - SAL_R);
}

// ——— the scene ———

/** Part ids: 1 the bin's body, 2 its lip, 3 the banner, 4 the lid, 5 the handle, 6 the wheels, 10 the cheese, 11 the
 *  tomato, 12 the mushroom, 13 the salami. */
let wantHeap = true;
function sdf(p: V3): number {
  const q = local(p);
  let m = Math.min(binD(q), lidD(q), handleD(q), wheelD(q));
  if (wantHeap) m = Math.min(m, cheeseD(q), tomatoD(q), mushD(q), salamiD(q));
  return m;
}

/** The banner on the bin's front: a band tilted up to the right, its middle and half height in the front's (x, z). */
const BAN_Z = 1.2;
const BAN_HH = 0.2;
const BAN_TILT = 0.16;
const onBanner = (x: number, z: number): boolean => Math.abs(z - BAN_Z - x * BAN_TILT - 0.012 * Math.sin(x * 9)) < BAN_HH;

function partAt(p: V3): number {
  const q = local(p);
  let m = binD(q);
  let id = q[2] > LIP0 - 0.005 ? 2 : 1;
  const t = (d: number, i: number): void => {
    if (d < m) {
      m = d;
      id = i;
    }
  };
  t(lidD(q), 4);
  t(handleD(q), 5);
  t(wheelD(q), 6);
  t(cheeseD(q), 10);
  t(tomatoD(q), 11);
  t(mushD(q), 12);
  t(salamiD(q), 13);
  // the banner: taped across the front face
  if (id === 1 && q[1] < -HD0 + 0.02 && Math.abs(q[0]) < HW1 - 0.06 && onBanner(q[0], q[2])) id = 3;
  return id;
}

// ——— shading ———

/** The heap's light: its heart in the bin's mouth (world). */
const HEAP_L: V3 = world([0.02, -0.1, 1.85]);
/** The dusk sky's cool light: from the upper left and in front. */
const SKY = norm([-0.65, -0.45, 0.62]);
/** The dusk's rim from behind on the right. */
const RIM = norm([0.6, 0.6, 0.4]);
const WARM = hex('#ffa830');

function heapLight(p: V3): [V3, number] {
  const d: V3 = [HEAP_L[0] - p[0], HEAP_L[1] - p[1], HEAP_L[2] - p[2]];
  const l = len3(d[0], d[1], d[2]) || 1;
  return [[d[0] / l, d[1] / l, d[2] / l], 3.0 / (1 + 1.1 * l * l)];
}

/** What a glossy surface mirrors along r: the dusk sky above (violet to rose at the horizon), the dark alley below,
 *  the heap's glow as a warm glare. */
function env(r: V3, p: V3): RGB {
  let c: RGB = lerp3(hx('#140c24'), hx('#4a3a80'), smooth(-0.1, 0.6, r[2]));
  c = add3(c, hx('#c8789a'), 0.5 * smooth(0.25, 0.0, Math.abs(r[2] - 0.08)));
  c = add3(c, hx('#a8b8ff'), 1.1 * smooth(0.88, 0.97, dot(r, SKY)));
  const [ld] = heapLight(p);
  c = add3(c, hx('#ffb040'), 1.6 * smooth(0.6, 0.95, dot(r, ld)));
  return c;
}

/** Glossy moulded plastic (or paint, or paper with `gloss` low): its colour in the sky's cool light and the heap's warm
 *  one, the heap's warm rim on the edges turned to it, the sky's mirror and hard glints. */
function shadeGloss(p: V3, n: V3, d: V3, alb: RGB, gloss: number, wrap = 0.3): RGB {
  const [ld, li] = heapLight(p);
  const nl = dot(n, ld);
  const nv = Math.max(0, -dot(n, d));
  const lit = smooth(-wrap, 1, nl) * li;
  const sky = smooth(-0.5, 1, dot(n, SKY));
  let c: RGB = [
    alb[0] * (0.08 + 0.42 * sky + lit * 1.1 * (WARM[0] / 255)),
    alb[1] * (0.08 + 0.46 * sky + lit * 1.0 * (WARM[1] / 255)),
    alb[2] * (0.12 + 0.62 * sky + lit * 0.7 * (WARM[2] / 255)),
  ];
  c = add3(c, hx('#6a5ac8'), 0.7 * (1 - nv) ** 2 * smooth(-0.1, 0.6, dot(n, RIM)));
  c = add3(c, hx('#ff9a30'), 0.9 * li * (1 - nv) ** 2 * smooth(0, 0.7, nl));
  const r = reflect(d, n);
  c = add3(c, env(r, p), gloss * (0.05 + 0.45 * (1 - nv) ** 4));
  // hard glints: the sky's and the heap's
  c = add3(c, hx('#e8ecff'), gloss * 1.4 * smooth(0.95, 0.985, dot(r, SKY)));
  const h = norm([ld[0] - d[0], ld[1] - d[1], ld[2] - d[2]]);
  c = add3(c, hx('#fff0c8'), gloss * 1.8 * li * Math.max(0, dot(n, h)) ** 60);
  return c;
}

const GREEN = hex('#2f9a44');

/** The bin's body: green moulded plastic, scuffed and grimy low down, ribs down its sides, a recessed panel on its front
 *  with a moulded recycling mark. */
function shadeBin(p: V3, n: V3, d: V3, lip: boolean): RGB {
  const q = local(p);
  let nn = n;
  let alb: RGB = mul3(GREEN, 0.9 + 0.15 * fbm(q[0] * 6, q[2] * 6, 2));
  // grime: darker low down, streaks running down from the lip
  const grime = smooth(0.7, 0.05, q[2]) * 0.28 + 0.25 * smooth(0.55, 0.8, fbm(q[0] * 14, q[2] * 2.5, 2));
  alb = lerp3(alb, hx('#1a3a20'), grime);
  // scuffs: small pale scratches
  if (fbm(q[0] * 30 + q[2] * 4, q[2] * 30, 1) > 0.78) alb = lerp3(alb, hx('#7ac88a'), 0.5);
  // long scrapes across it: crisp pale lines, slightly tilted
  const sc = Math.abs((((q[2] + q[0] * 0.12) * 9) % 1) - 0.5);
  if (sc < 0.03 && hash(Math.floor((q[2] + q[0] * 0.12) * 9), Math.floor(q[0] * 3 + 5)) > 0.5) alb = lerp3(alb, hx('#c8f0d0'), 0.7);
  if (!lip) {
    const front = q[1] < -HD0 + 0.05;
    const k = Math.max(0, Math.min(1, q[2] / BH));
    const hw = HW0 + (HW1 - HW0) * k;
    if (front) {
      // the recessed panel: a step in the normal round its edge
      const ex = Math.abs(q[0]) - (hw - 0.12);
      const ez = Math.max(0.32 - q[2], q[2] - 1.36);
      const e = Math.max(ex, ez);
      if (Math.abs(e) < 0.018) {
        const g: V3 = ex > ez ? [Math.sign(q[0]), 0, 0] : [0, 0, q[2] > 1 ? 1 : -1];
        nn = norm(addV(n, world(g), -0.9));
      }
      if (e < -0.018) alb = mul3(alb, 0.92);
      // the recycling mark low on the panel: three chasing arrows, moulded (a ring of three arcs)
      const rx = q[0];
      const rz = q[2] - 0.6;
      const rr = len2(rx, rz);
      const ang = Math.atan2(rz, rx);
      if (Math.abs(rr - 0.15) < 0.032 && ((ang / TAU) * 3 + 3.1) % 1 < 0.78) {
        nn = norm(addV(nn, world([rx / rr, 0, rz / rr]), rr > 0.15 ? 0.6 : -0.6));
        alb = hx('#5ac86a');
      }
      // dents: two knocks in the panel, a dark hollow with a lit lower rim
      for (const [cx, cz, r] of [
        [-0.2, 0.95, 0.11],
        [0.22, 0.42, 0.08],
      ]) {
        const dx = q[0] - cx;
        const dz = q[2] - cz;
        const dr = len2(dx, dz);
        if (dr < r) {
          nn = norm(addV(nn, world([dx / r, 0, dz / r]), 1.2 * Math.sin((dr / r) * Math.PI)));
          if (dr > r * 0.82) alb = mul3(alb, 0.6);
        }
      }
      // the panel's seams: a dark line just inside its edge
      if (e < -0.018 && e > -0.032) alb = mul3(alb, 0.55);
    } else if (Math.abs(q[0]) > hw - 0.06) {
      // the side ribs: vertical grooves
      const rib = Math.cos(q[1] * 26);
      nn = norm(addV(n, world([0, Math.sin(q[1] * 26), 0]), 0.35));
      alb = mul3(alb, 0.92 + 0.08 * rib);
    }
  } else {
    // the lip: a moulded band, a groove along it
    if (Math.abs(q[2] - (LIP0 + 0.07)) < 0.012) nn = norm(addV(n, [0, 0, q[2] > LIP0 + 0.07 ? 1 : -1], 0.7));
    alb = mul3(GREEN, 1.05);
  }
  let c = shadeGloss(p, nn, d, alb, 0.85, 0.2);
  // the alley's bounce, and the dusk's cool rim strong down its right edge
  c = add3(c, alb, 0.12);
  const nv = Math.max(0, -dot(nn, d));
  c = add3(c, hx('#8a8aff'), 0.9 * (1 - nv) ** 2.5 * smooth(0.0, 0.6, dot(nn, RIM)));
  // the heap's glow spilling over the lip and down the front, strongest just under the lip
  if (!lip) c = add3(c, hx('#ff9a30'), 0.55 * smooth(LIP0 - 0.8, LIP0, q[2]) * smooth(-0.6, 0.2, -dot(n, world([0, 1, 0]))));
  return c;
}

/** The banner's words, drawn once at paint into a mask (dropped after). */
interface Mask {
  w: number;
  h: number;
  a: Uint8Array;
}
let wordMask: Mask | null = null;
function buildMask(text: string, w: number, h: number, px: number): Mask {
  const [cv, g] = makeCanvas(w, h);
  g.fillStyle = '#ffffff';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = `800 ${px}px Fredoka, sans-serif`;
  g.fillText(text, w / 2, h / 2 + 3);
  const dd = g.getImageData(0, 0, w, h).data;
  const a = new Uint8Array(w * h);
  for (let i = 0; i < a.length; i++) a[i] = dd[i * 4 + 3];
  cv.width = cv.height = 0;
  return { w, h, a };
}
function maskAt(m: Mask | null, u: number, v: number): number {
  if (!m || u <= 0 || u >= 1 || v <= 0 || v >= 1) return 0;
  return m.a[Math.floor((1 - v) * m.h) * m.w + Math.floor(u * m.w)] / 255;
}

/** The banner: a glossy yellow paper band, red-bordered, the words in red with a dark drop; creased, its tape. */
function shadeBanner(p: V3, n: V3, d: V3): RGB {
  const q = local(p);
  const x = q[0];
  const v = (q[2] - BAN_Z - x * BAN_TILT - 0.012 * Math.sin(x * 9)) / BAN_HH;
  let alb = hx('#ffd21a');
  if (Math.abs(v) > 0.8) alb = hx('#d8261a');
  const hw = HW1 - 0.06;
  const u = (x + hw) / (2 * hw);
  if (Math.abs(v) < 0.78) {
    const mu = (u - 0.04) / 0.92;
    const mv = (v + 0.78) / 1.56;
    if (maskAt(wordMask, mu, mv) > 0.5) alb = hx('#d8261a');
    else if (maskAt(wordMask, mu - 0.008, mv + 0.05) > 0.5) alb = hx('#6a1008');
  }
  // the tape at its ends: pale, see-through
  if (u < 0.06 || u > 0.94) alb = lerp3(alb, hx('#f4f0e0'), 0.55);
  // creases: a few diagonal folds in the paper
  const cr = Math.sin(x * 11 + v * 2.2) * Math.sin(x * 4.3 - v);
  const nn = norm(addV(n, world([0, 0, 1]), 0.12 * cr));
  const c = shadeGloss(p, nn, d, alb, 0.35, 0.6);
  // the heap's glow spilling over the lip onto it
  return add3(c, mul3(alb, 0.55 * smooth(BAN_Z - 0.4, LIP0, q[2])), 1);
}

/** The lid: the same green plastic; its underside flooded by the heap's glow. */
function shadeLid(p: V3, n: V3, d: V3): RGB {
  const q = local(p);
  const [, s] = lidLocal(q);
  let alb: RGB = mul3(GREEN, 0.95 + 0.1 * fbm(q[0] * 5, s * 5, 2));
  // moulded ribs on its underside: ridges across it
  let nn = n;
  const under = dot(n, world([0, -SA, -CA])) > 0.3;
  if (under) {
    const ridge = Math.sin(s * 18);
    nn = norm(addV(n, world([0, CA, -SA]), 0.25 * ridge));
    alb = mul3(alb, 0.9 + 0.1 * ridge);
  }
  return shadeGloss(p, nn, d, alb, 0.8, under ? 0.6 : 0.2);
}

/** The handle and the wheels: black rubber and plastic, a little gloss. */
function shadeDark(p: V3, n: V3, d: V3, hub: boolean): RGB {
  const q = local(p);
  let alb = hx('#1c1e24');
  if (hub && Math.abs(q[0]) > HW0 + 0.1 && len2(q[1] - WHEEL_Y, q[2] - WHEEL_Z) < 0.1) alb = hx('#5a6070');
  return shadeGloss(p, n, d, alb, 0.5);
}

/** The heap: each topping glowing from within (the light's heart is among them), lit warm, a hard glint. */
function glowFood(p: V3, n: V3, d: V3, alb: RGB, gloss: number, glow: number): RGB {
  const nv = Math.max(0, -dot(n, d));
  let c = shadeGloss(p, n, d, alb, gloss, 0.8);
  // its own warmth, hottest where it faces us
  c = add3(c, mul3(alb, glow * (0.6 + 0.7 * nv)), 1);
  c = add3(c, hx('#ffcc70'), glow * 0.4 * nv ** 2);
  return c;
}

function shadeCheese(p: V3, n: V3, d: V3): RGB {
  const q = local(p);
  const [x, y, z] = cheeseLocal(q);
  let alb = lerp3(hx('#ffc21a'), hx('#ffe070'), fbm(x * 6, z * 6 + y * 3, 2));
  // holes: dark pits, a lit lower lip
  const hx_ = x * 6;
  const hz = (z + y * 0.6) * 6;
  const gx = Math.floor(hx_);
  const gz = Math.floor(hz);
  const cx = gx + 0.3 + 0.4 * hash(gx, gz + 3);
  const cz = gz + 0.3 + 0.4 * hash(gz, gx + 5);
  const r = 0.18 + 0.16 * hash(gx + 7, gz);
  const dd = len2(hx_ - cx, hz - cz);
  if (hash(gx + 1, gz + 9) > 0.35 && dd < r) alb = hz - cz < -r * 0.5 ? hx('#ffe8a0') : hx('#a86a08');
  // the rind on its back end: waxy red
  if (x < -0.45) alb = hx('#d8301c');
  return glowFood(p, n, d, alb, 0.25, 0.5);
}
function shadeTomato(p: V3, n: V3, d: V3): RGB {
  const q = local(p);
  const x = q[0] - TOM[0];
  const y = q[1] - TOM[1];
  const z = q[2] - TOM[2];
  let alb = lerp3(hx('#e0200e'), hx('#ff4a1c'), fbm(x * 8, y * 8 + z * 8, 2));
  // the calyx: a green star on its crown
  const a = Math.atan2(y, x);
  const rr = len2(x, y);
  if (z > 0.1 && rr < 0.12 + 0.07 * Math.abs(Math.cos(a * 2.5))) alb = hx('#3a8a22');
  return glowFood(p, n, d, alb, 1.1, 0.45);
}
function shadeMush(p: V3, n: V3, d: V3): RGB {
  const q = local(p);
  const z = q[2] - MUSH[2];
  let alb = z > 0.03 ? lerp3(hx('#8a5430'), hx('#b8804a'), fbm(q[0] * 9, q[1] * 9, 2)) : hx('#f0e4cc');
  // the gills under the cap: fine dark lines
  if (z > 0.01 && z < 0.06 && n[2] < -0.2) alb = Math.sin(Math.atan2(q[1] - MUSH[1], q[0] - MUSH[0]) * 40) > 0 ? hx('#8a6a4a') : hx('#c8a888');
  // a few pale flecks on the cap
  if (z > 0.08 && fbm(q[0] * 20, q[1] * 20, 1) > 0.72) alb = hx('#f8ecd8');
  return glowFood(p, n, d, alb, 0.3, 0.35);
}
function shadeSalami(p: V3, n: V3, d: V3): RGB {
  const q = local(p);
  const bx = SAL_B[0] - SAL_A[0];
  const by = SAL_B[1] - SAL_A[1];
  const bz = SAL_B[2] - SAL_A[2];
  const ll = bx * bx + by * by + bz * bz;
  const t = ((q[0] - SAL_A[0]) * bx + (q[1] - SAL_A[1]) * by + (q[2] - SAL_A[2]) * bz) / ll;
  let alb: RGB;
  if (t < 0.015) {
    // the cut end: deep pink, flecked with fat
    alb = fbm(q[0] * 40, q[2] * 40, 1) > 0.62 ? hx('#ffe0d0') : lerp3(hx('#c02838'), hx('#e04a5a'), fbm(q[0] * 12, q[2] * 12, 2));
  } else {
    // the casing: dark red-brown, a dusty white bloom, its string tied round it
    alb = lerp3(hx('#6a1810'), hx('#8a2a1a'), fbm(t * 20, q[2] * 10, 2));
    alb = lerp3(alb, hx('#d8c8c0'), 0.35 * smooth(0.5, 0.8, fbm(t * 9, q[0] * 9, 2)));
    if (Math.abs(t - 0.35) < 0.025 || Math.abs(t - 0.7) < 0.025) alb = hx('#efe6d0');
  }
  return glowFood(p, n, d, alb, 0.45, 0.4);
}

function shade(id: number, p: V3, n: V3, d: V3): RGB {
  if (id === 1) return shadeBin(p, n, d, false);
  if (id === 2) return shadeBin(p, n, d, true);
  if (id === 3) return shadeBanner(p, n, d);
  if (id === 4) return shadeLid(p, n, d);
  if (id === 5) return shadeDark(p, n, d, false);
  if (id === 6) return shadeDark(p, n, d, true);
  if (id === 10) return shadeCheese(p, n, d);
  if (id === 11) return shadeTomato(p, n, d);
  if (id === 12) return shadeMush(p, n, d);
  return shadeSalami(p, n, d);
}

function inkW(a: number, b: number): number {
  if (!a || !b) return 3.4;
  if ((a === 1 && b === 2) || (a === 2 && b === 1)) return 2;
  if (a === 3 || b === 3) return 2;
  return 2.6;
}

/** The bin on the card (a box round its corners, padded), and the heap's. */
function boxOf(pts: V3[], pad: number): [number, number, number, number] {
  let x0 = 1e9;
  let y0 = 1e9;
  let x1 = -1e9;
  let y1 = -1e9;
  for (const q of pts) {
    const [x, y] = CAM.proj(world(q));
    x0 = Math.min(x0, x);
    y0 = Math.min(y0, y);
    x1 = Math.max(x1, x);
    y1 = Math.max(y1, y);
  }
  return [x0 - pad, y0 - pad, x1 + pad, y1 + pad];
}
const corners = (x: number, y: number, z0: number, z1: number): V3[] => [-1, 1].flatMap((i) => [-1, 1].flatMap((j) => [z0, z1].map((z) => [i * x, j * y, z] as V3)));
const ALL_BOX = boxOf([...corners(HW1 + 0.12, HD1 + 0.25, 0, BH), ...[-1, 1].flatMap((i) => [[i * (HW1 + 0.12), HINGE_Y - LID_L * CA, HINGE_Z + LID_L * SA + 0.1] as V3])], 6);
// the depth past HD1: the turned cheese wedge's thin end reaches about y -0.72
const HEAP_BOX = boxOf(corners(HW1 + 0.1, HD1 + 0.16, FLOOR - 0.15, 2.5), 6);
const inBox = (b: [number, number, number, number], x: number, y: number): boolean => x > b[0] && x < b[2] && y > b[1] && y < b[3];

function paintSolids(ctx: Ctx): void {
  const eye = CAM.eye;
  const sample = (x: number, y: number): Sample | null => {
    if (!inBox(ALL_BOX, x, y)) return null;
    wantHeap = inBox(HEAP_BOX, x, y);
    const d = CAM.ray(x, y);
    const t = march(sdf, eye, d, 5, 16, 0.0012, 140);
    if (t < 0) return null;
    const p = addV(eye, d, t);
    wantHeap = true;
    const id = partAt(p);
    return { id, c: shade(id, p, normalAt(sdf, p, 0.0015), d) };
  };
  try {
    wordMask = buildMask('15% OFF', 300, 80, 66);
    traceSolid(ctx, { x: 0, y: 0, w: W, h: H }, 2, sample, inkW, hex(INK), 90);
  } finally {
    wordMask = null;
  }
}

// ——— the alley behind ———

const [LX, LY] = CAM.proj(HEAP_L);
/** The bin's foot on the card. */
const FOOT = CAM.proj([0, 0, 0]);
/** The wall's top (the coping) and the ground's line on the card. */
const WALL_TOP = 46;
const GROUND_Y = 258;
const PIPE_X = 488;
const DOOR = { x0: 26, x1: 128, y0: 70, y1: GROUND_Y };

function alleyPx(x: number, y: number, o: Float32Array): void {
  const dx = x - LX;
  const dy = y - LY;
  const dd = len2(dx, dy);
  let c: RGB;
  /** What a surface shows where the heap's light lands (its own colour, lit warm); the sky has none. */
  let lit: RGB | null = null;
  if (y < WALL_TOP) {
    // the dusk sky: violet overhead to a rose band low, crisp streaks of cloud lit pink underneath
    c = lerp3(hx('#2a1e5a'), hx('#7a4a8a'), smooth(0, WALL_TOP, y));
    const cl = fbm(x * 0.012, y * 0.09, 3);
    if (cl > 0.56) c = lerp3(hx('#3a2a6a'), hx('#c86a8a'), smooth(0.56, 0.7, cl) * smooth(WALL_TOP * 0.2, WALL_TOP, y));
    // the rooftops beyond the wall: a dark line of roofs, chimneys
    const roof = WALL_TOP - 8 - 10 * fbm(x * 0.02, 3, 1) - (hash(Math.floor(x / 34), 2) > 0.7 ? 12 : 0);
    if (y > roof) c = lerp3(hx('#1a1438'), hx('#2a2050'), fbm(x * 0.2, y * 0.2, 1));
  } else if (y < WALL_TOP + 7) {
    // the coping: a band of stone, lit pink-violet along its top
    c = lerp3(hx('#8a7aa8'), hx('#3a3060'), smooth(WALL_TOP, WALL_TOP + 7, y));
  } else if (y < GROUND_Y) {
    // the brick: offset rows, each brick its own tone, crisp mortar; in the dusk a violet, where the heap's light
    // reaches it its own red-brown
    const bh = 11;
    const bw = 30;
    const row = Math.floor((y - WALL_TOP) / bh);
    const bx = x + (row % 2 ? bw / 2 : 0);
    const col = Math.floor(bx / bw);
    const mx = bx - col * bw;
    const my = y - WALL_TOP - row * bh;
    const t = hash(col, row);
    const grain = fbm(x * 0.25, y * 0.25, 2);
    c = lerp3(hx('#261c4a'), hx('#3e2c5a'), t);
    c = lerp3(c, hx('#1c1840'), 0.45 * grain);
    lit = lerp3(hx('#8a3a24'), hx('#b8603a'), t);
    lit = lerp3(lit, hx('#5a2418'), 0.4 * grain);
    // each brick's lit top edge, its shaded lower one
    if (my < 3) {
      c = add3(c, hx('#4a4488'), 0.3);
      lit = add3(lit, hx('#ffb070'), 0.35);
    }
    if (my > bh - 3.5) {
      c = mul3(c, 0.72);
      lit = mul3(lit, 0.7);
    }
    // chipped corners: a few bricks with a corner knocked off
    const chip = hash(col + 13, row + 7) > 0.82 && mx > bw - 7 && my < 5 && mx - (bw - 7) + (5 - my) > 4;
    // the mortar: recessed, its lower lip catching the light
    if (mx < 2 || my < 1.5 || chip) {
      c = my < 1.5 && my > 0.8 ? hx('#2e2848') : hx('#140f26');
      lit = my < 1.5 && my > 0.8 ? hx('#7a5a4a') : hx('#2a1810');
    }
    // grime streaks down from the coping
    const gr = 1 - 0.28 * smooth(0.55, 0.75, fbm(x * 0.05, y * 0.008, 2));
    c = mul3(c, gr);
    lit = mul3(lit, gr);
  } else {
    // the wet ground: cobbles in rows (taller nearer us), dark gaps, each stone's top wet and lit
    const gy = y - GROUND_Y;
    const rh = 7 + gy * 0.25;
    const row = Math.floor(gy / rh);
    const sw = 22 + gy * 0.5;
    const sx = x + (row % 2 ? sw / 2 : 0);
    const col = Math.floor(sx / sw);
    const ux = (sx - col * sw) / sw;
    const uy = (gy - row * rh) / rh;
    const t = hash(col, row + 40);
    const edge = Math.min(ux, 1 - ux, uy * 1.4, 1 - uy) * Math.min(sw, rh);
    c = lerp3(hx('#1e1a38'), hx('#322a52'), t);
    lit = lerp3(hx('#4a3a3a'), hx('#6a5048'), t);
    // the stone's rounded top: a wet sheen on its upper half
    const sheen = smooth(0.7, 0.2, uy) * smooth(0, 3, edge);
    c = add3(c, hx('#6a5a9a'), 0.35 * sheen);
    lit = add3(lit, hx('#ffb060'), 0.6 * sheen);
    if (edge < 1.3) {
      c = hx('#0a0816');
      lit = hx('#1a0e08');
    }
    if (y < GROUND_Y + 2.5) {
      c = hx('#0a0816');
      lit = hx('#140a08');
    }
    // a puddle in front of the bin: the dusk sky and the heap's glow mirrored, a crisp lip
    const pd = len2((x - LX - 6) / 120, (y - 286) / 11) + 0.15 * (fbm(x * 0.05, y * 0.2, 2) - 0.5);
    if (pd < 1) {
      c = lerp3(hx('#4a3a7a'), hx('#8a5a8a'), smooth(1, 0.3, pd));
      lit = add3(hx('#3a2018'), hx('#ffb050'), 1.6 * Math.exp(-(((x - LX) / 26) ** 2)));
      if (pd > 0.9) {
        c = hx('#1a1430');
        lit = hx('#301a10');
      }
    }
  }
  // the door: a steel back door, two panels, a push bar
  if (x > DOOR.x0 && x < DOOR.x1 && y > DOOR.y0 && y < DOOR.y1) {
    const ex = Math.min(x - DOOR.x0, DOOR.x1 - x);
    const ey = y - DOOR.y0;
    c = lerp3(hx('#2a3048'), hx('#3a4262'), fbm(x * 0.05, y * 0.4, 2));
    if (ex < 4 || ey < 4) c = lerp3(hx('#4a5478'), hx('#1a1e30'), smooth(0, 4, Math.min(ex, ey)));
    if (Math.abs(y - 160) < 2.5) c = hx('#141828');
    if (y > 150 && y < 158 && x > DOOR.x0 + 10 && x < DOOR.x1 - 10) c = lerp3(hx('#8a94b8'), hx('#3a4262'), smooth(150, 158, y));
    // the stencil above the bar: DELIVERIES as a pale band of bars
    if (y > 104 && y < 112 && x > DOOR.x0 + 14 && x < DOOR.x1 - 14 && Math.sin(x * 1.3) > -0.3) c = lerp3(c, hx('#a8aac8'), 0.55);
    // rivets down its edges, lit on their upper left
    const ry = ((y - DOOR.y0) % 22) - 11;
    for (const rx of [DOOR.x0 + 8, DOOR.x1 - 8]) {
      const rd = len2(x - rx, ry);
      if (rd < 2.4) c = rd < 1.2 && x < rx && ry < 0 ? hx('#b8c0e0') : hx('#1a1e30');
    }
    // the kick plate: diamond tread, scuffed bright on its ridges
    if (y > DOOR.y1 - 34 && ex > 4) {
      const tx = (x + y) % 8;
      const ty = (x - y + 400) % 8;
      c = lerp3(hx('#3a4060'), hx('#6a7090'), fbm(x * 0.3, y * 0.3, 1));
      if (Math.abs(tx - 4) < 1 && Math.abs(ty - 4) < 2.5) c = hx('#9aa0c0');
      if (Math.abs(y - (DOOR.y1 - 34)) < 1.5) c = hx('#141828');
    }
    // rust: streaks running down from the bar and the hinges
    c = lerp3(c, hx('#5a3a40'), 0.3 * smooth(0.66, 0.8, fbm(x * 0.12, y * 0.015, 2)) * smooth(DOOR.y0, DOOR.y0 + 60, y));
    lit = mul3([c[0] * 1.3, c[1] * 0.95, c[2] * 0.7], 1.6);
  }
  // the drainpipe at the right: a round pipe, its brackets
  const px = x - PIPE_X;
  if (Math.abs(px) < 9 && y > WALL_TOP - 4 && y < GROUND_Y + 6) {
    const k = px / 9;
    c = lerp3(hx('#2a2a40'), hx('#8a8ab0'), smooth(-0.9, -0.2, k) * smooth(0.9, 0.1, k));
    c = add3(c, hx('#c8c8ff'), 0.5 * smooth(0.25, 0.05, Math.abs(k + 0.45)));
    if ((y - WALL_TOP) % 62 < 6) c = mul3(c, 0.55);
    // its left side turned to the heap: a warm rim
    lit = add3(mul3(c, 0.6), hx('#ffa050'), 0.9 * smooth(-0.3, -0.85, k));
    if (Math.abs(px) > 7.8) c = lit = hx(INK);
  }
  // the heap's light on everything near it: each surface's own lit colour, falling off up the wall and out
  if (lit) {
    const g = Math.min(1, 1.45 * Math.exp(-dd / 118));
    c = add3(mul3(c, 1 - 0.55 * g), mul3(lit, 1.5), g);
  }
  c = add3(c, hx('#ff8a2a'), 0.22 * Math.exp(-dd / 60));
  c = add3(c, hx('#6a3048'), 0.15 * Math.exp(-dd / 200));
  put(o, c);
}

/** A flattened pizza box leaning on the wall left of the bin: cardboard, its printed lid, crisp. */
function pizzaBox(ctx: Ctx): void {
  ctx.save();
  ctx.translate(150, 258);
  ctx.rotate(-0.12);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(70, 0);
  ctx.lineTo(78, -86);
  ctx.lineTo(10, -90);
  ctx.closePath();
  const g = ctx.createLinearGradient(0, 0, 80, -40);
  g.addColorStop(0, '#5a4060');
  g.addColorStop(1, '#a8785a');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  ctx.stroke();
  // its print: a red ring and a slice, faded
  ctx.strokeStyle = '#b83a3a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(42, -46, 20, 18, 0, 0, TAU);
  ctx.stroke();
  ctx.fillStyle = '#c8603a';
  ctx.beginPath();
  ctx.moveTo(42, -58);
  ctx.lineTo(32, -38);
  ctx.lineTo(52, -38);
  ctx.closePath();
  ctx.fill();
  // its right edge turned to the heap: a warm rim
  ctx.strokeStyle = '#ffb060';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(68, -3);
  ctx.lineTo(76, -84);
  ctx.stroke();
  // its fold line and corrugated edge
  ctx.strokeStyle = 'rgba(30,18,30,0.7)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(4, -44);
  ctx.lineTo(74, -40);
  ctx.stroke();
  ctx.restore();
}

/** A wall vent right of the pipe (louvred steel) and a torn, faded poster between the bin and the pipe. */
function wallBits(ctx: Ctx): void {
  ctx.save();
  // the vent
  ctx.fillStyle = '#3a3a5a';
  ctx.fillRect(516, 128, 38, 34);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.strokeRect(516, 128, 38, 34);
  for (let i = 0; i < 5; i++) {
    const y = 133 + i * 6;
    ctx.fillStyle = '#7a7aa8';
    ctx.fillRect(519, y, 32, 1.6);
    ctx.fillStyle = '#141428';
    ctx.fillRect(519, y + 1.6, 32, 2.6);
  }
  // rust weeping from it
  ctx.fillStyle = 'rgba(110,60,60,0.5)';
  ctx.fillRect(522, 162, 3, 16);
  ctx.fillRect(540, 162, 2, 10);
  // the poster: a faded paper, torn at its corner, a slice and a price on it
  ctx.beginPath();
  ctx.moveTo(398, 92);
  ctx.lineTo(452, 88);
  ctx.lineTo(456, 150);
  ctx.lineTo(430, 154);
  ctx.lineTo(424, 144);
  ctx.lineTo(402, 152);
  ctx.closePath();
  ctx.fillStyle = '#8a6a7a';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#b84a4a';
  ctx.beginPath();
  ctx.moveTo(426, 100);
  ctx.lineTo(412, 128);
  ctx.lineTo(440, 128);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#e8c070';
  ctx.fillRect(408, 134, 36, 6);
  ctx.restore();
}

/** A cable sagging across the sky, crisp. */
function wire(ctx: Ctx): void {
  ctx.save();
  ctx.strokeStyle = '#120c22';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 12);
  ctx.quadraticCurveTo(300, 44, 560, 8);
  ctx.stroke();
  ctx.restore();
}

const L = keyLight({ x: LX, y: LY, col: '#ffa030', reach: 260, dark: '#120c26', fill: '#3a2e7a', hot: '#fff0c0', rimCol: '#ffd890' });

export const DISCOUNTBIN_CARD: CardSceneSpec = {
  id: 'discountbin',
  frame: 'window',
  motion: 'still',
  focus: { x: 266, y: 155, r: 120 },
  budget: 1.5 * 1048576,
  layers: [
    {
      id: 'back',
      draw: (ctx) => {
        pixels(ctx, { x: 0, y: 0, w: W, h: H }, alleyPx);
        wire(ctx);
        wallBits(ctx);
        pizzaBox(ctx);
        L.surround(ctx, 0.45);
      },
    },
    {
      id: 'solids',
      draw: (ctx) => {
        L.contact(ctx, FOOT[0], FOOT[1] - 2, 96, 9, 0.9);
        paintSolids(ctx);
        L.bloom(ctx, 0.4, 56);
      },
    },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.05, cool: 0.18, sat: 0.1 }),
  shade: L.shade({ w: W, h: H }, 0.35, 0.45),
};

registerCardScene(DISCOUNTBIN_CARD);
