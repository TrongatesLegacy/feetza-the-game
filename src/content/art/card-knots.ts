// Garlic Knots' card (Common: a still; Common batch 13, the gate's GK2, the ring). The card gives the pizza a garlic
// aura that hurts every foot near it, so the picture is a pizza in a fortress of garlic: on a small slate in the dark,
// a pizza ringed by a palisade of tall garlic knots standing like a stockade (a gateway at the front between two taller
// knots), a green haze rising off them; a fly that came too close tumbles out of the air, out cold. No foot.
//
// Lit with the kit's lighting pass (keyLight): the one light is the knots' own glow. Their butter glaze shines gold from
// within (brightest at their edges, where the light comes through the dough thinnest), a hard glint on each, and falls
// as a gold pool on the slate round the ring and on the pizza inside it; the haze above glows green and rims the knots'
// tops. Everything else is near-black: a deep green-black surround, the slate's far corners falling into it.
//
// Far to near: the dark; the slate (rough-split stone, its layers and chipped edge, the pool on it); traced pixel by pixel
// with march.ts as solids, every edge inked: the knots (each two strands of dough twisted up to a stake's point, tied
// round with a collar of dough below half way, leaning a little, flecked with parsley and minced garlic), the pizza in
// the ring (crust, cheese, cupped pepperoni, roasted garlic cloves), a garlic bulb at the slate's front left and loose
// cloves at its right; then the haze (cartoon stink lines: crisp wavy bands curling over, never airbrush) and the fly
// (traced as a solid too: upside down, legs in the air, its wings askew, X-ed eyes, a green glow of the reek behind it,
// its flight in from the upper left drawn dashed, ending in the corkscrew of its fall). All still (a Common has no
// motion: the shop's pop on buy is shared code).
//
// Scale: the palisade's ring about two fifths of the window's width (the slate about three fifths), its back knots near
// the top of the clear band.

import { type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { type Sample, type V3, addV, camera, dot, march, norm, normalAt, reflect, sub, traceSolid } from '../../art/scene/march';
import { type Pt, type RGB, add3, fbm, hash, hex, lerp3, mul3, pixels, put, smooth } from '../../art/scene/pixels';
import { type Ctx, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

/** The colours the shading asks for, parsed once (`hex` parses its string on every call, and these run per sample). */
const HEX: Record<string, RGB> = {};
const hx = (h: string): RGB => (HEX[h] ??= hex(h));

const W = 560;
const H = 300;
const INK = '#0a0c06';

// ——— the camera (world units: z up, y away from us; the slate's top at z = 0, the ring's middle at the origin) ———

const CAM = camera({ cx: 280, cy: 210, k: 930, pitch: (38 * Math.PI) / 180, dist: 9 });

/** The light for the forms' volume: the haze's glow from above, a little in front. */
const KEY = norm([-0.55, -0.45, 0.7]);
/** The knots' glow at the ring's middle (world), for the pool and the pizza. */
const GLOW: V3 = [0, 0, 0.35];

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

// ——— the palisade ———

/** The ring's radius; the strands' offset from a knot's axis, their radius, their twist (radians a unit up). */
const RING = 1.15;
const RC = 0.075;
const RS = 0.1;
const TW = 9.5;

interface Knot {
  x: number;
  y: number;
  h: number;
  seed: number;
  /** Outwards from the ring's middle (the collar leans this way). */
  ox: number;
  oy: number;
  /** Its lean (how far its axis moves in x and y a unit up): a stockade's stakes never stand quite true. */
  tx: number;
  ty: number;
}
/** The knots round the ring, a gap at the front (towards us) for the gateway, the two either side of it taller. */
const KNOTS: Knot[] = (() => {
  const out: Knot[] = [];
  const N = 16;
  for (let i = 0; i < N; i++) {
    const a = -Math.PI / 2 + ((i + 0.5) / N) * Math.PI * 2;
    if (i === 0 || i === N - 1) continue;
    const gate = i === 1 || i === N - 2;
    const ox = Math.cos(a);
    const oy = Math.sin(a);
    out.push({ x: RING * ox, y: RING * oy, h: gate ? 1.02 : 0.7 + 0.2 * hash(i, 5), seed: i * 1.7, ox, oy, tx: 0.16 * (hash(i, 6) - 0.5), ty: 0.12 * (hash(i, 7) - 0.5) });
  }
  return out;
})();

/** Where a knot's collar sits (a share of its height) and how far its ring leans. */
const COLLAR = 0.4;
const LEAN_C = Math.cos(0.8);
const LEAN_S = Math.sin(0.8);
/** A knot's distance at p (an approximate field, scaled down to stay under the truth): two strands of dough twisted
 *  round each other up to a stake's point, tied round with a knot (a fat collar of dough, leaning) below half
 *  way. */
function knotSdf(k: Knot, p: V3): number {
  const z = p[2];
  const q0 = p[0] - k.x - k.tx * z;
  const q1 = p[1] - k.y - k.ty * z;
  // the two strands, twisted round each other, drawn in to a point at the top
  const taper = 1 - smooth(k.h - 0.24, k.h + 0.01, z);
  // (the second strand is the first turned half way round)
  const ph = z * TW + k.seed;
  const sx = RC * taper * Math.cos(ph);
  const sy = RC * taper * Math.sin(ph);
  const rs = RS * (1.08 - 0.12 * smooth(0, 0.2, z)) * (0.3 + 0.7 * taper);
  let d = Math.min(Math.hypot(q0 - sx, q1 - sy), Math.hypot(q0 + sx, q1 + sy)) - rs;
  d = Math.max(d, z - k.h);
  // the knot: a fat collar of dough tied round it, its ring leaning out towards us
  const zc = z - k.h * COLLAR;
  const out = q0 * k.ox + q1 * k.oy;
  const a = zc * LEAN_C - out * LEAN_S;
  const w = out * LEAN_C + zc * LEAN_S;
  const v = -q0 * k.oy + q1 * k.ox;
  const collar = Math.hypot(Math.hypot(w, v) - 0.155, a) - 0.07;
  d = smin(d, collar, 0.04);
  // standing on the slate: a flat foot
  d = Math.max(d, -z);
  return d * 0.72;
}

// ——— the pizza, the slate, the garlic ———

const P_R = 0.74;
/** Pepperoni and roasted garlic cloves on the pizza: [u, v, radius] and [u, v, angle]. */
const PEPS: [number, number, number][] = [
  [-0.36, 0.28, 0.14],
  [0.2, 0.42, 0.13],
  [0.44, -0.08, 0.14],
  [-0.1, -0.38, 0.13],
  [0.06, 0.04, 0.12],
  [-0.48, -0.16, 0.12],
];
const CLOVES: [number, number, number][] = [
  [-0.12, 0.5, 0.4],
  [0.42, 0.3, 2.1],
  [0.3, -0.42, 1.2],
  [-0.44, 0.06, 2.6],
  [-0.3, -0.46, 0.1],
];
const CLOVES_CS = CLOVES.map(([u, v, a]) => [u, v, Math.cos(a), Math.sin(a)] as const);

/** The slate: a rough-split rectangle (half-width, half-depth), its thickness. */
const SL_X = 1.65;
const SL_Y = 1.42;
const SL_T = 0.14;

/** The garlic bulb at the slate's front left, and the loose cloves at its front right: [x, y, size, turn]. */
const BULB: V3 = [-1.18, -0.9, 0];
const LOOSE: [number, number, number, number][] = [
  [1.3, -0.84, 0.17, 0.6],
  [1.5, -0.5, 0.14, 2.2],
  [1.02, -1.08, 0.13, -0.5],
];

/** What each part's distance is (a slot each), for the part id at a hit. */
const D = new Float64Array(12);
const NPART = 12;

function pizzaParts(p: V3): void {
  const r = Math.hypot(p[0], p[1]);
  D[3] = Math.hypot(r - P_R + 0.08, (p[2] - 0.06) * 1.15) - 0.085;
  const top = p[2] - 0.035;
  // (measured only near them: above, their height's bound stands in, low enough that a ray stopping on it is past the
  // branch and measured again)
  if (top > 0.07 || r > P_R) {
    D[2] = Math.max(r - P_R + 0.07, top - 0.022, -p[2]);
    D[4] = Math.max(p[2] - 0.095, r - 0.65);
    D[5] = D[4];
  } else {
    const bub = 0.02 * fbm(p[0] * 11 + 3, p[1] * 11, 2);
    D[2] = Math.max(r - P_R + 0.07, top - bub, -p[2]);
    let pep = 9;
    for (const [pu, pv, pr] of PEPS) {
      const q = Math.hypot(p[0] - pu, p[1] - pv);
      const zc = 0.046 + 0.014 * (q / pr) ** 2;
      pep = Math.min(pep, Math.max(q - pr, Math.abs(p[2] - zc) - 0.008));
    }
    D[4] = pep;
    let cl = 9;
    for (const [cu, cv, cc, cs] of CLOVES_CS) {
      const a = (p[0] - cu) * cc + (p[1] - cv) * cs;
      const b = -(p[0] - cu) * cs + (p[1] - cv) * cc;
      cl = Math.min(cl, (Math.hypot(a / 0.075, b / 0.045, (p[2] - 0.05) / 0.04) - 1) * 0.04);
    }
    D[5] = cl;
  }
}

function slateEdge(x: number, y: number): number {
  // a rounded rectangle, its edge chipped
  const qx = Math.abs(x) - SL_X + 0.7;
  const qy = Math.abs(y) - SL_Y + 0.7;
  const box = Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - 0.7;
  if (box < -0.2) return box;
  const chip = 0.05 * fbm(Math.atan2(y, x) * 6 + 2, 1, 3) + 0.03 * smooth(0.7, 0.8, fbm(x * 3, y * 3, 2));
  return box + chip;
}
function slatePart(p: V3): void {
  D[1] = Math.max(slateEdge(p[0], p[1]) * 0.9, Math.abs(p[2] + SL_T / 2) - SL_T / 2);
}

function garlicParts(p: V3): void {
  // the bulb: a squat teardrop drawn up to a neck, its cloves bulging in ridges round it
  const q = sub(p, BULB);
  const ang = Math.atan2(q[1], q[0]);
  const rr = Math.hypot(q[0], q[1]);
  const z = q[2] - 0.2;
  const ridge = 1 + 0.07 * Math.abs(Math.sin(ang * 4.5));
  let bulb = (Math.hypot(rr / (0.27 * ridge), z / 0.21) - 1) * 0.2;
  // the neck: pulled up to a point
  const neck = Math.hypot(rr, Math.max(0, z - 0.12)) - 0.05 * smooth(0.45, 0.12, z);
  bulb = smin(bulb, Math.max(neck, z - 0.45, -z), 0.06);
  bulb = Math.max(bulb, -q[2]);
  D[6] = bulb;
  // the loose cloves: crescents lying on their sides
  let lc = 9;
  for (const [x, y, s, a] of LOOSE) {
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const u = (p[0] - x) * ca + (p[1] - y) * sa;
    const v = -(p[0] - x) * sa + (p[1] - y) * ca + 0.25 * s * (u / s) ** 2;
    lc = Math.min(lc, (Math.hypot(u / (s * 1.1), v / (s * 0.6), (p[2] - s * 0.5) / (s * 0.55)) - 1) * s * 0.55);
  }
  D[7] = lc;
}

// ——— the fly (its own little world: tumbling, upside down) ———

/** The fly's middle (world) and its frame: its nose, its right and its back (upside down: its back points down). */
const FLY_C: V3 = (() => {
  const d = CAM.ray(408, 60);
  return addV(CAM.eye, d, 8.3);
})();
const FLY_F: V3 = norm([-0.55, -0.35, -0.45]);
const FLY_U0: V3 = norm([0.3, -0.5, -1]);
const FLY_U: V3 = norm(addV(FLY_U0, FLY_F, -dot(FLY_U0, FLY_F)));
const FLY_R: V3 = [FLY_F[1] * FLY_U[2] - FLY_F[2] * FLY_U[1], FLY_F[2] * FLY_U[0] - FLY_F[0] * FLY_U[2], FLY_F[0] * FLY_U[1] - FLY_F[1] * FLY_U[0]];
/** The fly's size (world units a fly unit). */
const FS = 0.5;

/** A fly-space point (f forward, r right, u up its back). */
const flyPt = (f: number, r: number, u: number): V3 => [
  FLY_C[0] + FS * (FLY_F[0] * f + FLY_R[0] * r + FLY_U[0] * u),
  FLY_C[1] + FS * (FLY_F[1] * f + FLY_R[1] * r + FLY_U[1] * u),
  FLY_C[2] + FS * (FLY_F[2] * f + FLY_R[2] * r + FLY_U[2] * u),
];
const EYES: V3[] = [flyPt(0.78, 0.17, 0.08), flyPt(0.78, -0.17, 0.08)];
/** The legs, sticking up off its belly (u negative is its belly: up in the world), each a bent pair of segments. */
const LEGS: [V3, V3, V3][] = [-1, 1].flatMap((sd) =>
  [0.28, 0.05, -0.18].map((f, i) => [flyPt(f, 0.1 * sd, -0.12), flyPt(f + 0.12 - 0.12 * i, 0.38 * sd, -0.42), flyPt(f + 0.2 - 0.25 * i, 0.46 * sd, -0.78)] as [V3, V3, V3]),
);
/** The wings: each a flat blade from its root out, askew. */
const WINGS: [V3, V3, V3][] = (
  [
    [flyPt(0.12, 0.12, 0.14), flyPt(-0.65, 0.62, 0.32)],
    [flyPt(0.12, -0.12, 0.14), flyPt(-0.8, -0.38, 0.4)],
  ] as [V3, V3][]
).map(([a, b]) => {
  // each blade's normal: across the plane holding its axis and the fly's right
  const ab = sub(b, a);
  return [a, b, norm([ab[1] * FLY_R[2] - ab[2] * FLY_R[1], ab[2] * FLY_R[0] - ab[0] * FLY_R[2], ab[0] * FLY_R[1] - ab[1] * FLY_R[0]])];
});

function flyParts(p: V3): void {
  // into the fly's frame
  const q = sub(p, FLY_C);
  const f = dot(q, FLY_F) / FS;
  const r = dot(q, FLY_R) / FS;
  const u = dot(q, FLY_U) / FS;
  const thorax = Math.hypot(f - 0.25, r, u) - 0.25;
  const abdomen = (Math.hypot((f + 0.32) / 1.45, r / 1.05, u / 0.95) - 0.3) * 0.95;
  const head = Math.hypot(f - 0.62, r, u - 0.02) - 0.19;
  D[8] = Math.min(smin(thorax, abdomen, 0.08), head) * FS;
  let eye = 9;
  for (const e of EYES) eye = Math.min(eye, Math.hypot(p[0] - e[0], p[1] - e[1], p[2] - e[2]) - 0.15 * FS);
  D[9] = eye;
  let leg = 9;
  for (const [a, b, c] of LEGS) leg = Math.min(leg, capsule(p, a, b) - 0.035 * FS, capsule(p, b, c) - 0.025 * FS);
  D[10] = leg;
  let wing = 9;
  for (const [a, b, n] of WINGS) {
    const ab = sub(b, a);
    const L2 = dot(ab, ab);
    const ap = sub(p, a);
    const t = Math.max(0, Math.min(1, dot(ap, ab) / L2));
    const c = addV(a, ab, t);
    // a flat blade: wide in the plane holding its axis and the fly's right, thin across it
    const w = 0.22 * FS * Math.sin(Math.PI * Math.min(1, 0.15 + t * 0.9));
    const e = sub(p, c);
    const thin = Math.abs(dot(e, n));
    const wide = Math.hypot(e[0] - n[0] * dot(e, n), e[1] - n[1] * dot(e, n), e[2] - n[2] * dot(e, n));
    wing = Math.min(wing, Math.max(wide - w, thin - 0.008 * FS));
  }
  D[11] = wing;
}

// ——— the whole field, with bounds ———

/** Which groups a ray through this point of the card may meet, and which knots (their indices; `nk` of them). */
let want = 31;
const near: number[] = KNOTS.map((_, i) => i);
let nk = KNOTS.length;
/** Each knot's box on the card (its bounding cylinder projected, a little generous). */
const KNOT_BOX = KNOTS.map((k) => {
  let x0 = 1e9;
  let x1 = -1e9;
  let y0 = 1e9;
  let y1 = -1e9;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    for (const z of [-0.05, k.h + 0.2]) {
      const [x, y] = CAM.proj([k.x + k.tx * z + 0.3 * Math.cos(a), k.y + k.ty * z + 0.3 * Math.sin(a), z]);
      x0 = Math.min(x0, x);
      x1 = Math.max(x1, x);
      y0 = Math.min(y0, y);
      y1 = Math.max(y1, y);
    }
  }
  return { x0: x0 - 3, x1: x1 + 3, y0: y0 - 3, y1: y1 + 3 };
});
/** A box on the card round a world box (its corners projected, a little generous). */
function cardBox(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): { x0: number; x1: number; y0: number; y1: number } {
  const b = { x0: 1e9, x1: -1e9, y0: 1e9, y1: -1e9 };
  for (const x of [x0, x1]) for (const y of [y0, y1]) for (const z of [z0, z1]) {
    const [px, py] = CAM.proj([x, y, z]);
    b.x0 = Math.min(b.x0, px - 3);
    b.x1 = Math.max(b.x1, px + 3);
    b.y0 = Math.min(b.y0, py - 3);
    b.y1 = Math.max(b.y1, py + 3);
  }
  return b;
}
const PIZZA_BOX = cardBox(-P_R - 0.1, P_R + 0.1, -P_R - 0.1, P_R + 0.1, -0.01, 0.2);
const GARLIC_BOXES = [cardBox(BULB[0] - 0.45, BULB[0] + 0.45, BULB[1] - 0.45, BULB[1] + 0.45, -0.01, 0.7), cardBox(0.75, 1.8, -1.35, -0.25, -0.01, 0.3)];
function sdf(p: V3): number {
  let m = 9;
  if (want & 1) {
    // the knots this ray may meet: each bounded by a cylinder round its axis
    for (let i = 0; i < nk; i++) {
      const k = KNOTS[near[i]];
      const b = Math.max(Math.hypot(p[0] - k.x - k.tx * p[2], p[1] - k.y - k.ty * p[2]) - 0.26, p[2] - k.h - 0.2, -p[2] - 0.05);
      m = Math.min(m, b > 0.06 ? b : knotSdf(k, p));
    }
  }
  if (want & 2) {
    const b = Math.max(Math.hypot(p[0], p[1]) - P_R - 0.05, p[2] - 0.2);
    if (b > 0.06) m = Math.min(m, b);
    else {
      pizzaParts(p);
      m = Math.min(m, D[2], D[3], D[4], D[5]);
    }
  }
  if (want & 4) {
    const b = Math.max(Math.abs(p[0]) - SL_X - 0.1, Math.abs(p[1]) - SL_Y - 0.1, Math.abs(p[2] + SL_T / 2) - SL_T / 2 - 0.02);
    if (b > 0.06) m = Math.min(m, b);
    else {
      slatePart(p);
      m = Math.min(m, D[1]);
    }
  }
  if (want & 8) {
    const b = Math.min(Math.hypot(p[0] - BULB[0], p[1] - BULB[1], p[2] - 0.22) - 0.42, Math.max(Math.hypot(p[0] - 1.28, p[1] + 0.8) - 0.56, p[2] - 0.25));
    if (b > 0.06) m = Math.min(m, b);
    else {
      garlicParts(p);
      m = Math.min(m, D[6], D[7]);
    }
  }
  if (want & 16) {
    const b = Math.hypot(p[0] - FLY_C[0], p[1] - FLY_C[1], p[2] - FLY_C[2]) - FS * 1.25;
    if (b > 0.04) m = Math.min(m, b);
    else {
      flyParts(p);
      m = Math.min(m, D[8], D[9], D[10], D[11]);
    }
  }
  return m;
}

/** The part at a hit: 1 slate, 2 cheese, 3 crust, 4 pepperoni, 5 roast cloves, 6 bulb, 7 loose cloves, 8 the fly's body,
 *  9 its eyes, 10 its legs, 11 its wings, and 20 + i the i-th knot. */
function partAt(p: V3): number {
  let m = 9;
  let id = 0;
  if (want & 1) {
    for (let j = 0; j < nk; j++) {
      const k = KNOTS[near[j]];
      if (Math.hypot(p[0] - k.x - k.tx * p[2], p[1] - k.y - k.ty * p[2]) > 0.3) continue;
      const d = knotSdf(k, p);
      if (d < m) {
        m = d;
        id = 20 + near[j];
      }
    }
  }
  for (let i = 1; i < NPART; i++) D[i] = 9;
  if (want & 2) pizzaParts(p);
  if (want & 4) slatePart(p);
  if (want & 8) garlicParts(p);
  if (want & 16) flyParts(p);
  for (let i = 1; i < NPART; i++) {
    if (D[i] < m) {
      m = D[i];
      id = i;
    }
  }
  return id;
}

// ——— shading ———

/** The knots' glow on a point: from the ring all round (the nearest knot's glow, falling off). */
function knotGlow(p: V3, n: V3): number {
  let g = 0;
  for (const k of KNOTS) {
    const dx = k.x - p[0];
    const dy = k.y - p[1];
    const dz = Math.min(k.h, Math.max(0, p[2])) * 0.5 + 0.2 - p[2];
    const dl = Math.hypot(dx, dy, dz);
    const lam = Math.max(0, (n[0] * dx + n[1] * dy + n[2] * dz) / dl);
    g += lam / (1 + (dl / 0.35) ** 2);
  }
  return Math.min(1.6, g);
}

function shadeKnot(k: Knot, p: V3, n: V3, d: V3): RGB {
  const nv = Math.max(0, -dot(n, d));
  const z = p[2];
  // the dough: baked gold, deeper on the strands' crests, pale in the creases between them
  const q0 = p[0] - k.x - k.tx * z;
  const q1 = p[1] - k.y - k.ty * z;
  const taper = 1 - smooth(k.h - 0.24, k.h + 0.01, z);
  const ph = z * TW + k.seed;
  const sx = RC * taper * Math.cos(ph);
  const sy = RC * taper * Math.sin(ph);
  // the crease: where the two strands meet (as near the one's middle as the other's)
  const gap = Math.abs(Math.hypot(q0 - sx, q1 - sy) - Math.hypot(q0 + sx, q1 + sy));
  // (on the collar there's no crease)
  const zc = Math.abs(z - k.h * COLLAR);
  const inCrease = zc > 0.12 && z < k.h - 0.12 ? smooth(0.035, 0.0, gap) : 0;
  // the occlusion: how open the dough is just off its surface (dark in the creases, under the collar, at the foot)
  const ao = smooth(0, 1, knotSdf(k, addV(p, n, 0.05)) / (0.05 * 0.72));
  const b = fbm(p[0] * 14 + k.seed, z * 14, 3);
  let alb = lerp3(hx('#d08a30'), hx('#f8c868'), smooth(0.3, 0.75, b));
  // baked a little deeper on what faces up (the strands' tops, the collar, the knob), paler low down
  alb = lerp3(alb, hx('#b86a24'), 0.35 * smooth(0.3, 0.95, n[2]));
  alb = lerp3(alb, hx('#f0c070'), 0.3 * smooth(0.3, 0, z));
  alb = lerp3(alb, hx('#4a2408'), 0.75 * inCrease);
  // the glaze's flecks: parsley (dark green) and minced garlic (cream), crisp
  const gi = Math.floor((p[0] * 0.8 + p[1] * 0.6) * 42);
  const gj = Math.floor(z * 42);
  const fh = hash(gi + Math.floor(k.seed * 9), gj);
  if (fh > 0.9 && inCrease < 0.5) alb = hx('#1e5a10');
  else if (fh < 0.05 && inCrease < 0.5) alb = hx('#fffbe8');
  // a matte dough, modelled by the haze's light from above and the left (a firm terminator), its shade side a cool
  // green-dark
  const kl = dot(n, KEY);
  let c = mul3(alb, 0.34);
  c = add3(c, [alb[0] * 0.1, alb[1] * 0.28, alb[2] * 0.16], smooth(0.2, -0.6, kl));
  c = add3(c, [alb[0] * 1.15, alb[1] * 0.95, alb[2] * 0.55], 0.95 * smooth(-0.35, 0.5, kl) * (0.65 + 0.35 * kl));
  // the glow from within: gold, at the edges where the dough turns away (the light through it thinnest), hottest at
  // the points
  c = add3(c, hx('#ff8a20'), 0.1 + 0.9 * (1 - nv) ** 2.5 + 0.45 * smooth(k.h - 0.3, k.h, z));
  c = mul3(c, (1 - 0.7 * inCrease) * (0.35 + 0.65 * ao) * (0.55 + 0.45 * smooth(0, 0.14, z)));
  // the shade side cooler, into the haze's green-dark; the back of the ring a little into the haze
  c = lerp3(c, hx('#1a3a14'), 0.45 * smooth(0.15, -0.55, kl));
  c = lerp3(c, mul3(hx('#3a6a28'), 1.2), 0.22 * smooth(0, RING, k.y));
  // the pool's gold bounced up into the foot
  c = add3(c, [alb[0] * 0.6, alb[1] * 0.35, alb[2] * 0.1], 0.6 * smooth(0.25, 0, z) * smooth(0.2, -0.6, n[2]));
  // the haze's green rimming the tops
  c = add3(c, hx('#8aff50'), 0.7 * (1 - nv) ** 4 * smooth(0.1, 0.8, n[2]));
  // the butter glaze: small crisp glints scattered on the crests (its surface beaded, not one mirror)
  const wob: V3 = norm([n[0] + 0.35 * (fbm(p[0] * 40, z * 40, 2) - 0.5), n[1] + 0.35 * (fbm(p[1] * 40 + 7, z * 40, 2) - 0.5), n[2]]);
  const r = reflect(d, wob);
  c = add3(c, hx('#fff6d8'), 1.3 * smooth(0.955, 0.985, dot(r, KEY)) * (1 - inCrease));
  return c;
}

function shadePizza(id: number, p: V3, n: V3, d: V3): RGB {
  const u = p[0];
  const v = p[1];
  let alb: RGB;
  let gloss = 0.4;
  if (id === 3) {
    const b = fbm(u * 9 + 3, v * 9, 3);
    alb = lerp3(hx('#d08838'), hx('#ffd080'), smooth(0.3, 0.75, b));
    alb = lerp3(alb, hx('#a8602a'), 0.4 * smooth(0.3, 0.9, n[2]));
    if (fbm(u * 22, v * 22 + 5, 2) > 0.78) alb = lerp3(alb, hx('#5a2a10'), 0.55);
  } else if (id === 4) {
    let k = 0;
    for (const [pu, pv, pr] of PEPS) k = Math.max(k, smooth(pr * 0.55, pr, pr - Math.max(0, pr - Math.hypot(u - pu, v - pv))));
    alb = lerp3(hx('#e03c22'), hx('#8a1a10'), k);
    if (hash(Math.floor(u * 80), Math.floor(v * 80)) > 0.9) alb = hx('#e8907a');
    gloss = 0.9;
  } else if (id === 5) {
    // roasted garlic: soft cream, caramelised gold at its tips
    let tipK = 0;
    for (const [cu, cv, cc, cs] of CLOVES_CS) {
      const a = (u - cu) * cc + (v - cv) * cs;
      if (Math.hypot(u - cu, v - cv) < 0.09) tipK = Math.max(tipK, smooth(0.03, 0.075, Math.abs(a)));
    }
    alb = lerp3(hx('#fff0c8'), hx('#d89040'), tipK);
    gloss = 0.6;
  } else {
    const ch = fbm(u * 3.4 + 5, v * 3.4 - 2, 4);
    const sauce = smooth(0.52, 0.56, ch);
    alb = lerp3(hx('#f4cc60'), hx('#b8261a'), sauce * 0.95);
    const blister = fbm(u * 26, v * 26 + 4, 2);
    if (sauce < 0.5 && blister > 0.68) alb = lerp3(alb, hx('#b06a24'), smooth(0.68, 0.76, blister) * 0.8);
    // parsley scattered over it
    if (hash(Math.floor(u * 50), Math.floor(v * 50)) > 0.94) alb = hx('#2e6a18');
  }
  // lit by the ring all round it, warm, and from above by the haze
  let c = mul3(alb, 0.12);
  c = add3(c, [alb[0] * 1.2, alb[1] * 0.95, alb[2] * 0.55], 0.75 * smooth(-0.2, 0.9, n[2]));
  c = add3(c, [alb[0] * 1.4, alb[1] * 0.95, alb[2] * 0.4], 1.2 * knotGlow(p, n));
  // the crust's back edge rimmed by the knots behind it; its front edge's underside in shade
  if (id === 3) {
    c = add3(c, hx('#ffb040'), 0.6 * smooth(0.2, 0.8, v / P_R) * smooth(0.6, -0.2, n[2]));
    c = mul3(c, 1 - 0.4 * smooth(-0.3, -0.8, v / P_R) * smooth(0.3, -0.5, n[2]));
  }
  c = add3(c, [alb[0] * 0.4, alb[1] * 0.7, alb[2] * 0.25], 0.35 * smooth(0.2, 1, dot(n, KEY)));
  const r = reflect(d, n);
  c = add3(c, hx('#fff0c8'), gloss * 1.2 * smooth(0.88, 0.95, dot(r, KEY)));
  return c;
}

/** The slate: split stone, its layers' faint ridges, cool blue-grey; the gold pool of the knots' glow round the ring and
 *  inside it, the haze's green faint on it; firm contact shadows round each knot's foot and under the pizza's rim. */
function shadeSlate(p: V3, n: V3): RGB {
  const x = p[0];
  const y = p[1];
  const top = n[2] > 0.7;
  const lay = fbm(x * 2 + 4 * fbm(x * 0.8, y * 0.8, 2), y * 9, 3);
  let alb = lerp3(hx('#1c2026'), hx('#3a4048'), smooth(0.3, 0.75, lay));
  if (Math.abs(fbm(x * 1.5 + 9, y * 6, 2) - 0.5) < 0.012) alb = mul3(alb, 0.55);
  if (!top) alb = lerp3(hx('#4a525c'), hx('#2a2e36'), smooth(0, -SL_T, p[2]));
  let c = mul3(alb, 0.2);
  c = add3(c, [alb[0] * 0.5, alb[1] * 0.6, alb[2] * 0.8], 0.7 * smooth(-0.1, 0.8, dot(n, KEY)));
  if (top) {
    const r = Math.hypot(x, y);
    // the pool: warm gold where the ring's glow falls, brightest just outside the knots, gone by the slate's edge
    const ring = Math.exp(-(((r - RING - 0.1) / 0.32) ** 2));
    c = add3(c, [alb[0] * 1.8 + 52, alb[1] * 1.1 + 28, alb[2] * 0.3 + 2], 2.1 * ring + 0.6 * smooth(1.1, 0.6, r));
    // the stone falling dark towards its edge
    c = mul3(c, 0.45 + 0.55 * smooth(0.02, -0.35, slateEdge(x, y)));
    // the haze's green, faint, and a cool sheen on the stone farther out
    c = add3(c, hx('#3a7a28'), 0.06 * smooth(2.2, 0.8, r));
    c = add3(c, hx('#5a6a88'), 0.18 * smooth(1.3, 1.8, r) * smooth(0.3, 0.8, lay));
    // the contact shadows: dark round each knot's foot and under the pizza's crust
    let ao = 1;
    for (const k of KNOTS) {
      const dk = Math.hypot(x - k.x, y - k.y);
      ao = Math.min(ao, 0.1 + 0.9 * smooth(0.15, 0.34, dk));
    }
    ao = Math.min(ao, 0.3 + 0.7 * smooth(P_R - 0.02, P_R + 0.1, r));
    const bd = Math.hypot(x - BULB[0], y - BULB[1]);
    ao = Math.min(ao, 0.3 + 0.7 * smooth(0.27, 0.45, bd));
    c = mul3(c, ao);
    // the slate's front edge catching the glow: a crisp pale arris
    const e = slateEdge(x, y);
    if (e > -0.025) c = add3(c, hx('#a0a8b8'), 0.4);
  }
  return c;
}

function shadeGarlic(id: number, p: V3, n: V3, d: V3): RGB {
  // papery skin: ivory with violet streaks running up it, the cloves' ridges darker
  const q = sub(p, BULB);
  const ang = Math.atan2(q[1], q[0]);
  let alb: RGB = hx('#f2e8d8');
  if (id === 6) {
    if (Math.abs(Math.sin(ang * 4.5)) < 0.18) alb = hx('#a89890');
    if (Math.abs(Math.sin(ang * 13 + q[2] * 4)) < 0.25 && fbm(ang * 3, q[2] * 5, 2) > 0.45) alb = lerp3(alb, hx('#a86ab0'), 0.55);
  } else {
    alb = lerp3(hx('#efe2c8'), hx('#c8a878'), fbm(p[0] * 30, p[1] * 30, 2));
  }
  // (lit white, not through the haze's green: the papery skin keeps its ivory)
  let c = mul3(alb, 0.16);
  c = add3(c, [alb[0] * 1.0, alb[1] * 0.98, alb[2] * 0.92], 0.85 * smooth(-0.3, 0.9, dot(n, KEY)));
  c = add3(c, [alb[0] * 1.3, alb[1] * 0.9, alb[2] * 0.45], 0.7 * knotGlow(p, n));
  c = add3(c, hx('#8aff50'), 0.25 * (1 - Math.max(0, -dot(n, d))) ** 4);
  const r = reflect(d, n);
  c = add3(c, hx('#ffffff'), 0.5 * smooth(0.85, 0.95, dot(r, KEY)));
  return c;
}

function shadeFly(id: number, p: V3, n: V3, d: V3): RGB {
  const nv = Math.max(0, -dot(n, d));
  const r = reflect(d, n);
  if (id === 11) {
    // the wings: smoky clear membrane, painted opaque: pale grey-green, veins, an oil-film sheen, bright edge
    const q = sub(p, FLY_C);
    const vein = Math.abs(Math.sin((dot(q, FLY_R) / FS) * 14 + (dot(q, FLY_F) / FS) * 4));
    let c: RGB = lerp3(hx('#5a6a60'), hx('#b8c8c0'), 0.5 + 0.5 * n[2]);
    if (vein < 0.12) c = mul3(c, 0.55);
    c = add3(c, hx('#c080ff'), 0.25 * Math.max(0, Math.sin(dot(q, FLY_F) * 70)));
    c = add3(c, hx('#80ff60'), 0.6 * (1 - nv) ** 3);
    return c;
  }
  if (id === 9) {
    // its big eyes: dull red, faceted
    const f = hash(Math.floor(p[0] * 600), Math.floor((p[1] + p[2]) * 600)) > 0.5 ? 0.9 : 1;
    let c = mul3(lerp3(hx('#5a0a08'), hx('#d03a20'), 0.3 + 0.7 * nv), f);
    c = add3(c, hx('#ffffff'), 0.9 * smooth(0.9, 0.96, dot(r, KEY)));
    return c;
  }
  // the body and legs: glossy blue-black, a green-bronze sheen, bristles
  let c: RGB = lerp3(hx('#0c0e10'), hx('#2a3038'), nv);
  c = add3(c, hx('#5a8a3a'), 0.6 * (1 - nv) ** 2);
  c = add3(c, hx('#a8ff70'), 2 * (1 - nv) ** 3);
  c = add3(c, hx('#ffffff'), 0.9 * smooth(0.88, 0.95, dot(r, KEY)));
  if (id === 8 && hash(Math.floor(p[0] * 300), Math.floor(p[2] * 300)) > 0.92) c = mul3(c, 0.4);
  return c;
}

function shade(id: number, p: V3, n: V3, d: V3): RGB {
  if (id >= 20) return shadeKnot(KNOTS[id - 20], p, n, d);
  if (id === 1) return shadeSlate(p, n);
  if (id <= 5) return shadePizza(id, p, n, d);
  if (id <= 7) return shadeGarlic(id, p, n, d);
  return shadeFly(id, p, n, d);
}

function inkW(a: number, b: number): number {
  if (!a || !b) return a >= 8 && a <= 11 ? 2 : b >= 8 && b <= 11 ? 2 : 3;
  if (a >= 20 && b >= 20) return 2.2;
  if ((a >= 2 && a <= 5) && (b >= 2 && b <= 5)) return 1.2;
  if (a === 1 || b === 1) return 2.6;
  if (a >= 8 && a <= 11 && b >= 8 && b <= 11) return 1.2;
  return 2.2;
}

/** The groups' boxes on the card, so a ray marches only what it may meet. */
const BOX_FLY = { x0: 300, x1: 500, y0: 0, y1: 120 };
const inBox = (b: { x0: number; x1: number; y0: number; y1: number }, x: number, y: number): boolean => x >= b.x0 && x <= b.x1 && y >= b.y0 && y <= b.y1;

function paintSolids(ctx: Ctx): void {
  const eye = CAM.eye;
  const sample = (x: number, y: number): Sample | null => {
    nk = 0;
    for (let i = 0; i < KNOTS.length; i++) if (inBox(KNOT_BOX[i], x, y)) near[nk++] = i;
    want = 4 | (nk ? 1 : 0) | (inBox(PIZZA_BOX, x, y) ? 2 : 0) | (inBox(GARLIC_BOXES[0], x, y) || inBox(GARLIC_BOXES[1], x, y) ? 8 : 0) | (inBox(BOX_FLY, x, y) ? 16 : 0);
    const d = CAM.ray(x, y);
    // the slate's top met in closed form, away from its chipped edge (marched only there)
    const tp = CAM.eye[2] / -d[2];
    const pp = addV(eye, d, tp);
    const e = slateEdge(pp[0], pp[1]);
    const onTop = e < -0.06;
    if (e < -0.06 || e > 0.35) want &= ~4;
    if (!want) return onTop ? { id: 1, c: shadeSlate(pp, [0, 0, 1]) } : null;
    // (everything but the fly lies below z 1.3: a ray starts there)
    const t0 = want & 16 ? 6 : Math.max(6, (CAM.eye[2] - 1.3) / -d[2]);
    const t = march(sdf, eye, d, t0, 16, 0.0015, 120);
    if (t < 0 || (onTop && t > tp)) return onTop ? { id: 1, c: shadeSlate(pp, [0, 0, 1]) } : null;
    const p = addV(eye, d, t);
    const id = partAt(p);
    if (!id) return null;
    return { id, c: shade(id, p, normalAt(sdf, p, 0.002), d) };
  };
  traceSolid(ctx, { x: 0, y: 10, w: W, h: H - 10 }, 2, sample, inkW, hex(INK), 120);
  want = 31;
  nk = KNOTS.length;
  for (let i = 0; i < nk; i++) near[i] = i;
}

// ——— the dark, the haze, the fly's fall ———

function darkPx(x: number, y: number, o: Float32Array): void {
  // the near-black surround: green-black, a little warmer round the ring
  const d = Math.hypot((x - 280) / 1.3, y - 150);
  let c = lerp3(hx('#1e1c0c'), hx('#060806'), smooth(60, 320, d));
  c = add3(c, hx('#1a2a10'), 0.5 * smooth(240, 80, Math.hypot(x - 280, y - 70)));
  put(o, c);
}

/** A wisp of the haze: the garlic's reek as a cartoon draws it, a wavy band rising off a knot's point and curling
 *  over at its end; crisp (never airbrush): a translucent lime body, a bold bright outline, a darker green inner line. */
function wisp(ctx: Ctx, x0: number, y0: number, h: number, w: number, ph: number, lean: number, a: number): void {
  const N = 44;
  const left: Pt[] = [];
  const right: Pt[] = [];
  const mid: Pt[] = [];
  const dir = Math.sign(lean) || 1;
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    // an S-wave rising, the last part rolling over into a curl
    const c = smooth(0.7, 1, t);
    const ang = c * 3.6;
    const x = x0 + Math.sin(t * 7.5 + ph) * 9 * (0.3 + t) + lean * t + dir * 11 * c * Math.sin(ang);
    const y = y0 - t * h * (1 - 0.3 * c) - 11 * c * (1 - Math.cos(ang)) * 0.5;
    const hw = (w / 2) * (0.35 + 0.65 * Math.sin(Math.PI * Math.min(1, 0.1 + t * 0.85))) * (1 - 0.6 * smooth(0.8, 1, t));
    left.push([x - hw, y]);
    right.push([x + hw, y]);
    mid.push([x, y]);
  }
  const path = (): void => {
    ctx.beginPath();
    left.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    for (let i = right.length - 1; i >= 0; i--) ctx.lineTo(right[i][0], right[i][1]);
    ctx.closePath();
  };
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const fade = (col: string, al: number): CanvasGradient => {
    const g = ctx.createLinearGradient(0, y0, 0, y0 - h);
    g.addColorStop(0, rgba(col, 0));
    g.addColorStop(0.18, rgba(col, al * a));
    g.addColorStop(0.85, rgba(col, al * a * 0.8));
    g.addColorStop(1, rgba(col, al * a * 0.4));
    return g;
  };
  // the body: translucent lime, glowing
  ctx.globalCompositeOperation = 'screen';
  ctx.fillStyle = fade('#a8ff58', 0.62);
  path();
  ctx.fill();
  ctx.globalCompositeOperation = 'source-over';
  // the outline: bold and bright, a dark green line inside it
  ctx.strokeStyle = fade('#0c2a08', 0.75);
  ctx.lineWidth = 3.8;
  path();
  ctx.stroke();
  ctx.strokeStyle = fade('#e4ffa0', 1);
  ctx.lineWidth = 2.4;
  path();
  ctx.stroke();
  // a bright core line down its middle
  ctx.strokeStyle = fade('#f4ffc8', 0.8);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  mid.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.stroke();
  ctx.restore();
}

/** The haze rising off the palisade: a wisp off most knots' tips, the back ones taller. */
function haze(ctx: Ctx, front: boolean): void {
  KNOTS.forEach((k, i) => {
    const isFront = k.y < 0;
    if (isFront !== front) return;
    if (hash(i, 61) < 0.25) return;
    const [x, y] = CAM.proj([k.x, k.y, k.h + 0.12]);
    // (none crossing the fly)
    if (front && x > 330) return;
    const h = Math.min(y - 14, (front ? 40 : 52) + 26 * hash(i, 62));
    wisp(ctx, x, y - 2, h, 9 + 5 * hash(i, 63), hash(i, 64) * 6, (k.x > 0 ? 1 : -1) * (6 + 14 * hash(i, 65)), front ? 0.85 : 1);
  });
}

/** The fly's fall: a crisp dashed corkscrew from where it came in, out cold (X-ed eyes), a few dizzy stars. */
function flyFall(ctx: Ctx): void {
  const [fx, fy] = CAM.proj(FLY_C);
  ctx.save();
  ctx.strokeStyle = rgba('#e8ffc0', 0.92);
  ctx.lineWidth = 2;
  ctx.setLineDash([5, 4]);
  ctx.lineCap = 'round';
  ctx.beginPath();
  // its flight in from the left over the palisade, buzzing, then the corkscrew where the reek caught it
  const x0 = 34;
  const y0 = 40;
  const xs = fx - 58;
  for (let i = 0; i <= 120; i++) {
    const t = i / 120;
    let x: number;
    let y: number;
    if (t < 0.7) {
      const u = t / 0.7;
      x = x0 + (xs - x0) * u;
      y = y0 + 6 * Math.sin(u * 22) + 4 * u;
    } else {
      const u = (t - 0.7) / 0.3;
      const a = u * Math.PI * 5;
      const r = 13 * (1 - 0.6 * u);
      x = xs + (fx - 8 - xs) * u + r * Math.sin(a);
      y = y0 + 4 + (fy - 22 - y0 - 4) * u + r * (1 - Math.cos(a)) * 0.6;
    }
    if (i) ctx.lineTo(x, y);
    else ctx.moveTo(x, y);
  }
  ctx.stroke();
  ctx.setLineDash([]);
  // dizzy stars round its head
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.6;
    const sx = fx - 14 + Math.cos(a) * 20;
    const sy = fy + 18 + Math.sin(a) * 7;
    star(ctx, sx, sy, 4.5);
  }
  ctx.restore();
}
function star(ctx: Ctx, x: number, y: number, r: number): void {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
    const rr = i % 2 ? r * 0.45 : r;
    if (i) ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    else ctx.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.fillStyle = '#f0ff90';
  ctx.fill();
}

/** The fly's eyes X-ed out: an inked cross over each. */
function flyEyes(ctx: Ctx): void {
  ctx.save();
  ctx.lineCap = 'round';
  for (const e of EYES) {
    const [x, y] = CAM.proj(e);
    const s = 3.2;
    for (const [w, col] of [
      [3, INK],
      [1.3, '#ffe0d0'],
    ] as [number, string][]) {
      ctx.lineWidth = w;
      ctx.strokeStyle = col;
      ctx.beginPath();
      ctx.moveTo(x - s, y - s);
      ctx.lineTo(x + s, y + s);
      ctx.moveTo(x + s, y - s);
      ctx.lineTo(x - s, y + s);
      ctx.stroke();
    }
  }
  ctx.restore();
}

const [GX, GY] = CAM.proj(GLOW);
const L = keyLight({ x: GX, y: GY, col: '#ffa830', reach: 260, dark: '#040604', fill: '#1a3a14', hot: '#fff0b0', rimCol: '#b8ff70' });

function back(ctx: Ctx): void {
  pixels(ctx, { x: 0, y: 0, w: W, h: H }, darkPx);
  // the reek the fly flew into: a green glow behind it, so its dark body stands out of the dark
  const [fx, fy] = CAM.proj(FLY_C);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createRadialGradient(fx, fy, 6, fx, fy, 62);
  g.addColorStop(0, rgba('#8ae050', 0.42));
  g.addColorStop(0.6, rgba('#4a9a30', 0.16));
  g.addColorStop(1, rgba('#2a6a20', 0));
  ctx.fillStyle = g;
  ctx.fillRect(fx - 62, fy - 62, 124, 124);
  ctx.restore();
  haze(ctx, false);
}

export const KNOTS_CARD: CardSceneSpec = {
  id: 'knots',
  frame: 'window',
  motion: 'still',
  focus: { x: 280, y: 160, r: 110 },
  budget: 1.5 * 1048576,
  layers: [
    { id: 'back', draw: (ctx) => back(ctx) },
    {
      id: 'solids',
      draw: (ctx) => {
        paintSolids(ctx);
        haze(ctx, true);
        flyFall(ctx);
        flyEyes(ctx);
      },
    },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.1, cool: 0.25, sat: 0.12 }),
  shade: L.shade({ w: W, h: H }, 0.45, 0.45),
};

registerCardScene(KNOTS_CARD);
