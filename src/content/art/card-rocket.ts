// Rocket Leaves' card (Common: a still; Common batches 20 and 22, the gate's RL2, the salad spinner). The card whips every foot
// on the field every few seconds, so the picture is a storm of leaves: a salad spinner whirling so fast its lid has
// blown off, its rocket leaves flying out of it in a spiral storm on green slash-streaks, water flung off with them.
// No foot.
//
// Lit with the kit's lighting pass (keyLight): the one light is a warm pendant lamp above and in front, out of frame. It lands as a
// scalloped pool on the tiled wall behind and a pool on the slate round the spinner, lights the bowl's red shoulders,
// rim and the lid's top, and rims every leaf's top edge gold-green; the rest of the kitchen is in a cool, dim teal.
//
// Far to near: the wall (glazed tiles, the lamp's scalloped pool, the spinner's shadow); traced pixel by pixel with
// march.ts as solids, every edge inked: no table, only a thin dim edge of slate under it, the spinner's bowl (glossy red
// plastic, a rolled lip, a foot ring), its basket's pale rim and the heap of big leaves whirling inside it, the lid blown
// up and off (frosted white, its red pump knob, its gear ring); then the leaves in flight (each a crisp lobed rocket leaf
// folded on its midrib, lit on top, inked), their slash-streaks, the spin's swoosh round the bowl and the flung drops.
// All still.
//
// Scale: the spinner (bowl and lid) about 65% of the card's height, the bowl the widest form, all inside the shop's crop.

import { type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { type Sample, type V3, addV, camera, cross, dot, march, norm, normalAt, reflect, traceSolid } from '../../art/scene/march';
import { type Pt, type RGB, add3, fbm, hash, hex, lerp3, mul3, pixels, put, smooth } from '../../art/scene/pixels';
import { type Ctx } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

/** The colours the shading asks for, parsed once. */
const HEX: Record<string, RGB> = {};
const hx = (h: string): RGB => (HEX[h] ??= hex(h));
const len2 = (a: number, b: number): number => Math.sqrt(a * a + b * b);
const len3 = (a: number, b: number, c: number): number => Math.sqrt(a * a + b * b + c * c);

const W = 560;
const H = 300;
const INK = '#0a0c10';
const TAU = Math.PI * 2;

// ——— the camera (world units: z up, y away from us; the table's top at z = 0, the bowl's foot at the origin) ———

const CAM = camera({ cx: 268, cy: 276, k: 600, pitch: (19 * Math.PI) / 180, dist: 10 });

/** The lamp: a pendant above, a little to the left and in front, out of frame. */
const LAMP: V3 = [-1.6, -4.2, 7.2];
/** The room's cool fill (from the wall and the window behind us). */
const FILL = norm([0.6, -0.5, 0.4]);

// ——— the spinner ———

/** The bowl: its rim's height and radius, its foot's radius. */
const BH = 1.25;
const BR = 1.6;
const BA = BR;
const BC = BH + 0.35;
function bowlD(p: V3): number {
  const r = len2(p[0], p[1]);
  const z = p[2] - BH;
  const e = (len2(r / BA, z / BC) - 1) * Math.min(BA, BC) * 0.85;
  const shell = Math.max(e, -e - 0.07, -p[2] + 0.06, p[2] - BH);
  // the rolled lip
  const lip = len2(r - BR + 0.01, p[2] - BH) - 0.075;
  // the foot ring
  const foot = Math.max(Math.abs(r - 0.95) - 0.07, p[2] - 0.1, -p[2]);
  return Math.min(shell, lip, foot);
}
/** The basket inside: its pale slotted rim just inside the lip. */
const KR = BR * 0.86;
const BASKET_TOP = BH + 0.3;
function basketD(p: V3): number {
  const r = len2(p[0], p[1]);
  // its slotted wall standing up out of the bowl (the spin has lifted it), a rolled rim on top
  const wall = Math.max(Math.abs(r - KR) - 0.035, Math.abs(p[2] - BH + 0.05) - 0.33);
  const rim = len2(r - KR, p[2] - BASKET_TOP) - 0.065;
  return Math.min(wall, rim);
}
/** The heap of leaves whirling in the basket: a mound pulled up into a swirl, lumpy with leaves. */
function heapH(r: number, a: number): number {
  const s = a + r * 2.2;
  return BH + 0.0 + 0.6 * (1 - (r / KR) ** 2) + 0.07 * Math.sin(s * 5) + 0.04 * Math.sin(s * 11 + 1);
}
function heapD(p: V3): number {
  const r = len2(p[0], p[1]);
  if (r > KR + 0.05) return r - KR;
  const a = Math.atan2(p[1], p[0]);
  return Math.max((p[2] - heapH(r, a)) * 0.6, r - KR + 0.02, BH - 0.6 - p[2]);
}

/** The lid, blown up and off: a frosted disc tilted, a pump knob in its middle, a gear ring under it. */
const LID_C: V3 = [0.45, 0.7, 2.95];
const LID_N: V3 = norm([0.42, -0.35, 0.84]);
const LID_U: V3 = norm(cross(LID_N, [0, 0, 1]));
const LID_V: V3 = cross(LID_N, LID_U);
const LID_R = 1.38;
function lidLocal(p: V3): V3 {
  const q: V3 = [p[0] - LID_C[0], p[1] - LID_C[1], p[2] - LID_C[2]];
  return [dot(q, LID_U), dot(q, LID_V), dot(q, LID_N)];
}
function lidD(p: V3): number {
  const [u, v, h] = lidLocal(p);
  const r = len2(u, v);
  // the disc, a little domed, its rim rolled
  const dome = 0.06 * (1 - (r / LID_R) ** 2);
  const disc = Math.max(r - LID_R, Math.abs(h - dome * 0.5) - 0.06 - dome * 0.5);
  const rim = len2(r - LID_R + 0.05, h) - 0.11;
  return Math.min(disc, rim);
}
function knobD(p: V3): number {
  const [u, v, h] = lidLocal(p);
  const r = len2(u, v);
  // the crank: a hub in the middle, an arm out across the lid, a knob standing up at its end
  const hub = Math.max(r - 0.26, Math.abs(h - 0.08) - 0.1) - 0.02;
  const arm = Math.max(Math.abs(u - 0.5) - 0.55, Math.abs(v) - 0.09, Math.abs(h - 0.17) - 0.05) - 0.02;
  const post = Math.max(len2(u - 1.0, v) - 0.09, Math.abs(h - 0.35) - 0.2);
  const ball = len3(u - 1.0, v, h - 0.6) - 0.15;
  return Math.min(hub, arm, post, ball);
}
/** The gear ring on the lid's underside (it drives the basket): a toothed ring. */
function gearD(p: V3): number {
  const [u, v, h] = lidLocal(p);
  const r = len2(u, v);
  const a = Math.atan2(v, u);
  const teeth = 0.04 * smooth(-0.2, 0.2, Math.sin(a * 24));
  return Math.max(Math.abs(r - 0.55) - 0.06 - teeth, Math.abs(h + 0.12) - 0.06);
}

/** What the spinner stands on: a slab of slate (shaded as a thin dim edge), its back edge against the wall. */
const TABLE_BACK = 1.85;
function tableD(p: V3): number {
  return Math.max(p[2], -p[2] - 0.25, p[1] - TABLE_BACK, -4 - p[1]);
}

// ——— which parts a ray can meet ———

function sbox(pts: V3[]): [number, number, number, number] {
  let x0 = 1e9;
  let y0 = 1e9;
  let x1 = -1e9;
  let y1 = -1e9;
  for (const q of pts) {
    const [x, y] = CAM.proj(q);
    x0 = Math.min(x0, x);
    y0 = Math.min(y0, y);
    x1 = Math.max(x1, x);
    y1 = Math.max(y1, y);
  }
  return [x0 - 5, y0 - 5, x1 + 5, y1 + 5];
}
const corners = (lo: V3, hi: V3): V3[] => [0, 1, 2, 3, 4, 5, 6, 7].map((k): V3 => [k & 1 ? hi[0] : lo[0], k & 2 ? hi[1] : lo[1], k & 4 ? hi[2] : lo[2]]);
const inBox = (b: [number, number, number, number], x: number, y: number): boolean => x > b[0] && x < b[2] && y > b[1] && y < b[3];
const BOWL_BOX = sbox(corners([-BR - 0.1, -BR - 0.1, 0], [BR + 0.1, BR + 0.1, BH + 1.0]));
const LID_PTS: V3[] = [];
for (let i = 0; i < 16; i++) {
  const a = (i / 16) * TAU;
  for (const h of [-0.25, 0.85]) {
    LID_PTS.push([
      LID_C[0] + (LID_U[0] * Math.cos(a) + LID_V[0] * Math.sin(a)) * (LID_R + 0.1) + LID_N[0] * h,
      LID_C[1] + (LID_U[1] * Math.cos(a) + LID_V[1] * Math.sin(a)) * (LID_R + 0.1) + LID_N[1] * h,
      LID_C[2] + (LID_U[2] * Math.cos(a) + LID_V[2] * Math.sin(a)) * (LID_R + 0.1) + LID_N[2] * h,
    ]);
  }
}
const LID_BOX = sbox(LID_PTS);
let wantBowl = true;
let wantLid = true;
function wantAll(on: boolean, x = 0, y = 0): void {
  wantBowl = on || inBox(BOWL_BOX, x, y);
  wantLid = on || inBox(LID_BOX, x, y);
}

function sdf(p: V3): number {
  let m = tableD(p);
  if (wantBowl) {
    const b = Math.max(len2(p[0], p[1]) - BR - 0.2, p[2] - BH - 0.8);
    m = Math.min(m, b > 0.1 ? b : Math.min(bowlD(p), basketD(p), heapD(p)));
  }
  if (wantLid) {
    const b = len3(p[0] - LID_C[0], p[1] - LID_C[1], p[2] - LID_C[2]) - LID_R - 0.4;
    m = Math.min(m, b > 0.1 ? b : Math.min(lidD(p), knobD(p), gearD(p)));
  }
  return m;
}

/** Part ids: 1 the bowl, 2 the basket's rim, 3 the heap of leaves, 4 the lid, 5 its knob, 6 its gear ring, 7 the table. */
function partAt(p: V3): number {
  let m = bowlD(p);
  let id = 1;
  const t = (d: number, i: number): void => {
    if (d < m) {
      m = d;
      id = i;
    }
  };
  t(basketD(p), 2);
  t(heapD(p), 3);
  t(lidD(p), 4);
  t(knobD(p), 5);
  t(gearD(p), 6);
  t(tableD(p), 7);
  return id;
}

// ——— shading ———

/** The lamp's light on a point facing n: its direction's cosine, falling off a little with distance, in a cone. */
function lampAt(p: V3, n: V3): number {
  const lx = LAMP[0] - p[0];
  const ly = LAMP[1] - p[1];
  const lz = LAMP[2] - p[2];
  const ld = len3(lx, ly, lz);
  // the shade's cone: the light falls off away from straight below it
  const cone = smooth(0.4, 0.65, lz / ld);
  return Math.max(0, ((lx * n[0] + ly * n[1] + lz * n[2]) / ld + 0.2) / 1.2) * cone * (110 / (ld * ld));
}
const lampDir = (p: V3): V3 => norm([LAMP[0] - p[0], LAMP[1] - p[1], LAMP[2] - p[2]]);

/** Glossy red plastic: the lamp warm on its shoulders, a hard white glint and a broad sheen, the cool room in its shade. */
function shadeBowl(p: V3, n: V3, d: V3): RGB {
  const r = reflect(d, n);
  const nv = Math.max(0, -dot(n, d));
  const rr = len2(p[0], p[1]);
  // inside the mouth (the far wall's inside): darker
  const inside = rr < BR - 0.04 && p[2] > BH - 0.5 && dot(n, [p[0], p[1], 0]) < 0;
  const alb = inside ? hx('#7a1408') : hx('#d8301a');
  const l = lampAt(p, n);
  const term = smooth(0.0, 0.25, l);
  let c = mul3(alb, 0.1);
  c = add3(c, [alb[0] * 1.05, alb[1] * 0.9 + 6, alb[2] * 0.9 + 4], Math.min(1.1, l * 0.85) * (0.4 + 0.6 * term));
  // the cool room in its shade side
  c = add3(c, hx('#1a4a58'), 0.55 * smooth(-0.3, 0.8, dot(n, FILL)));
  // the leaves' green bounced into the lip
  c = add3(c, hx('#3a8a20'), 0.25 * smooth(BH - 0.4, BH, p[2]) * (inside ? 1 : 0.3));
  // the lamp's pool hot on the shoulder that faces it (a broad warm hot spot, falling off round the belly)
  const ld = lampDir(p);
  const face = dot(n, ld);
  c = add3(c, [alb[0] * 1.3 + 40, alb[1] * 1.3 + 14, alb[2] + 8], (inside ? 0.2 : 1.05) * smooth(0.45, 0.92, face) * smooth(0.2, BH * 0.8, p[2]));
  // a warm rim where the bowl turns away against the dark
  c = add3(c, hx('#ffb070'), 0.8 * (1 - nv) ** 2.5 * smooth(-0.1, 0.4, face) * (inside ? 0 : 1));
  // its gloss
  c = add3(c, hx('#fff2d8'), 2.0 * smooth(0.97, 0.99, dot(r, ld)));
  c = add3(c, hx('#ffb890'), 0.35 * smooth(0.6, 0.95, dot(r, ld)));
  c = add3(c, hx('#80c0d0'), 0.35 * (1 - nv) ** 3);
  // a cool reflected band low on the belly (the room's light off the slate), and its core shadow above it
  if (!inside) {
    c = mul3(c, 1 - 0.35 * smooth(0.2, 0.55, p[2]) * smooth(0.95, 0.55, p[2]) * smooth(0.3, -0.2, face));
    c = add3(c, hx('#4a7a88'), 0.35 * smooth(0.45, 0.15, p[2]) * smooth(0.06, 0.2, p[2]) * smooth(-0.2, 0.6, -n[2]));
  }
  // plastic's moulding seam: a faint ring round the belly
  if (!inside && Math.abs(p[2] - 0.55) < 0.012) c = mul3(c, 0.7);
  return c;
}

/** The basket's rim: pale green plastic, slotted. */
function shadeBasket(p: V3, n: V3): RGB {
  const a = Math.atan2(p[1], p[0]);
  // the slots: tall and narrow round the wall, the leaves dark green through them
  const onWall = p[2] < BASKET_TOP - 0.07 && p[2] > BH - 0.36;
  const slot = onWall && Math.sin(a * 46) > 0.35 && p[2] < BASKET_TOP - 0.12 && p[2] > BH - 0.3;
  // the slots' spacing and depth vary a little (moulded, not printed); deeper slots darker
  const deepSlot = 0.7 + 0.3 * hash(Math.floor((a * 46) / TAU), 3);
  const alb = slot ? mul3(hx('#1e4a14'), deepSlot) : hx('#e4f0d8');
  const l = lampAt(p, n);
  let c = mul3(alb, 0.15 + Math.min(1.5, l * 1.25));
  c = add3(c, hx('#1a4a58'), 0.4 * smooth(-0.3, 0.8, dot(n, FILL)));
  // the slot's lower lip in shadow, its top edge lit
  if (onWall && !slot && Math.sin(a * 46) > 0.15) c = mul3(c, 0.7);
  // the red bowl bounced into the basket's lower wall
  c = add3(c, hx('#c02a10'), 0.22 * smooth(BH, BH - 0.3, p[2]));
  // the rolled rim's hot top where the lamp catches it
  if (!slot) c = add3(c, hx('#fff0d0'), 0.6 * smooth(0.6, 0.95, dot(n, lampDir(p))) * smooth(BASKET_TOP - 0.1, BASKET_TOP, p[2]));
  return c;
}

/** One layer of leaf shapes (lobed ovals in a jittered grid) in a surface's own coordinates: [height, lit, which]. */
function leafCell(x: number, y: number, s: number, seed: number): [number, number, number] {
  const gx = Math.floor(x / s);
  const gy = Math.floor(y / s);
  let best = 0;
  let lit = 0;
  let pick = 0;
  for (let j = -1; j <= 1; j++) {
    for (let i = -1; i <= 1; i++) {
      const cx = gx + i;
      const cy = gy + j;
      const h1 = hash(cx * 3 + seed, cy * 5 - seed);
      const h2 = hash(cx * 7 - seed, cy * 11 + seed);
      const ox = (cx + 0.2 + 0.6 * h1) * s;
      const oy = (cy + 0.2 + 0.6 * h2) * s;
      const ang = -1.2 + 2.4 * hash(cx + seed * 13, cy);
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      const dx = x - ox;
      const dy = y - oy;
      const a = (dx * ca + dy * sa) / (s * 0.75);
      const b = (-dx * sa + dy * ca) / (s * 0.32);
      // lobed: the edge scalloped along the leaf
      const lobes = 0.75 + 0.25 * Math.abs(Math.sin(a * 6));
      const f = a * a + (b * b) / Math.max(0.05, lobes * (1 - 0.3 * a * a));
      if (f < 1) {
        const hgt = (1 - f) * (0.6 + 0.4 * h1);
        if (hgt > best) {
          best = hgt;
          lit = b < 0 ? 0.6 - 0.4 * f : -0.2 - 0.3 * f;
          if (Math.abs(b) < 0.1) lit = 0.7;
          pick = h2;
        }
      }
    }
  }
  return [best, lit, pick];
}

/** The heap of rocket leaves whirling in the basket: big lobed leaves swept round by the spin, each its own green, lit
 *  on its upper half from the lamp, its midrib pale, the gaps between them dark; the heap's top hottest. */
function shadeHeap(p: V3, n: V3): RGB {
  const r = len2(p[0], p[1]);
  const a = Math.atan2(p[1], p[0]);
  const s = a + r * 1.6;
  // the angle scaled so a whole number of cells (17) goes round: no seam where atan2 wraps
  const [b, lit, pick] = leafCell(s * ((17 * 1.15) / TAU), r * 3.4, 1.15, 3);
  let alb: RGB;
  if (b > 0.05) {
    alb = lerp3(lerp3(hx('#3e9a26'), hx('#245e16'), pick), hx('#b8f070'), Math.max(0, lit) * 0.75);
    if (lit < 0) alb = mul3(alb, 1 + lit * 1.2);
    // its pale midrib
    if (lit === 0.7) alb = hx('#c8f090');
  } else if (b > 0) alb = hx('#06140a');
  else alb = hx('#0a2008');
  // deep down at the rim's foot, in the basket's shade
  const deep = smooth(KR - 0.05, KR - 0.4, r);
  let c = mul3(alb, 0.1 + Math.min(2.0, lampAt(p, n) * 1.7) * (0.35 + 0.65 * deep));
  c = add3(c, hx('#1a4a3a'), 0.22 * smooth(-0.3, 0.8, dot(n, FILL)));
  // the lamp's sheen on the wet leaves
  if (b > 0.05) c = add3(c, hx('#f0ffd0'), 0.45 * smooth(0.9, 0.98, dot(reflect(norm([p[0] - CAM.eye[0], p[1] - CAM.eye[1], p[2] - CAM.eye[2]]), n), lampDir(p))) * Math.max(0, lit));
  return c;
}

/** The lid: frosted white plastic, its top lit warm, the gear ring grey, the knob glossy red. */
function shadeLid(id: number, p: V3, n: V3, d: V3): RGB {
  const r = reflect(d, n);
  const ld = lampDir(p);
  const [u, v, h] = lidLocal(p);
  const lr = len2(u, v);
  let alb: RGB = id === 5 ? hx('#d8301a') : id === 6 ? hx('#5a6a6a') : hx('#a4b0b0');
  if (id === 5 && h > 0.44 && len2(u - 1.0, v) < 0.2) alb = hx('#f0ece0');
  // a stamped ring of ribs round the lid's top
  if (id === 4 && Math.abs(lr - 1.05) < 0.03) alb = mul3(alb, 0.8);
  const l = lampAt(p, n);
  let c = mul3(alb, 0.12);
  c = add3(c, [alb[0], alb[1] * 0.96, alb[2] * 0.82], Math.min(1.35, l * 1.05));
  // the lamp's warm pool across the lid's top, hottest on the side towards it
  if (id === 4) c = add3(c, hx('#ffd8a0'), 0.35 * smooth(0.6, 0.95, dot(n, ld)) * smooth(0.4, -1.0, u * 0.6 - v * 0.5));
  c = add3(c, hx('#1a4a58'), 0.6 * smooth(-0.3, 0.8, dot(n, FILL)));
  // the frosted plastic: a soft wide sheen; the knob a hard glint
  if (id === 5) c = add3(c, hx('#fff4e0'), 2.0 * smooth(0.96, 0.985, dot(r, ld)));
  else c = add3(c, hx('#fff6e8'), 0.5 * smooth(0.75, 0.97, dot(r, ld)));
  // the lid's rolled rim: a hard glint where it turns to the lamp
  if (id === 4 && lr > LID_R - 0.1) c = add3(c, hx('#fff8e8'), 1.4 * smooth(0.9, 0.97, dot(r, ld)));
  // its top a touch warm in the lamp, its underside cool
  if (id === 4) c = h > 0 ? [c[0] * 1.04, c[1] * 0.98, c[2] * 0.86] : [c[0] * 0.8, c[1] * 0.9, c[2] * 1.0];
  return c;
}

/** What the spinner stands on: no table to speak of, a thin dim edge of dark slate, seen only in the lamp's pool round
 *  the spinner, with the bowl's firm cast shadow back and right and its tight contact under the foot. */
function shadeTable(p: V3, n: V3): RGB {
  if (n[1] < -0.7) return lerp3(hx('#06090a'), hx('#1e2a2c'), smooth(-0.1, 0, p[2]));
  // slate: a fine cleft texture, cool and dark
  const cleft = fbm(p[0] * 2.2 + 3, p[1] * 6, 3);
  let c: RGB = lerp3(hx('#1c2628'), hx('#34403e'), cleft);
  if (Math.abs(fbm(p[0] * 1.4, p[1] * 3.2, 2) - 0.5) < 0.012) c = mul3(c, 0.6);
  // the lamp's pool, warm, round the spinner's front
  const pool = Math.exp(-((p[0] + 0.5) ** 2) / 3.2 - ((p[1] + 1.0) ** 2) / 1.3);
  c = mul3(c, 0.35 + Math.min(1.4, lampAt(p, n) * 1.2) + 0.9 * pool);
  c = add3(c, hx('#ffa850'), 0.32 * pool);
  // the bowl's cast shadow, thrown back and right from the lamp, crisp-edged; its foot's tight contact
  const sx = p[0] - 0.45;
  const sy = p[1] - 0.75;
  c = mul3(c, 0.22 + 0.78 * smooth(BR * 0.95, BR * 1.08, len2(sx * 0.95, sy * 1.15)));
  c = mul3(c, 0.08 + 0.92 * smooth(1.0, 1.5, len2(p[0], p[1])));
  // the bowl's red bounced on the slate just in front of it
  c = add3(c, hx('#c02810'), 0.4 * smooth(BR + 0.6, BR, len2(p[0], p[1])) * smooth(0.3, -0.6, p[1]));
  // a lit edge along each cleft in the pool
  if (Math.abs(fbm(p[0] * 1.4, p[1] * 3.2, 2) - 0.5 - 0.02) < 0.01) c = add3(c, hx('#ffc080'), 0.5 * pool);
  return c;
}

function shade(id: number, p: V3, n: V3, d: V3): Sample {
  if (id === 1) return { id, c: shadeBowl(p, n, d) };
  if (id === 2) return { id, c: shadeBasket(p, n) };
  if (id === 3) return { id, c: shadeHeap(p, n) };
  if (id >= 4 && id <= 6) return { id, c: shadeLid(id, p, n, d) };
  return { id, c: shadeTable(p, n) };
}

function inkW(a: number, b: number): number {
  if (!a || !b) return 3.2;
  const pair = (x: number, y: number): boolean => (a === x && b === y) || (a === y && b === x);
  if (pair(2, 3)) return 1.6;
  if (pair(4, 6) || pair(4, 5)) return 1.8;
  return 2.4;
}

function paintSolids(ctx: Ctx): void {
  const eye = CAM.eye;
  const sample = (x: number, y: number): Sample | null => {
    wantAll(false, x, y);
    const d = CAM.ray(x, y);
    const t = march(sdf, eye, d, 4, 24, 0.002, 120);
    if (t < 0) return null;
    const p = addV(eye, d, t);
    wantAll(true);
    const id = partAt(p);
    return shade(id, p, normalAt(sdf, p, 0.002), d);
  };
  traceSolid(ctx, { x: 0, y: 0, w: W, h: H }, 2, sample, inkW, hex(INK), 80);
}

// ——— the wall behind: glazed tiles, the lamp's scalloped pool ———

const BOWL_PX = CAM.proj([0, 0, BH * 0.5]);
const POOL_X = 250;

function wallPx(x: number, y: number, o: Float32Array): void {
  // square tiles, 34 a side, each glaze a bulge lit from above, grout between
  const TW = 34;
  const TH = 34;
  const row = Math.floor(y / TH);
  const tx = ((x % TW) + TW) % TW;
  const ty = ((y % TH) + TH) % TH;
  const col = Math.floor(x / TW);
  const edge = Math.min(tx, TW - tx, ty, TH - ty);
  let c: RGB = lerp3(hx('#2a4a50'), hx('#36585c'), hash(col, row));
  // the glaze's bulge: lighter towards the top edge, darker at the bottom
  c = mul3(c, 0.9 + 0.25 * smooth(TH, 0, ty) * smooth(0, 3, edge));
  c = add3(c, hx('#a0c8c8'), 0.16 * smooth(5, 2, ty) * smooth(0, 4, Math.min(tx, TW - tx)));
  // each tile's glaze catching the lamp: a soft highlight towards its upper left
  c = add3(c, hx('#d0f0e8'), 0.1 * smooth(14, 4, len2(tx - 10, ty - 9)));
  // a crazed, worn glaze: a few fine cracks
  if (fbm(x * 0.15 + col, y * 0.15 + row, 2) > 0.73) c = mul3(c, 0.85);
  if (edge < 1.3) c = hx('#18282a');
  // the lamp's pool: bright under the shade's rim, its scalloped lower edge, warm
  const dx = (x - POOL_X) / 230;
  const scallop = 150 + 70 * Math.sqrt(Math.max(0, 1 - dx * dx)) * (1 - 0.06 * Math.cos(dx * 30));
  const pool = smooth(1.1, 0.3, Math.abs(dx)) * smooth(scallop + 18, scallop - 18, y) * (0.55 + 0.45 * smooth(scallop, 0, y));
  c = add3(mul3(c, 0.6 + 0.9 * pool), hx('#e89040'), 0.42 * pool);
  // the spinner's shadow on the wall, thrown up and right
  const sd = len2((x - BOWL_PX[0] - 40) / 140, (y - BOWL_PX[1] + 10) / 70);
  c = mul3(c, 0.55 + 0.45 * smooth(0.7, 1.05, sd));
  // darker away into the room's corners
  c = mul3(c, 0.88 - 0.5 * smooth(120, 300, len2(x - POOL_X, (y + 40) * 1.4)));
  put(o, c);
}

// ——— the leaves in flight, their streaks, the swoosh and the drops ———

/** A rocket leaf: long, its edge cut into rounded lobes, a big round lobe at its tip; bent along its length; folded on
 *  its midrib (the half towards the lamp lit, the other in shade), its top edge rimmed by the lamp, inked. */
function leafPath(len: number, wid: number, bend: number, seed: number): [Pt[], Pt[]] {
  const top: Pt[] = [];
  const bot: Pt[] = [];
  const n = 60;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    // its outline's half-width: the stem, lobes growing along it, the round tip lobe
    let w: number;
    if (t < 0.12) w = 0.06;
    else if (t < 0.66) {
      const k = (t - 0.12) / 0.54;
      const lobe = Math.abs(Math.sin(k * Math.PI * 3.5 + seed));
      w = (0.18 + 0.38 * k) * (0.35 + 0.65 * lobe ** 0.6);
    } else {
      const k = (t - 0.66) / 0.34;
      w = 0.62 * Math.sqrt(Math.max(0, 1 - ((k - 0.35) / 0.65) ** 2)) * (k < 0.35 ? 0.6 + 0.4 * (k / 0.35) : 1);
    }
    // the midrib bent in an arc
    const x = t * len;
    const y = bend * len * (t * t - t);
    // its normal off the bend
    const dy = bend * len * (2 * t - 1);
    const l = Math.hypot(len, dy);
    const nx = -dy / l;
    const ny = len / l;
    top.push([x + nx * w * wid, y - ny * w * wid]);
    bot.push([x - nx * w * wid * 0.85, y + ny * w * wid * 0.85]);
  }
  return [top, bot];
}

interface Leaf {
  x: number;
  y: number;
  len: number;
  ang: number;
  bend: number;
  seed: number;
  /** Its streak: how far back along its path, and its path's curl. */
  trail: number;
  curl: number;
}

/** The leaves flung out of the spinner, on a spiral out from its mouth (near ones big). */
const LEAVES: Leaf[] = [
  { x: 92, y: 120, len: 90, ang: -2.6, bend: 0.12, seed: 0.3, trail: 120, curl: 0.5 },
  { x: 152, y: 66, len: 76, ang: -2.0, bend: -0.1, seed: 1.1, trail: 90, curl: 0.4 },
  { x: 462, y: 92, len: 85, ang: -0.5, bend: 0.14, seed: 2.2, trail: 110, curl: -0.5 },
  { x: 486, y: 196, len: 78, ang: 0.3, bend: -0.12, seed: 0.8, trail: 150, curl: -1.15 },
  { x: 70, y: 210, len: 73, ang: 2.9, bend: 0.1, seed: 1.7, trail: 150, curl: 1.15 },
  { x: 396, y: 40, len: 63, ang: -0.9, bend: 0.1, seed: 2.9, trail: 80, curl: -0.4 },
  { x: 226, y: 34, len: 61, ang: -1.8, bend: -0.12, seed: 0.5, trail: 70, curl: 0.5 },
  { x: 420, y: 140, len: 59, ang: -0.45, bend: 0.1, seed: 2.4, trail: 110, curl: -1.2 },
  { x: 122, y: 160, len: 61, ang: -2.75, bend: -0.1, seed: 1.4, trail: 110, curl: 1.2 },
];

/** A leaf's lamp: how much its upper side faces the lamp (up on the card, a little left). */
const LAMP_DIR: Pt = [-0.3, -1];

function drawLeaf(ctx: Ctx, f: Leaf): void {
  const [top, bot] = leafPath(f.len, f.len * 0.42, f.bend, f.seed);
  ctx.save();
  ctx.translate(f.x, f.y);
  ctx.rotate(f.ang);
  // which half faces the lamp: the one whose normal points up on the card
  const upX = Math.sin(f.ang);
  const upY = -Math.cos(f.ang);
  const topUp = -(upX * LAMP_DIR[0] + upY * LAMP_DIR[1]) < 0;
  const outline = (): void => {
    ctx.beginPath();
    top.forEach((q, i) => (i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])));
    for (let i = bot.length - 1; i >= 0; i--) ctx.lineTo(bot[i][0], bot[i][1]);
    ctx.closePath();
  };
  const half = (pts: Pt[], lit: boolean): void => {
    ctx.beginPath();
    ctx.moveTo(0, 0);
    pts.forEach((q) => ctx.lineTo(q[0], q[1]));
    // back along the midrib
    for (let i = 60; i >= 0; i--) {
      const t = i / 60;
      ctx.lineTo(t * f.len, f.bend * f.len * (t * t - t));
    }
    ctx.closePath();
    const g = ctx.createLinearGradient(0, 0, f.len, 0);
    if (lit) {
      g.addColorStop(0, '#62b83a');
      g.addColorStop(0.6, '#8ed84c');
      g.addColorStop(1, '#bcf068');
    } else {
      g.addColorStop(0, '#1e5418');
      g.addColorStop(0.7, '#2a6a20');
      g.addColorStop(1, '#3a7a28');
    }
    ctx.fillStyle = g;
    ctx.fill();
  };
  half(top, topUp);
  half(bot, !topUp);
  // the lamp's sheen on the lit half's broad tip lobe
  {
    const t = 0.8;
    const sx = t * f.len;
    const sy = f.bend * f.len * (t * t - t) + (topUp ? -1 : 1) * f.len * 0.1;
    const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, f.len * 0.12);
    g.addColorStop(0, 'rgba(240,255,200,0.75)');
    g.addColorStop(1, 'rgba(240,255,200,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(sx, sy, f.len * 0.13, f.len * 0.07, 0, 0, TAU);
    ctx.fill();
  }
  // the veins: a few fine lines off the midrib into the lobes
  ctx.strokeStyle = 'rgba(20,50,14,0.5)';
  ctx.lineWidth = 0.8;
  for (let i = 1; i <= 5; i++) {
    const t = 0.15 + i * 0.13;
    const x0 = t * f.len;
    const y0 = f.bend * f.len * (t * t - t);
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x0 + f.len * 0.09, y0 + s * f.len * 0.12);
      ctx.stroke();
    }
  }
  // the midrib: pale, lit
  ctx.beginPath();
  for (let i = 0; i <= 40; i++) {
    const t = (i / 40) * 0.9;
    const x = t * f.len;
    const y = f.bend * f.len * (t * t - t);
    if (i) ctx.lineTo(x, y);
    else ctx.moveTo(x, y);
  }
  ctx.strokeStyle = '#d8f0a0';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  // the lamp's rim along its upper edge
  ctx.beginPath();
  const rimPts = topUp ? top : bot;
  rimPts.forEach((q, i) => (i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])));
  ctx.strokeStyle = 'rgba(236,255,170,0.95)';
  ctx.lineWidth = 2.2;
  ctx.stroke();
  // the ink
  outline();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.restore();
}

/** A slash-streak behind a leaf: a tapered crescent back along its path (towards the spinner), crisp edged. */
function streak(ctx: Ctx, f: Leaf, wid: number, alpha: number, off = 0): void {
  const back = f.ang + Math.PI;
  const pts: Pt[] = [];
  const n = 24;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const a = back + f.curl * t;
    pts.push([f.x + Math.cos(a) * f.trail * t + Math.cos(back + Math.PI / 2) * off, f.y + Math.sin(a) * f.trail * t + Math.sin(back + Math.PI / 2) * off]);
  }
  const L: Pt[] = [];
  const R: Pt[] = [];
  for (let i = 0; i <= n; i++) {
    const p = pts[i];
    const q = pts[Math.min(n, i + 1)];
    const o = pts[Math.max(0, i - 1)];
    const dx = q[0] - o[0];
    const dy = q[1] - o[1];
    const l = Math.hypot(dx, dy) || 1;
    const w = wid * (1 - i / n) ** 0.8;
    L.push([p[0] - (dy / l) * w, p[1] + (dx / l) * w]);
    R.push([p[0] + (dy / l) * w * 0.3, p[1] - (dx / l) * w * 0.3]);
  }
  ctx.beginPath();
  L.forEach((q, i) => (i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])));
  for (let i = n; i >= 0; i--) ctx.lineTo(R[i][0], R[i][1]);
  ctx.closePath();
  const g = ctx.createLinearGradient(pts[0][0], pts[0][1], pts[n][0], pts[n][1]);
  g.addColorStop(0, `rgba(150,226,90,${alpha})`);
  g.addColorStop(0.5, `rgba(70,170,50,${alpha * 0.8})`);
  g.addColorStop(1, 'rgba(40,120,40,0)');
  ctx.fillStyle = g;
  ctx.fill();
  // its crisp bright leading edge
  ctx.beginPath();
  L.slice(0, Math.floor(n * 0.7)).forEach((q, i) => (i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])));
  ctx.strokeStyle = `rgba(220,255,160,${alpha * 0.8})`;
  ctx.lineWidth = 1.2;
  ctx.stroke();
}

/** The spin's swoosh: crisp tapered arcs round the bowl's belly, the way it's turning. */
function swoosh(ctx: Ctx): void {
  const [cx, cy] = CAM.proj([0, 0, BH * 0.8]);
  const rx = 118;
  const ry = 30;
  for (const [a0, a1, k, al] of [
    [-0.35, 0.75, 1.06, 0.9],
    [2.0, 3.3, 1.06, 0.85],
    [-0.2, 0.45, 1.2, 0.65],
    [2.5, 3.2, 1.2, 0.6],
  ] as const) {
    const n = 30;
    const L: Pt[] = [];
    const R: Pt[] = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const a = a0 + (a1 - a0) * t;
      const w = 6.5 * Math.sin(t * Math.PI) ** 0.7 * (0.4 + 0.6 * t);
      L.push([cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k - w]);
      R.push([cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k + w * 0.4]);
    }
    ctx.beginPath();
    L.forEach((q, i) => (i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])));
    for (let i = n; i >= 0; i--) ctx.lineTo(R[i][0], R[i][1]);
    ctx.closePath();
    ctx.fillStyle = `rgba(230,250,240,${al})`;
    ctx.fill();
    ctx.strokeStyle = `rgba(10,30,30,${al * 0.7})`;
    ctx.lineWidth = 1;
    ctx.stroke();
  }
}

/** Drops of water flung off the leaves: glossy beads with a short streak, lit by the lamp. */
function drops(ctx: Ctx): void {
  for (let i = 0; i < 16; i++) {
    const a = -Math.PI * (0.05 + 0.9 * hash(i, 5)) + (hash(i, 6) > 0.7 ? Math.PI * 0.95 : 0);
    const rr = 150 + 120 * hash(i, 7);
    const x = BOWL_PX[0] + Math.cos(a) * rr;
    const y = BOWL_PX[1] - 50 + Math.sin(a) * rr * 0.55;
    if (x < 8 || x > W - 8 || y < 8 || y > H - 40) continue;
    const s = 2.2 + 2.4 * hash(i, 8);
    const dx = Math.cos(a);
    const dy = Math.sin(a) * 0.55;
    const l = Math.hypot(dx, dy);
    ctx.strokeStyle = 'rgba(200,236,255,0.5)';
    ctx.lineWidth = s * 0.7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x - (dx / l) * s * 4, y - (dy / l) * s * 4);
    ctx.lineTo(x, y);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x, y, s, 0, TAU);
    ctx.fillStyle = '#5a9ab8';
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.1;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x + s * 0.25, y + s * 0.25, s * 0.55, 0, TAU);
    ctx.fillStyle = '#b8e8ff';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x - s * 0.35, y - s * 0.4, s * 0.3, 0, TAU);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
  }
}

function flight(ctx: Ctx): void {
  for (const f of LEAVES) {
    streak(ctx, f, f.len * 0.16, 0.85);
    streak(ctx, f, f.len * 0.07, 0.6, f.len * 0.22);
  }
  for (const f of LEAVES) drawLeaf(ctx, f);
  drops(ctx);
}

const LAMP_PX = CAM.proj([LAMP[0], LAMP[1], BH + 2.2]);
const L = keyLight({ x: LAMP_PX[0] + 40, y: 20, col: '#ffb860', reach: 320, dark: '#0a1a1e', fill: '#2a5a60', hot: '#fff0d0', rimCol: '#ffe8a0' });

export const ROCKET_CARD: CardSceneSpec = {
  id: 'rocket',
  frame: 'window',
  motion: 'still',
  focus: { x: 270, y: 160, r: 112 },
  budget: 1.5 * 1048576,
  layers: [
    { id: 'back', draw: (ctx) => pixels(ctx, { x: 0, y: 0, w: W, h: H }, wallPx) },
    {
      id: 'solids',
      draw: (ctx) => {
        paintSolids(ctx);
        swoosh(ctx);
        flight(ctx);
      },
    },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.06, cool: 0.12, sat: 0.12 }),
  shade: L.shade({ w: W, h: H }, 0.3, 0.55),
};

registerCardScene(ROCKET_CARD);
