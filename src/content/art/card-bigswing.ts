// Big Swing's card (Common: a still; Common batch 40, the gate's BW5, the censer). The card swings wider and hits
// softer, so the picture is the biggest swing there is: in a cathedral's dark nave at night a giant silver censer,
// swung out on its thick chain, flies up towards the vault, its coals glowing through its pierced lid, two curls of
// smoke pouring from it (one trailing back down its arc). No foot.
//
// Lit with the kit's lighting pass (keyLight): the coals inside the censer are the only warm light and the brightest
// read (pale gold-white through its few big pointed openings and its lantern's slots). Its light lands as it would:
// gold on the chain's links above it (their undersides hottest), on the embossed frames round its openings and its
// girdle's bosses, and as a hard warm pool on the nearest pier and up the vault's near rib; the rest of the stone falls
// away into blue-grey shade. The silver is a polished body, near-white glints to near-black. The counter-colour is the
// nave's cold blue-grey.
//
// Far to near, per pixel in one 3D scene: the vault's web (a groin vault, by a height field); traced pixel by pixel
// with march.ts and inked: the piers and the vault's ribs and boss; the censer (its bowl, girdle, pierced lid, lantern
// and ring) and its chain; then the smoke.
//
// Scale: the censer about two thirds of the clear band's height, the chain running out of frame up to the left.

import { type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { type Sample, type V3, camera, march, normalAt, traceSolid } from '../../art/scene/march';
import { type RGB, add3, fbm, hash, hex, lerp3, mul3, pixels, put, smooth } from '../../art/scene/pixels';
import { type Ctx } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
const INK = '#080a12';
const len2 = (a: number, b: number): number => Math.sqrt(a * a + b * b);
const len3 = (a: number, b: number, c: number): number => Math.sqrt(a * a + b * b + c * c);
const clamp = (x: number, a: number, b: number): number => (x < a ? a : x > b ? b : x);
const unit = (v: V3): V3 => {
  const l = len3(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};

// ——— the camera: a worm's eye, low in the nave looking up (world: z up, y away from us) ———

const CAM = camera({ cx: 234, cy: 244, k: 600, pitch: (-27 * Math.PI) / 180, dist: 7 });
const EYE = CAM.eye;

// ——— the censer: hung along its chain, swung out to the right ———

/** Its middle (the girdle), and the chain's direction from it up to the pivot (out of frame, up to the left). */
const C: V3 = [0.9, 0.0, 1.3];
const AX: V3 = unit([-0.88, 0.08, 0.46]);
/** Two directions across its axis (B1 roughly across the frame, B2 roughly towards us). */
const B1: V3 = unit([AX[2], 0, -AX[0]]);
const B2: V3 = [AX[1] * B1[2] - AX[2] * B1[1], AX[2] * B1[0] - AX[0] * B1[2], AX[0] * B1[1] - AX[1] * B1[0]];
/** The bowl's radius, the lid's height, the lantern's top, the ring's height. */
const R = 0.62;
const LID = 0.9;
/** The bowl's depth. */
const BD = 0.52;
const LANT0 = 0.84;
const LANT1 = 1.1;
const RING_H = 1.22;
/** The lid's openings: six round it. */
const WSTEP = Math.PI / 3;
/** Turn of its openings round the axis (so one window faces us, a little turned). */
const TURN = (() => {
  const e: V3 = [EYE[0] - C[0], EYE[1] - C[1], EYE[2] - C[2]];
  const y = e[0] * B2[0] + e[1] * B2[1] + e[2] * B2[2];
  const x = e[0] * B1[0] + e[1] * B1[1] + e[2] * B1[2];
  return Math.atan2(y, x) + WSTEP / 2 + 0.1;
})();
/** Its size: the censer and chain are modelled in units of this. */
const SC = 1.72;

const cq: V3 = [0, 0, 0];
/** A world point in the censer's frame: along its axis (h), across (u, v). */
function cenF(x: number, y: number, z: number, o: V3): void {
  const qx = x - C[0];
  const qy = y - C[1];
  const qz = z - C[2];
  o[0] = (qx * AX[0] + qy * AX[1] + qz * AX[2]) / SC;
  o[1] = (qx * B1[0] + qy * B1[1] + qz * B1[2]) / SC;
  o[2] = (qx * B2[0] + qy * B2[1] + qz * B2[2]) / SC;
}

/** The lid's six big pointed windows, in (the angle from the nearest window's middle × the radius, height): the
 *  signed distance to the window's outline (< 0 inside). */
function windowD(arc: number, h: number): number {
  const hw = 0.15;
  const b0 = 0.09;
  const spring = 0.4;
  // the sides and sill
  const box = Math.max(Math.abs(arc) - hw, b0 - h);
  if (h < spring) return box;
  // the pointed head: two arcs from the springing, each centred on the far jamb
  const rr = hw * 1.9;
  const head = len2(Math.abs(arc) + rr - hw, h - spring) - rr;
  return Math.max(head, b0 - h);
}
/** The lantern's six slots. */
function slotD(arc: number, h: number): number {
  return Math.max(Math.abs(arc) - 0.035, Math.abs(h - 0.75) - 0.08);
}

/** The profile's radius at height h (the bowl a half-onion, the lid an ogee dome, the lantern a short drum). */
function profileR(h: number): number {
  if (h <= 0) {
    const t = clamp(-h / BD, 0, 1);
    return R * Math.sqrt(Math.max(0, 1 - t * t)) * (1 - 0.08 * t);
  }
  if (h < LID) {
    const t = h / LID;
    // an ogee: full at the girdle, curving in to the lantern's neck
    return 0.13 + (R - 0.13) * (1 - t * t) ** 0.85 * (1 - 0.15 * t);
  }
  return 0.13;
}

/** The censer's parts' distances, as the last call left them: [body (bowl and lid), girdle, lantern, ring, foot]; and
 *  its frame's angle, window and arc. Reused, so the march allocates nothing. */
const cParts: [number, number, number, number, number] = [0, 0, 0, 0, 0];
let cAng = 0;
let cWin = 0;
let cArc = 0;
/** The censer's distance (its own units); fills cParts, cAng, cWin and cArc. */
function censerParts(p: V3): number {
  cenF(p[0], p[1], p[2], cq);
  const h = cq[0];
  const u = cq[1];
  const v = cq[2];
  const r = len2(u, v);
  const a = Math.atan2(v, u);
  cAng = a;
  // the body: a revolved profile, a thin bulge at the gadroons (raised lobes on the bowl)
  const pr = profileR(clamp(h, -BD, LID));
  const lobe = Math.abs(Math.cos((a - TURN) * 5)) ** 0.7;
  const gad = h < 0 ? 0.06 * lobe * smooth(-0.55, -0.15, h) * smooth(0, -0.08, h) : 0;
  let body = (r - pr - gad) * 0.85;
  body = Math.max(body, h - LID - 0.02, -h - BD);
  // the window's embossed frame: a raised band round each opening
  const wa = Math.round((a - TURN) / WSTEP) * WSTEP + TURN;
  const arc = (a - wa) * Math.max(r, 0.2);
  cWin = h > -0.05 ? windowD(arc, h) : 9;
  cArc = arc;
  const frame = smooth(0.05, 0.0, Math.abs(cWin - 0.025));
  body -= 0.02 * frame;
  // the girdle: a heavy ring at the joint, with bosses
  const boss = 0.012 * Math.max(0, Math.cos((a - TURN) * 8)) ** 4;
  const girdle = len2(r - R - 0.01, h) - 0.055 - boss;
  // the lantern: a drum on the lid's crown with a cap
  const lant = Math.max(r - 0.15, Math.abs(h - (LANT0 + LANT1) / 2) - (LANT1 - LANT0) / 2);
  const cap = len2(Math.max(r - 0.13, 0), Math.abs(h - LANT1 - 0.02)) - 0.04;
  // the ring the chain hangs from (in the B1 plane)
  const ring = len2(len2(u, h - RING_H) - 0.1, v) - 0.035;
  // the foot: a knob under the bowl
  const foot = Math.min(len3(u, v, h + BD + 0.06) - 0.12, len2(Math.max(r - 0.2, 0), Math.abs(h + (BD - 0.02))) - 0.03);
  cParts[0] = body;
  cParts[1] = girdle;
  cParts[2] = Math.min(lant, cap);
  cParts[3] = ring;
  cParts[4] = foot;
  return Math.min(body, girdle, cParts[2], ring, foot);
}

// ——— the chain: thick oval links from the ring up out of frame ———

const LINK = 0.25;
const CH0 = RING_H + 0.1 + 0.15;
/** The chain's links' distance. */
function chainD(p: V3): number {
  cenF(p[0], p[1], p[2], cq);
  const s = cq[0] - CH0;
  const u = cq[1];
  const v = cq[2];
  let best = 9;
  const i0 = Math.floor(s / LINK);
  for (let i = i0; i <= i0 + 1; i++) {
    if (i < 0 || i > 40) continue;
    const ss = s - i * LINK;
    // alternate links turned a quarter
    const a = i & 1 ? u : v;
    const b = i & 1 ? v : u;
    const ring = len2(Math.max(Math.abs(ss) - 0.08, 0), a) - 0.085;
    best = Math.min(best, len2(ring, b) - 0.042);
  }
  return best;
}

// ——— the light: the coals, a point inside the lid ———

const LP: V3 = [C[0] + AX[0] * 0.2 * SC, C[1] + AX[1] * 0.2 * SC, C[2] + AX[2] * 0.2 * SC];
/** The coals' light at p (normal n): N·L, falling off as an inverse square (a hard pool, not a wash). */
function coalLight(p: V3, n: V3, wrap = 0): number {
  const dx = LP[0] - p[0];
  const dy = LP[1] - p[1];
  const dz = LP[2] - p[2];
  const d2 = dx * dx + dy * dy + dz * dz;
  const nl = (n[0] * dx + n[1] * dy + n[2] * dz) / Math.sqrt(d2);
  const k = wrap ? clamp((nl + wrap) / (1 + wrap), 0, 1) : Math.max(0, nl);
  return (9 * k) / (1 + 1.2 * d2 + 0.5 * d2 * d2);
}
/** The coals' pale gold on a material. */
const coalOn = (alb: RGB, lit: number, amb: number, fill: RGB): RGB => [
  alb[0] * (amb + 3.1 * lit) + fill[0] * amb,
  alb[1] * (amb + 2.15 * lit) + fill[1] * amb,
  alb[2] * (amb + 1.0 * lit) + fill[2] * amb,
];
const FILL: RGB = [26, 34, 58];
/** The nave's cold: a faint moonlight from high up to the left. */
const COLD: V3 = unit([-0.5, -0.45, 0.75]);

// ——— the vault: a groin vault over each bay, its piers at the bays' corners ———

const ZS = 0.95;
const XL = 2.75;
const R1 = 3.2;
const BAY0 = 1.05;
const BAY = 4.4;
const YL = BAY / 2;
/** R2 gives the bay's cross-barrel the same crown as the nave's. */
const CROWN = Math.sqrt(R1 * R1 - (R1 - XL) ** 2);
const R2 = (CROWN * CROWN + YL * YL) / (2 * YL);
/** A pointed arch's rise at u (half-span L, radius Rr). */
const archZ = (u: number, L: number, Rr: number): number => {
  const q = Math.abs(u) + Rr - L;
  return ZS + Math.sqrt(Math.max(0, Rr * Rr - q * q));
};
/** Where in its bay y is (-YL … YL), and x in its span (-XL … XL): the vaults run on in a grid, a pier at every
 *  corner (a hall of bays). */
const bayY = (y: number): number => ((((y - BAY0) % BAY) + BAY) % BAY) - YL;
const spanX = (x: number): number => ((((x + XL) % (2 * XL)) + 2 * XL) % (2 * XL)) - XL;
/** The web's height over (x, y): the higher of the two barrels. */
const webZ = (x: number, y: number): number => Math.max(archZ(spanX(x), XL, R1), archZ(bayY(y), YL, R2));

function webPx(x: number, y: number, o: Float32Array): void {
  const d = CAM.ray(x, y);
  // march up the ray to the vault's web
  // (the web is all above the springing: start where the ray reaches it, and no nearer than 4)
  let t = d[2] > 0.02 ? Math.max(4, (ZS - EYE[2]) / d[2]) : 0;
  let hit = -1;
  let p: V3 = [0, 0, 0];
  if (d[2] > 0.02) {
    for (let i = 0; i < 90; i++) {
      p = [EYE[0] + d[0] * t, EYE[1] + d[1] * t, EYE[2] + d[2] * t];
      const gap = webZ(p[0], p[1]) - p[2];
      if (gap < 0.004) {
        hit = t;
        break;
      }
      t += Math.max(0.02, gap * 0.45);
      if (t > 40) break;
    }
  }
  let c: RGB;
  if (hit < 0) {
    c = [5, 7, 14];
  } else {
    // the web's normal from the height field's slope
    const e = 0.01;
    const gx = (webZ(p[0] + e, p[1]) - webZ(p[0] - e, p[1])) / (2 * e);
    const gy = (webZ(p[0], p[1] + e) - webZ(p[0], p[1] - e)) / (2 * e);
    const n = unit([gx, gy, -1]);
    c = stone(p, n, d, 0.9, true);
    // far away into the dark
    c = mul3(c, 1 - 0.6 * smooth(8, 20, hit));
  }
  put(o, c);
}

/** Limestone: blue-grey, a little mottled, in big blocks; the coals' gold on the faces turned to them. */
function stone(p: V3, n: V3, d: V3, k: number, web = false): RGB {
  const m = fbm(p[0] * 1.3 + p[2] * 0.7, p[1] * 1.3 + p[2] * 0.4, 3);
  let alb: RGB = lerp3([78, 88, 108], [116, 124, 140], m);
  alb = mul3(alb, 0.9 + 0.18 * fbm(p[0] * 7, p[2] * 7 + p[1] * 7, 2));
  // big ashlar blocks: courses on the piers, a faint coursing in the web
  const course = web ? 0.55 : 0.48;
  const fz = p[2] / course - Math.floor(p[2] / course);
  const joint = Math.min(fz, 1 - fz) * course;
  const lit = coalLight(p, n, 0.15);
  const cold = Math.max(0, n[0] * COLD[0] + n[1] * COLD[1] + n[2] * COLD[2]);
  let c = coalOn(alb, lit * k, 0.1 + 0.3 * cold, FILL);
  if (joint < (web ? 0.008 : 0.012)) c = mul3(c, web ? 0.7 : 0.5);
  // the rim: the coals' gold where the stone turns away from us towards them
  const nv = Math.max(0, -(n[0] * d[0] + n[1] * d[1] + n[2] * d[2]));
  c = add3(c, [300, 220, 130], Math.min(1, lit * 1.8) * (1 - nv) ** 2 * 0.6);
  return c;
}

// ——— the piers and ribs (traced) ———

/** The piers: a core and four shafts, a capital at the springing; one at every bay's corner. */
function pierD(p: V3): number {
  const dx = XL - Math.abs(spanX(p[0]));
  const dy = YL - Math.abs(bayY(p[1]));
  const core = len2(dx, dy) - 0.42;
  const sh = Math.min(len2(dx - 0.42, dy), len2(dx, dy - 0.42)) - 0.15;
  const capZ = Math.abs(p[2] - ZS + 0.1) - 0.1;
  const cap = Math.max(len2(dx, dy) - 0.62, capZ);
  return Math.min(Math.max(Math.min(core, sh), p[2] - ZS), cap);
}
/** The ribs: the transverse arches at the bays' ends, the arcade's arches along them, the diagonals at the groins. */
const RIB = 0.12;
function ribD(p: V3): number {
  if (p[2] < ZS - 0.05) return p[2] < ZS - 0.3 ? 9 : ZS - p[2] + 0.1;
  const xl = spanX(p[0]);
  const yl = bayY(p[1]);
  // distances to the two barrels' surfaces
  const f1 = len2(Math.abs(xl) + R1 - XL, p[2] - ZS) - R1;
  const f2 = len2(Math.abs(yl) + R2 - YL, p[2] - ZS) - R2;
  const tr = len2(f1, YL - Math.abs(yl)) - RIB;
  const ar = len2(f2, XL - Math.abs(xl)) - RIB;
  const dg = len2(f1, f2) * 0.75 - RIB * 0.9;
  return Math.min(tr, ar, dg);
}
/** The bosses at the bays' crowns. */
const BOSS_Z = ZS + CROWN - 0.12;
const bossD = (p: V3): number => len3(spanX(p[0]), bayY(p[1]), (p[2] - BOSS_Z) * 1.4) - 0.24;
const archSdf = (p: V3): number => Math.min(pierD(p), ribD(p), bossD(p));

const ID_PIER = 1;
const ID_RIB = 2;
const ID_BOSS = 3;

function archSample(x: number, y: number): Sample | null {
  const d = CAM.ray(x, y);
  const t = march(archSdf, EYE, d, 5.5, 19, 0.005, 70);
  if (t < 0) return null;
  const p: V3 = [EYE[0] + d[0] * t, EYE[1] + d[1] * t, EYE[2] + d[2] * t];
  const n = normalAt(archSdf, p, 0.003);
  const a = pierD(p);
  const b = ribD(p);
  const c = bossD(p);
  const id = a <= b && a <= c ? ID_PIER : b <= c ? ID_RIB : ID_BOSS;
  let col = stone(p, n, d, id === ID_PIER ? 1.4 : 1.25, id !== ID_PIER);
  if (id === ID_BOSS) {
    // a carved rose: petals round its middle, lit gold on the side to the coals
    const ang = Math.atan2(bayY(p[1]), spanX(p[0]));
    col = mul3(col, 0.8 + 0.35 * Math.abs(Math.cos(ang * 2.5)));
  }
  col = mul3(col, 1 - 0.55 * smooth(8, 19, t));
  return { id, c: col };
}
const archInk = (a: number, b: number): number => (a && b ? 1.6 : 2.4);

// ——— the censer's shading ———

const ID_BODY = 10;
const ID_OPEN = 11;
const ID_GIRDLE = 12;
const ID_LANT = 13;
const ID_RING = 14;
const ID_FOOT = 15;
const ID_LINK0 = 20;

/** Polished silver: what it mirrors (the dark vault above, a cold band of the nave's moonlight, the coals' gold off
 *  the stone below and beside it) and a crisp cold glint. */
function silver(p: V3, n: V3, d: V3, lick: number, emb: number): RGB {
  const nv = Math.max(0, -(n[0] * d[0] + n[1] * d[1] + n[2] * d[2]));
  const rd = d[0] * n[0] + d[1] * n[1] + d[2] * n[2];
  const r: V3 = [d[0] - 2 * rd * n[0], d[1] - 2 * rd * n[1], d[2] - 2 * rd * n[2]];
  // the environment it mirrors: near-black up in the vault, a cold horizon band, the warm stone low and right
  const up = r[2];
  // a crisp horizon: the dark vault above, a bright cold band on it, the warm-lit stone below to the right
  let env: RGB =
    up > 0.12
      ? lerp3([30, 34, 48], [6, 7, 12], smooth(0.12, 0.7, up))
      : lerp3([84, 80, 80], [26, 26, 32], smooth(0.05, -0.6, up));
  env = add3(env, [200, 206, 226], smooth(0.12, 0.1, Math.abs(up - 0.12)) * smooth(-0.3, 0.3, -r[0]));
  env = add3(env, [170, 140, 108], smooth(0.25, 0.45, r[0]) * (up < 0.05 ? 1 : 0.15));
  // the cold glint (the moonlight's mirror)
  const g = r[0] * COLD[0] + r[1] * COLD[1] + r[2] * COLD[2];
  let c = mul3(env, 0.8 + 0.4 * (1 - nv));
  c = add3(c, [420, 430, 470], smooth(0.93, 0.985, g));
  // the coals' light where it licks out of the openings and catches the embossing round them
  const lit = coalLight(p, n, 0.3);
  c = add3(c, [520, 400, 220], lick);
  c = add3(c, [230, 170, 90], lit * 0.12 * emb);
  return c;
}

/** Inside an opening: the coals heaped low in the bowl (dark lumps, each rimmed white-hot on top, the bed between
 *  them glowing), and above them the inside of the lid lit pale gold-white with crisp tongues of flame licking up.
 *  Past 255 on purpose (put()'s shoulder). */
function shadeOpen(win: number, h: number, arc: number): RGB {
  const depth = clamp(-win / 0.1, 0, 1);
  // the lid's inside: hot at its heart, gold to orange at the opening's edges; flames as crisp tongues
  const wave = arc + 0.05 * Math.sin(h * 22);
  const tongue = smooth(0.5, 0.54, fbm(wave * 14 + 3, h * 4 - 1, 2) + 0.35 * (0.32 - h));
  const k = depth * (0.7 + 0.3 * tongue);
  let c: RGB =
    k < 0.35
      ? lerp3([320, 120, 36], [540, 340, 140], k / 0.35)
      : lerp3([540, 360, 160], [740, 690, 560], (k - 0.35) / 0.65);
  // the coals: a row of lumps on the bed
  const cw = 0.12;
  const ci = Math.floor(arc / cw);
  for (let j = ci - 1; j <= ci + 1; j++) {
    const cx = (j + 0.5) * cw + 0.02 * (hash(j, 3) - 0.5);
    const cy = 0.12 + 0.04 * hash(j, 7);
    const r = 0.06 + 0.016 * hash(j, 11);
    const e = len2(arc - cx, (h - cy) * 1.15) - r;
    if (e < 0) {
      // the lump: dark ember, its top lit white-hot by the flame, a crack across it
      const top = clamp((h - cy) / r, -1, 1);
      c = lerp3([150, 36, 12], [330, 110, 34], 0.5 + 0.5 * top);
      if (e > -0.014 && top > -0.3) c = [720, 620, 430];
      if (Math.abs(arc - cx - 0.4 * (h - cy)) < 0.005) c = [600, 330, 110];
    }
  }
  if (h < 0.12) c = lerp3(c, [600, 300, 90], 0.5);
  // the cut edge of the shell: a thin hot line round the opening
  if (win > -0.018) c = lerp3(c, [560, 420, 230], 0.85);
  return c;
}

function censerSdf(p: V3): number {
  return censerParts(p) * SC;
}
const chainW = (p: V3): number => chainD(p) * SC;
const fullSdf = (p: V3): number => Math.min(censerSdf(p), chainW(p));

/** The censer's bounding sphere's centre (its foot to its ring, its girdle, all inside 1.12 of it). */
const BC: V3 = [C[0] + AX[0] * 0.32 * SC, C[1] + AX[1] * 0.32 * SC, C[2] + AX[2] * 0.32 * SC];
/** A bound for the censer and its chain: a sphere round the censer, a capsule round the chain. */
function bound(d: V3): [number, number] {
  // the censer's sphere
  const ox = EYE[0] - BC[0];
  const oy = EYE[1] - BC[1];
  const oz = EYE[2] - BC[2];
  const b = ox * d[0] + oy * d[1] + oz * d[2];
  const c = ox * ox + oy * oy + oz * oz - (1.12 * SC) ** 2;
  const disc = b * b - c;
  let t0 = 1e9;
  let t1 = -1;
  if (disc > 0) {
    const sq = Math.sqrt(disc);
    t0 = -b - sq;
    t1 = -b + sq;
  }
  // the chain: close to its line
  const best = chainNear(d);
  if (best > 0) {
    t0 = Math.min(t0, best - 0.6);
    t1 = Math.max(t1, best + 0.6);
  }
  return t1 < 0 ? [-1, -1] : [Math.max(0, t0), t1];
}
/** The chain's line's start, and the eye from it. */
const CH_A0: V3 = [C[0] + AX[0] * CH0 * SC, C[1] + AX[1] * CH0 * SC, C[2] + AX[2] * CH0 * SC];
const CH_W0: V3 = [EYE[0] - CH_A0[0], EYE[1] - CH_A0[1], EYE[2] - CH_A0[2]];
/** Where the ray passes nearest the chain's line, if within reach of it. */
function chainNear(d: V3): number {
  const w0 = CH_W0;
  const bb = d[0] * AX[0] + d[1] * AX[1] + d[2] * AX[2];
  const dd = d[0] * w0[0] + d[1] * w0[1] + d[2] * w0[2];
  const ee = AX[0] * w0[0] + AX[1] * w0[1] + AX[2] * w0[2];
  const den = 1 - bb * bb;
  if (den < 1e-6) return -1;
  const t = (bb * ee - dd) / den;
  const s = (ee - bb * dd) / den;
  if (s < -0.3) return -1;
  const px = w0[0] + d[0] * t - AX[0] * s;
  const py = w0[1] + d[1] * t - AX[1] * s;
  const pz = w0[2] + d[2] * t - AX[2] * s;
  return len3(px, py, pz) < 0.25 * SC ? t : -1;
}

function sample(x: number, y: number): Sample | null {
  const d = CAM.ray(x, y);
  const [t0, t1] = bound(d);
  if (t0 < 0) return null;
  const t = march(fullSdf, EYE, d, t0, t1, 0.0012, 140);
  if (t < 0) return null;
  const p: V3 = [EYE[0] + d[0] * t, EYE[1] + d[1] * t, EYE[2] + d[2] * t];
  const ch = chainD(p);
  const min = censerParts(p);
  const [body, girdle, lant, ring] = cParts;
  const h = cq[0];
  const ang = cAng;
  const win = cWin;
  const arc = cArc;
  if (ch < min) {
    const n = normalAt(chainW, p, 0.0012);
    const s = h - CH0;
    const li = Math.round(s / LINK);
    return { id: ID_LINK0 + (li & 7), c: shadeLink(p, n, d, s) };
  }
  const n = normalAt(censerSdf, p, 0.0012);
  if (min === body) {
    if (win < 0 && h > -0.5) return { id: ID_OPEN, c: shadeOpen(win, h, arc) };
    const lick = 1.6 * Math.exp(-Math.max(0, win) / 0.03) * (h > 0 ? 1 : 0.7);
    const emb = smooth(0.06, 0.0, Math.abs(win - 0.025)) + (h < 0 ? 0.4 : 0);
    return { id: ID_BODY, c: silver(p, n, d, lick * 0.45, 1 + emb * 3) };
  }
  if (min === girdle) {
    return { id: ID_GIRDLE, c: silver(p, n, d, 0.25 * Math.max(0, Math.cos(ang - TURN)), 3) };
  }
  if (min === lant) {
    // the lantern's slots glow; the rest silver with the coals close
    const sa = Math.round((ang - TURN) / WSTEP) * WSTEP + TURN;
    const sd = slotD((ang - sa) * 0.15, h);
    if (sd < 0) return { id: ID_OPEN, c: sd < -0.012 ? [680, 600, 420] : [560, 400, 200] };
    return { id: ID_LANT, c: silver(p, n, d, 0.6 * Math.exp(-sd / 0.03), 3) };
  }
  if (min === ring) return { id: ID_RING, c: silver(p, n, d, 0, 5) };
  return { id: ID_FOOT, c: silver(p, n, d, 0, 2) };
}

/** The chain's iron-dark silver links: the coals' gold hard on their undersides close to the censer, cold above. */
function shadeLink(p: V3, n: V3, d: V3, s: number): RGB {
  const lit = coalLight(p, n, 0.1);
  const nv = Math.max(0, -(n[0] * d[0] + n[1] * d[1] + n[2] * d[2]));
  const cold = Math.max(0, n[0] * COLD[0] + n[1] * COLD[1] + n[2] * COLD[2]);
  const alb: RGB = [120, 118, 122];
  let c = coalOn(alb, lit * 2.4, 0.08 + 0.3 * cold * cold, FILL);
  c = add3(c, [400, 300, 160], Math.min(1, lit * 2) * (1 - nv) ** 1.5);
  // a cold glint on the tops
  const rd = d[0] * n[0] + d[1] * n[1] + d[2] * n[2];
  const r: V3 = [d[0] - 2 * rd * n[0], d[1] - 2 * rd * n[1], d[2] - 2 * rd * n[2]];
  const g = r[0] * COLD[0] + r[1] * COLD[1] + r[2] * COLD[2];
  c = add3(c, [300, 320, 360], smooth(0.9, 0.98, g));
  return mul3(c, 1 - 0.45 * smooth(1.5, 4, s));
}

function inkW(a: number, b: number): number {
  const lo = Math.min(a, b);
  const hi = Math.max(a, b);
  if (lo === 0) return 3.2;
  if (lo === ID_BODY && hi === ID_OPEN) return 2.2;
  if (lo >= ID_LINK0 && hi >= ID_LINK0) return 2;
  return 1.8;
}

// ——— the smoke: strands of incense smoke off the censer, twisting round each other ———

/** A Catmull-Rom point through P at u (0 … P.length - 1). */
function crPt(P: [number, number][], u: number): [number, number] {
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

/** One curl: a tapered ribbon along `path` (card units), thin where it leaves the censer, fullest a third of the way,
 *  tapering to its curled tip; inked, warm-lit near the coals and cooling to blue-grey as it goes, a lit roll down its
 *  middle. */
function curl(ctx: Ctx, path: [number, number][], w: number): void {
  const N = path.length - 1;
  const hwAt = (t: number): number =>
    0.8 +
    w * Math.sin(Math.PI * Math.min(1, t * 1.5 + 0.08)) ** 0.6 * (1 - t) ** 0.35 * (0.75 + 0.25 * Math.sin(t * 19));
  const side = (k: number): [number, number][] =>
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
  // (it pours out of the opening's glow: clear at its root, solid a few units out)
  const g = ctx.createRadialGradient(x0, y0, 2, x0, y0, 160);
  g.addColorStop(0, 'rgba(255,242,208,0)');
  g.addColorStop(0.07, 'rgba(255,236,196,0.9)');
  g.addColorStop(0.3, 'rgba(214,186,150,0.86)');
  g.addColorStop(0.65, 'rgba(128,130,150,0.75)');
  g.addColorStop(1, 'rgba(84,98,130,0.7)');
  const ink = ctx.createRadialGradient(x0, y0, 2, x0, y0, 160);
  ink.addColorStop(0, 'rgba(8,10,18,0)');
  ink.addColorStop(0.09, 'rgba(8,10,18,1)');
  ink.addColorStop(1, 'rgba(8,10,18,1)');
  ctx.lineJoin = 'round';
  shape();
  ctx.lineWidth = 3;
  ctx.strokeStyle = ink;
  ctx.stroke();
  ctx.fillStyle = g;
  shape();
  ctx.fill();
  // its lit roll, on the side towards the coals
  ctx.strokeStyle = 'rgba(255,244,220,0.5)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  for (let i = 2; i < N - 6; i++) {
    const a = path[i - 1];
    const b = path[i + 1];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const o = hwAt(i / N) * 0.35;
    const x = path[i][0] - ((b[1] - a[1]) / l) * o;
    const y = path[i][1] + ((b[0] - a[0]) / l) * o;
    if (i === 2) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
}

function smoke(ctx: Ctx): void {
  // two curls pouring out of the openings, one trailing back down the swing's arc and one rising, each curling at
  // its tip: [where it leaves the censer (card units), the path from there, its fullest half-width]
  const curls: { at: [number, number]; pts: [number, number][]; w: number; turns: number }[] = [
    {
      at: [232, 164],
      pts: [[0, 0], [-24, 22], [-50, 44], [-86, 58], [-124, 56], [-150, 40], [-154, 18], [-138, 10]],
      w: 9,
      turns: 2.5,
    },
    {
      at: [258, 90],
      pts: [[0, 0], [-14, -18], [-40, -30], [-70, -28], [-88, -40], [-86, -58], [-72, -60]],
      w: 6,
      turns: 1.8,
    },
  ];
  ctx.save();
  for (const c of curls) {
    const M = 72;
    const spine: [number, number][] = [];
    for (let i = 0; i <= M; i++) {
      const [x, y] = crPt(c.pts, (i / M) * (c.pts.length - 1));
      spine.push([c.at[0] + x, c.at[1] + y]);
    }
    // a lazy wave across the spine, growing as it goes (smoke rolls; a smooth arc reads as a tusk)
    const path: [number, number][] = spine.map(([x, y], i) => {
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

const [LX, LY] = CAM.proj(LP);
const L = keyLight({
  x: LX,
  y: LY,
  col: '#ffc870',
  reach: 300,
  dark: '#070a16',
  fill: '#1e2a4c',
  hot: '#fff2d6',
  rimCol: '#ffd9a0',
});

export const BIGSWING_CARD: CardSceneSpec = {
  id: 'bigswing',
  frame: 'window',
  motion: 'still',
  focus: { x: 288, y: 152, r: 112 },
  budget: 1.5 * 1048576,
  layers: [
    {
      id: 'back',
      draw: (ctx) => {
        pixels(ctx, { x: 0, y: 0, w: W, h: H }, webPx);
        traceSolid(ctx, { x: 0, y: 0, w: W, h: H }, 2, archSample, archInk, hex(INK));
        L.surround(ctx, 0.2);
      },
    },
    {
      id: 'solids',
      draw: (ctx) => {
        traceSolid(ctx, { x: 0, y: 0, w: W, h: H }, 3, sample, inkW, hex(INK), 150);
        smoke(ctx);
      },
    },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.05, cool: 0.1, sat: 0.08 }),
  shade: L.shade({ w: W, h: H }, 0.3, 0.5),
};

registerCardScene(BIGSWING_CARD);
