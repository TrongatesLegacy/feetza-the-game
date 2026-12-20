// Lunch Rush's card (Common: a still; Common batch 45, the gate's LR7, the hot coin). The card pays a tip for a quick
// kill, so the picture is a tip come in so fast it burns: on a deli's polished grey-green marble lunch counter a big
// gold tip coin, slid so hard it skids on its edge, glows white-hot at its leading rim from the friction, two crisp
// inked smoke curls rising off it and a short scorched skid line behind. No foot.
//
// Lit with the kit's lighting pass (keyLight): the coin is the only light and the brightest read, white at the rim
// where it bites the marble, through yellow and orange-gold across its face to a duller hot gold at its trailing top;
// its milled edge and its relief (a raised rim, a pizza slice) keep it a solid. Its light lands as it would: a hard
// pool on the marble (the few big veins lit as bands, the coin mirrored in the polish), the counter's brass nosing,
// and only the edges of a sugar shaker's steel cap and a napkin holder's steel, turned to it; the marble backsplash
// takes its warm low. The counter-colour is the marble's and the steel's cold grey-green.
//
// Per pixel in one 3D scene, traced with march.ts and inked: the counter's top and the backsplash (analytic planes),
// the brass nosing, the coin (face and milled edge), the shaker (its glass of sugar, its steel cap) and the napkin
// holder (its steel and its napkins); the smoke curls drawn over them.
//
// Scale: the coin about 185 across, about half the frame.

import { type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { type Sample, type V3, camera, march, normalAt, traceSolid } from '../../art/scene/march';
import { type Pt, type RGB, add3, fbm, hex, lerp3, mul3, smooth } from '../../art/scene/pixels';
import { type Ctx } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
const INK = '#0a0708';
const len2 = (a: number, b: number): number => Math.sqrt(a * a + b * b);
const len3 = (a: number, b: number, c: number): number => Math.sqrt(a * a + b * b + c * c);
const clamp = (x: number, a: number, b: number): number => (x < a ? a : x > b ? b : x);
const nrm = (v: V3): V3 => {
  const l = len3(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
const dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const reflect = (d: V3, n: V3): V3 => {
  const k = 2 * dot(d, n);
  return [d[0] - k * n[0], d[1] - k * n[1], d[2] - k * n[2]];
};
const crossV = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

// ——— the camera (world units: z up, y away; the counter's top at z = 0) ———

const CAM = camera({ cx: 268, cy: 232, k: 640, pitch: (13 * Math.PI) / 180, dist: 7 });
const EYE = CAM.eye;

// ——— the coin: on its edge, turned a little to show its face, leaning back; skidding to the right ———

const CR = 1.0;
const CT = 0.085;
const YAW = (-32 * Math.PI) / 180;
const LEAN = (9 * Math.PI) / 180;
/** Its frame: CA along its face (the way it skids), CB up its face, CF out of its face (towards us). */
const F0: V3 = [Math.sin(YAW), -Math.cos(YAW), 0];
const CA_FLAT: V3 = [Math.cos(YAW), Math.sin(YAW), 0];
const CB0: V3 = nrm([-F0[0] * Math.sin(LEAN), -F0[1] * Math.sin(LEAN), Math.cos(LEAN)]);
const CA0: V3 = CA_FLAT;
/** It leans into the skid: its top tipped a little the way it goes. */
const ROLL = (-10 * Math.PI) / 180;
const RC = Math.cos(ROLL);
const RS = Math.sin(ROLL);
const CA: V3 = nrm([CA0[0] * RC - CB0[0] * RS, CA0[1] * RC - CB0[1] * RS, CA0[2] * RC - CB0[2] * RS]);
const CB: V3 = nrm([CB0[0] * RC + CA0[0] * RS, CB0[1] * RC + CA0[1] * RS, CB0[2] * RC + CA0[2] * RS]);
const CF: V3 = crossV(CA, CB);
const CC: V3 = [0.2, 0, CR * CB[2] + 0.004];
/** Where it bites the marble, and its hot sector (the angle round its face, from CA towards CB). */
const CONTACT: V3 = [CC[0] - CB[0] * CR, CC[1] - CB[1] * CR, 0];
const HOT_ANG = (-58 * Math.PI) / 180;
/** The emblem's turn on the face (it's spinning). */
const SPIN = (24 * Math.PI) / 180;

const cq: V3 = [0, 0, 0];
function coinF(p: V3, o: V3): void {
  const x = p[0] - CC[0];
  const y = p[1] - CC[1];
  const z = p[2] - CC[2];
  o[0] = x * CA[0] + y * CA[1] + z * CA[2];
  o[1] = x * CB[0] + y * CB[1] + z * CB[2];
  o[2] = x * CF[0] + y * CF[1] + z * CF[2];
}
function coinD(p: V3): number {
  coinF(p, cq);
  const r = len2(cq[0], cq[1]);
  const re = 0.03;
  const qx = r - CR + re;
  const qz = Math.abs(cq[2]) - CT + re;
  return len2(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0) - re;
}

/** The coin's heat at a point of it (its frame u, v): 1 white-hot where it bites the marble, falling round the rim and
 *  in across the face. */
function heatAt(u: number, v: number): number {
  const r = len2(u, v) / CR;
  const a = Math.atan2(v, u);
  let da = Math.abs(a - HOT_ANG);
  if (da > Math.PI) da = 2 * Math.PI - da;
  const rim = Math.exp(-((da / 0.9) ** 2));
  // the whole coin hot from the friction: a base glow rising towards the bite, the sector hotter towards its rim
  const toward = (u * Math.cos(HOT_ANG) + v * Math.sin(HOT_ANG)) / CR;
  const rimK = 0.12 + 0.28 * smooth(0.3, 0.84, r) + 0.6 * smooth(0.855, 0.875, r);
  return clamp(0.26 + 0.16 * toward + 0.08 * (1 - r) + rim * rimK, 0, 1);
}
/** Heat to colour: dull hot gold, gold, yellow, white. */
function heatCol(h: number): RGB {
  if (h < 0.4) return lerp3([150, 70, 12], [330, 180, 40], h / 0.4);
  if (h < 0.7) return lerp3([330, 180, 40], [480, 340, 110], (h - 0.4) / 0.3);
  return lerp3([480, 340, 110], [700, 640, 500], (h - 0.7) / 0.3);
}

/** The emblem: a pizza slice in relief, point down; its height at (u, v) of the face (0 off it), and its edge's
 *  distance (for the bevel). */
function sliceAt(u: number, v: number): number {
  const c = Math.cos(SPIN);
  const s = Math.sin(SPIN);
  const x = u * c + v * s;
  const y = -u * s + v * c;
  // a wedge from a point at (0, -0.5) up to a crust arc at radius 1.02 from it, half-angle 0.42
  const px = x;
  const py = y + 0.5;
  const rr = len2(px, py);
  const ang = Math.abs(Math.atan2(px, py));
  const side = (ang - 0.4) * rr;
  const arc = rr - 0.95;
  return -Math.max(side, arc, -py);
}

// ——— the light: points round the coin's hot sector and its face ———

const lightAt = (ang: number, rr: number): V3 => {
  const u = Math.cos(ang) * rr;
  const v = Math.sin(ang) * rr;
  return [
    CC[0] + CA[0] * u + CB[0] * v + CF[0] * 0.15,
    CC[1] + CA[1] * u + CB[1] * v + CF[1] * 0.15,
    Math.max(0.3, CC[2] + CA[2] * u + CB[2] * v + CF[2] * 0.15),
  ];
};
const LPTS: V3[] = [lightAt(HOT_ANG, 0.95), lightAt(HOT_ANG + 0.6, 0.9), lightAt(0, 0), lightAt(HOT_ANG - 0.6, 0.9)];
const LW = [0.9, 0.8, 0.6, 0.6];
const COIN_COL: RGB = [1.0, 0.8, 0.46];
function coinLight(p: V3, n: V3, wrap: number): number {
  let s = 0;
  for (let i = 0; i < LPTS.length; i++) {
    const lp = LPTS[i];
    const dx = lp[0] - p[0];
    const dy = lp[1] - p[1];
    const dz = lp[2] - p[2];
    const d2 = dx * dx + dy * dy + dz * dz;
    const nl = (n[0] * dx + n[1] * dy + n[2] * dz) / (Math.sqrt(d2) || 1);
    s += (LW[i] * clamp((nl + wrap) / (1 + wrap), 0, 1)) / (0.6 + 1.1 * d2);
  }
  return s / 1.3;
}
const lit = (alb: RGB, w: number, fill: number): RGB => [
  alb[0] * (0.05 + fill * 0.28 + 2.6 * w * COIN_COL[0]),
  alb[1] * (0.06 + fill * 0.35 + 2.6 * w * COIN_COL[1]),
  alb[2] * (0.07 + fill * 0.37 + 2.6 * w * COIN_COL[2]),
];
/** The coin seen in a mirror ray from p along rv (the polish): its heat colour where the ray meets its face, or
 *  null. */
function coinInMirror(p: V3, rv: V3): RGB | null {
  const den = dot(rv, CF);
  if (Math.abs(den) < 1e-4) return null;
  const t = dot([CC[0] - p[0], CC[1] - p[1], CC[2] - p[2]], CF) / den;
  if (t <= 0) return null;
  const q: V3 = [p[0] + rv[0] * t - CC[0], p[1] + rv[1] * t - CC[1], p[2] + rv[2] * t - CC[2]];
  const u = dot(q, CA);
  const v = dot(q, CB);
  if (len2(u, v) > CR) return null;
  return heatCol(heatAt(u, v));
}

// ——— the room: the marble counter's top and backsplash ———

const NOSE_Y = -1.75;
const NOSE_Z = -0.06;
const NOSE_R = 0.1;
const BS_Y = 1.85;

/** Grey-green marble: a soft cloudy ground, a few big pale veins as bands and one or two dark green ones; (s, t) its
 *  own coordinates. Returns the albedo; how much of it is a pale vein (they catch the light harder) it leaves in
 *  veinK, which the caller reads straight after. */
let veinK = 0;
function marbleAlb(s: number, t: number): RGB {
  const f = fbm(s * 0.6, t * 0.6, 3);
  let alb: RGB = lerp3([112, 134, 120], [150, 170, 152], f);
  const w = fbm(s * 0.25 + 4, t * 0.25, 2) * 1.6;
  const b1 = Math.abs(Math.sin(s * 0.42 + t * 0.7 + w));
  veinK = 1 - smooth(0.12, 0.17, b1);
  alb = lerp3(alb, [184, 196, 184], veinK * 0.8);
  // each pale vein's edge a fine darker line: crisp, as marble's are
  if (b1 > 0.17 && b1 < 0.21) alb = mul3(alb, 0.82);
  const b2 = Math.abs(Math.sin(s * 0.5 - t * 0.35 + w * 1.2 + 2));
  const dv = 1 - smooth(0.05, 0.08, b2);
  alb = lerp3(alb, [44, 62, 54], dv * 0.55);
  return alb;
}

/** The skid line: from the contact back along the way it came, a scorched streak, an ember where it's freshest. */
const SKID_LEN = 2.3;
/** The way it skidded (to the right, a little away): its line runs back from the bite towards us and the left. */
const SKID_DIR: V3 = nrm([1, 0.32, 0]);
function skidAt(x: number, y: number): [number, number] {
  // along (back from the contact) and across, on a gentle curve
  const dx = x - CONTACT[0];
  const dy = y - CONTACT[1];
  const al = -(dx * SKID_DIR[0] + dy * SKID_DIR[1]);
  const ac = dx * -SKID_DIR[1] + dy * SKID_DIR[0] - 0.05 * (al / SKID_LEN) ** 2;
  return [al, ac];
}

function shadeTop(p: V3, d: V3): RGB {
  const n: V3 = [0, 0, 1];
  let alb = marbleAlb(p[0], p[1]);
  const vk = veinK;
  // the skid line
  const [al, ac] = skidAt(p[0], p[1]);
  let ember = 0;
  if (al > -0.02 && al < SKID_LEN) {
    const wd = 0.3 * (1 - 0.5 * (al / SKID_LEN));
    const k = 1 - smooth(wd * 0.6, wd, Math.abs(ac));
    alb = lerp3(alb, [16, 10, 8], k * (1 - 0.35 * smooth(0.6, SKID_LEN, al)));
    // a scorched halo round it, browner
    alb = lerp3(alb, [70, 52, 36], (1 - smooth(wd, wd * 2.6, Math.abs(ac))) * 0.5 * (1 - smooth(0, SKID_LEN, al)));
    // its edges still hot near the coin's foot
    const edgeK = smooth(wd * 0.45, wd * 0.75, Math.abs(ac)) * k;
    ember = Math.max(k * (1 - smooth(0, 0.3, al)), edgeK * (1 - smooth(0, 0.9, al)));
  }
  // the pool in hard steps (a cartoon pool, not an airbrushed ramp), the veins catching it harder
  const w0 = coinLight(p, n, 0) * (1.2 + 0.8 * vk);
  const st = w0 * 4;
  const w = (Math.floor(st) + smooth(0.8, 1, st - Math.floor(st))) / 4;
  let c = lit(alb, w, 0.75);
  if (ember > 0) c = add3(c, [520, 200, 50], ember);
  // contact shadows round the shaker's and the holder's feet
  const ks = len2(p[0] - SK[0], p[1] - SK[1]) - SK_R;
  const kh = Math.max(Math.abs(p[0] - NH[0]) - 0.55, Math.abs(p[1] - NH[1]) - 0.42);
  c = mul3(c, (0.4 + 0.6 * smooth(0, 0.22, ks)) * (0.4 + 0.6 * smooth(0, 0.18, kh)));
  // polished: the coin mirrored, and the cold room's sheen
  const rv = reflect(d, n);
  const m = coinInMirror(p, rv);
  if (m) c = add3(c, m, 0.42);
  else c = add3(c, [20, 28, 30], 0.5);
  // its back corner with the splash: a soft dark
  c = mul3(c, 0.6 + 0.4 * smooth(0, 0.4, BS_Y - p[1]));
  return c;
}
function shadeSplash(p: V3): RGB {
  const n: V3 = [0, -1, 0];
  const alb = mul3(marbleAlb(p[0] * 1.3 + 9, p[2] * 1.6 + 3), 0.8);
  const vk = veinK;
  const w = coinLight(p, n, 0.1);
  let c = lit(alb, w * (1.3 + 0.6 * vk), 0.45);
  c = mul3(c, 0.6 + 0.4 * smooth(0, 0.35, p[2]));
  return c;
}

// ——— the props: the brass nosing, the sugar shaker, the napkin holder ———

function noseD(p: V3): number {
  return len2(p[1] - NOSE_Y, p[2] - NOSE_Z) - NOSE_R;
}
const SK: V3 = [-1.85, 0.75, 0];
const SK_R = 0.42;
const SK_H = 1.15;
function shakerD(p: V3): number {
  const r = len2(p[0] - SK[0], p[1] - SK[1]);
  const qx = r - SK_R + 0.08;
  const qz = Math.abs(p[2] - SK_H / 2) - SK_H / 2 + 0.08;
  return len2(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0) - 0.08;
}
function capD(p: V3): number {
  const r = len2(p[0] - SK[0], p[1] - SK[1]);
  const z = p[2] - SK_H;
  // a collar, then a cone up to a short spout
  const collar = Math.max(r - SK_R - 0.03, Math.abs(z - 0.06) - 0.09);
  const cone = Math.max(r - (SK_R - 0.02) * (1 - (z - 0.12) / 0.5), z - 0.62, 0.12 - z);
  const spout = Math.max(len2(p[0] - SK[0] - 0.05, p[1] - SK[1]) - 0.07, Math.abs(z - 0.68) - 0.1);
  return Math.min(collar, cone * 0.8, spout);
}
const NH: V3 = [2.4, 0.85, 0];
/** The holder: two upright steel side plates (a fan-topped profile) on a base, the napkins between them. */
function holderD(p: V3): number {
  const x = p[0] - NH[0];
  const y = p[1] - NH[1];
  const z = p[2];
  const base = Math.max(Math.abs(x) - 0.55, Math.abs(y) - 0.42, Math.abs(z - 0.05) - 0.05);
  // the plates: at y = ±0.36, thin; their top an arc
  const top = 0.95 - 0.55 * (x / 0.55) ** 2;
  const plate = Math.max(Math.abs(Math.abs(y) - 0.36) - 0.03, Math.abs(x) - 0.55, z - top, -z);
  return Math.min(base, plate);
}
function napkinsD(p: V3): number {
  const x = p[0] - NH[0];
  const y = p[1] - NH[1];
  // a fan of napkins standing proud of the plates
  const top = 1.12 - 0.22 * (x / 0.5) ** 2;
  return Math.max(Math.abs(x) - 0.5, Math.abs(y) - 0.3, p[2] - top, -p[2]);
}

/** Steel: a dark mirror of the cold room, the coin a hard warm band in it only where it faces the coin. */
function shadeSteel(p: V3, n: V3, d: V3): RGB {
  const rv = reflect(d, n);
  // the room: the marble's grey-green low, a darker band, the dark above
  let c: RGB =
    rv[2] > 0.25
      ? lerp3([22, 30, 32], [8, 12, 14], smooth(0.25, 0.7, rv[2]))
      : lerp3([54, 68, 66], [26, 34, 36], smooth(-0.6, 0.25, rv[2]));
  // a hard bright band: the counter's lit pool mirrored across it
  if (rv[2] > -0.3 && rv[2] < -0.17) c = add3(c, [190, 176, 136], 0.75);
  // the coin in it: a hard band where the mirror ray points at it
  const tc = nrm([CC[0] - p[0], CC[1] - p[1], CC[2] - p[2]]);
  const k = dot(rv, tc);
  const dist = len3(CC[0] - p[0], CC[1] - p[1], CC[2] - p[2]);
  const ang = Math.atan(CR / dist);
  const inside = smooth(Math.cos(ang * 1.05), Math.cos(ang * 0.85), k);
  c = lerp3(c, [620, 470, 220], inside * 0.85);
  // its edges turned to the coin: a hot rim
  const nv = Math.max(0, -dot(d, n));
  const w = coinLight(p, n, 0);
  c = add3(c, [560, 400, 170], smooth(0.02, 0.14, w) * (1 - nv) ** 2.5 * 1.2);
  return c;
}
/** Brass: warm, the coin's light hard along its top. */
function shadeBrass(p: V3, n: V3, d: V3): RGB {
  const rv = reflect(d, n);
  let c: RGB = rv[2] > 0.1 ? lerp3([150, 104, 40], [60, 40, 18], smooth(0.1, 0.8, rv[2])) : [70, 46, 20];
  const w = coinLight(p, n, 0.2);
  c = add3(c, [700, 470, 170], clamp(w * 1.3, 0, 1.2) * smooth(0.2, 0.8, n[2]));
  // a hard highlight line along its crown
  c = add3(c, [420, 330, 190], smooth(0.9, 0.96, n[2]) * 0.8);
  // the coin's reflection along it
  const m = coinInMirror(p, rv);
  if (m) c = add3(c, m, 0.5);
  return c;
}
/** The shaker's glass, full of sugar: an opaque granular white-grey, cold, the coin's warm on its near side and a
 *  hard rim; ribs down it. */
function shadeSugar(p: V3, n: V3, d: V3): RGB {
  const a = Math.atan2(p[1] - SK[1], p[0] - SK[0]);
  const rib = Math.abs(Math.sin(a * 7));
  let alb: RGB = lerp3([118, 128, 130], [150, 160, 160], fbm(p[0] * 9, p[2] * 9, 2));
  alb = mul3(alb, 0.85 + 0.2 * rib);
  const w = coinLight(p, n, 0);
  let c = lit(alb, w, 0.4);
  const nv = Math.max(0, -dot(d, n));
  c = add3(c, [420, 320, 160], smooth(0.02, 0.12, w) * (1 - nv) ** 2.5);
  // the glass's cold gloss
  const rv = reflect(d, n);
  c = add3(c, [80, 100, 110], smooth(0.85, 0.95, rv[2]) * 0.5);
  return c;
}
function shadeNapkins(p: V3, n: V3, d: V3): RGB {
  const layer = Math.abs(Math.sin(p[1] * 60));
  const alb: RGB = mul3([200, 200, 192], 0.9 + 0.1 * layer);
  const w = coinLight(p, n, 0.1);
  let c = lit(alb, w * 0.9, 0.35);
  const nv = Math.max(0, -dot(d, n));
  c = add3(c, [300, 220, 110], smooth(0.02, 0.12, w) * (1 - nv) ** 3);
  return c;
}

/** The coin: hot gold, white at the rim where it bites; its relief (a raised rim band, a pizza slice) bevelled so it
 *  catches its own glow, its milled edge in crisp reeds. */
function shadeCoin(p: V3, n: V3, d: V3, edge: boolean): RGB {
  coinF(p, cq);
  const u = cq[0];
  const v = cq[1];
  const r = len2(u, v);
  const h = heatAt(u, v);
  let c = heatCol(h);
  if (edge) {
    // the milled edge: reeds across it, darker in their grooves
    const a = Math.atan2(v, u);
    const reed = Math.abs(Math.sin(a * 32));
    c = mul3(c, reed > 0.55 ? 1.12 : 0.45);
  } else {
    // the raised rim band: its inner bevel dark, its top bright
    const rb = r / CR;
    // the raised rim band: its inner bevel lit on the upper left, dark on the lower right; its top bright, struck
    // with bold notches
    const lt = (-u * 0.6 + v * 0.8) / (r || 1);
    if (rb > 0.81 && rb < 0.86) c = mul3(c, 0.75 + 0.5 * lt);
    else if (rb >= 0.86) {
      c = mul3(c, 1.08);
      const a = Math.atan2(v, u);
      if (rb > 0.9 && Math.abs(Math.sin(a * 24)) > 0.86) c = mul3(c, 0.72);
    }
    // the slice: a bevelled edge (lit on its upper side, dark under), its face a touch brighter; crust and pepperoni
    const sl = sliceAt(u, v);
    if (sl > -0.03 && sl < 0.03) {
      const g = 0.04;
      const sx = sliceAt(u + g, v) - sliceAt(u - g, v);
      const sy = sliceAt(u, v + g) - sliceAt(u, v - g);
      c = mul3(c, 0.9 + 1.1 * clamp(sy * 6 - sx * 2, -0.6, 0.5));
    } else if (sl >= 0.03) {
      c = mul3(c, 1.06);
      // three pepperoni, sunk
      const cs = Math.cos(SPIN);
      const sn = Math.sin(SPIN);
      const x = u * cs + v * sn;
      const y = -u * sn + v * cs;
      for (const [px, py] of [
        [0, 0.18],
        [-0.13, -0.05],
        [0.14, -0.02],
      ] as Pt[]) {
        const dd = len2(x - px, y - py);
        if (dd < 0.085) c = mul3(c, dd > 0.06 ? 0.7 : 0.92);
      }
      // the crust's band at its top
      const rr = len2(x, y + 0.5);
      if (rr > 0.8 && rr < 0.83) c = mul3(c, 0.72);
    }
    // a faint brushed sheen across the face, and the polish's broad bands (the room's dark, a bright streak)
    c = mul3(c, 0.94 + 0.1 * fbm(u * 4, v * 4, 2));
    const sb = u * 0.55 + v * 0.83;
    if (sb > 0.18 && sb < 0.34) c = mul3(c, 1.16);
    else if (sb > 0.34 && sb < 0.62) c = mul3(c, 0.86);
  }
  // a hard cold glint off its top (the room's dark window): keeps it metal; and a crisp star glint on its upper left
  const rv = reflect(d, n);
  c = add3(c, [260, 260, 250], smooth(0.9, 0.95, rv[2]) * 0.5 * (1 - h));
  if (!edge) {
    const gx = u + 0.5;
    const gy = v - 0.52;
    const star =
      Math.max(0, 1 - len2(gx, gy) / 0.07) +
      Math.max(0, 1 - Math.abs(gx) / 0.012 - Math.abs(gy) / 0.2) +
      Math.max(0, 1 - Math.abs(gy) / 0.012 - Math.abs(gx) / 0.2);
    c = add3(c, [700, 680, 620], clamp(star, 0, 1));
  }
  // its outer silhouette a little deeper
  const nv = Math.max(0, -dot(d, n));
  c = mul3(c, 0.78 + 0.22 * smooth(0, 0.5, nv));
  return c;
}

// ——— tracing ———

const ID_TOP = 1;
const ID_SPLASH = 2;
const ID_NOSE = 3;
const ID_COIN = 10;
const ID_EDGE = 11;
const ID_SUGAR = 20;
const ID_CAP = 21;
const ID_HOLDER = 22;
const ID_NAPKIN = 23;

function sceneD(p: V3): number {
  let d = noseD(p);
  const dc = len3(p[0] - CC[0], p[1] - CC[1], p[2] - CC[2]);
  d = Math.min(d, dc > 1.4 ? dc - 1.1 : coinD(p));
  const ds = len3(p[0] - SK[0], p[1] - SK[1], p[2] - 0.9);
  d = Math.min(d, ds > 1.4 ? ds - 1.1 : Math.min(shakerD(p), capD(p)));
  const dh = len3(p[0] - NH[0], p[1] - NH[1], p[2] - 0.5);
  return Math.min(d, dh > 1.3 ? dh - 1 : Math.min(holderD(p), napkinsD(p)));
}
const PARTS: ((p: V3) => number)[] = [noseD, coinD, shakerD, capD, holderD, napkinsD];
const PART_ID = [ID_NOSE, ID_COIN, ID_SUGAR, ID_CAP, ID_HOLDER, ID_NAPKIN];
function partAt(p: V3): number {
  let best = 0;
  let bd = Infinity;
  for (let i = 0; i < PARTS.length; i++) {
    const v = PARTS[i](p);
    if (v < bd) {
      bd = v;
      best = i;
    }
  }
  return PART_ID[best];
}

const BX0: V3 = [-3.2, -1.9, -0.2];
const BX1: V3 = [3.2, 1.7, 2.1];
function boxRange(d: V3): [number, number] {
  let t0 = 0;
  let t1 = 1e9;
  for (let a = 0; a < 3; a++) {
    if (Math.abs(d[a]) < 1e-9) {
      if (EYE[a] < BX0[a] || EYE[a] > BX1[a]) return [1, 0];
      continue;
    }
    let ta = (BX0[a] - EYE[a]) / d[a];
    let tb = (BX1[a] - EYE[a]) / d[a];
    if (ta > tb) [ta, tb] = [tb, ta];
    t0 = Math.max(t0, ta);
    t1 = Math.min(t1, tb);
  }
  return [t0, t1];
}

function background(d: V3): Sample {
  if (d[2] < 0) {
    const tt = -EYE[2] / d[2];
    const y = EYE[1] + d[1] * tt;
    if (y > NOSE_Y && y < BS_Y) return { id: ID_TOP, c: shadeTop([EYE[0] + d[0] * tt, y, 0], d) };
    if (y <= NOSE_Y) return { id: ID_NOSE, c: [40, 26, 14] };
  }
  const tw = (BS_Y - EYE[1]) / d[1];
  return { id: ID_SPLASH, c: shadeSplash([EYE[0] + d[0] * tw, BS_Y, EYE[2] + d[2] * tw]) };
}

function sample(x: number, y: number): Sample | null {
  const d = CAM.ray(x, y);
  const [t0, t1] = boxRange(d);
  if (t0 < t1) {
    const t = march(sceneD, EYE, d, t0, t1, 0.0008, 160);
    if (t > 0) {
      const p: V3 = [EYE[0] + d[0] * t, EYE[1] + d[1] * t, EYE[2] + d[2] * t];
      const id = partAt(p);
      const n = normalAt(sceneD, p, 0.0012);
      if (id === ID_COIN) {
        coinF(p, cq);
        const edge = Math.abs(cq[2]) < CT - 0.012;
        return { id: edge ? ID_EDGE : ID_COIN, c: shadeCoin(p, n, d, edge) };
      }
      if (id === ID_NOSE) return { id, c: shadeBrass(p, n, d) };
      if (id === ID_SUGAR) return { id, c: shadeSugar(p, n, d) };
      if (id === ID_NAPKIN) return { id, c: shadeNapkins(p, n, d) };
      return { id, c: shadeSteel(p, n, d) };
    }
  }
  return background(d);
}
function inkW(a: number, b: number): number {
  const lo = Math.min(a, b);
  const hi = Math.max(a, b);
  if (hi < ID_NOSE) return 1.2;
  if (lo < ID_COIN && hi < ID_COIN) return 2.2;
  if (lo < ID_NOSE) return 3;
  if (lo === ID_COIN && hi === ID_EDGE) return 1.4;
  if (lo === ID_SUGAR && hi === ID_CAP) return 1.6;
  if (lo === ID_HOLDER && hi === ID_NAPKIN) return 1.6;
  return 2.4;
}

// ——— the smoke: two crisp inked curls off the bite, rising past the coin's leading edge ———

/** A Catmull-Rom point through P at u (0 … P.length - 1). */
function crPt(P: Pt[], u: number): Pt {
  const k = Math.min(P.length - 2, Math.floor(u));
  const f = u - k;
  const p0 = P[Math.max(0, k - 1)];
  const p1 = P[k];
  const p2 = P[k + 1];
  const p3 = P[Math.min(P.length - 1, k + 2)];
  const cr = (a: number, b: number, c: number, d: number): number =>
    0.5 * (2 * b + (-a + c) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (-a + 3 * b - 3 * c + d) * f * f * f);
  return [cr(p0[0], p1[0], p2[0], p3[0]), cr(p0[1], p1[1], p2[1], p3[1])];
}

/** One curl: a tapered ribbon along `path`, thin where it leaves the marble, fullest a third of the way, tapering to
 *  its curled tip; inked, hot-lit at its root and cooling to grey-green as it goes, a lit roll down its middle. */
function curl(ctx: Ctx, path: Pt[], w: number): void {
  const N = path.length - 1;
  const hwAt = (t: number): number =>
    0.8 +
    w *
      Math.sin(Math.PI * Math.min(1, t * 1.5 + 0.08)) ** 0.6 *
      (1 - t) ** 0.35 *
      (0.75 + 0.25 * Math.sin(t * 19));
  const side = (k: number): Pt[] =>
    path.map(([x, y], i) => {
      const a = path[Math.max(0, i - 1)];
      const b = path[Math.min(N, i + 1)];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const hw = hwAt(i / N);
      return [x - ((b[1] - a[1]) / l) * hw * k, y + ((b[0] - a[0]) / l) * hw * k];
    });
  const pts = [...side(1), ...side(-1).reverse()];
  const shape = (): void => {
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
  };
  const [x0, y0] = path[0];
  // (it rises out of the bite's glow: clear at its root, solid a few units up)
  const g = ctx.createRadialGradient(x0, y0, 2, x0, y0, 150);
  g.addColorStop(0, 'rgba(255,236,190,0)');
  g.addColorStop(0.06, 'rgba(255,206,140,1)');
  g.addColorStop(0.3, 'rgba(200,168,140,1)');
  g.addColorStop(0.7, 'rgba(128,136,134,1)');
  g.addColorStop(1, 'rgba(92,104,106,1)');
  const ink = ctx.createRadialGradient(x0, y0, 2, x0, y0, 150);
  ink.addColorStop(0, 'rgba(10,7,8,0)');
  ink.addColorStop(0.09, 'rgba(10,7,8,1)');
  ink.addColorStop(1, 'rgba(10,7,8,1)');
  ctx.lineJoin = 'round';
  shape();
  ctx.lineWidth = 3;
  ctx.strokeStyle = ink;
  ctx.stroke();
  ctx.fillStyle = g;
  shape();
  ctx.fill();
  // its lit roll, on the side towards the coin
  ctx.strokeStyle = 'rgba(255,240,210,0.5)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let i = 2; i < N - 6; i++) {
    const a = path[i - 1];
    const b = path[i + 1];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const o = hwAt(i / N) * 0.35;
    const x = path[i][0] + ((b[1] - a[1]) / l) * o;
    const y = path[i][1] - ((b[0] - a[0]) / l) * o;
    if (i === 2) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
}

function smoke(ctx: Ctx): void {
  // off the white-hot rim where it bites: up past its leading edge, curling back at their tips
  const ra = HOT_ANG - 0.3;
  const [bx, by] = CAM.proj([
    CC[0] + (CA[0] * Math.cos(ra) + CB[0] * Math.sin(ra)) * CR,
    CC[1] + (CA[1] * Math.cos(ra) + CB[1] * Math.sin(ra)) * CR,
    CC[2] + (CA[2] * Math.cos(ra) + CB[2] * Math.sin(ra)) * CR,
  ]);
  // [where it leaves the rim, the path from there, its fullest half-width, its waves]
  const curls: { at: Pt; pts: Pt[]; w: number; turns: number }[] = [
    {
      at: [bx + 14, by - 2],
      pts: [[0, 0], [30, -12], [50, -38], [54, -72], [66, -104], [86, -114], [96, -98], [86, -88]],
      w: 12,
      turns: 1.6,
    },
    {
      at: [bx + 22, by + 4],
      pts: [[0, 0], [34, -8], [62, -26], [72, -54], [88, -70], [104, -64], [102, -50]],
      w: 9.5,
      turns: 1.3,
    },
  ];
  ctx.save();
  for (const c of curls) {
    const M = 72;
    const spine: Pt[] = [];
    for (let i = 0; i <= M; i++) {
      const [x, y] = crPt(c.pts, (i / M) * (c.pts.length - 1));
      spine.push([c.at[0] + x, c.at[1] + y]);
    }
    // a lazy wave across the spine, growing as it goes (smoke rolls; a smooth arc reads as a tusk)
    const path: Pt[] = spine.map(([x, y], i) => {
      const a = spine[Math.max(0, i - 1)];
      const b = spine[Math.min(M, i + 1)];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const t = i / M;
      const o = c.w * 0.9 * t ** 0.8 * Math.sin(t * Math.PI * 2 * c.turns + 0.6);
      return [x - ((b[1] - a[1]) / l) * o, y + ((b[0] - a[0]) / l) * o];
    });
    curl(ctx, path, c.w);
  }
  ctx.restore();
}

const [LX, LY] = CAM.proj(LPTS[0]);
const L = keyLight({
  x: LX,
  y: LY,
  col: '#ffc860',
  reach: 300,
  dark: '#060b0c',
  fill: '#1a3434',
  hot: '#fff6dc',
  rimCol: '#ffd890',
});

export const LUNCHRUSH_CARD: CardSceneSpec = {
  id: 'lunchrush',
  frame: 'window',
  motion: 'still',
  focus: { x: 310, y: 150, r: 120 },
  budget: 1.5 * 1048576,
  layers: [
    {
      id: 'scene',
      draw: (ctx) => {
        traceSolid(ctx, { x: 0, y: 0, w: W, h: H }, 3, sample, inkW, hex(INK), 50);
        smoke(ctx);
        L.surround(ctx, 0.2);
      },
    },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.05, cool: 0.08, sat: 0.06 }),
  shade: L.shade({ w: W, h: H }, 0.3, 0.5),
};

registerCardScene(LUNCHRUSH_CARD);
