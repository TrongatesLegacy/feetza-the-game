// Olive Oil Drizzle's card (Common: a still; Common batch 12, the gate's OD2, the cruet). The card adds burn to every
// hit, so the picture is oil poured onto a pizza so hot it sizzles: by a Tuscan kitchen window at sunset a glass cruet
// tips a long golden ribbon of oil onto a pizza, the low sun straight through the ribbon so it glows like a filament,
// and where it lands the oil spits and two wisps of smoke curl up. No foot.
//
// Lit with the kit's lighting pass (keyLight): the one light is the low sun's gold, seen through the oil. The ribbon is
// the brightest thing in the window, white-hot at its core where it crosses the sun's disc; its glow pools on the pizza
// where it lands (the oil's sheen, the sizzle) and the sun's light comes in through the window across the dark walnut
// counter, the board's shadow thrown towards us. The counter-colour is the dusk's blue-violet: the sky high in the
// window behind the cruet, the cool rim on the glass's top and on the olives.
//
// Far to near: the dusk over Tuscan hills through an open window (the sky's blue-violet down to gold at the horizon, the
// sun low on the far ridge, cypresses on the near one, a farmhouse's lit window), its stone reveal and sill, the green
// shutters thrown back either side; the dark walnut counter. Then traced pixel by pixel as solids with march.ts, every
// edge inked: the cruet (opaque: its glass's thick edge, a hard window glint, the oil inside an opaque gold body whose
// level lies flat as it tips, a cork collar and a steel pourer), the pizza on its round wooden peel (the peel's handle
// running off to the lower right), olives and an olive twig at the lower left; the oil's ribbon (a flat ribbon,
// twisting, traced with them so it's inked too). Last the smoke (two shaped wisps, never puffs), the ribbon's glow and
// the spits (crisp droplets). All still (a Common has no motion: the shop's pop on buy is shared code).
//
// Scale: the cruet, the ribbon and the pizza together fill the window from the top band to the foot; the pizza about
// half its width.

import { type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { type Sample, type V3, addV, camera, cross, dot, march, norm, normalAt, reflect, sub, traceSolid } from '../../art/scene/march';
import { type Pt, type RGB, add3, catmull, fbm, hash, hex, lengths, lerp3, mul3, nearest, pixels, put, smooth } from '../../art/scene/pixels';
import { type Ctx, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

/** The colours the shading asks for, parsed once (`hex` parses its string on every call, and these run per sample). */
const HEX: Record<string, RGB> = {};
const hx = (h: string): RGB => (HEX[h] ??= hex(h));

const W = 560;
const H = 300;
const INK = '#120806';

// ——— the camera (world units: z up, y away from us; the pizza's middle at the origin, its radius 1) ———

const CAM = camera({ cx: 290, cy: 226, k: 1350, pitch: (20 * Math.PI) / 180, dist: 9 });

/** The world point on the ray through a point of the card, where it reaches world y = wy. */
function at(sx: number, sy: number, wy: number): V3 {
  const d = CAM.ray(sx, sy);
  const t = (wy - CAM.eye[1]) / d[1];
  return addV(CAM.eye, d, t);
}

/** The counter's top (the peel lies on it) and the wall behind it, with the window (world y). */
const COUNTER = -0.07;
const WALL_Y = 1.6;
/** The window's opening in the wall: its jambs (world x), the arch's spring and its crown (world z above the sill). */
const WIN_X0 = -1.8;
const WIN_X1 = 1.42;
const ARCH_SPRING = 0.92;
const ARCH_RISE = 0.42;

/** Towards the sun: low, behind the window, a little right. */
const SUN = norm([0.06, 1, 0.2]);
/** Where the sun's disc is on the card (behind the ribbon), and its radius. */
const SUN_X = 300;
const SUN_Y = 136;
const SUN_R = 22;
/** The dusk's cool light in the room (the sky's, from the window high up): towards it. */
const SKY = norm([-0.3, 0.6, 0.75]);
/** The room's soft key on the glass (a hard glint): towards it, up and in front on the left. */
const GLINT = norm([-0.55, -0.6, 0.6]);
/** Two directions across that window as a gloss sees it (level, and up), for its panes. */
const GLINT_U = norm([GLINT[1], -GLINT[0], 0]);
const GLINT_V = norm(cross(GLINT, GLINT_U));
/** The way the flask focuses the sun (its crescent lands on the faces turned this way). */
const CAUSTIC = norm([0.75, -0.35, -0.55]);

// the pizza and its peel
const P_R = 1;
const PEEL_R = 1.12;
const PEEL_T = 0.07;
/** The handle: from the peel's rim towards the lower right of the card. */
const HANDLE_A = -0.5;
const HANDLE_L = 0.95;

/** Where the oil lands on the pizza (world). */
const LAND: V3 = [0.12, -0.12, 0.05];

// the cruet: its body's middle, its axis (towards the spout), body radius; parts along the axis
const CRUET_C: V3 = at(132, 86, 0.1);
const TIP_S: Pt = [258, 116];
const CRUET_A: V3 = norm(sub(at(TIP_S[0], TIP_S[1], 0.05), CRUET_C));
const RB = 0.32;
const S_BOT = -0.36;
const S_NECK0 = 0.36;
const S_NECK1 = 0.6;
const S_CORK1 = 0.68;
const S_TIP = Math.hypot(...sub(at(TIP_S[0], TIP_S[1], 0.05), CRUET_C));
/** The oil inside lies level (world z) as the cruet tips: the neck full, the body less than half. */
const OIL_Z = CRUET_C[2] + 0.13;

/** Olives at the lower left on the counter: [x, y, radius, turn]. */
const OLIVES: [number, number, number, number][] = [
  [-1.62, -0.42, 0.14, 0.4],
  [-1.38, -0.6, 0.135, -0.3],
  [-1.86, -0.66, 0.14, 1.1],
];
/** The olive twig: its stem's two ends, and its leaves [along the stem, side, angle]. */
const TWIG_A: V3 = [-2.3, -0.25, COUNTER + 0.03];
const TWIG_B: V3 = [-1.25, -0.95, COUNTER + 0.03];
const LEAVES: [number, number, number][] = [
  [0.12, 1, 0.9],
  [0.3, -1, -0.8],
  [0.46, 1, 0.6],
  [0.62, -1, -0.6],
  [0.8, 1, 0.4],
  [0.95, 0, 0],
];

/** Each part's distance at the last point asked, by id: 1 the cruet's glass, 2 its cork, 3 its steel pourer, 4 the
 *  pizza's cheese, 5 the peel, 6 the olives, 7 the twig and its leaves, 9 the pepperoni, 10 the basil, 11 the crust
 *  (8 is the ribbon, traced on the card). */
const D = [9, 9, 9, 9, 9, 9, 9, 9, 9, 9, 9, 9];
const NPART = 12;

const smin = (a: number, b: number, k: number): number => {
  const h = Math.max(0, Math.min(1, 0.5 + (0.5 * (b - a)) / k));
  return b + (a - b) * h - k * h * (1 - h);
};

function capsule(p: V3, a: V3, b: V3): number {
  const ab = sub(b, a);
  const ap = sub(p, a);
  const h = Math.max(0, Math.min(1, dot(ap, ab) / dot(ab, ab)));
  return Math.hypot(ap[0] - ab[0] * h, ap[1] - ab[1] * h, ap[2] - ab[2] * h);
}

/** The cruet in its own frame: s along its axis, r from it. */
function cruetFrame(p: V3): [number, number] {
  const q = sub(p, CRUET_C);
  const s = dot(q, CRUET_A);
  const r = Math.hypot(q[0] - CRUET_A[0] * s, q[1] - CRUET_A[1] * s, q[2] - CRUET_A[2] * s);
  return [s, r];
}

function cruetParts(p: V3): void {
  const [s, r] = cruetFrame(p);
  // the body: a fat, slightly pear-shaped flask on a flat foot, its shoulder drawn in to the neck
  const bulge = RB * (1 - 0.1 * smooth(-0.1, 0.25, s));
  let body = (Math.hypot(r, s * 0.78) - bulge) * 0.9;
  body = Math.max(body, S_BOT - s);
  // (its radius changes with s, so the field is scaled down to stay a lower bound)
  const shoulder = Math.max(r - (0.075 + 0.2 * smooth(S_NECK0 + 0.1, S_NECK0 - 0.2, s)) * smooth(-0.4, 0.05, s), s - S_NECK1, -0.05 - s) * 0.7;
  let glass = smin(body, shoulder, 0.1);
  // the neck's lip: a bead of glass under the cork
  glass = Math.min(glass, Math.hypot(r - 0.085, s - (S_NECK1 - 0.02)) - 0.022);
  D[1] = glass;
  // the cork collar
  D[2] = Math.max(r - 0.09 + 0.01 * smooth(S_NECK1, S_CORK1, s), Math.abs(s - (S_NECK1 + S_CORK1) / 2) - (S_CORK1 - S_NECK1) / 2);
  // the steel pourer: a cap on the cork, then a tapering spout to the tip, its lip turned down a little
  const cap = Math.max(r - 0.07, Math.abs(s - (S_CORK1 + 0.025)) - 0.025);
  const t = smooth(S_CORK1, S_TIP, s);
  const spout = Math.max(r - (0.04 - 0.014 * t), s - S_TIP, S_CORK1 - s);
  D[3] = Math.min(cap, spout) * 0.95;
}

/** Pepperoni and basil on the pizza: [u, v, radius] and [u, v, angle]. */
const PEPS: [number, number, number][] = [
  [-0.5, 0.35, 0.16],
  [0.15, 0.55, 0.15],
  [0.6, 0.2, 0.16],
  [-0.25, -0.45, 0.15],
  [0.45, -0.5, 0.15],
  [-0.62, -0.1, 0.14],
  [-0.05, 0.12, 0.13],
];
const BASIL: [number, number, number][] = [
  [-0.2, 0.62, 0.4],
  [0.62, -0.15, 1.9],
  [-0.62, 0.42, 2.6],
  [0.25, -0.72, -0.5],
];
/** The basil leaves with their turn's cosine and sine. */
const BASIL_CS = BASIL.map(([u, v, a]) => [u, v, Math.cos(a), Math.sin(a)] as const);

/** The handle's two ends (world), on the peel's mid-plane. */
const HANDLE_P0: V3 = [Math.cos(HANDLE_A) * (PEEL_R - 0.1), Math.sin(HANDLE_A) * (PEEL_R - 0.1), -PEEL_T / 2];
const HANDLE_P1: V3 = [Math.cos(HANDLE_A) * (PEEL_R + HANDLE_L), Math.sin(HANDLE_A) * (PEEL_R + HANDLE_L), -PEEL_T / 2];

function pizzaParts(p: V3): void {
  const r = Math.hypot(p[0], p[1]);
  // the crust: a fat ring
  D[11] = Math.hypot(r - P_R + 0.09, (p[2] - 0.06) * 1.15) - 0.095;
  // the cheese's top: a little domed with bubbles (measured only near it: above, its height's bound stands in)
  const top = p[2] - 0.035;
  if (top > 0.045 || r > P_R) {
    D[4] = Math.max(r - P_R + 0.08, top - 0.024, -p[2]);
    // (the toppings all lie inside r 0.88 and below z 0.075)
    D[9] = Math.max(p[2] - 0.075, r - 0.88);
    D[10] = D[9];
  } else {
    const bub = 0.016 * fbm(p[0] * 9 + 3, p[1] * 9, 2) + 0.008 * fbm(p[0] * 26, p[1] * 26 + 4, 2);
    D[4] = Math.max(r - P_R + 0.08, top - bub, -p[2]);
    // the pepperoni: thin slices, their edges curling up into cups
    let pep = 9;
    for (const [pu, pv, pr] of PEPS) {
      const q = Math.hypot(p[0] - pu, p[1] - pv);
      const zc = 0.047 + 0.014 * (q / pr) ** 2;
      pep = Math.min(pep, Math.max(q - pr, Math.abs(p[2] - zc) - 0.008));
    }
    D[9] = pep;
    // the basil: leaves lying on the cheese, a little arched
    let bas = 9;
    for (const [bu, bv, bc, bs] of BASIL_CS) {
      const cu = (p[0] - bu) * bc + (p[1] - bv) * bs;
      const cv = -(p[0] - bu) * bs + (p[1] - bv) * bc;
      const e = (Math.hypot(cu / 0.13, cv / 0.06) - 1) * 0.06;
      const zc = 0.056 + 0.012 * (1 - (cu / 0.13) ** 2);
      bas = Math.min(bas, Math.max(e, Math.abs(p[2] - zc) - 0.006));
    }
    D[10] = bas;
  }
  // the peel: a round board, and its handle running off towards us and the right (flattened: a board's handle)
  const peel = Math.max(r - PEEL_R, Math.abs(p[2] + PEEL_T / 2) - PEEL_T / 2) - 0.008;
  const hq: V3 = [p[0], p[1], HANDLE_P0[2] + (p[2] - HANDLE_P0[2]) * 1.6];
  // (z stretched 1.6 ×: divided back so the distance stays a lower bound)
  D[5] = Math.min(peel, (capsule(hq, HANDLE_P0, HANDLE_P1) - 0.085) / 1.6);
}

function oliveParts(p: V3): void {
  let o = 9;
  for (const [x, y, rr, a] of OLIVES) {
    const qx = p[0] - x;
    const qy = p[1] - y;
    const qz = p[2] - (COUNTER + rr * 0.78);
    const u = qx * Math.cos(a) + qy * Math.sin(a);
    const v = -qx * Math.sin(a) + qy * Math.cos(a);
    o = Math.min(o, (Math.hypot(u / 1.35, v, qz / 0.86) - rr) * 0.8);
  }
  D[6] = o;
  // the twig, and its leaves: narrow, pointed, lying on the counter
  let tw = capsule(p, TWIG_A, TWIG_B) - 0.016;
  const ab = sub(TWIG_B, TWIG_A);
  const len = Math.hypot(ab[0], ab[1]);
  const ux = ab[0] / len;
  const uy = ab[1] / len;
  for (const [t, side, ang] of LEAVES) {
    const bx = TWIG_A[0] + ab[0] * t;
    const by = TWIG_A[1] + ab[1] * t;
    // the leaf's own direction: the stem's, turned out to its side
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);
    const lx = ux * ca - uy * sa;
    const ly = ux * sa + uy * ca;
    const qx = p[0] - bx;
    const qy = p[1] - by;
    const along = qx * lx + qy * ly;
    const across = -qx * ly + qy * lx;
    const L = side === 0 ? 0.34 : 0.4;
    const k = Math.max(0, Math.min(1, along / L));
    const hw = 0.075 * Math.sin(Math.PI * Math.min(1, k * 1.05 + 0.02));
    const z = p[2] - (COUNTER + 0.035 + 0.04 * k * (1 - k));
    tw = Math.min(tw, Math.max(Math.abs(across) - hw, -along, along - L, Math.abs(z) - 0.012) * 0.9);
  }
  D[7] = tw;
}

/** The bounds' centres: the cruet's sphere, the peel handle's circle. */
const CRUET_BC = addV(CRUET_C, CRUET_A, 0.22);
const HANDLE_BC = [Math.cos(HANDLE_A) * 1.6, Math.sin(HANDLE_A) * 1.6];

/** The bounds (world): past them, their parts aren't measured. */
const BOUNDS = {
  cruet: (p: V3): number => Math.hypot(p[0] - CRUET_BC[0], p[1] - CRUET_BC[1], p[2] - CRUET_BC[2]) - 0.78,
  pizza: (p: V3): number => {
    const r = Math.min(Math.hypot(p[0], p[1]) - PEEL_R - 0.05, Math.hypot(p[0] - HANDLE_BC[0], p[1] - HANDLE_BC[1]) - 0.7);
    return Math.max(r, p[2] - 0.25, COUNTER - 0.05 - p[2]);
  },
  olives: (p: V3): number => Math.max(Math.hypot(p[0] + 1.75, p[1] + 0.6) - 0.95, p[2] - 0.25),
};

/** Which groups a ray through this point of the card may meet (from their boxes on the card). */
let want = 7;
function sdf(p: V3): number {
  let m = 9;
  if (want & 1) {
    const b = BOUNDS.cruet(p);
    if (b > 0.08) m = Math.min(m, b);
    else {
      cruetParts(p);
      m = Math.min(m, D[1], D[2], D[3]);
    }
  }
  if (want & 2) {
    const b = BOUNDS.pizza(p);
    if (b > 0.08) m = Math.min(m, b);
    else {
      pizzaParts(p);
      m = Math.min(m, D[4], D[5], D[9], D[10], D[11]);
    }
  }
  if (want & 4) {
    const b = BOUNDS.olives(p);
    if (b > 0.08) m = Math.min(m, b);
    else {
      oliveParts(p);
      m = Math.min(m, D[6], D[7]);
    }
  }
  return m;
}
function partAt(p: V3): number {
  for (let i = 1; i < NPART; i++) D[i] = 9;
  if (want & 1) cruetParts(p);
  if (want & 2) pizzaParts(p);
  if (want & 4) oliveParts(p);
  let m = 9;
  let id = 0;
  for (let i = 1; i < NPART; i++) {
    if (D[i] < m) {
      m = D[i];
      id = i;
    }
  }
  return id;
}

// ——— the ribbon of oil (on the card: a flat ribbon falling from the spout, twisting as it falls) ———

const RIB_PTS: Pt[] = (() => {
  const [lx, ly] = CAM.proj(LAND);
  const [tx, ty] = TIP_S;
  return catmull(
    [
      [tx + 2, ty + 2],
      [tx + 18, ty + 6],
      [tx + 33, ty + 20],
      [SUN_X - 1, SUN_Y],
      [lx - 4, ly - 50],
      [lx, ly],
    ],
    12,
  );
})();
const RIB_S = lengths(RIB_PTS);
const RIB_LEN = RIB_S[RIB_S.length - 1];
const RIB_BOX = (() => {
  const xs = RIB_PTS.map((p) => p[0]);
  const ys = RIB_PTS.map((p) => p[1]);
  return { x0: Math.min(...xs) - 10, x1: Math.max(...xs) + 10, y0: Math.min(...ys) - 10, y1: Math.max(...ys) + 4 };
})();

/** The ribbon's half-width at a length along it (card units): wide off the spout, thinning as it falls and speeds,
 *  twisting so it narrows and widens; and its twist's phase (which face turns to us). */
function ribbonAt(s: number): [number, number] {
  const a = s / RIB_LEN;
  const w = 8.5 - 3.2 * smooth(0, 0.55, a) + 1.6 * smooth(0.82, 1, a);
  const ph = a * 8.5 + 0.6;
  return [w * (0.62 + 0.38 * Math.abs(Math.cos(ph))), ph];
}

/** The ribbon at a point of the card (or null): lit from behind by the sun, white-hot at its core where it crosses the
 *  disc, amber at its edges, a hard sheen down one face that flips with the twist, the dusk's cool on its far edge. */
function ribbonSample(x: number, y: number): RGB | null {
  if (x < RIB_BOX.x0 || x > RIB_BOX.x1 || y < RIB_BOX.y0 || y > RIB_BOX.y1) return null;
  const [s, across] = nearest(RIB_PTS, RIB_S, x, y);
  if (s <= 0.2 || s >= RIB_LEN - 0.2) return null;
  const [hw, ph] = ribbonAt(s);
  if (Math.abs(across) > hw) return null;
  const u = across / hw;
  const core = Math.sqrt(Math.max(0, 1 - u * u));
  const sunK = Math.exp(-((x - SUN_X) ** 2 + (y - SUN_Y) ** 2) / (2 * 30 * 30));
  let c = lerp3(hx('#a84806'), hx('#ffb22a'), core);
  c = mul3(c, 1 + 0.5 * sunK);
  c = add3(c, hx('#fff4c8'), core ** 4 * (0.5 + 1.6 * sunK));
  // the sheen: a hard streak down the face turned to us, on the side the twist turns up
  const side = Math.cos(ph) > 0 ? -0.42 : 0.42;
  if (Math.abs(u - side) < 0.16) c = add3(c, hx('#fffbe8'), 0.9 * smooth(0.16, 0.06, Math.abs(u - side)));
  // the dusk's cool on the edge turned away
  c = add3(c, hx('#6a78d8'), 0.35 * smooth(0.6, 1, -side * u * 2.4));
  return c;
}

// ——— shading ———

/** The ribbon's glow on a point: from the landing, the oil's own light, and a little from the whole fall. */
function oilGlow(p: V3, n: V3): number {
  const t = sub([LAND[0], LAND[1], LAND[2] + 0.3], p);
  const dl = Math.hypot(...t);
  const lam = Math.max(0, dot(n, [t[0] / dl, t[1] / dl, t[2] / dl]));
  return lam / (1 + (dl / 0.75) ** 2);
}

/** Lit by the scene: the sun from behind through the window (low: a warm wash on what faces it, a hot rim at the
 *  silhouette), the oil's glow, the dusk's cool fill. */
function litBy(alb: RGB, p: V3, n: V3, d: V3, sunK = 1): RGB {
  const nv = Math.max(0, -dot(n, d));
  const ns = dot(n, SUN);
  let c = mul3(alb, 0.16);
  // the dusk's cool fill, from the window above
  const sk = 0.5 + 0.5 * dot(n, SKY);
  c = add3(c, [alb[0] * 0.25, alb[1] * 0.3, alb[2] * 0.52], 0.5 * sk);
  // the sun: warm on what faces it, and the rim where the surface turns away from us towards it
  c = add3(c, [alb[0] * 1.15, alb[1] * 0.78, alb[2] * 0.42], sunK * 0.75 * Math.max(0, ns + 0.3) / 1.3);
  c = add3(c, hx('#ffb050'), sunK * 1.8 * (1 - nv) ** 7 * smooth(-0.15, 0.4, ns));
  // the oil's glow
  c = add3(c, [alb[0] * 1.25, alb[1] * 0.9, alb[2] * 0.4], 0.85 * oilGlow(p, n));
  return c;
}

/** The cruet's glass: opaque as painted. Where the oil is behind it, a gold body lit through by the sun; above the oil,
 *  smoky green glass holding the dusk's blue; its thick edge pale; a hard glint of the room's window. */
function shadeGlass(p: V3, n: V3, d: V3): RGB {
  const nv = Math.max(0, -dot(n, d));
  const [s] = cruetFrame(p);
  const edge = 1 - nv;
  let c: RGB;
  if (p[2] < OIL_Z || s > S_NECK0) {
    // the oil: deep gold in the thick middle, lit through towards the sun's side and its thin edges, a hot meniscus
    const toward = 0.5 + 0.5 * dot(n, SUN);
    c = lerp3(hx('#4a3004'), hx('#d0900c'), smooth(0.1, 0.95, 0.55 * toward + 0.6 * edge));
    c = add3(c, hx('#ffc040'), 0.7 * smooth(0.55, 1, toward) * (0.4 + edge));
    const mz = OIL_Z - p[2];
    if (s < S_NECK0 && mz < 0.035) c = add3(c, hx('#fff0a8'), 1.2 * smooth(0.035, 0.0, mz));
    // the oil's own darker swirl, so it reads as a liquid body
    c = mul3(c, 0.85 + 0.3 * fbm(p[0] * 6 + 4, p[2] * 6, 3));
    // the sun focused through the flask: a crisp bright crescent low on its sun side
    if (s < S_NECK0) c = add3(c, hx('#ffe070'), 0.75 * smooth(0.3, 0.36, dot(n, CAUSTIC)) * nv);
  } else {
    // the empty glass above it: smoky green, the dusk's violet in it, a glimpse of the oil's surface lit below
    c = lerp3(hx('#18221c'), hx('#3a4a6a'), smooth(-0.2, 0.9, n[2]));
    c = add3(c, hx('#c08020'), 0.5 * smooth(0.18, 0.0, p[2] - OIL_Z));
  }
  // the glass's thick edge: a pale green band inside the outline, the sun's gold catching it on the far side
  c = lerp3(c, hx('#a8c8a0'), 0.55 * smooth(0.78, 0.94, edge));
  c = add3(c, hx('#ffb048'), 1.2 * smooth(0.82, 0.97, edge) * smooth(-0.2, 0.5, dot(n, SUN)));
  // the dusk's cool on its top
  c = add3(c, hx('#7088e0'), 0.55 * smooth(0.3, 0.9, n[2]) * edge);
  // the hard glint: the room's window, a tall bright pane and a smaller one beside it
  const r = reflect(d, n);
  const g = dot(r, GLINT);
  const ga = dot(r, GLINT_U);
  const gb = dot(r, GLINT_V);
  if (g > 0.8 && Math.abs(gb) < 0.42) {
    // (two panes side by side, cut by a glazing bar)
    const pane = smooth(0.42, 0.36, Math.abs(gb)) * (smooth(0.13, 0.1, Math.abs(ga + 0.06)) * smooth(0.015, 0.03, Math.abs(ga + 0.06)));
    c = add3(c, hx('#ffffff'), 1.6 * pane);
  }
  c = add3(c, hx('#fff4dc'), 0.3 * Math.max(0, g) ** 6);
  return c;
}

function shadeCork(p: V3, n: V3, d: V3): RGB {
  const [s, r] = cruetFrame(p);
  let alb = lerp3(hx('#8a5a30'), hx('#c08850'), fbm(s * 60, r * 60 + 3, 2));
  if (hash(Math.floor(s * 90), Math.floor((p[0] + p[2]) * 90)) > 0.85) alb = mul3(alb, 0.55);
  return litBy(alb, p, n, d, 0.9);
}

function shadeSteel(p: V3, n: V3, d: V3): RGB {
  const r = reflect(d, n);
  // brushed steel: the room dark below, the dusk's violet above, the sun's gold low behind, a hard streak
  let c: RGB = lerp3(hx('#1a1418'), hx('#6a70a0'), smooth(-0.3, 0.6, r[2]));
  c = add3(c, hx('#ffb048'), 1.4 * Math.max(0, dot(r, SUN)) ** 6);
  c = add3(c, hx('#ffffff'), 1.8 * smooth(0.86, 0.9, dot(r, GLINT)));
  c = add3(c, hx('#ffb040'), 0.9 * oilGlow(p, n));
  return c;
}


function shadePizza(id: number, p: V3, n: V3, d: V3): RGB {
  const u = p[0];
  const v = p[1];
  const r = Math.hypot(u, v);
  let alb: RGB;
  let gloss = 0.2;
  if (id === 11) {
    // the crust: baked gold, browner on its top, a few blistered char spots, flour dust on its outer edge
    const b = fbm(u * 9 + 3, v * 9, 3);
    alb = lerp3(hx('#d89038'), hx('#ffd080'), smooth(0.3, 0.75, b));
    alb = lerp3(alb, hx('#b8682a'), 0.4 * smooth(0.3, 0.9, n[2]));
    if (fbm(u * 22, v * 22 + 5, 2) > 0.78) alb = lerp3(alb, hx('#6a3010'), 0.55);
  } else if (id === 9) {
    // pepperoni: deep red, its cupped rim darker and crisped, flecks of fat
    let k = 0;
    for (const [pu, pv, pr] of PEPS) k = Math.max(k, smooth(pr * 0.55, pr, pr - Math.max(0, pr - Math.hypot(u - pu, v - pv))));
    alb = lerp3(hx('#e03c22'), hx('#8a1a10'), k);
    if (hash(Math.floor(u * 80), Math.floor(v * 80)) > 0.9) alb = hx('#e8907a');
    gloss = 0.9;
  } else if (id === 10) {
    // basil: dark glossy green, a pale midrib
    let mid = 1;
    for (const [bu, bv, ba] of BASIL) mid = Math.min(mid, Math.abs(-(u - bu) * Math.sin(ba) + (v - bv) * Math.cos(ba)));
    alb = mid < 0.006 ? hx('#7ab040') : hx('#2e6e1c');
    gloss = 0.7;
  } else {
    // the cheese: melted, pale gold, browned on its blisters' tops, the sauce showing red where it's thin
    const ch = fbm(u * 3.4 + 5, v * 3.4 - 2, 4);
    const sauce = smooth(0.52, 0.56, ch);
    alb = lerp3(hx('#f4cc60'), hx('#b8261a'), sauce * 0.95);
    const blister = fbm(u * 26, v * 26 + 4, 2);
    if (sauce < 0.5 && blister > 0.68) alb = lerp3(alb, hx('#b06a24'), smooth(0.68, 0.76, blister) * 0.8);
    gloss = 0.45;
  }
  let c = litBy(alb, p, n, d);
  // the crust's far side, its top turned to the window: the sun's warm rim along it
  if (id === 11) c = add3(c, hx('#ffb860'), 0.5 * smooth(0.2, 0.95, v / P_R) * smooth(0, 0.6, n[2]));
  // the oil: a glossy gold pool spreading from where it lands, its edge wandering, bubbling where it's hottest
  const lu = u - LAND[0];
  const lv = v - LAND[1];
  const lr = Math.hypot(lu, lv);
  const edge = 0.32 + 0.08 * fbm(Math.atan2(lv, lu) * 2 + 7, 1, 2);
  if (lr < edge + 0.03 && lr > edge && r < P_R - 0.05) c = mul3(c, 0.6 + 0.4 * smooth(edge, edge + 0.03, lr));
  if (lr < edge && r < P_R - 0.05) {
    const k = smooth(edge, edge - 0.03, lr);
    c = lerp3(c, add3(mul3(c, 0.75), hx('#c87810'), 0.5), 0.8 * k);
    // its edge: a bright meniscus where it meets the cheese, a dark ring just outside it
    c = add3(c, hx('#ffe090'), 0.8 * smooth(0.035, 0.0, Math.abs(lr - (edge - 0.03))));
    // a hot sheen round the stream's foot
    c = add3(c, hx('#ffd060'), 0.7 * smooth(0.09, 0.0, lr));
    // (the pool's surface trembles: the sun breaks into glints on it, not one mirror)
    const wob: V3 = norm([0.12 * (fbm(u * 40, v * 40, 2) - 0.5), 0.12 * (fbm(u * 40 + 9, v * 40, 2) - 0.5), 1]);
    const rr = reflect(d, wob);
    c = add3(c, hx('#fff0c0'), 1.4 * k * Math.max(0, dot(rr, SUN)) ** 400);
    // the sizzle: bubbles in the oil, each a dark ring with a lit cap
    const G = 22;
    const bi = Math.floor(u * G);
    const bj = Math.floor(v * G);
    if (hash(bi, bj) > 0.5 && lr < edge - 0.04) {
      const cx = (bi + 0.5 + (hash(bj, bi) - 0.5) * 0.4) / G;
      const cy = (bj + 0.5 + (hash(bi + 7, bj) - 0.5) * 0.4) / G;
      const br = 0.01 + 0.012 * hash(bi + 3, bj + 1);
      const bd = Math.hypot(u - cx, v - cy);
      if (bd < br * 0.75) c = add3(mul3(c, 0.85), hx('#fff0b0'), (v - cy) > 0 ? 0.9 : 0.25);
      else if (bd < br) c = mul3(c, 0.45);
    }
  }
  // the gloss: the sun's glint on the cheese and the pepperoni's fat
  const rr = reflect(d, n);
  c = add3(c, hx('#fff0c8'), gloss * 0.9 * Math.max(0, dot(rr, SUN)) ** 300);
  return c;
}

function shadePeel(p: V3, n: V3, d: V3): RGB {
  // olive wood: its grain along the handle, a darker figure, the rim's bevel
  const ca = Math.cos(HANDLE_A);
  const sa = Math.sin(HANDLE_A);
  const along = p[0] * ca + p[1] * sa;
  const across = -p[0] * sa + p[1] * ca;
  const g = fbm(along * 2.2, across * 26 + 2 * fbm(along * 3, across * 3, 2), 3);
  let alb = lerp3(hx('#7a4a22'), hx('#c08848'), smooth(0.25, 0.75, g));
  if (Math.abs(Math.sin(across * 40 + 3 * fbm(along * 4, across * 4, 2))) > 0.93) alb = mul3(alb, 0.7);
  // the handle's hanging hole
  const hc = PEEL_R + HANDLE_L - 0.18;
  const hd = Math.hypot(along - hc, across);
  if (hd < 0.05) return hx('#0a0504');
  if (hd < 0.065) alb = mul3(alb, 0.6);
  let c = litBy(alb, p, n, d);
  const rr = reflect(d, n);
  c = add3(c, hx('#ffd8a0'), 0.25 * Math.max(0, dot(rr, SUN)) ** 12);
  return c;
}

function shadeOlive(p: V3, n: V3, d: V3, leaf: boolean): RGB {
  const rr = reflect(d, n);
  if (leaf) {
    // olive leaves: dark green on top, silvery below; the twig brown
    const top = n[2] > 0.2;
    const onStem = capsule(p, TWIG_A, TWIG_B) < 0.02;
    const alb = onStem ? hx('#5a3a22') : top ? hx('#3a5a28') : hx('#8a9a80');
    let c = litBy(alb, p, n, d, 0.8);
    c = add3(c, hx('#8aa0e8'), 0.35 * Math.max(0, dot(rr, SKY)) ** 4);
    return c;
  }
  // green olives: glossy, a lighter flush on their tops, the dusk's cool in their gloss, a hard glint
  const alb = lerp3(hx('#56701a'), hx('#b8cc4a'), smooth(-0.3, 0.8, n[2]) * (0.8 + 0.4 * fbm(p[0] * 30, p[1] * 30, 2)));
  let c = add3(litBy(alb, p, n, d, 0.9), alb, 0.18);
  c = add3(c, hx('#8aa0ff'), 0.7 * Math.max(0, dot(rr, SKY)) ** 5);
  c = add3(c, hx('#fff8e0'), 0.55 * Math.max(0, dot(rr, GLINT)) ** 14);
  c = add3(c, hx('#ffc060'), 0.8 * Math.max(0, dot(rr, SUN)) ** 10);
  return c;
}

function shade(id: number, p: V3, n: V3, d: V3): RGB {
  if (id === 1) return shadeGlass(p, n, d);
  if (id === 2) return shadeCork(p, n, d);
  if (id === 3) return shadeSteel(p, n, d);
  if (id === 4 || id >= 9) return shadePizza(id, p, n, d);
  if (id === 5) return shadePeel(p, n, d);
  return shadeOlive(p, n, d, id === 7);
}

function inkW(a: number, b: number): number {
  if (!a || !b) return a === 8 || b === 8 ? 1.3 : 3.2;
  if (a === 8 || b === 8) return 1.3;
  if ((a === 4 && b === 5) || (a === 5 && b === 4) || (a === 11 && b === 5) || (a === 5 && b === 11)) return 2.2;
  if ((a === 4 || a >= 9) && (b === 4 || b >= 9)) return 1.3;
  return 1.8;
}

/** The groups' boxes on the card (each a little generous), so a ray marches only what it may meet. */
const BOX_CRUET = { x0: 60, x1: 275, y0: 20, y1: 160 };
const BOX_PIZZA = { x0: 110, x1: 560, y0: 150, y1: 300 };
const BOX_OLIVES = { x0: 0, x1: 150, y0: 200, y1: 300 };
const inBox = (b: { x0: number; x1: number; y0: number; y1: number }, x: number, y: number): boolean => x >= b.x0 && x <= b.x1 && y >= b.y0 && y <= b.y1;

function paintSolids(ctx: Ctx): void {
  const eye = CAM.eye;
  const sample = (x: number, y: number): Sample | null => {
    const rc = ribbonSample(x, y);
    if (rc) return { id: 8, c: rc };
    want = (inBox(BOX_CRUET, x, y) ? 1 : 0) | (inBox(BOX_PIZZA, x, y) ? 2 : 0) | (inBox(BOX_OLIVES, x, y) ? 4 : 0);
    if (!want) return null;
    const d = CAM.ray(x, y);
    const t = march(sdf, eye, d, 5, 14, 0.0015, 100);
    if (t < 0) return null;
    const p = addV(eye, d, t);
    const id = partAt(p);
    return { id, c: shade(id, p, normalAt(sdf, p, 0.003), d) };
  };
  traceSolid(ctx, { x: 0, y: 14, w: W, h: H - 14 }, 2, sample, inkW, hex(INK), 80);
  want = 7;
}

// ——— the room: the dusk through the window, the wall, the shutters, the counter ———

/** A ridge's height on the card at x (card units): the far hills, the middle ones, the near one with its cypresses. */
const ridge = (x: number, base: number, amp: number, f: number, ph: number): number =>
  base - amp * (0.55 * Math.sin(x * f + ph) + 0.3 * Math.sin(x * f * 2.3 + ph * 1.7) + 0.25 * (fbm(x * f * 3 + ph, ph, 2) - 0.5));
/** Cypresses on the near ridge: [x, height, width]. */
const CYPRESS: [number, number, number][] = [
  [384, 52, 8],
  [398, 40, 6],
  [412, 30, 5],
  [452, 44, 7],
];

/** The view through the window at a point of the card. */
function outside(x: number, y: number): RGB {
  const r0 = ridge(x, 132, 7, 0.018, 1.2);
  const r1 = ridge(x, 145, 9, 0.026, 4.1);
  const r2 = ridge(x, 156, 6, 0.04, 2.2);
  // the sun's own glow on the sky and the haze
  const sd = Math.hypot(x - SUN_X, y - SUN_Y);
  const glow = Math.exp(-sd / 60) + 0.6 * Math.exp(-sd / 160);
  if (y > r2) {
    // the near ridge: dark olive-violet, a warm edge on its crest
    let c = lerp3(hx('#3a2430'), hx('#1e1420'), smooth(r2, r2 + 20, y));
    c = add3(c, hx('#ff9040'), 0.6 * smooth(r2 + 2.5, r2, y) * (0.4 + glow));
    // a farmhouse with a lit window, on the right
    if (x > 330 && x < 352 && y > r2 - 2 && y < r2 + 8) c = hx('#2a1a20');
    if (x > 338 && x < 342 && y > r2 + 1 && y < r2 + 4) c = hx('#ffc060');
    return c;
  }
  for (const [cx0, ch, cw] of CYPRESS) {
    // the cypresses: tall dark flames on the near ridge, a warm rim on the side towards the sun
    const base = ridge(cx0, 156, 6, 0.04, 2.2) + 2;
    const t = (base - y) / ch;
    if (t > 0 && t < 1) {
      const hw = cw * Math.sin(Math.PI * Math.min(1, 0.15 + t * 0.95)) ** 0.7 * (1 - 0.6 * t);
      const dx = x - cx0;
      if (Math.abs(dx) < hw) {
        let c = hx('#1a1218');
        if (dx * Math.sign(SUN_X - cx0) > hw - 1.4) c = add3(c, hx('#ff9a48'), 0.7);
        return c;
      }
    }
  }
  if (y > r1) {
    return lerp3(hx('#8a4a58'), hx('#5a3448'), smooth(r1, r1 + 14, y)).map((v, i) => v + [70, 40, 10][i] * glow) as RGB;
  }
  if (y > r0) {
    return lerp3(hx('#c07068'), hx('#a05a60'), smooth(r0, r0 + 12, y)).map((v, i) => v + [120, 70, 20][i] * glow) as RGB;
  }
  // the sky: deep blue-violet high up, rose lower, gold at the horizon; the sun's disc low on the far ridge
  let c: RGB;
  const t = y / 140;
  if (t < 0.5) c = lerp3(hx('#1c1c48'), hx('#5a3a78'), smooth(0, 0.5, t));
  else c = lerp3(hx('#5a3a78'), hx('#e86a48'), smooth(0.5, 0.88, t));
  c = lerp3(c, hx('#ffb048'), smooth(0.8, 1, t));
  c = add3(c, hx('#ffb050'), 0.9 * glow);
  // thin bars of cloud lit from below, crisp
  for (const [cy0, x0, x1, th] of [[96, 150, 300, 3], [108, 330, 470, 2.5], [84, 380, 455, 2], [118, 70, 200, 2.2]] as [number, number, number, number][]) {
    const k = smooth(x0, x0 + 30, x) * smooth(x1, x1 - 30, x);
    const dy = y - cy0 - 1.5 * Math.sin(x * 0.05);
    if (Math.abs(dy) < th * k) c = dy > 0 ? lerp3(hx('#ffb060'), hx('#ffe0a0'), glow) : hx('#6a3a60');
  }
  if (sd < SUN_R) {
    // the disc: white-gold, its limb orange
    c = lerp3(hx('#fffbe8'), hx('#ffb040'), smooth(SUN_R * 0.5, SUN_R, sd));
  }
  // the evening star
  if (Math.hypot(x - 420, y - 40) < 1.4) c = hx('#ffffff');
  return c;
}

/** The arch's top in wall coordinates: the opening's height at wall x. */
function archTop(wx: number): number {
  const m = (WIN_X0 + WIN_X1) / 2;
  const hw = (WIN_X1 - WIN_X0) / 2;
  const t = (wx - m) / hw;
  return ARCH_SPRING + ARCH_RISE * Math.sqrt(Math.max(0, 1 - t * t));
}

/** The counter's light at a point on it: the sun through the window (not where the peel and pizza shadow it), and the
 *  oil's glow. */
function counterLight(p: V3): number {
  // the sun's ray back from here: through the window? (the opening's bottom is the sill: the counter's height)
  const t = (WALL_Y - p[1]) / SUN[1];
  const wx = p[0] + SUN[0] * t;
  const wz = p[2] + SUN[2] * t - COUNTER;
  let lit = wx > WIN_X0 + 0.15 && wx < WIN_X1 - 0.1 && wz > 0.06 ? 1 : 0;
  // the peel and the pizza in the way (their shadow thrown towards us)
  const ts = (0.08 - p[2]) / SUN[2];
  const sx = p[0] + SUN[0] * ts;
  const sy = p[1] + SUN[1] * ts;
  if (Math.hypot(sx, sy) < PEEL_R + 0.02) lit = 0;
  const hl = -(sx * Math.sin(HANDLE_A)) + sy * Math.cos(HANDLE_A);
  const ha = sx * Math.cos(HANDLE_A) + sy * Math.sin(HANDLE_A);
  if (Math.abs(hl) < 0.09 && ha > 0 && ha < PEEL_R + HANDLE_L) lit = 0;
  return lit;
}

function roomPx(x: number, y: number, o: Float32Array): void {
  const d = CAM.ray(x, y);
  const e = CAM.eye;
  const tc = d[2] < 0 ? (COUNTER - e[2]) / d[2] : -1;
  const pc: V3 = tc > 0 ? addV(e, d, tc) : [0, 0, 0];
  if (tc > 0 && pc[1] < WALL_Y) {
    // the counter: dark walnut boards running across, the sun's light through the window lying on them in a long
    // patch (the peel's shadow thrown towards us), the oil's glow pooled round the peel
    const bw = pc[1] / 0.42;
    const bi = Math.floor(bw);
    let c: RGB = lerp3(hx('#2a160c'), hx('#4a2a16'), 0.5 * hash(bi, 7) + 0.5 * fbm(pc[0] * 1.5 + bi * 3, bw * 8, 3));
    const grain = Math.abs(Math.sin(pc[0] * 9 + 6 * fbm(pc[0] * 1.2, bw * 3 + bi, 2)));
    c = mul3(c, 1 - 0.28 * smooth(0.86, 0.96, grain));
    if (bw - bi < 0.04) c = mul3(c, 0.35);
    const lit = counterLight(pc);
    const r = Math.hypot(pc[0], pc[1]);
    let k = 0.25;
    k += 1.1 * lit * smooth(-2.2, 0.8, pc[1]);
    const pool = 1.6 / (1 + ((r - 0.8) / 0.45) ** 2);
    let out = mul3(c, k);
    out = add3(out, [c[0] * 1.4, c[1] * 1.0, c[2] * 0.4], pool * smooth(0.95, 1.2, r));
    // the sun's sheen along the boards' varnish, towards the window
    const rv: V3 = [d[0], d[1], -d[2]];
    out = add3(out, hx('#ffa848'), 0.55 * lit * Math.max(0, dot(rv, SUN)) ** 18);
    // the dusk's cool in the shade
    out = add3(out, hx('#28284a'), 0.35 * (1 - lit));
    put(o, out);
    return;
  }
  // the wall: its point, and whether it's in the window's opening
  const tw = (WALL_Y - e[1]) / d[1];
  const pw = addV(e, d, tw);
  const wx = pw[0];
  const wz = pw[2] - COUNTER;
  const inOpen = wx > WIN_X0 && wx < WIN_X1 && wz > 0 && wz < archTop(wx);
  if (inOpen) {
    // the stone reveal: the jambs' inner faces, lit warm by the sun grazing them; the sill's top lit gold
    const rv = 0.16;
    if (wx < WIN_X0 + rv || wx > WIN_X1 - rv) {
      const left = wx < WIN_X0 + rv;
      const k = left ? (wx - WIN_X0) / rv : (WIN_X1 - wx) / rv;
      let c = lerp3(hx('#5a3a2a'), hx('#c07a48'), k * 0.7 + 0.3 * fbm(wx * 20, wz * 20, 2));
      c = mul3(c, 0.55 + 0.6 * smooth(0.3, 1, k));
      put(o, c);
      return;
    }
    if (wz < 0.07) {
      const c = lerp3(hx('#ffc070'), hx('#8a5a3a'), smooth(0.03, 0.07, wz));
      put(o, mul3(c, 0.9 + 0.2 * fbm(wx * 14, 3, 2)));
      return;
    }
    // the arch's stones: their soffit, lit warm from below
    if (wz > archTop(wx) - 0.07) {
      put(o, lerp3(hx('#c07a48'), hx('#4a2a20'), smooth(archTop(wx) - 0.07, archTop(wx), wz)));
      return;
    }
    put(o, outside(x, y));
    return;
  }
  // the shutters: thrown back flat against the wall either side, dark green louvres catching the sun on their lips
  const inL = wx > WIN_X0 - 0.72 && wx < WIN_X0 - 0.06 && wz > 0.02 && wz < 1.6;
  const inR = wx > WIN_X1 + 0.06 && wx < WIN_X1 + 0.72 && wz > 0.02 && wz < 1.6;
  if (inL || inR) {
    const x0 = inL ? WIN_X0 - 0.72 : WIN_X1 + 0.06;
    const fx = (wx - x0) / 0.66;
    const stile = fx < 0.09 || fx > 0.91;
    const sl = wz / 0.075;
    const fs = sl - Math.floor(sl);
    let c: RGB = stile ? hx('#2a4a30') : lerp3(hx('#1a3020'), hx('#3a6a40'), smooth(0.1, 0.8, fs));
    if (!stile && fs > 0.82) c = hx('#0e180e');
    // paint worn off along the edges
    if (fbm(wx * 30, wz * 30, 2) > 0.72) c = lerp3(c, hx('#8a7050'), 0.5);
    // the sun from the window grazing the shutter nearest it; the dusk's cool on the far one
    const near = inL ? smooth(WIN_X0 - 0.75, WIN_X0, wx) : smooth(WIN_X1 + 0.75, WIN_X1, wx);
    c = mul3(c, 0.5 + 0.7 * near);
    if (!stile && fs > 0.7 && fs < 0.82) c = add3(c, hx('#ff9a50'), 0.45 * near);
    c = add3(c, hx('#3a4a8a'), 0.18);
    put(o, c);
    return;
  }
  // the plaster: warm, mottled, darker away from the window, cracked here and there
  let c: RGB = lerp3(hx('#4a2a1a'), hx('#7a4a2a'), fbm(wx * 3, wz * 3, 4));
  c = mul3(c, 0.8 + 0.25 * fbm(wx * 14 + 3, wz * 14, 2));
  const near = Math.min(Math.abs(wx - WIN_X0), Math.abs(wx - WIN_X1));
  c = mul3(c, 0.4 + 0.5 * Math.exp(-near / 0.6));
  put(o, c);
}

/** The peel's contact on the counter, and the olives'. */
function contacts(ctx: Ctx): void {
  const [cx0, cy0] = CAM.proj([0, 0, COUNTER]);
  const [rx] = CAM.proj([PEEL_R, 0, COUNTER]);
  L.contact(ctx, cx0, cy0 + 8, (rx - cx0) * 1.04, 50, 1);
  for (const [x, y, rr] of OLIVES) {
    const [ox, oy] = CAM.proj([x, y, COUNTER]);
    L.contact(ctx, ox, oy, rr * 190, 5, 0.9);
  }
}

// ——— on top: the ribbon's glow, the spits, the smoke ———

function ribbonGlow(ctx: Ctx): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const [w, col, a] of [
    [26, '#ff8a20', 0.07],
    [14, '#ffa830', 0.12],
    [7, '#ffd070', 0.16],
  ] as [number, string, number][]) {
    ctx.strokeStyle = rgba(col, a);
    ctx.lineWidth = w;
    ctx.beginPath();
    RIB_PTS.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.stroke();
  }
  ctx.restore();
  // where it crosses the sun: the light blazing round it
  L.bloom(ctx, 0.5, 46);
  // where it lands: a hot glow on the pizza
  const [lx, ly] = CAM.proj(LAND);
  const g = ctx.createRadialGradient(lx, ly, 0, lx, ly, 46);
  g.addColorStop(0, rgba('#ffe090', 0.35));
  g.addColorStop(0.35, rgba('#ffa030', 0.12));
  g.addColorStop(1, rgba('#ff8020', 0));
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = g;
  ctx.translate(lx, ly);
  ctx.scale(1, 0.5);
  ctx.translate(-lx, -ly);
  ctx.beginPath();
  ctx.arc(lx, ly, 46, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** The spits: crisp droplets of oil thrown up and out from where it lands, each inked, lit gold, a glint. */
const SPITS: [number, number, number, number][] = [
  // [dx, dy from the landing, size, angle of flight]
  [-31.2, -24, 5.1, -2.4],
  [-52.8, -10.8, 3.9, -2.8],
  [28.8, -28.8, 4.8, -0.7],
  [50.4, -14.4, 3.6, -0.4],
  [-14.4, -43.2, 3.6, -1.9],
  [16.8, -48, 3, -1.2],
  [-69.6, -2.4, 2.7, -3],
  [68.4, -3.6, 3, -0.2],
  [38.4, -48, 2.4, -0.9],
];

function spits(ctx: Ctx): void {
  const [lx, ly] = CAM.proj(LAND);
  ctx.save();
  for (const [dx, dy, s, a] of SPITS) {
    const x = lx + dx;
    const y = ly + dy;
    // a short hot streak behind it (its flight)
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = rgba('#ffb040', 0.5);
    ctx.lineWidth = s * 0.8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x - Math.cos(a) * s * 3.2, y - Math.sin(a) * s * 3.2);
    ctx.lineTo(x, y);
    ctx.stroke();
    ctx.globalCompositeOperation = 'source-over';
    // the drop: a teardrop pointing back along its flight, inked
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a);
    ctx.beginPath();
    ctx.moveTo(s * 1.1, 0);
    ctx.quadraticCurveTo(s * 0.9, s * 0.95, 0, s * 0.9);
    ctx.quadraticCurveTo(-s * 1.6, s * 0.3, -s * 2.2, 0);
    ctx.quadraticCurveTo(-s * 1.6, -s * 0.3, 0, -s * 0.9);
    ctx.quadraticCurveTo(s * 0.9, -s * 0.95, s * 1.1, 0);
    ctx.closePath();
    ctx.lineWidth = 1.1;
    ctx.strokeStyle = INK;
    ctx.stroke();
    const g = ctx.createRadialGradient(s * 0.2, -s * 0.2, 0, 0, 0, s * 1.2);
    g.addColorStop(0, '#fff6d0');
    g.addColorStop(0.45, '#ffc040');
    g.addColorStop(1, '#c06a10');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

/** The smoke: two shaped wisps curling up off the pizza where the oil sizzles, a crisp tapering ribbon (never puffs),
 *  lit warm from below, the dusk's cool on its far edge, thinning to nothing. */
function smoke(ctx: Ctx): void {
  const [lx, ly] = CAM.proj(LAND);
  const WISPS: [number, number, number, number, number][] = [
    // [dx, height, width, phase, lean]
    [26, 96, 14, 0.4, 62],
    [-22, 70, 10, 2.6, -48],
  ];
  ctx.save();
  for (const [ox, h, w, ph, lean] of WISPS) {
    const N = 30;
    const left: Pt[] = [];
    const right: Pt[] = [];
    for (let i = 0; i <= N; i++) {
      const t = i / N;
      const x = lx + ox + Math.sin(t * 5 + ph) * 14 * t + lean * t * t;
      const y = ly - 8 - t * h;
      const hw = (w / 2) * Math.sin(Math.PI * Math.min(1, 0.1 + t * 0.95)) * (1 - 0.4 * t);
      left.push([x - hw, y]);
      right.push([x + hw, y]);
    }
    const g = ctx.createLinearGradient(0, ly - 8, 0, ly - 8 - h);
    g.addColorStop(0, 'rgba(255, 200, 140, 0)');
    g.addColorStop(0.15, 'rgba(190, 160, 190, 0.7)');
    g.addColorStop(0.6, 'rgba(140, 130, 190, 0.5)');
    g.addColorStop(1, 'rgba(150, 160, 220, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    left.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    for (let i = right.length - 1; i >= 0; i--) ctx.lineTo(right[i][0], right[i][1]);
    ctx.closePath();
    ctx.fill();
    // its edges: the cool on the left, the warm on the right
    for (const [edge, col, dx] of [[left, '90, 80, 150', 0.7], [right, '255, 200, 140', -0.7]] as [Pt[], string, number][]) {
      const ge = ctx.createLinearGradient(0, ly - 8, 0, ly - 8 - h);
      ge.addColorStop(0, `rgba(${col}, 0)`);
      ge.addColorStop(0.25, `rgba(${col}, 0.8)`);
      ge.addColorStop(1, `rgba(${col}, 0)`);
      ctx.strokeStyle = ge;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      edge.forEach(([x, y], i) => (i ? ctx.lineTo(x + dx, y) : ctx.moveTo(x + dx, y)));
      ctx.stroke();
    }
  }
  ctx.restore();
}

const L = keyLight({ x: SUN_X, y: SUN_Y + 6, col: '#ffa83a', reach: 300, dark: '#0e0606', fill: '#2a2a50', hot: '#fff0c0', rimCol: '#ffc070' });

function room(ctx: Ctx): void {
  pixels(ctx, { x: 0, y: 0, w: W, h: H }, roomPx);
  L.surround(ctx, 0.75);
  contacts(ctx);
}

export const OIL_CARD: CardSceneSpec = {
  id: 'oil',
  frame: 'window',
  motion: 'still',
  focus: { x: 280, y: 160, r: 110 },
  budget: 1.5 * 1048576,
  layers: [
    { id: 'room', draw: (ctx) => room(ctx) },
    {
      id: 'solids',
      draw: (ctx) => {
        paintSolids(ctx);
        smoke(ctx);
        ribbonGlow(ctx);
        spits(ctx);
      },
    },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.12, cool: 0.3, sat: 0.1 }),
  shade: L.shade({ w: W, h: H }, 0.45, 0.4),
};

registerCardScene(OIL_CARD);
