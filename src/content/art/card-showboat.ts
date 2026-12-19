// Showboat's card (Common: a still; Common batch 11, the gate's SB1, the showboat). The card raises the score, so the
// picture is a pizza given the full show: at night on a dark river a white paddle steamer's bow is its stage, and on it
// a pizza stands tilted up on a gilt easel in the spotlight, the footlights along the bow's rail blazing up at it, bulb
// strings swagged from the stacks, the calliope on the upper deck letting off steam. No crowd, no foot.
//
// Lit with the kit's lighting pass (keyLight): the one light is the show's own warm gold. The spotlight (off the frame,
// front left, its beam crossing the window) and the footlights on the rail both fall on the pizza, the brightest thing
// in the window, and pool on the stage round the easel; the cabin's windows and the bulbs glow the same gold. All of it
// lies in the dark river below as broken gold streaks, so the light's pool reaches the water. The counter-colour is the
// night's blue: the sky, the shade sides of the white boat, the river.
//
// Framing (a whole boat would leave every part small): the bow and the upper deck only, close, the pizza about a third
// of the frame's height in its middle, the calliope beside it; the rest of the boat runs off the edges.
//
// Far to near: the night sky and its stars, the far shore a dark band of trees; the river; the boat (traced pixel by
// pixel as solids with march.ts, every edge inked: the hull and the bow's deck, the gilt rail and its footlights, the
// cabin with its lit windows, the upper deck's railing, the calliope and its brass pipes, the stacks; the pizza on its
// gilt easel); the spotlight's beam; the bulb strings; the calliope's steam. All still (a Common has no
// motion: the shop's pop on buy is shared code).
//
// Paint about 0.76 s. What keeps it there: each group of parts is measured only near its bound; a cone marched through
// each 8 px tile first gives every ray in it a safe start (most of the sky and the river need no march at all); a ray
// bound for the open deck is marched with the deck left out and meets it in closed form (sphere tracing creeps up on
// a plane met at a slant); above the boat's top only the stacks stand, met by their own test; the river is painted
// flat, its streaks the boat's lights mirrored by hand, not marched.

import { type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { type Sample, type V3, addV, camera, cross, dot, march, norm, normalAt, reflect, traceSolid } from '../../art/scene/march';
import { type RGB, add3, fbm, hash, hex, lerp3, mul3, pixels, put, smooth } from '../../art/scene/pixels';
import { type Ctx, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

/** The colours the shading asks for, parsed once (`hex` parses its string on every call, and these run per sample). */
const HEX: Record<string, RGB> = {};
const hx = (h: string): RGB => (HEX[h] ??= hex(h));

const W = 560;
const H = 300;
const TAU = Math.PI * 2;
const sub3 = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const INK = '#06060f';

// ——— the camera and the boat (world units: z up, y away from us; the bow's deck at z = 0, the stand's foot the origin) ———

const CAM_K = 770;
const CAM = camera({ cx: 280, cy: 196, k: CAM_K, pitch: (13 * Math.PI) / 180, dist: 9 });

/** The river's surface, and its far bank (world y). */
const WATER = -0.42;
const FAR_BANK = 22;
/** The boat's turn (its bow towards us and a little left). Boat coordinates: x across, y along (the bow at -y), z up. */
const YAW = 0.32;
const CY = Math.cos(YAW);
const SY = Math.sin(YAW);
const toBoat = (p: V3): V3 => [p[0] * CY + p[1] * SY, -p[0] * SY + p[1] * CY, p[2]];
const fromBoat = (q: V3): V3 => [q[0] * CY - q[1] * SY, q[0] * SY + q[1] * CY, q[2]];

/** The bow: the deck's outline is a pointed ellipse in front (its half-width BW, its tip at y = BOW_TIP) and straight
 *  sides behind y = 0.4. */
const BW = 2.25;
const BOW_TIP = -1.9;
const BOW_Y0 = 0.4;
/** The cabin (the deckhouse behind the stage): its front at y = CAB_Y, its roof (the upper deck) at z = CAB_H. */
const CAB_Y = 1.05;
const CAB_H = 0.98;
const CAB_W = 1.95;

/** The deck's outline at (x, y) in boat units: a signed distance (negative inside), roughly. */
function outline(x: number, y: number): number {
  if (y > BOW_Y0) return Math.abs(x) - BW;
  const ry = BOW_Y0 - BOW_TIP;
  const ex = x / BW;
  const ey = (y - BOW_Y0) / ry;
  return (Math.hypot(ex, ey) - 1) * Math.min(BW, ry) * 0.9;
}

// The pizza on its stand (world coordinates: it faces the camera whatever the boat's turn). Its plate is tilted back
// from upright by TILT, its middle at PZ high; the plate's frame: PU across, PV up its face, PN out of it.
const TILT = 0.5;
const PZ = 1.0;
const PC: V3 = [0, 0.1, PZ];
const PU: V3 = [1, 0, 0];
const PV: V3 = norm([0, Math.sin(TILT), Math.cos(TILT)]);
const PN: V3 = norm(cross(PU, PV));
const P_R = 0.66;
const PLATE_R = 0.74;

/** The calliope (boat units): its box on the upper deck, its pipes in a row along its top. */
const CAL: V3 = [-1.15, CAB_Y + 0.3, CAB_H + 0.3];
const PIPES = 9;
const pipeX = (i: number): number => -0.48 + (0.96 * i) / (PIPES - 1);
const pipeH = (i: number): number => 0.26 + 0.055 * i + 0.03 * Math.sin(i * 1.7);
/** The spotlight (world): out of the frame, up on the left and in front (from the shore's side), on the pizza. */
const SPOT: V3 = [-3.2, -5.5, 4.6];
const SPOT_AXIS = norm([PC[0] - SPOT[0], PC[1] - SPOT[1], PC[2] - SPOT[2]]);
/** Towards the spotlight from the stage. */
const SPOT_DIR: V3 = [-SPOT_AXIS[0], -SPOT_AXIS[1], -SPOT_AXIS[2]];
/** The stacks (boat units: x, y), black, rising out of the frame. */
const STACKS: [number, number][] = [
  [-1.45, 3.1],
  [1.75, 3.1],
];

// ——— the distances ———

/** Each part's distance at the last point asked, by id: 1 the pizza, 2 the gilt (the stand, the plate's rim, the rail),
 *  3 the white boat (hull, deck, cabin, upper deck), 4 the footlights' hoods, 5 their bulbs, 6 the railing's balusters,
 *  7 the calliope's box, 8 and 9 its pipes (odd and even), 10 the stacks. */
const D = [9, 9, 9, 9, 9, 9, 9, 9, 9, 9, 9];
const IDS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

/** The footlights along the rail (boat units: x, y, and the way each faces, towards the stage's middle, as its cos
 *  and sin). */
const FOOT: [number, number, number, number][] = [];
for (let i = 0; i < 7; i++) {
  const a = Math.PI * (0.18 + (0.64 * i) / 6);
  const x = -Math.cos(a) * BW * 0.86;
  const y = BOW_Y0 - Math.sin(a) * (BOW_Y0 - BOW_TIP) * 0.86;
  const fa = Math.atan2(-y + 0.1, -x);
  FOOT.push([x, y, Math.cos(fa), Math.sin(fa)]);
}

function box(q: V3, b: V3): number {
  const dx = Math.abs(q[0]) - b[0];
  const dy = Math.abs(q[1]) - b[1];
  const dz = Math.abs(q[2]) - b[2];
  return Math.hypot(Math.max(dx, 0), Math.max(dy, 0), Math.max(dz, 0)) + Math.min(Math.max(dx, dy, dz), 0);
}

/** The easel: its legs and bars (from, to, radius). The plate's foot rests on the ledge. */
const PLATE_FOOT: V3 = addV(addV(PC, PV, -PLATE_R + 0.02), PN, 0.02);
const EASEL: [V3, V3, number][] = [
  [[-0.62, -0.32, 0], addV(addV(addV(PC, PV, 0.5), PN, -0.07), [-0.22, 0, 0]), 0.045],
  [[0.62, -0.32, 0], addV(addV(addV(PC, PV, 0.5), PN, -0.07), [0.22, 0, 0]), 0.045],
  [[0, 0.95, 0], addV(addV(PC, PV, 0.8), PN, -0.08), 0.04],
  [addV(PLATE_FOOT, [-0.5, 0, 0]), addV(PLATE_FOOT, [0.5, 0, 0]), 0.05],
];

/** Where the easel's three legs meet the deck. */
const EASEL_FEET: V3[] = EASEL.slice(0, 3).map(([a]) => a);

function capsule(p: V3, a: V3, b: V3): number {
  const ab = sub3(b, a);
  const ap = sub3(p, a);
  const h = Math.max(0, Math.min(1, dot(ap, ab) / dot(ab, ab)));
  return Math.hypot(ap[0] - ab[0] * h, ap[1] - ab[1] * h, ap[2] - ab[2] * h);
}

function pizzaParts(p: V3): void {
  const q: V3 = [p[0] - PC[0], p[1] - PC[1], p[2] - PC[2]];
  const u = dot(q, PU);
  const v = dot(q, PV);
  const w = dot(q, PN);
  const r = Math.hypot(u, v);
  // the plate: a gilt charger, a raised rim
  const plate = Math.max(r - PLATE_R, Math.abs(w + 0.03) - 0.03);
  const rim = Math.hypot(r - PLATE_R + 0.025, w - 0.005) - 0.03;
  // the pizza on it: a thin disc, its crust a fat ring
  const crust = Math.hypot(r - P_R + 0.06, (w - 0.03) * 1.2) - 0.07;
  const disc = Math.max(r - P_R + 0.04, Math.abs(w - 0.02) - 0.025);
  D[1] = Math.min(crust, disc);
  // the stand: a gilt easel, its two front legs splayed and leaning back behind the plate, a back leg, the ledge the
  // plate stands on
  let st = Math.min(plate, rim);
  for (const [a, b, r] of EASEL) st = Math.min(st, capsule(p, a, b) - r);
  D[2] = st;
}

function boatParts(p: V3): void {
  const b = toBoat(p);
  const [x, y, z] = b;
  // (two groups, each only near it: the hull, its rail and footlights low down; the cabin and all on it behind)
  const low = z - 0.36;
  const back = Math.max(CAB_Y - 0.32 - y, -z, z - CAB_H - 1.4);
  if (low > 0.12) {
    D[2] = Math.min(D[2], low);
    D[3] = D[4] = D[5] = low;
  } else lowParts(x, y, z);
  if (back > 0.12) {
    D[3] = Math.min(D[3], back);
    D[6] = D[7] = D[8] = D[9] = back;
  } else backParts(x, y, z);
  // the stacks: black columns rising out of the frame
  let st = 9;
  for (const [sx, sy] of STACKS) st = Math.min(st, Math.max(Math.hypot(x - sx, y - sy) - 0.24, CAB_H - z));
  D[10] = st;
}

/** While a ray bound for the open deck is marched, the deck itself is left out (its hit is found in closed form). */
let NO_DECK = false;

function lowParts(x: number, y: number, z: number): void {
  // the hull and the bow's deck: the outline flaring a little up to the deck, its edge rounded
  const ol = outline(x, y);
  const o = ol - 0.08 * (z - WATER) / (0 - WATER);
  D[3] = NO_DECK ? 9 : Math.max(o, z, WATER - 0.3 - z, y - 6);
  // the gilt rail round the bow: a low wall along the outline with a rounded top
  const rail = y < CAB_Y ? Math.max(Math.abs(ol + 0.05) - 0.035, z - 0.26, -z) : 9;
  const top = y < CAB_Y ? Math.hypot(ol + 0.05, z - 0.26) - 0.05 : 9;
  D[2] = Math.min(D[2], rail, top);
  // the footlights: a hood each just inside the rail, facing the stage; a bulb in each
  let hood = 9;
  let bulb = 9;
  // (they stand in a band just inside the outline: well within it, a bound stands in)
  if (ol < -0.65) hood = bulb = Math.max(0.05, 0.5 * (-ol - 0.5));
  else if (!(y < BOW_Y0 + 0.2 && z < 0.4)) hood = bulb = Math.max(z - 0.2, y - BOW_Y0 - 0.2, 0.02);
  else {
    for (const [fx, fy, ca, sa] of FOOT) {
      const dx = x - fx;
      const dy = y - fy;
      const lu = dx * ca + dy * sa;
      const lv = -dx * sa + dy * ca;
      // a hood: a short half-cylinder lying across, open towards the stage
      const hd = Math.max(Math.abs(Math.hypot(lu + 0.02, z - 0.05) - 0.12) - 0.018, Math.abs(lv) - 0.12, -(z - 0.0), lu - 0.02);
      hood = Math.min(hood, hd);
      bulb = Math.min(bulb, Math.hypot(lu - 0.0, lv, z - 0.08) - 0.065);
    }
  }
  D[4] = hood;
  D[5] = bulb;
}

function backParts(x: number, y: number, z: number): void {
  // the cabin: a box behind the stage; the upper deck its roof, overhanging at the front
  const cab = box([x, y - (CAB_Y + 2.2), z - CAB_H / 2], [CAB_W, 2.2, CAB_H / 2]);
  const roof = box([x, y - (CAB_Y + 2.05), z - CAB_H - 0.04], [CAB_W + 0.12, 2.2, 0.045]);
  D[3] = Math.min(D[3], cab, roof);
  // the upper deck's railing: turned balusters along its front edge, a rail on top
  const fy = y - (CAB_Y - 0.12);
  if (Math.abs(fy) < 0.2 && z > CAB_H && z < CAB_H + 0.55 && Math.abs(x) < CAB_W + 0.1) {
    const sp = 0.17;
    const bx = x - sp * Math.round(x / sp);
    const bz = z - CAB_H - 0.2;
    const br = 0.026 + 0.014 * Math.cos(bz * 14);
    const bal = Math.max(Math.hypot(bx, fy) - br, Math.abs(bz) - 0.2);
    const tr = box([x, fy, z - CAB_H - 0.43], [CAB_W + 0.05, 0.04, 0.03]);
    D[6] = Math.min(bal, tr);
  } else D[6] = Math.max(Math.abs(fy) - 0.2, Math.abs(x) - CAB_W - 0.1, CAB_H - z, z - CAB_H - 0.55, 0.02);
  // the calliope: a red box with gilt edges, its pipes in a row along it, rising left to right
  const cq: V3 = [x - CAL[0], y - CAL[1], z - CAL[2]];
  D[7] = Math.min(box([cq[0], cq[1], cq[2] - 0.17], [0.58, 0.24, 0.17]) - 0.02, box([cq[0], cq[1], cq[2] + 0.15], [0.5, 0.2, 0.15]));
  // (the pipes in two ids, odd and even, so the ink parts each from its neighbour)
  let pa = 9;
  let pb = 9;
  if (Math.abs(cq[0]) < 0.62 && Math.abs(cq[1]) < 0.2 && cq[2] > 0.2) {
    for (let i = 0; i < PIPES; i++) {
      const px = pipeX(i);
      const ph = pipeH(i);
      const pr = 0.05 + 0.004 * i;
      const dd = Math.max(Math.hypot(cq[0] - px, cq[1]) - pr, Math.abs(cq[2] - 0.34 - ph / 2) - ph / 2);
      if (i % 2) pb = Math.min(pb, dd);
      else pa = Math.min(pa, dd);
    }
  } else pa = pb = Math.max(Math.abs(cq[0]) - 0.62, Math.abs(cq[1]) - 0.2, 0.2 - cq[2], 0.02);
  D[8] = pa;
  D[9] = pb;
}

function parts(p: V3): void {
  // (the pizza and its stand only near them: past their bound, the bound's distance stands in)
  const pb = Math.max(Math.hypot(p[0] - PC[0], p[1] - PC[1] - 0.25) - 1.1, Math.abs(p[2] - 0.95) - 1.05);
  if (pb > 0.15) D[1] = D[2] = pb;
  else pizzaParts(p);
  boatParts(p);
}
function sdf(p: V3): number {
  parts(p);
  let m = 9;
  for (const i of IDS) m = Math.min(m, D[i]);
  return m;
}
function partAt(p: V3): number {
  parts(p);
  let m = 9;
  let id = 0;
  for (const i of IDS) {
    if (D[i] < m) {
      m = D[i];
      id = i;
    }
  }
  return id;
}

// ——— the light ———

/** The pizza on the card: the light's heart. */
const HEART = CAM.proj(PC);
const L = keyLight({ x: HEART[0], y: HEART[1], col: '#ffb848', reach: 300, dark: '#04061a', fill: '#1a2a6a', hot: '#fff4d0', rimCol: '#ffe0a0' });
/** The night's fill from above (a deep blue) and the show's warm. */
const NIGHT = hx('#2a3c8a');
const WARM = hx('#ffb860');
/** The footlights' line along the rail (world), low and in front. */
const FOOT_W: V3[] = FOOT.map(([fx, fy]) => fromBoat([fx, fy, 0.1]));
/** For the light they throw, the seven stand in as three (the rail's left, middle and right). */
const FOOT_L: V3[] = [FOOT_W[1], FOOT_W[3], FOOT_W[5]];

/** The show's light on a point facing n: the spotlight (a crisp-edged cone), the footlights from below and in front,
 *  and the night's blue from above. Returns [warm, night]. */
function showLight(p: V3, n: V3): [number, number] {
  const sv = sub3(p, SPOT);
  const sl = Math.hypot(sv[0], sv[1], sv[2]);
  const cone = smooth(0.989, 0.992, dot([sv[0] / sl, sv[1] / sl, sv[2] / sl], SPOT_AXIS));
  const ls: V3 = [-sv[0] / sl, -sv[1] / sl, -sv[2] / sl];
  let warm = 1.3 * cone * Math.max(0, dot(n, ls));
  for (const f of FOOT_L) {
    const fv = sub3(f, p);
    const fl = Math.hypot(fv[0], fv[1], fv[2]);
    warm += (0.7 * Math.max(0, dot(n, [fv[0] / fl, fv[1] / fl, fv[2] / fl]))) / (0.5 + Math.max(fl, 0.45) ** 2);
  }
  const night = 0.4 + 0.25 * n[2];
  return [warm, night];
}
function litBy(alb: RGB, p: V3, n: V3, k = 1): RGB {
  const [w, nt] = showLight(p, n);
  return [
    alb[0] * ((WARM[0] / 255) * w * k + (NIGHT[0] / 255) * nt),
    alb[1] * ((WARM[1] / 255) * w * k + (NIGHT[1] / 255) * nt),
    alb[2] * ((WARM[2] / 255) * w * k + (NIGHT[2] / 255) * nt),
  ];
}

/** What polished gilt and brass mirror: the night above, the show's warm glow low and in front. */
function env(r: V3): RGB {
  let c = lerp3(hx('#0a1030'), hx('#1a2a60'), smooth(-0.3, 0.6, r[2]));
  // the show's warm round the stage (towards the boat's middle and the cabin's windows), the spotlight's hot glint
  c = add3(c, hx('#ffb040'), 0.9 * Math.max(0, dot(r, norm(fromBoat([0, 1, 0.15])))) ** 3);
  c = add3(c, hx('#fff0c0'), 1.8 * Math.max(0, dot(r, SPOT_DIR)) ** 40);
  return c;
}

// ——— the shading ———

const PEPS: [number, number, number][] = [
  [-0.3, 0.22, 0.12],
  [0.28, 0.28, 0.11],
  [0.02, -0.04, 0.11],
  [-0.34, -0.3, 0.115],
  [0.32, -0.26, 0.11],
  [0.0, 0.44, 0.1],
];
const BASIL: [number, number, number][] = [
  [-0.12, 0.2, 0.5],
  [0.2, 0.05, -1.0],
  [-0.05, -0.36, 2.0],
  [0.42, 0.02, 1.2],
];

function shadePizza(p: V3, n: V3, d: V3): RGB {
  const q = sub3(p, PC);
  const u = dot(q, PU);
  const v = dot(q, PV);
  const r = Math.hypot(u, v);
  let alb: RGB;
  let gloss = 0.2;
  if (r > P_R - 0.13) {
    const b = fbm(u * 10 + 3, v * 10, 3);
    alb = lerp3(hx('#d8923a'), hx('#ffd080'), smooth(0.3, 0.7, b));
    if (hash(Math.floor(u * 16), Math.floor(v * 16)) > 0.88) alb = mul3(alb, 0.72);
  } else {
    const ch = fbm(u * 3.4 + 5, v * 3.4 - 2, 4);
    const sauce = smooth(0.56, 0.6, ch);
    alb = lerp3(hx('#ffd25a'), hx('#c8281a'), sauce * 0.9);
    if (sauce < 0.5 && fbm(u * 11 + 9, v * 11, 2) > 0.66) alb = lerp3(alb, hx('#c07a28'), 0.55);
    gloss = 0.55;
    for (const [pu, pv, pr] of PEPS) {
      const qd = Math.hypot(u - pu, v - pv);
      if (qd < pr) {
        alb = lerp3(hx('#c02a1c'), hx('#7a1010'), smooth(pr * 0.5, pr, qd));
        if (hash(Math.floor(u * 70), Math.floor(v * 70)) > 0.93) alb = hx('#e88a70');
        gloss = 0.85;
      }
    }
    for (const [bu, bv, ba] of BASIL) {
      const cu = (u - bu) * Math.cos(ba) + (v - bv) * Math.sin(ba);
      const cv = -(u - bu) * Math.sin(ba) + (v - bv) * Math.cos(ba);
      if ((cu / 0.09) ** 2 + (cv / 0.045) ** 2 < 1) alb = Math.abs(cv) < 0.006 ? hx('#4a8a2a') : hx('#2a6a1a');
    }
  }
  // in the spotlight: the brightest thing in the window, a warm glow of its own (the cheese hot); the light falls
  // from the top left, so the face dims a little to its lower right, and its far crust there drops into shade
  let c = litBy(alb, p, n, 1.25);
  c = add3(c, mul3(alb, 0.22), 1);
  const lean = (u - v) / Math.max(r, 1e-6);
  c = mul3(c, 1 - 0.3 * smooth(0.15, P_R, r) * Math.max(0, lean));
  // the spotlight's rim on the crust's top-left edge
  if (r > P_R - 0.05) c = add3(c, hx('#fff2c8'), 0.55 * smooth(P_R - 0.05, P_R + 0.01, r) * Math.max(0, -lean));
  const rr = reflect(d, n);
  const sv = norm(sub3(SPOT, p));
  c = add3(c, hx('#fff6e0'), gloss * 1.6 * Math.max(0, dot(rr, sv)) ** 20);
  c = add3(c, hx('#fff0d0'), gloss * 0.35 * Math.max(0, dot(rr, sv)) ** 4);
  return c;
}

function shadeGilt(p: V3, n: V3, d: V3): RGB {
  const r = reflect(d, n);
  const e = env(r);
  // gold: the mirrored light tinted gold, its own warm body lit by the show
  let c: RGB = [e[0] * 1.0, e[1] * 0.78, e[2] * 0.38];
  c = add3(c, litBy(hx('#c89030'), p, n, 0.9), 0.8);
  const sv = norm(sub3(SPOT, p));
  c = add3(c, hx('#fff4d0'), 1.6 * Math.max(0, dot(r, sv)) ** 30);
  return c;
}

function shadeWhite(p: V3, n: V3, d: V3): RGB {
  const b = toBoat(p);
  const nb = toBoat(n);
  // white-painted boards: their seams; the hull's red-and-gold band at the waterline; the deck's planks
  let alb = hx('#f2ece0');
  if (nb[2] > 0.8 && b[2] < 0.05) {
    // the deck: scrubbed planks along the boat
    const pl = b[0] / 0.16;
    alb = lerp3(hx('#d8c8a8'), hx('#e8dcc0'), hash(Math.floor(pl), 3));
    if (pl - Math.floor(pl) < 0.08) alb = mul3(alb, 0.6);
  } else if (b[2] < 0.01 && b[2] > WATER - 0.4) {
    // the hull: white boards, a gilt line under the deck, a red band down to the water
    const hz = b[2];
    if (hz < WATER + 0.18) alb = hx('#b82820');
    else if (hz > -0.1) alb = hx('#e8b048');
    const bd = (hz - WATER) / 0.11;
    if (bd - Math.floor(bd) < 0.07) alb = mul3(alb, 0.75);
  } else {
    // the cabin's boards (level) and its windows: tall arches glowing warm from inside
    const bd = b[2] / 0.12;
    if (bd - Math.floor(bd) < 0.07) alb = mul3(alb, 0.78);
    if (Math.abs(nb[1] + 1) < 0.1 && b[2] < CAB_H) {
      // (seven across the front, the outer two clear of the corners; arch and frame clear of the roof)
      const wx = b[0] / 0.58;
      const wi = Math.round(wx);
      const fx = (wx - wi) * 0.58;
      const wz = b[2] - 0.56;
      const inWin = Math.abs(fx) < 0.17 && wz > -0.4 && (wz < 0.2 || Math.hypot(fx, wz - 0.2) < 0.17);
      if (inWin && Math.abs(wi) <= 3) {
        // the window: warm light inside, its glazing bars, a curtain's edge
        const bar = Math.abs(fx) < 0.012 || Math.abs(wz + 0.08) < 0.012;
        const glow = lerp3(hx('#ffd890'), hx('#ff9a40'), smooth(-0.4, 0.3, wz));
        return bar ? hx('#3a2a20') : mul3(glow, 1.1 + 0.15 * hash(wi, 4));
      }
      // its frame, gilt
      if (Math.abs(fx) < 0.21 && wz > -0.44 && (wz < 0.2 || Math.hypot(fx, wz - 0.2) < 0.21) && Math.abs(wi) <= 3) alb = hx('#d8a040');
    }
  }
  let c = litBy(alb, p, n);
  // the stage's warm glow washing the faces turned to the bow (the footlights' and the pizza's spill), the night's
  // blue on the faces turned away, a cool rim on its far edges
  const toStage = norm(sub3(PC, p));
  const face = Math.max(0, dot(n, toStage));
  const dist = Math.hypot(p[0] - PC[0], p[1] - PC[1], p[2] - PC[2]);
  c = add3(c, [alb[0] * 1.0, alb[1] * 0.84, alb[2] * 0.62], (0.75 * face) / (1 + 0.25 * dist * dist));
  // (the faces the stage doesn't reach go the night's blue: the white reads white, its shade cool)
  c = add3(c, mul3(alb, 0.3), -0.35 * (1 - face));
  c = add3(c, [alb[0] * 0.22, alb[1] * 0.3, alb[2] * 0.6], 0.55 * (1 - face));
  c = add3(c, mul3(alb, 0.32), Math.max(0, -nb[0]) * 0.6);
  const nv = Math.max(0, -dot(n, d));
  c = add3(c, hx('#8aa0ff'), 0.35 * (1 - nv) ** 3);
  if (nb[2] > 0.8 && b[2] < 0.05) {
    // the deck: the spotlight's pool round the easel, and its legs' shadows thrown back across the planks
    const sh = standShadow(p);
    c = mul3(c, 0.35 + 0.65 * sh);
    // the easel's feet pressing down: a dark contact under each
    for (const a of EASEL_FEET) c = mul3(c, 0.35 + 0.65 * smooth(0.04, 0.16, Math.hypot(p[0] - a[0], p[1] - a[1])));
  }
  // the windows' warm spill on the deck before them
  if (nb[2] > 0.8 && b[1] > CAB_Y - 1.2) c = add3(c, mul3(alb, 0.25), smooth(CAB_Y - 1.2, CAB_Y, b[1]));
  // the gloss of the paint: the bulbs' and the windows' glints
  const rr = reflect(d, n);
  c = add3(c, hx('#ffe8c0'), 0.25 * Math.max(0, dot(rr, norm(sub3(SPOT, p)))) ** 10);
  return c;
}

/** The spotlight's shadow on a point of the deck: the easel and the plate between it and the lamp (1 lit, 0 shadowed). */
function standShadow(p: V3): number {
  // (it falls back and to the right of the easel, away from the lamp: elsewhere there is none)
  if (Math.hypot(p[0] - 0.4, p[1] - 0.6) > 1.5) return 1;
  const dir = norm(sub3(SPOT, p));
  let t = 0.02;
  for (let i = 0; i < 24 && t < 2.6; i++) {
    const q = addV(p, dir, t);
    pizzaParts(q);
    const h = Math.min(D[1], D[2]);
    if (h < 0.003) return 0;
    t += Math.max(0.02, h);
  }
  return 1;
}

function shadeBrass(id: number, p: V3, n: V3, d: V3): RGB {
  const r = reflect(d, n);
  const e = env(r);
  let c: RGB = [e[0] * 0.95, e[1] * 0.72, e[2] * 0.32];
  c = add3(c, litBy(hx('#b88430'), p, n, 0.8), 0.8);
  if (id === 8 || id === 9) {
    // each pipe's mouth: a dark slot with a lit lip
    const b = toBoat(p);
    const mz = b[2] - CAL[2] - 0.44;
    // a hard vertical highlight down each pipe (the show's glow mirrored along its length), a dark core beside it
    const cx = b[0] - CAL[0];
    const i = Math.round(((cx + 0.48) / 0.96) * (PIPES - 1));
    const fx = (cx - pipeX(i)) / (0.05 + 0.004 * i);
    c = add3(c, hx('#fff0c0'), 1.2 * smooth(0.45, 0.25, Math.abs(fx + 0.35)));
    c = mul3(c, 1 - 0.45 * smooth(0.3, 0.8, fx));
    if (Math.abs(mz) < 0.03) c = mul3(c, 0.25);
    else if (mz > 0.03 && mz < 0.05) c = add3(c, hx('#fff0c0'), 0.6);
  }
  return c;
}

function shadeCalliope(p: V3, n: V3, d: V3): RGB {
  const b = toBoat(p);
  const cq = sub3(b, CAL);
  // a red lacquered box, gilt beading at its edges, a gilt star on its front
  let alb = hx('#b01c22');
  if (Math.abs(cq[2] - 0.17) > 0.13 || Math.abs(cq[0]) > 0.45) alb = hx('#e0a840');
  const st = Math.hypot(cq[0], cq[2] - 0.17);
  const sa = Math.atan2(cq[2] - 0.17, cq[0]);
  if (st < 0.09 * (0.6 + 0.4 * Math.cos(sa * 5))) alb = hx('#ffd060');
  let c = litBy(alb, p, n, 1.1);
  c = add3(c, hx('#ffe0b0'), 0.6 * Math.max(0, dot(reflect(d, n), norm(sub3(SPOT, p)))) ** 14);
  c = add3(c, mul3(NIGHT, 0.3), smooth(0.4, 0.9, n[2]));
  return c;
}

function shadeStack(p: V3, n: V3): RGB {
  const b = toBoat(p);
  // black iron, a gilt band, the show's warm on its front, the night on its side
  let alb = hx('#1a1a22');
  if (Math.abs(b[2] - 1.75) < 0.06) alb = hx('#d8a040');
  let c = litBy(alb, p, n, 1.4);
  c = add3(c, hx('#ffc070'), 0.5 * smooth(0.3, 0.8, dot(n, norm(sub3(PC, p)))));
  c = add3(c, hx('#5a6ab0'), 0.25 * Math.max(0, -n[0]));
  return c;
}

function inkW(a: number, b: number): number {
  const hero = (i: number): boolean => i === 1 || i === 2;
  if (!a || !b) {
    const o = a || b;
    if (o === 11) return 0;
    if (o === 5) return 1.2;
    return hero(o) ? 4 : 3;
  }
  if (a === 11 || b === 11) return 2.4;
  if (a === 5 || b === 5) return 1;
  if (hero(a) && hero(b)) return 1.8;
  if (hero(a) || hero(b)) return 3;
  return 2;
}

/** The boat's lights as the river mirrors them: each light's mirror image on the card (x, y), its colour, its strength
 *  and how wide its streak runs: the pizza in its spotlight, the footlights, the cabin's windows. */
const MIRRORED: [number, number, RGB, number, number][] = (() => {
  const out: [number, number, RGB, number, number][] = [];
  const at = (w: V3, col: string, a: number, wd: number): void => {
    const [mx, my] = CAM.proj([w[0], w[1], 2 * WATER - w[2]]);
    out.push([mx, my, hx(col), a, wd]);
  };
  at(PC, '#ffd070', 1.3, 30);
  for (const f of FOOT_W) at(f, '#ffe0a0', 0.9, 6);
  for (let wi = -3; wi <= 3; wi++) at(fromBoat([wi * 0.62, CAB_Y, 0.6]), '#ffb050', 0.55, 7);
  // the gilt rail's lit line round the bow
  for (let i = 0; i <= 8; i++) {
    const a = Math.PI * (0.05 + 0.9 * (i / 8));
    at(fromBoat([-Math.cos(a) * BW, BOW_Y0 - Math.sin(a) * (BOW_Y0 - BOW_TIP), 0.26]), '#ffc060', 0.45, 9);
  }
  return out;
})();

/** How far a point of the river is from the hull's side (boat units, roughly). */
function waterGap(p: V3): number {
  const b = toBoat(p);
  return Math.max(0, outline(b[0], b[1]));
}

/** The river at a point (seen at (x, y) on the card): dark blue, the boat's lights lying in it as broken gold streaks
 *  (each light's mirror image stretched down and cut by the ripples into level dashes), the boat's dark under its hull. */
function shadeWater(p: V3, x: number, y: number): RGB {
  let c: RGB = lerp3(hx('#0a1236'), hx('#04081c'), smooth(140, 300, y));
  // the ripples: long level dashes, finer and closer packed further off
  const rp = fbm(p[0] * 1.2 + 3, p[1] * 16, 2);
  const dash = smooth(0.5, 0.6, rp);
  // the night sky's sheen on the ripples' backs
  c = add3(c, hx('#2a3a78'), 0.35 * smooth(0.62, 0.72, rp));
  for (const [mx, my, col, a, wd] of MIRRORED) {
    const dx = (x - mx) / (wd * (1 + 0.6 * (rp - 0.5)));
    if (Math.abs(dx) > 2.2) continue;
    const dy = (y - my) / 46;
    c = add3(c, col, a * Math.exp(-dx * dx) * Math.exp(-dy * dy) * (0.15 + 1.3 * dash));
  }
  // the hull's own dark mirrored right under it: a firm shadow line along the waterline
  c = mul3(c, 0.35 + 0.65 * smooth(0.0, 0.5, waterGap(p)));
  return c;
}

function shadeAt(id: number, p: V3, n: V3, d: V3): RGB {
  if (id === 1) return shadePizza(p, n, d);
  if (id === 2 || id === 4) return shadeGilt(p, n, d);
  if (id === 3) return shadeWhite(p, n, d);
  if (id === 5) return hx('#fff6d8');
  if (id === 6) return add3(shadeWhite(p, n, d), hx('#ffb860'), 0.25);
  if (id === 7) return shadeCalliope(p, n, d);
  if (id === 8 || id === 9) return shadeBrass(id, p, n, d);
  return shadeStack(p, n);
}

/** The box round every solid (world): a ray's entry and exit (exit ≤ entry: a miss). */
const BOX0: V3 = [-3.3, -2.6, WATER - 0.35];
const BOX1: V3 = [3.6, 7, 3.6];
function boxSpan(o: V3, d: V3): [number, number] {
  let t0 = 0;
  let t1 = 40;
  for (let i = 0; i < 3; i++) {
    const inv = 1 / (d[i] || 1e-9);
    let a = (BOX0[i] - o[i]) * inv;
    let b = (BOX1[i] - o[i]) * inv;
    if (a > b) [a, b] = [b, a];
    t0 = Math.max(t0, a);
    t1 = Math.min(t1, b);
  }
  return [t0, t1];
}

/** The height above which only the stacks stand (world z). */
const TOP = CAB_H + 1.45;
/** A ray's (from the eye) first hit on a stack's side past t0 (the stacks are upright cylinders in the boat's frame): t, or -1. */
const EYE_B = toBoat(CAM.eye);
function stackHit(d: V3, t0: number): number {
  const ob = EYE_B;
  const db = toBoat(d);
  let best = -1;
  for (const [sx, sy] of STACKS) {
    const ox = ob[0] - sx;
    const oy = ob[1] - sy;
    const a = db[0] * db[0] + db[1] * db[1];
    const b = 2 * (ox * db[0] + oy * db[1]);
    const c = ox * ox + oy * oy - 0.24 * 0.24;
    const disc = b * b - 4 * a * c;
    if (disc < 0 || a < 1e-9) continue;
    const t = (-b - Math.sqrt(disc)) / (2 * a);
    if (t > t0 && (best < 0 || t < best)) best = t;
  }
  return best;
}

/** The tiles' cone pass: tiles TILE px square, each a cone from the eye through it marched until something comes near;
 *  every ray through the tile starts its own march there (99 where nothing in the box comes near at all). */
const TILE = 8;
function conePass(): Float32Array {
  const eye = CAM.eye;
  const nx = Math.ceil(W / TILE);
  const ny = Math.ceil(H / TILE);
  const out = new Float32Array(nx * ny);
  // (the cone's half-angle: the tile's half diagonal and a pixel over, at the lens's k; a margin for parts whose
  // distances run a little steep)
  const a = (1.5 * (TILE * 0.7072 + 1)) / CAM_K;
  for (let j = 0; j < ny; j++) {
    for (let i = 0; i < nx; i++) {
      const d = CAM.ray((i + 0.5) * TILE, (j + 0.5) * TILE);
      const [t0, t1] = boxSpan(eye, d);
      let start = 99;
      if (t1 > t0) {
        let t = Math.max(3, t0);
        let k = 0;
        for (; k < 80 && t < t1 + 0.5; k++) {
          const sd = sdf(addV(eye, d, t));
          if (sd < t * a + 0.01) {
            start = Math.max(3, t - 0.05);
            break;
          }
          t += (sd - t * a) * 0.9;
        }
        // (out of steps short of the box's far side: start the tile's rays where the cone stopped, never skip them)
        if (k === 80) start = Math.max(3, t - 0.05);
      }
      out[j * nx + i] = start;
    }
  }
  return out;
}

function paintSolids(ctx: Ctx): void {
  const eye = CAM.eye;
  const cone = conePass();
  const nx = Math.ceil(W / TILE);
  const sample = (x: number, y: number): Sample | null => {
    const d = CAM.ray(x, y);
    const tw = d[2] < 0 ? (WATER - eye[2]) / d[2] : 99;
    const [t0, t1] = boxSpan(eye, d);
    // (above TOP only the stacks stand: a ray climbing past it is marched no further, the stacks met by their own test)
    const tTop = d[2] > 0 ? (TOP - eye[2]) / d[2] : 99;
    const tc = cone[Math.min(Math.floor(y / TILE), Math.ceil(H / TILE) - 1) * nx + Math.min(Math.floor(x / TILE), nx - 1)];
    const tm = Math.min(tw, t1, tTop);
    const ts = Math.max(3, t0, tc);
    // (a ray bound for the open deck, between the rail and the cabin: marched with the deck left out, to the deck's
    // plane at most; nothing met before it, the deck is its hit. Sphere tracing creeps up on a plane met at a slant.)
    const tDeck = d[2] < 0 ? -eye[2] / d[2] : 99;
    let deck = false;
    if (tDeck < tm) {
      const q = toBoat(addV(eye, d, tDeck));
      deck = q[1] < CAB_Y - 0.01 && outline(q[0], q[1]) < -0.12;
    }
    let t = -1;
    NO_DECK = deck;
    try {
      if (t1 > t0 && ts < tm) t = march(sdf, eye, d, ts, deck ? tDeck : tm, 0.003, 100);
    } finally {
      NO_DECK = false;
    }
    if (deck && t < 0) {
      const p = addV(eye, d, tDeck);
      return { id: 3, c: shadeWhite(p, [0, 0, 1], d) };
    }
    if (t < 0 && tTop < 99) {
      const tStack = stackHit(d, tTop);
      if (tStack > 0) {
        const p = addV(eye, d, tStack);
        const b = toBoat(p);
        const [sx, sy] = STACKS[Math.abs(b[0] - STACKS[0][0]) < Math.abs(b[0] - STACKS[1][0]) ? 0 : 1];
        const n = fromBoat(norm([b[0] - sx, b[1] - sy, 0]));
        return { id: 10, c: shadeStack(p, n) };
      }
    }
    if (t < 0) {
      if (tw > 40) return null;
      const pw = addV(eye, d, tw);
      // (the river ends at the far bank: past it, the shore's band is painted behind)
      if (pw[1] > FAR_BANK) return null;
      return { id: 11, c: shadeWater(pw, x, y) };
    }
    const p = addV(eye, d, t);
    const id = partAt(p);
    return { id, c: shadeAt(id, p, normalAt(sdf, p, 0.002), d) };
  };
  traceSolid(ctx, { x: 0, y: 0, w: W, h: H }, 2, sample, inkW, hx(INK), 240);
}

// ——— the night, the beam, the bulbs, the steam ———

/** The far shore's treeline on the card (y at x), just under the horizon. */
const shore = (x: number): number => 72 - 12 * fbm(x * 0.03 + 2, 3.1, 3) - 7 * fbm(x * 0.12, 7.7, 2);

function skyPx(x: number, y: number, o: Float32Array): void {
  // the night: deep blue overhead into a dusky teal-blue at the horizon; stars
  let c = lerp3(hx('#050a26'), hx('#1a2e5a'), smooth(0, 100, y));
  if (hash(Math.floor(x), Math.floor(y)) > 0.997) c = add3(c, hx('#e8f0ff'), 0.4 + 0.6 * hash(Math.floor(y), Math.floor(x)));
  if (y > shore(x)) {
    // the far shore: a dark band of trees, three cottages' lit windows far off
    c = mul3(hx('#070b1c'), 0.9 + 0.2 * fbm(x * 0.1, y * 0.1, 2));
    for (const wx of [62, 118, 486]) if (Math.abs(x - wx) < 1.6 && Math.abs(y - shore(wx) - 9) < 1.4) c = hx('#ffc060');
  }
  put(o, c);
}

/** The spotlight's beam: a crisp-edged cone from the lens to the pizza, faint warm (added), brighter at its core. */
function beam(ctx: Ctx): void {
  const lens = CAM.proj(addV(SPOT, SPOT_AXIS, 0.15));
  const at = CAM.proj(PC);
  const dx = at[0] - lens[0];
  const dy = at[1] - lens[1];
  const l = Math.hypot(dx, dy);
  const nx = -dy / l;
  const ny = dx / l;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const [w0, w1, a] of [
    [16, 70, 0.13],
    [8, 42, 0.16],
    [3, 20, 0.14],
  ] as [number, number, number][]) {
    ctx.fillStyle = rgba('#ffd890', a);
    ctx.beginPath();
    ctx.moveTo(lens[0] + nx * w0, lens[1] + ny * w0);
    ctx.lineTo(at[0] + nx * w1, at[1] + ny * w1);
    ctx.lineTo(at[0] - nx * w1, at[1] - ny * w1);
    ctx.lineTo(lens[0] - nx * w0, lens[1] - ny * w0);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

/** Where the river shows on a column of the card below the boat: hand-picked from the still (under the hull its foot,
 *  at about y 262; past the hull's ends, from the shore down). */
const riverTop = (x: number): number => (Math.abs(x - 280) < 210 ? 262 : 120);

/** A swag of bulbs between two world points, sagging; its reflection in the river below. */
function bulbString(ctx: Ctx, a: V3, b: V3, sag: number, n: number, seed: number): void {
  const pts: [number, number][] = [];
  const ref: [number, number][] = [];
  for (let i = 0; i <= 40; i++) {
    const t = i / 40;
    const w: V3 = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t - sag * 4 * t * (1 - t)];
    pts.push(CAM.proj(w));
    ref.push(CAM.proj([w[0], w[1], 2 * WATER - w[2]]));
  }
  ctx.save();
  // the cord: dark, a warm catch-light along its top
  ctx.lineCap = 'round';
  ctx.strokeStyle = rgba('#05050c', 0.95);
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.stroke();
  ctx.strokeStyle = rgba('#c89a58', 0.8);
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y - 0.6) : ctx.moveTo(x, y - 0.6)));
  ctx.stroke();
  for (let i = 1; i < n; i++) {
    const [x, y] = pts[Math.round((i / n) * 40)];
    const col = ['#fff2c0', '#ffd060', '#ff7a50', '#fff2c0'][(i + seed) % 4];
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(x, y + 4, 0, x, y + 4, 12);
    g.addColorStop(0, rgba(col, 0.55));
    g.addColorStop(0.4, rgba(col, 0.18));
    g.addColorStop(1, rgba(col, 0));
    ctx.fillStyle = g;
    ctx.fillRect(x - 12, y - 8, 24, 24);
    ctx.globalCompositeOperation = 'source-over';
    // its socket on the cord, then the bulb: a pear of glass, inked, a hot white heart
    ctx.fillStyle = '#05050c';
    ctx.fillRect(x - 1.6, y - 0.5, 3.2, 2.6);
    ctx.beginPath();
    ctx.ellipse(x, y + 4.4, 4.2, 5, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.ellipse(x, y + 4.4, 3.1, 3.9, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(x - 0.7, y + 3.6, 1.3, 1.7, 0, 0, TAU);
    ctx.fill();
    // its streak in the river (only where the river shows below the boat's foot)
    const [rx, ry] = ref[Math.round((i / n) * 40)];
    if (ry > 0 && ry < H && ry > riverTop(rx)) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = rgba(col, 0.55);
      for (let k = 0; k < 4; k++) ctx.fillRect(rx - 2 + hash(i, k) * 2, ry - 4 + k * 4, 3.2, 1.6);
      ctx.globalCompositeOperation = 'source-over';
    }
  }
  ctx.restore();
}

function bulbs(ctx: Ctx): void {
  const top = (i: number): V3 => fromBoat([STACKS[i][0], STACKS[i][1] - 0.24, 2.9]);
  const railL = fromBoat([-BW * 0.98, BOW_Y0 - 0.3, 0.3]);
  const railR = fromBoat([BW * 0.98, BOW_Y0 - 0.3, 0.3]);
  bulbString(ctx, top(0), railL, 0.5, 9, 0);
  bulbString(ctx, top(1), railR, 0.5, 9, 1);
  bulbString(ctx, top(0), top(1), 0.35, 11, 2);
}

/** The calliope's steam: crisp tapering ribbons off its tallest pipes, lit warm from below, cool at their tops. */
function steam(ctx: Ctx): void {
  ctx.save();
  for (const [i, h, ph, w] of [
    [8, 70, 0.4, 13],
    [6, 58, 2.1, 11],
    [4, 46, 3.6, 9],
  ] as [number, number, number, number][]) {
    const px = pipeX(i);
    const ph0 = pipeH(i);
    const [x0, y0] = CAM.proj(fromBoat([CAL[0] + px, CAL[1], CAL[2] + 0.34 + ph0]));
    const left: [number, number][] = [];
    const right: [number, number][] = [];
    for (let k = 0; k <= 24; k++) {
      const t = k / 24;
      const x = x0 + Math.sin(t * 5 + ph) * 8 * t + 22 * t * t;
      const y = y0 - t * h;
      const hw = (w / 2) * Math.sin(Math.PI * Math.min(1, 0.15 + t * 0.95)) * (1 - 0.3 * t);
      left.push([x - hw, y]);
      right.push([x + hw, y]);
    }
    const g = ctx.createLinearGradient(0, y0, 0, y0 - h);
    g.addColorStop(0, 'rgba(255, 230, 190, 0.95)');
    g.addColorStop(0.5, 'rgba(220, 215, 235, 0.7)');
    g.addColorStop(1, 'rgba(160, 180, 255, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    left.forEach(([x, y], k) => (k ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    for (let k = right.length - 1; k >= 0; k--) ctx.lineTo(right[k][0], right[k][1]);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

/** The footlights' glow (added), crisp at their hearts, and the pizza's warm spill on the stage round the easel. */
function glows(ctx: Ctx): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const f of FOOT_W) {
    const [x, y] = CAM.proj(addV(f, [0, 0, 0.02]));
    const g = ctx.createRadialGradient(x, y, 0, x, y, 30);
    g.addColorStop(0, rgba('#fff0c0', 0.65));
    g.addColorStop(0.3, rgba('#ffb848', 0.24));
    g.addColorStop(1, rgba('#ffb848', 0));
    ctx.fillStyle = g;
    ctx.fillRect(x - 30, y - 30, 60, 60);
  }
  // (flattened onto the deck: an ellipse round the easel's foot)
  const [sx, sy] = CAM.proj([PC[0], PC[1], 0]);
  ctx.translate(sx, sy);
  ctx.scale(1, 0.4);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 120);
  g.addColorStop(0, rgba('#ffc860', 0.22));
  g.addColorStop(1, rgba('#ffc860', 0));
  ctx.fillStyle = g;
  ctx.fillRect(-120, -120, 240, 240);
  ctx.restore();
}

function world(ctx: Ctx): void {
  pixels(ctx, { x: 0, y: 0, w: W, h: H }, skyPx);
}

function show(ctx: Ctx): void {
  paintSolids(ctx);
  beam(ctx);
  glows(ctx);
  steam(ctx);
  bulbs(ctx);
  L.surround(ctx, 0.5);
}

export const SHOWBOAT_CARD: CardSceneSpec = {
  id: 'showboat',
  frame: 'window',
  motion: 'still',
  focus: { x: 280, y: 140, r: 104 },
  budget: 1.5 * 1048576,
  layers: [
    { id: 'world', draw: (ctx) => world(ctx) },
    { id: 'boat', draw: (ctx) => show(ctx) },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.15, cool: 0.3, sat: 0.12 }),
  shade: L.shade({ w: W, h: H }, 0.45, 0.4),
};

registerCardScene(SHOWBOAT_CARD);

