// Sauce Splash's card (Common: a still; Common batch 15, the gate's SS2, the cannery). The card gives a kill a chance to
// splash the feet near it (damage and a slow), so the picture is the splash: in a tomato cannery at night one can on the
// line has burst, a crown of red sauce erupting from its top and fanning out over the cans beside it, drops flying.
// No foot.
//
// Lit with the kit's lighting pass (keyLight): the one light is the cannery's lamp, out of frame above and to the left,
// a little behind: it gives the can and the splash a hard warm rim and the sauce hard white glints, the splash wet and
// glossy against the dark. A low cool fill from the front (the night through the cannery's windows) keeps the can's
// face and the sauce's shade side readable, teal against the sauce's red (warm against cool).
//
// Far to near: the cannery at night (a dark teal wall, big pipes and a far line's cans in silhouette with cool rims, the
// lamp's warm spill in the upper left); traced pixel by pixel with march.ts as solids, every edge inked: the conveyor
// belt (a thin band: its rubber top, its steel side rail), the two cans beside the hero (set back, simpler, splattered
// red), the hero can (tinplate: beaded rims and ribs, a paper label with a big tomato), the crown of sauce erupting from
// its open top (a flared thin wall rising from the rim, its top torn into spikes each ending in a drop), the drops
// flying off it (some arcing over the cans beside it). All still.
//
// Scale: the can and its crown about two thirds of the clear band's height, the camera low and close.

import { type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { type Sample, type V3, addV, camera, dot, march, norm, normalAt, reflect, traceSolid } from '../../art/scene/march';
import { type RGB, add3, fbm, hash, hex, lerp3, mul3, pixels, put, smooth } from '../../art/scene/pixels';
import { type Ctx, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

/** The colours the shading asks for, parsed once (they run per sample). */
const HEX: Record<string, RGB> = {};
const hx = (h: string): RGB => (HEX[h] ??= hex(h));
/** Lengths (Math.hypot is slow in the march's inner loop). */
const len2 = (a: number, b: number): number => Math.sqrt(a * a + b * b);
const len3 = (a: number, b: number, c: number): number => Math.sqrt(a * a + b * b + c * c);

const W = 560;
const H = 300;
const INK = '#08080e';

// ——— the camera (world units: z up, y away from us; the hero can's foot at the origin) ———

const CAM = camera({ cx: 280, cy: 287, k: 880, pitch: (7 * Math.PI) / 180, dist: 9 });

/** The lamp: out of frame above and to the left, a little behind (its hard warm rim and glints). */
const LAMP = norm([-0.78, 0.2, 0.6]);
/** The cool fill: low, from the front and the right. */
const FILL = norm([0.6, -0.75, 0.2]);

// ——— the cans ———

/** A can: its foot's middle (world) and its radius and height. */
interface Can {
  c: V3;
  r: number;
  h: number;
  seed: number;
}
const RC = 0.82;
const HC = 1.32;
const HERO: Can = { c: [0, 0, 0], r: RC, h: HC, seed: 0 };
const SIDES: Can[] = [
  { c: [-2.3, 1.3, 0], r: RC, h: HC, seed: 1 },
  { c: [2.35, 1.2, 0], r: RC, h: HC, seed: 2 },
];
const CANS = [HERO, ...SIDES];

/** A can's distance: a cylinder with a bead round its top and its foot and shallow ribs round its middle (the hero's
 *  top open: the crown rises from its rim). */
function canD(k: Can, p: V3): number {
  const x = p[0] - k.c[0];
  const y = p[1] - k.c[1];
  const z = p[2] - k.c[2];
  const r = len2(x, y);
  // ribs: shallow grooves round it above and below the label
  const rib = z > 0.15 && z < k.h - 0.15 && (z < 0.32 || z > k.h - 0.32) ? 0.012 * Math.cos(z * 90) : 0;
  let d = Math.max(r - k.r + rib, -z, z - k.h);
  // the beads: rolled rims at the top and the foot
  d = Math.min(d, len2(r - k.r - 0.005, z - k.h) - 0.045, len2(r - k.r + 0.01, z - 0.03) - 0.04);
  // the hero's lid is gone: a hollow inside its rim
  if (k === HERO) d = Math.max(d, -(Math.max(r - (k.r - 0.05), k.h - 0.04 - z)));
  return d;
}

// ——— the crown ———

/** The crown's spikes round it, its flare and its height. */
const N_SPIKE = 11;
/** The crown's wall's radius at a height h above the rim. */
const crownR = (h: number): number => RC * 0.97 + 0.46 * h + 0.58 * h * h;
/** Its top edge's height at an angle: low between the spikes, rising to each spike's point. */
const crownTop = (a: number): number => {
  const s = 0.5 + 0.5 * Math.cos(N_SPIKE * a + 0.6 * Math.sin(3 * a));
  return 0.28 + 0.07 * Math.sin(a * 2 + 1) + 0.32 * s ** 7;
};
/** A drop: its head's middle (world) and radius, and its tail: the way it came (a unit vector) and the tail's length
 *  (0 a round drop). */
type Drop = [V3, number, V3, number];
const DROPS: Drop[] = [];
for (let i = 0; i < N_SPIKE; i++) {
  // (the spikes' angles: where cos(N a + …) peaks, close enough to the N even steps)
  const a = (i / N_SPIKE) * Math.PI * 2;
  const h = crownTop(a) + 0.05;
  const r = crownR(h);
  const out = norm([Math.cos(a) * 0.6, Math.sin(a) * 0.6, 1]);
  // the bulb swelling on the spike's point
  DROPS.push([[Math.cos(a) * r, Math.sin(a) * r, HC + h + 0.03], 0.09 + 0.035 * hash(i, 1), out, 0]);
  // a drop that has just let go above every other spike, further out: a teardrop, its tail pointing back down
  if (i % 2) continue;
  const h2 = h + 0.1 + 0.06 * hash(i, 2);
  const r2 = crownR(h) + 0.12 + 0.14 * hash(i, 3);
  DROPS.push([[Math.cos(a) * r2, Math.sin(a) * r2, HC + h2], 0.085 + 0.05 * hash(i, 4), out, 0.22 + 0.12 * hash(i, 5)]);
}
// the fan over the cans beside it: big teardrops arcing out of the crown and down onto each, the last just landing
for (const side of [-1, 1]) {
  const to = SIDES[side < 0 ? 0 : 1];
  for (let j = 0; j < 3; j++) {
    const t = (j + 0.6) / 3.2;
    const x = side * (1.25 + (Math.abs(to.c[0]) - 1.6) * t);
    const y = 0.1 + (to.c[1] - 0.1) * t;
    const z = HC + 0.45 + 0.2 * Math.sin(t * Math.PI) - (0.45 - 0.12) * t * t;
    // its way: out and, past the top of its arc, down
    const dir = norm([side * 1.0, (to.c[1] - 0.1) * 0.4, 0.8 - 2.2 * t]);
    DROPS.push([[x, y, z], 0.14 - 0.02 * j, dir, 0.35]);
  }
}
// two up the middle, highest
DROPS.push([[0.15, -0.1, HC + 0.7], 0.12, [0, 0, 1], 0.22], [[-0.36, 0.1, HC + 0.64], 0.09, norm([-0.3, 0, 1]), 0.18]);

/** A teardrop's distance: a cone from its head (radius r) tapering back along its way to a point (a round cone, under
 *  the truth). */
function dropD(p: V3, D0: Drop): number {
  const [c, r, w, len] = D0;
  const qx = p[0] - c[0];
  const qy = p[1] - c[1];
  const qz = p[2] - c[2];
  if (len === 0) return len3(qx, qy, qz) - r;
  // along the tail (0 the head, 1 its point)
  const t = Math.max(0, Math.min(1, -(qx * w[0] + qy * w[1] + qz * w[2]) / len));
  const px = qx + w[0] * len * t;
  const py = qy + w[1] * len * t;
  const pz = qz + w[2] * len * t;
  return (len3(px, py, pz) - r * (1 - 0.8 * t)) * 0.85;
}

function crownD(p: V3): number {
  const x = p[0];
  const y = p[1];
  const h = p[2] - HC;
  // below the rim it gives up (not a bound): canD holds that band, and wantLow is on wherever a ray reaches it
  if (h < -0.06) return 9;
  const r = len2(x, y);
  const a = Math.atan2(y, x);
  const hc = Math.max(0, h);
  // (the wall ripples round it: sheets thickening towards each spike)
  const R = crownR(hc) + 0.035 * hc * Math.cos(N_SPIKE * a * 2 + 1.3);
  const slope = 0.46 + 1.16 * hc;
  // the wall: thin, thickest at its foot, tapering up; its top edge torn into spikes
  const th = 0.085 - 0.035 * Math.min(1, hc / 0.9);
  const wall = (Math.abs(r - R) - th) / Math.sqrt(1 + slope * slope);
  const crown = Math.max(wall, (h - crownTop(a)) * 0.6, -h - 0.04);
  // the sauce welling over the rim: a fat lip round it
  return Math.min(crown, len2(r - RC + 0.01, h - 0.03) - 0.075);
}

/** Sauce running down the hero's side from the rim: each a sheet on the tin (its angle round the can, how far down it
 *  runs, its width), swelling to a fat drop at its end. */
const DRIPS: [number, number, number][] = [
  [-Math.PI / 2 - 0.75, 0.42, 0.07],
  [-Math.PI / 2 - 0.2, 0.7, 0.085],
  [-Math.PI / 2 + 0.36, 0.36, 0.075],
  [-Math.PI / 2 + 0.7, 0.55, 0.075],
  [-Math.PI / 2 + 1.25, 0.38, 0.065],
];
function dripD(p: V3): number {
  const r = len2(p[0], p[1]);
  const z = p[2];
  if (r > RC + 0.25 || z > HC + 0.15 || z < HC - 0.95) return 9;
  const a = Math.atan2(p[1], p[0]);
  let m = 9;
  for (const [ai, L, wi] of DRIPS) {
    let da = a - ai;
    if (da > Math.PI) da -= Math.PI * 2;
    if (da < -Math.PI) da += Math.PI * 2;
    const u = da * RC;
    const z0 = HC - L;
    const zz = Math.max(z0, Math.min(HC + 0.02, z));
    const w = wi * (0.75 + 0.55 * smooth(z0 + 0.14, z0, zz));
    // a bead lying on the tin: round in section, fatter at its end
    const e = len2(u, z - zz);
    m = Math.min(m, len2(Math.max(e - w * 0.45, 0), r - RC) - w * 0.55);
  }
  return m;
}

const BELT_Y0 = -1.2;
const BELT_Y1 = 1.8;
function beltD(p: V3): number {
  const top = Math.max(p[2], Math.abs(p[1] - (BELT_Y0 + BELT_Y1) / 2) - (BELT_Y1 - BELT_Y0) / 2, -p[2] - 0.5);
  return top;
}
/** The height of the bolts along the rail's face. */
const BOLT_Z = -0.2;
function railD(p: V3): number {
  // the steel side rail along the belt's near edge: a box just proud of the belt's top
  return Math.max(Math.abs(p[1] - (BELT_Y0 - 0.06)) - 0.06, p[2] - 0.06, -p[2] - 0.5);
}

/** Each drop's circle on the card (its middle and a radius holding its head and tail), and the drops a ray can meet
 *  (set per sample: usually none or one). */
const DROP_PX = DROPS.map(([c, r, w, len]) => {
  const [x, y] = CAM.proj(c);
  const [tx, ty] = CAM.proj(addV(c, w, -len));
  const k = CAM.proj([c[0] + r, c[1], c[2]])[0] - x;
  return [x, y, len2(tx - x, ty - y) + k + 4];
});
const nearDrops = new Int32Array(DROPS.length);
let nNear = 0;

function dropsD(p: V3): number {
  let m = 9;
  for (let j = 0; j < nNear; j++) m = Math.min(m, dropD(p, DROPS[nearDrops[j]]));
  return m;
}

/** Which parts a ray can meet, by its height on the card (set per sample): the crown and the drops only above the
 *  cans' tops, the cans and the belt only below the crown's lowest drops. */
let wantUp = true;
let wantLow = true;
const UP_Y = CAM.proj([0, -RC, HC - 0.12])[1] + 6;
const LOW_Y = CAM.proj([0, 2, HC + 0.08])[1] - 6;

function sdf(p: V3): number {
  let m = 9;
  if (wantLow) {
    m = Math.min(beltD(p), railD(p));
    for (const k of CANS) {
      const b = len2(p[0] - k.c[0], p[1] - k.c[1]) - k.r - 0.1;
      m = Math.min(m, b > 0.1 ? b : canD(k, p));
    }
  }
  if (wantUp && p[2] > HC - 0.1) {
    // the crown: a cheap shell round its flared wall first (no angle needed)
    const h = p[2] - HC;
    const b = Math.max(Math.abs(len2(p[0], p[1]) - crownR(Math.max(0, Math.min(1.1, h)))) - 0.2, h - 0.8) * 0.5;
    m = Math.min(m, b > 0.05 ? b : crownD(p));
    m = Math.min(m, dropsD(p));
  }
  return Math.min(m, dripD(p));
}

/** Part ids: 1 the hero can, 3 the crown, 4 a drop, 5 a can beside it, 7 the belt, 8 its rail, 9 a drip (inked as the
 *  crown). partAt gives these; 2 and 6 (the labels) come from shadeCan. */
function partAt(p: V3): number {
  let m = canD(HERO, p);
  let id = 1;
  const t = (d: number, i: number): void => {
    if (d < m) {
      m = d;
      id = i;
    }
  };
  t(canD(SIDES[0], p), 5);
  t(canD(SIDES[1], p), 5);
  t(crownD(p), 3);
  t(dripD(p), 9);
  t(dropsD(p), 4);
  t(beltD(p), 7);
  t(railD(p), 8);
  return id;
}

// ——— shading ———

/** The sauce: deep glossy red, a hard warm rim from the lamp, hard white glints, its thin walls lit through red-orange. */
function shadeSauce(n: V3, d: V3, thin: number, glint = 1): RGB {
  const nv = Math.max(0, -dot(n, d));
  const r = reflect(d, n);
  const kl = dot(n, LAMP);
  const kf = dot(n, FILL);
  let c: RGB = mul3(hx('#6a0a06'), 0.45);
  // the lamp's key: a firm terminator, the lit side a saturated red, hottest where it faces the lamp
  c = add3(c, hx('#e0200e'), 1.1 * smooth(-0.1, 0.35, kl));
  c = add3(c, hx('#ff6a30'), 0.7 * smooth(0.45, 0.95, kl));
  // the cool fill in the shade side: a dark wine with a teal sheen (the night in the gloss)
  c = add3(c, hx('#3a0a10'), 0.6 * smooth(-0.2, 0.7, kf));
  c = add3(c, hx('#3a8a96'), 0.35 * glint ** 3 * smooth(0.55, 0.85, dot(r, FILL)));
  // the lamp through its thin wall: glowing red-orange where the light comes from behind it
  c = add3(c, hx('#ff3a10'), thin * 0.45 * smooth(0.1, -0.5, kl) * (1 - nv) ** 1.5);
  // the lamp's hard rim on the edges facing it
  c = add3(c, hx('#ffc890'), 1.3 * glint * (1 - nv) ** 3 * smooth(-0.1, 0.5, kl));
  // the gloss: a broad sheen and a hard white glint of the lamp, a second small glint of the fill
  c = add3(c, hx('#ff9a7a'), 0.8 * glint * smooth(0.7, 0.9, dot(r, LAMP)));
  // a long wet streak of the fill along the sheets turned to us
  c = add3(c, hx('#ffd0c0'), 0.3 * glint ** 3 * smooth(0.88, 0.95, dot(r, FILL)));
  c = add3(c, hx('#ffffff'), 2.0 * glint * smooth(0.95, 0.975, dot(r, LAMP)));
  c = add3(c, hx('#e8fbff'), 1.2 * glint ** 3 * smooth(0.965, 0.985, dot(r, FILL)));
  return c;
}

/** The tinplate and its label, at a point of a can (its own frame: angle round it, height up it). */
function shadeCan(k: Can, p: V3, n: V3, d: V3): Sample {
  const x = p[0] - k.c[0];
  const y = p[1] - k.c[1];
  const z = p[2] - k.c[2];
  const a = Math.atan2(y, x);
  const nv = Math.max(0, -dot(n, d));
  const r = reflect(d, n);
  const kl = dot(n, LAMP);
  const kf = dot(n, FILL);
  const hero = k === HERO;
  const onLabel = z > 0.34 && z < k.h - 0.34 && len2(x, y) > k.r - 0.02;
  let id = hero ? 1 : 5;
  let c: RGB;
  if (onLabel) {
    id = hero ? 2 : 6;
    // the label: cream paper; green bands top and bottom with a gold pinstripe; a big tomato on the front with a
    // green calyx and a glint; round the back, red and cream stripes
    const u = (a + Math.PI / 2 + k.seed * 0.7) * k.r; // across the label (0 facing us)
    const v = z - k.h / 2;
    let alb: RGB = hx('#f0e2c0');
    if (Math.abs(v) > 0.31) alb = hx('#2a7a34');
    else if (Math.abs(v) > 0.28) alb = hx('#e0b040');
    else {
      const tu = u;
      const tv = v + 0.02;
      const tr = len2(tu / 1.12, tv);
      if (tr < 0.22) {
        alb = lerp3(hx('#e8321c'), hx('#a0140a'), smooth(0.08, 0.22, len2(tu / 1.12 + 0.07, tv - 0.08)));
        if (len2(tu + 0.07, tv - 0.09) < 0.04) alb = hx('#ffd8c8');
      }
      // the calyx: a green star at the tomato's top
      const ca = Math.atan2(tv - 0.2, tu);
      const cr = len2(tu, tv - 0.2);
      if (cr < 0.05 + 0.04 * Math.max(0, Math.cos(5 * ca))) alb = hx('#2a8a30');
      // stripes round the back
      if (Math.abs(u) > 0.6 && Math.floor(u * 6) % 2 === 0) alb = hx('#c8301c');
    }
    // splatters of sauce on the cans beside the hero, on the side towards it
    if (!hero) {
      const toward = -Math.sign(k.c[0]) * Math.cos(a) * 0.8 + Math.sin(a) * -0.3;
      if (toward > 0.1 && fbm(a * 5 + k.seed * 3, z * 5, 3) > 0.6 - 0.12 * smooth(0.6, 1.4, z)) alb = add3(hx('#b01208'), hx('#ffc0b0'), 1.2 * smooth(0.86, 0.96, dot(r, LAMP)));
    }
    c = mul3(alb, 0.1);
    c = add3(c, mul3(alb, 0.78), smooth(-0.3, 0.8, kl));
    c = add3(c, [alb[0] * 0.25, alb[1] * 0.45, alb[2] * 0.55], 0.7 * smooth(-0.3, 0.9, kf));
    // the lamp's warm rim down its left edge, the fill's teal bounce on its right, a varnish sheen
    c = add3(c, hx('#ffd8a8'), 1.1 * (1 - nv) ** 2.5 * smooth(-0.1, 0.5, kl));
    c = add3(c, hx('#2a8a9a'), 0.55 * (1 - nv) ** 2 * smooth(0.0, 0.7, kf));
    c = add3(c, hx('#fff4e0'), 0.25 * smooth(0.82, 0.96, dot(r, LAMP)));
    c = add3(c, hx('#ffffff'), 0.45 * smooth(0.96, 0.99, dot(r, LAMP)));
  } else {
    // tinplate: a bright steel mirroring the dark room, the lamp's warm streak, the fill's teal
    c = lerp3(hx('#2a3038'), hx('#606a74'), smooth(-0.3, 0.6, r[2]));
    c = add3(c, hx('#ffd8a0'), 1.7 * smooth(0.78, 0.97, dot(r, LAMP)));
    // brushed: the lamp's warm sheen on the side towards it, the fill's teal on the other
    c = add3(c, hx('#a06a40'), 0.55 * smooth(0.2, 0.9, kl));
    c = add3(c, hx('#2a6a78'), 0.45 * smooth(0.1, 0.9, kf));
    c = add3(c, hx('#3a8090'), 0.35 * smooth(0.6, 0.95, dot(r, FILL)));
    c = add3(c, hx('#ffffff'), 1.2 * smooth(0.975, 0.99, dot(r, LAMP)));
    c = add3(c, hx('#ffc890'), 1.2 * (1 - nv) ** 2.5 * smooth(-0.1, 0.5, kl));
    c = add3(c, hx('#2a8a9a'), 0.5 * (1 - nv) ** 2 * smooth(0.0, 0.7, kf));
    // inside the hero's rim: the sauce welling up, dark
    if (hero && z > k.h - 0.06 && len2(x, y) < k.r - 0.04) c = hx('#3a0604');
  }
  // the cans a little below the splash in value (the splash the brightest read), the ones beside it dimmer still
  c = mul3(c, hero ? 0.9 : 0.92);
  return { id, c };
}

function shadeBelt(id: number, p: V3, n: V3, d: V3): RGB {
  const r = reflect(d, n);
  if (id === 8) {
    // the steel rail: the lamp's streak along its top edge, dark below
    let c = lerp3(hx('#14181e'), hx('#4a525c'), smooth(-0.2, 0.6, n[2]));
    c = add3(c, hx('#ffd0a0'), 1.2 * smooth(0.85, 0.97, dot(r, LAMP)));
    // bolts along it
    if (n[1] < -0.5 && Math.abs(((p[0] * 2.5) % 1 + 1) % 1 - 0.5) < 0.04 && Math.abs(p[2] - BOLT_Z) < 0.035) c = hx('#4a525c');
    return c;
  }
  // the belt's rubber: near-black with treads across it, the lamp catching their edges; red drips where the sauce fell
  const tread = ((p[0] * 4) % 1 + 1) % 1;
  let c: RGB = tread < 0.12 ? hx('#202428') : hx('#14161a');
  c = add3(c, hx('#ffb070'), 0.25 * smooth(0.7, 0.95, dot(r, LAMP)));
  // sauce pooled round the hero's foot and splashed on the belt
  const sp = fbm(p[0] * 2.4 + 4, p[1] * 4, 3);
  if (len2(p[0] * 0.55, p[1]) < 1.25 && sp > 0.5) c = lerp3(hx('#9a1008'), hx('#ff8070'), smooth(0.9, 0.98, dot(r, LAMP)));
  // the lamp's pool on the belt round the hero (warm), and each can's contact shadow, thrown away from the lamp
  c = add3(c, hx('#6a3a1c'), 0.9 * Math.exp(-(((p[0] - 0.3) / 1.9) ** 2) - ((p[1] - 0.2) / 1.1) ** 2));
  for (const k of CANS) {
    const q = len2(p[0] - k.c[0] - 0.22, (p[1] - k.c[1]) * 1.3);
    c = mul3(c, 0.25 + 0.75 * smooth(k.r * 0.9, k.r * 1.35, q));
  }
  // the belt's far side falls into the dark
  return mul3(c, 1 - 0.6 * smooth(0, BELT_Y1, p[1]));
}

function shade(id: number, p: V3, n: V3, d: V3): Sample {
  if (id === 9) return { id: 3, c: shadeSauce(n, d, 0.3, 0.5) };
  if (id === 3) return { id, c: shadeSauce(n, d, 1) };
  if (id === 4) return { id, c: shadeSauce(n, d, 0.4) };
  if (id === 7 || id === 8) return { id, c: shadeBelt(id, p, n, d) };
  if (id === 1) return shadeCan(HERO, p, n, d);
  return shadeCan(p[0] < 0 ? SIDES[0] : SIDES[1], p, n, d);
}

function inkW(a: number, b: number): number {
  if (!a || !b) return 3.4;
  // the crown and the drops are one sauce: a fine line between them
  if ((a === 3 && b === 4) || (a === 4 && b === 3)) return 1.2;
  if ((a === 1 && b === 2) || (a === 2 && b === 1) || (a === 5 && b === 6) || (a === 6 && b === 5)) return 1.4;
  if ((a === 7 && b === 8) || (a === 8 && b === 7)) return 1.6;
  return 2.6;
}

/** Above the crown's top no ray meets anything. */
const TOP_Y = CAM.proj([0, 0, HC + 1.4])[1] - 12;

function paintSolids(ctx: Ctx): void {
  const eye = CAM.eye;
  const sample = (x: number, y: number): Sample | null => {
    if (y < TOP_Y) return null;
    wantUp = y < UP_Y;
    wantLow = y > LOW_Y;
    nNear = 0;
    for (let i = 0; i < DROP_PX.length; i++) {
      const [dx, dy, dr] = DROP_PX[i];
      if (Math.abs(x - dx) < dr && Math.abs(y - dy) < dr) nearDrops[nNear++] = i;
    }
    const d = CAM.ray(x, y);
    const t = march(sdf, eye, d, 4, 12, 0.0015, 110);
    if (t < 0) return null;
    const p = addV(eye, d, t);
    wantUp = true;
    wantLow = true;
    const id = partAt(p);
    return shade(id, p, normalAt(sdf, p, 0.002), d);
  };
  traceSolid(ctx, { x: 0, y: 0, w: W, h: H }, 2, sample, inkW, hex(INK), 90);
}

// ——— the cannery at night ———

/** The wall's pipes: across (their y and radius) and down (their x and radius). */
const HPIPES: readonly (readonly [number, number])[] = [
  [58, 13],
  [92, 8],
];
const VPIPES: readonly (readonly [number, number])[] = [
  [36, 11],
  [520, 14],
  [492, 6],
];

function cannPx(x: number, y: number, o: Float32Array): void {
  // a dark teal wall, deeper at the top
  let c = lerp3(hx('#050c14'), hx('#0c1c24'), smooth(0, 260, y));
  // big pipes running across and down it, each a dark cylinder with a cool rim along its top and a warm one from the
  // lamp on its left
  for (const [py, pr] of HPIPES) {
    const dy = y - py;
    if (Math.abs(dy) < pr) {
      const t = dy / pr;
      c = lerp3(hx('#0a141c'), hx('#1e3440'), smooth(0.2, -0.8, t));
      if (t < -0.7) c = add3(c, lerp3(hx('#e09048'), hx('#4a8aa0'), smooth(40, 360, x)), 1.0);
      if (Math.abs(((x + py) % 110) - 55) < 3) c = mul3(c, 0.5);
    }
  }
  for (const [px, pr] of VPIPES) {
    const dx = x - px;
    if (Math.abs(dx) < pr && y > 40) {
      const t = dx / pr;
      c = lerp3(hx('#0a141c'), hx('#1c303c'), smooth(0.4, -0.6, t));
      if (t < -0.75) c = add3(c, hx('#c07a40'), 0.5 * smooth(160, 40, y));
      if (t > 0.8) c = add3(c, hx('#3a7a90'), 0.4);
    }
  }
  // a far line of cans along a shelf behind, dim, their tops rimmed cool and their labels' bands showing
  const shelf = 168;
  if (y > shelf - 26 && y < shelf) {
    const cx = ((x % 22) + 22) % 22;
    if (cx > 3 && cx < 19) {
      c = lerp3(hx('#16262e'), hx('#0c161c'), Math.abs(cx - 11) / 8);
      if (y < shelf - 23) c = hx('#5a8a9a');
      if (Math.abs(y - (shelf - 13)) < 4) c = hx('#4a1a1c');
      if (Math.abs(y - (shelf - 13)) < 1) c = hx('#6a5030');
    }
  }
  if (y >= shelf && y < shelf + 5) c = y < shelf + 1.5 ? hx('#5a8090') : hx('#0a1218');
  // the lamp's warm spill from out of frame at the upper left
  const ld = len2(x + 30, (y + 30) * 1.3);
  c = add3(c, hx('#8a5020'), 0.6 * Math.exp(-ld / 130));
  put(o, c);
}

const CROWN_PX = CAM.proj([0, 0, HC + 0.55]);
const L = keyLight({ x: CROWN_PX[0], y: CROWN_PX[1], col: '#ffb080', reach: 260, dark: '#040a12', fill: '#1a4a5a', hot: '#ffe8d0', rimCol: '#ffc890' });

/** A cool haze of the night behind the splash (added), so the red stands out of a teal dark. */
function coolBehind(ctx: Ctx): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const [x, y] = CROWN_PX;
  const g = ctx.createRadialGradient(x, y, 10, x, y, 200);
  g.addColorStop(0, rgba('#1a6a80', 0.35));
  g.addColorStop(1, rgba('#0a3040', 0));
  ctx.fillStyle = g;
  ctx.fillRect(x - 200, y - 200, 400, 400);
  ctx.restore();
}

export const SAUCESPLASH_CARD: CardSceneSpec = {
  id: 'saucesplash',
  frame: 'window',
  motion: 'still',
  focus: { x: 280, y: 150, r: 118 },
  budget: 1.5 * 1048576,
  layers: [
    {
      id: 'back',
      draw: (ctx) => {
        pixels(ctx, { x: 0, y: 0, w: W, h: H }, cannPx);
        L.surround(ctx, 0.25);
        coolBehind(ctx);
      },
    },
    { id: 'solids', draw: (ctx) => paintSolids(ctx) },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.06, cool: 0.25, sat: 0.12 }),
  shade: L.shade({ w: W, h: H }, 0.4, 0.45),
};

registerCardScene(SAUCESPLASH_CARD);
