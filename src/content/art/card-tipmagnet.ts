// Tip Jar Magnet's card (Common: a still; Common batch 24, the gate's TM2, the lightning rod). The card pulls in more
// tips from events, so the picture is the strike: on a city rooftop on a stormy night a glass tip jar full of coins is
// mounted on the parapet like a lightning rod (a copper spike out of its lid, a copper strap round it and a braided
// earth cable down the wall), and a bolt made of gold coins forks down into it from a passing event balloon (the
// game's red balloon with its gold coin).
//
// Lit with the kit's lighting pass (keyLight): the one light is the strike, landing on the rod's tip and running down
// into the jar, whose coins glow gold from within (a white-hot heart at the top of the pile): the brightest thing in
// the picture. Its gold lands on the lid, the glass's near rims, the parapet's coping and bricks round the jar's foot,
// the balloon's underside and the storm clouds' bellies near the bolt; the night's violet is the fill and a cool rim.
//
// Far to near: the storm sky (shaped cloud banks, crisp and inked, lit gold underneath near the bolt; slanting rain),
// a far skyline (dark blocks, lit windows), the parapet (a stone coping, brick, a spilled coin or two). Traced pixel
// by pixel with march.ts as solids and inked: the jar (thick glass with rolled shoulders, the coin pile seen through
// it, a screw lid with knurling), the copper rod, its collar and the strap. Then: the balloon (painted per pixel), the
// bolt's coins (each a lit, inked solid disc), the TIPS label, the strike's burst and the glow.
//
// Scale: the jar and its lid about three fifths of the clear band's height, the rod above it.

import { type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { glowAt } from '../../art/scene/kit';
import { type Sample, type V3, camera, dot, march, norm, traceSolid } from '../../art/scene/march';
import { type RGB, add3, fbm, hash, hex, lerp3, mul3, pixels, put, sat, smooth } from '../../art/scene/pixels';
import { type Ctx, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
const TAU = Math.PI * 2;
const INK = '#0c0814';
/** Colours parsed once (they run per sample). */
const HEX: Record<string, RGB> = {};
const hx = (h: string): RGB => (HEX[h] ??= hex(h));
const len2 = (a: number, b: number): number => Math.sqrt(a * a + b * b);

// ——— the camera (world units: z up, y away from us; the jar's axis at x = y = 0) ———

const CAM = camera({ cx: 330, cy: 186, k: 610, pitch: 0.1, dist: 6 });
const EYE = CAM.eye;

/** The jar: its radius, its body's bottom and top, its shoulders' rounding; the neck, the lid, the rod. */
const R = 0.52;
const Z0 = -0.75;
const Z1 = 0.42;
const RR = 0.15;
const NECK = { r: 0.4, z1: 0.53 };
const LID = { r: 0.44, z0: 0.52, z1: 0.66 };
const ROD = { r: 0.036, z0: 0.66, z1: 1.04 };
/** The coin pile's top (z) in the jar. */
const PILE = 0.2;
/** The strike: where the bolt lands (the rod's tip), and the pile's glowing heart. */
const TIP: V3 = [0, 0, ROD.z1];
const HEART: V3 = [0, -0.1, PILE - 0.05];
const TIP_S = CAM.proj(TIP);
const HEART_S = CAM.proj(HEART);

/** The parts: the nearest's distance and which (1 the jar, 2 the lid, 3 the rod and collar, 4 the strap). */
const D = [0, 0];
function nearest(p: V3): void {
  const r = len2(p[0], p[1]);
  const z = p[2];
  // the jar: a rounded cylinder, and its neck
  const zc = (Z0 + Z1) / 2;
  const qr = r - (R - RR);
  const qz = Math.abs(z - zc) - ((Z1 - Z0) / 2 - RR);
  let d = len2(Math.max(qr, 0), Math.max(qz, 0)) + Math.min(Math.max(qr, qz), 0) - RR;
  d = Math.min(d, Math.max(r - NECK.r, z - NECK.z1, Z1 - 0.1 - z));
  let who = 1;
  // the lid: a short drum with rounded edges
  {
    const lr = r - (LID.r - 0.025);
    const lz = Math.abs(z - (LID.z0 + LID.z1) / 2) - ((LID.z1 - LID.z0) / 2 - 0.025);
    const dl = len2(Math.max(lr, 0), Math.max(lz, 0)) + Math.min(Math.max(lr, lz), 0) - 0.025;
    if (dl < d) {
      d = dl;
      who = 2;
    }
  }
  // the rod: a collar on the lid, the spike tapering to its point
  {
    const collar = Math.max(r - 0.08, Math.abs(z - (LID.z1 + 0.04)) - 0.04);
    const t = sat((z - ROD.z0) / (ROD.z1 - ROD.z0));
    const rr = ROD.r * (1 - smooth(0.7, 1, t) * 0.95) + (Math.abs(z - 0.84) < 0.022 ? 0.022 : 0);
    const spike = Math.max(r - rr, ROD.z0 - z, z - ROD.z1);
    const dr = Math.min(collar, spike * 0.7);
    if (dr < d) {
      d = dr;
      who = 3;
    }
  }
  // the copper strap round its belly
  {
    const ds = Math.max(r - R - 0.022, Math.abs(z + 0.42) - 0.05, R - 0.02 - r);
    if (ds < d) {
      d = ds;
      who = 4;
    }
  }
  D[0] = d;
  D[1] = who;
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

// ——— shading ———

/** The strike's light at p: from the rod's tip and the pile's heart, gold. */
function strikeAt(p: V3, from: V3): [V3, number] {
  const dx = from[0] - p[0];
  const dy = from[1] - p[1];
  const dz = from[2] - p[2];
  const l = Math.sqrt(dx * dx + dy * dy + dz * dz);
  return [[dx / l, dy / l, dz / l], 1.6 / (1 + l * l * 1.6)];
}
/** The night's cool fill, from up behind on the left. */
const NIGHT = norm([-0.5, 0.4, 0.75]);

/** A coin in the pile at (u, h) on the jar's wall (u round it, h up it): [inside a coin (0…1 from its rim in), its
 *  tilt's shade, its hash]. Coins lie at all tilts: ellipses of varied height on a jittered grid. */
const COIN = [0, 0, 0];
function coinAt(u: number, h: number): void {
  const CU = 0.13;
  const CH = 0.075;
  const gu = Math.floor(u / CU);
  const gh = Math.floor(h / CH);
  let best = 0;
  let tilt = 0;
  let hh = 0;
  for (let j = -1; j <= 1; j++) {
    for (let i = -1; i <= 1; i++) {
      const a = gu + i;
      const b = gh + j;
      const cu = (a + 0.5 + 0.5 * (hash(a, b) - 0.5)) * CU;
      const ch = (b + 0.5 + 0.4 * (hash(b + 9, a) - 0.5)) * CH;
      const k = hash(a + 3, b + 41);
      const ry = 0.022 + 0.04 * k;
      const v = 1 - len2((u - cu) / 0.072, (h - ch) / ry);
      // the nearer (lower, in front) coins drawn over: take the one with the most "inside" weighted by its row
      if (v > 0 && v + b * 0.001 > best) {
        best = v;
        tilt = (h - ch) / ry;
        hh = k;
      }
    }
  }
  COIN[0] = best;
  COIN[1] = tilt;
  COIN[2] = hh;
}

function shade(id: number, p: V3, rd: V3): RGB {
  const n = normalAtP(p);
  const fr = 1 - Math.abs(dot(n, rd));
  const [ld, li] = strikeAt(p, TIP);
  if (id === 1) {
    const th = Math.atan2(p[0], -p[1]);
    const u = th * R;
    const h = p[2];
    // the pile's top, a mound higher in the middle
    const top = PILE + 0.06 * Math.cos(th * 1.3) - 0.03 * smooth(0.0, 1.0, Math.abs(th));
    let c: RGB;
    const heat = Math.exp(-len2(u * 1.1, (h - top) * 1.4) / 0.45);
    if (h < top) {
      coinAt(u, h);
      const [v, tl, k] = COIN;
      if (v > 0) {
        // a coin: gold face, its rim a darker band, a glint near its top
        c = lerp3(hx('#c07a18'), hx('#ffd24a'), 0.45 + 0.35 * k - 0.25 * tl);
        if (v < 0.22) c = mul3(c, 0.62);
        if (v > 0.22 && v < 0.3) c = lerp3(c, hx('#fff0a0'), 0.4);
        if (len2(tl + 0.45, 0) < 0.18 && v > 0.45) c = lerp3(c, hx('#fffbe8'), 0.7);
      } else c = hx('#4a2006');
      // the pile glows from within: hot at its top in the middle, deepening amber down and round the sides
      c = mul3(c, 0.55 + 0.9 * heat + 0.25 * smooth(top - 0.5, top, h));
      c = add3(c, hx('#fff2c0'), smooth(0.55, 1, heat) * 0.6);
      c = mul3(c, 1 - 0.45 * smooth(0.4, 1.0, Math.abs(th)));
      c = mul3(c, 1 - 0.22 * smooth(-0.3, Z0, h));
    } else {
      // empty glass above the pile: the dark night through it, the pile's gold rising up it, the far wall's faint rim
      c = lerp3(hx('#1e1438'), hx('#3a2850'), fbm(u * 6, h * 6, 2));
      c = add3(c, hx('#ffa830'), Math.exp(-(h - top) / 0.12) * 0.6 * (1 - 0.6 * Math.abs(th)));
      c = add3(c, hx('#7a5aa8'), smooth(0.5, 1, Math.abs(th)) * 0.35);
    }
    // the glass: a green-gold tint, a fresnel rim (the night's violet and the strike's gold), crisp speculars
    c = lerp3(c, hx('#c8b8a0'), 0.05);
    c = add3(c, hx('#b8a0ff'), smooth(0.55, 0.98, fr) * 0.55 * Math.max(0.2, dot(n, NIGHT) + 0.5));
    c = add3(c, hx('#ffd070'), smooth(0.5, 0.98, fr) * Math.max(0, dot(n, ld)) * li * 1.4);
    // two vertical streaks of the strike's light on the glass, a hard white one left of centre
    const s1 = Math.abs(th + 0.62);
    const s2 = Math.abs(th - 0.82);
    const lit = smooth(Z0 + 0.1, Z0 + 0.3, h) * smooth(Z1 + 0.06, Z1 - 0.12, h);
    c = add3(c, hx('#ffffff'), (smooth(0.07, 0.02, s1) * 0.85 + smooth(0.16, 0.07, s1) * 0.2) * lit);
    c = add3(c, hx('#ffe8c0'), smooth(0.05, 0.015, s2) * 0.5 * lit);
    // the shoulder's rolled glass catching the strike from above
    if (h > Z1 - 0.2) c = add3(c, hx('#ffe0a0'), Math.max(0, n[2]) * smooth(Z1 - 0.2, Z1, h) * 0.9);
    // the thick base: a darker band of glass, the pile's gold refracted through it
    if (h < Z0 + 0.08) c = lerp3(c, hx('#6a3a10'), 0.35);
    return c;
  }
  if (id === 2) {
    // the lid: brass, knurled round its side, its top lit hot by the strike just above
    const th = Math.atan2(p[0], -p[1]);
    const side = Math.abs(n[2]) < 0.6;
    let alb = hx('#c89a40');
    if (side) alb = mul3(alb, 0.75 + 0.35 * Math.abs(Math.sin(th * 46)));
    let c = mul3(alb, 0.25);
    c = add3(c, [(alb[0] * 255) / 255, (alb[1] * 220) / 255, (alb[2] * 150) / 255], Math.max(0, dot(n, ld)) * li * 1.6);
    c = add3(c, [(alb[0] * 90) / 255, (alb[1] * 80) / 255, (alb[2] * 150) / 255], 0.4 * Math.max(0, dot(n, NIGHT)));
    const hv = norm([ld[0] - rd[0], ld[1] - rd[1], ld[2] - rd[2]]);
    c = add3(c, hx('#fff4d0'), Math.pow(Math.max(0, dot(n, hv)), 30) * li * 2);
    c = add3(c, hx('#a890e0'), smooth(0.5, 0.95, fr) * 0.4);
    return c;
  }
  if (id === 3) {
    // copper: the rod and its collar, white-hot towards the tip where the coins strike
    const t = sat((p[2] - ROD.z0) / (ROD.z1 - ROD.z0));
    const alb = hx('#d07a40');
    let c = mul3(alb, 0.3);
    c = add3(c, [(alb[0] * 255) / 255, (alb[1] * 200) / 255, (alb[2] * 140) / 255], (0.5 + 0.5 * Math.max(0, n[0] * 0.4 + 0.6)) * li * 1.2);
    c = add3(c, hx('#b098e8'), smooth(0.5, 0.95, fr) * 0.5 * Math.max(0, -n[0] + 0.3));
    c = lerp3(c, hx('#fff6d8'), smooth(0.55, 0.95, t));
    // a hard specular line down its lit side
    if (n[0] > 0.35 && n[0] < 0.6) c = add3(c, hx('#ffffff'), 0.5);
    return c;
  }
  // the strap: copper, two rivets on its front
  const th = Math.atan2(p[0], -p[1]);
  let c = mul3(hx('#c87040'), 0.55 + 0.7 * Math.max(0, dot(n, ld)) * li * 1.6);
  // its top and bottom edges catch a hard line of light
  if (Math.abs(Math.abs(p[2] + 0.42) - 0.044) < 0.008) c = add3(c, hx('#ffe0b0'), 0.6);
  c = add3(c, hx('#a090e0'), smooth(0.5, 0.95, fr) * 0.4);
  for (const rt of [-0.35, 0.35]) if (len2((th - rt) * R, p[2] + 0.42) < 0.022) c = lerp3(hx('#ffd890'), hx('#6a3010'), smooth(0.0, 0.022, len2((th - rt) * R, p[2] + 0.42)));
  if (Math.abs(th) < 1.3) c = add3(c, hx('#ffe0b0'), smooth(0.12, 0.0, Math.abs(th - 0.55)) * 0.5);
  return c;
}

/** The jar's screen box. */
const BOX = { x: 220, y: 50, w: 210, h: 220 };

function sample(x: number, y: number): Sample | null {
  const rd = CAM.ray(x, y);
  const t = march(sdf, EYE, rd, 4.0, 8.0, 0.0012, 100);
  if (t < 0) return null;
  const p: V3 = [EYE[0] + rd[0] * t, EYE[1] + rd[1] * t, EYE[2] + rd[2] * t];
  nearest(p);
  const id = D[1];
  return { id, c: shade(id, p, rd) };
}

// ——— the sky, the skyline, the parapet ———

/** The coping's top edge (card y) and its front's bottom; the skyline's base hides behind it. */
const COPE = 258;
const COPE_B = 270;

/** The bolt: its coins' centres (card units), from the balloon down to the rod's tip; a zigzag. */
const BOLT: [number, number][] = [
  [194, 76],
  [238, 56],
  [222, 86],
  [274, 64],
  [258, 94],
  [TIP_S[0] - 1, TIP_S[1] - 3],
];
/** The distance from (x, y) to the bolt's path. */
function boltDist(x: number, y: number): number {
  let d = 1e9;
  for (let i = 0; i + 1 < BOLT.length; i++) {
    const [ax, ay] = BOLT[i];
    const [bx, by] = BOLT[i + 1];
    const vx = bx - ax;
    const vy = by - ay;
    const t = sat(((x - ax) * vx + (y - ay) * vy) / (vx * vx + vy * vy));
    d = Math.min(d, len2(x - ax - vx * t, y - ay - vy * t));
  }
  return d;
}

/** A bank of storm cloud at x: its top and bottom edges (card y). Ragged, stretched along the wind, never round lobes. */
function bankEdges(x: number, top: number, bot: number, amp: number, seed: number): [number, number] {
  const t = top - amp * (fbm(x * 0.018 + seed, seed, 4) - 0.3) * 1.6 - 5 * Math.abs(Math.sin(x * 0.045 + seed));
  const b = bot + 14 * (fbm(x * 0.03 + seed * 2, 4, 3) - 0.5) + 6 * Math.sin(x * 0.07 + seed);
  return [t, b];
}

/** The storm banks, back to front: the ceiling over everything, a bank low on the left, one on the right. */
const BANKS = [
  { top: -40, bot: 52, amp: 10, seed: 3, tone: 1.0 },
  { top: 118, bot: 176, amp: 30, seed: 11, tone: 0.8 },
  { top: 96, bot: 150, amp: 26, seed: 23, tone: 0.9 },
];

function sky(x: number, y: number): RGB {
  const v = y / H;
  let c = lerp3(hx('#140a2e'), hx('#3a1e5a'), smooth(0.0, 0.7, v));
  c = mul3(c, 0.88 + 0.24 * fbm(x * 0.04, y * 0.06, 3));
  // far scud between the banks: long thin streaks of cloud, crisp edged, a shade lighter
  const sc = fbm(x * 0.006 + 40, y * 0.07, 4);
  if (sc > 0.56) c = lerp3(c, sc > 0.6 ? hx('#3e2a62') : hx('#1a1030'), 0.6);
  const bd = boltDist(x, y);
  for (let i = 0; i < BANKS.length; i++) {
    const B = BANKS[i];
    // the side banks stay to their sides, clear of the jar
    if (i === 1 && x > 250 + 20 * Math.sin(y * 0.1)) continue;
    if (i === 2 && x < 400 + 20 * Math.sin(y * 0.1)) continue;
    // past the band its edges can reach (fbm in 0–1: the top at least top - 1.12 amp - 5, the bottom at most bot + 13)
    if (y < B.top - 1.12 * B.amp - 7 || y > B.bot + 15) continue;
    const [t, b] = bankEdges(x, B.top, B.bot, B.amp, B.seed);
    if (y < t - 1.5 || y > b + 1.5) continue;
    // a crisp inked edge round the bank
    if (y < t || y > b) {
      c = lerp3(c, hx('#06040e'), 0.8);
      continue;
    }
    const dt = y - t;
    const db = b - y;
    // its body: violet-grey with folds running along the wind (darker creases), its top lit cool by the night
    const fold = fbm(x * 0.012 + B.seed, dt * 0.06 + B.seed, 3);
    let cc = lerp3(hx('#2a1e4a'), hx('#4e3e78'), smooth(0.3, 0.75, fold));
    if (Math.abs(fbm(x * 0.02 + B.seed * 3, dt * 0.09, 3) - 0.5) < 0.03) cc = mul3(cc, 0.6);
    cc = add3(cc, hx('#8a7ac0'), smooth(8, 0, dt) * 0.45);
    cc = mul3(cc, B.tone);
    // its belly lit gold where the bolt and the strike are near; a hot rim right along its bottom edge
    const g = Math.exp(-bd / 70) + 0.6 * Math.exp(-len2(x - TIP_S[0], y - TIP_S[1]) / 110);
    cc = add3(cc, hx('#ff9a40'), g * smooth(26, 0, db) * 0.9);
    cc = add3(cc, hx('#ffd890'), g * smooth(4, 0, db) * 0.8);
    c = cc;
  }
  // the bolt's glow in the air round it
  c = add3(c, hx('#ff9a30'), Math.exp(-bd / 18) * 0.3);
  // slanting rain: crisp thin streaks
  const rx = x + y * 0.35;
  const k = Math.floor(rx / 7);
  const ry = (y + hash(k, 5) * 300) % 40;
  if (Math.abs(rx - (k + 0.5) * 7) < 0.55 && ry < 12 && hash(k, Math.floor((y + hash(k, 5) * 300) / 40)) > 0.55) c = add3(c, hx('#8a80c0'), 0.35);
  return c;
}

/** The far skyline: blocks of offices and flats, their lit windows, a water tower; dark violet. */
function skyline(x: number, y: number): RGB | null {
  const bw = 34;
  const k = Math.floor(x / bw);
  const top = 196 + 48 * hash(k, 11) - (k % 5 === 2 ? 26 : 0);
  if (y < top) return null;
  let c = lerp3(hx('#140c26'), hx('#221838'), hash(k, 12));
  // windows: a grid, a few lit warm, most dark
  const wx = (x % bw) / bw;
  const wi = Math.floor((x % bw) / 6);
  const wj = Math.floor((y - top) / 8);
  const inW = wx > 0.1 && wx < 0.9 && (x % 6) > 1.6 && ((y - top) % 8) > 3;
  if (inW && hash(wi + k * 7, wj) > 0.72) c = lerp3(hx('#ffc060'), hx('#ff9040'), hash(wi, wj + k));
  else if (inW) c = mul3(c, 1.25);
  // the strike's gold catching the near edges of the roofs
  if (y - top < 2) c = add3(c, hx('#9a6aa8'), 0.5);
  return c;
}

/** The parapet: a stone coping (its top and its front) over brick, warm round the jar's foot. */
function parapet(x: number, y: number): RGB | null {
  if (y < COPE - 6) return null;
  const warm = Math.exp(-Math.abs(x - TIP_S[0]) / 140) * 1.25;
  if (y < COPE) {
    // the coping's top, seen just from above: pitted stone, the jar's pool on it
    const g = fbm(x * 0.08, y * 0.6, 3);
    let c = lerp3(hx('#3a3448'), hx('#5a5068'), g);
    if (fbm(x * 0.3 + 3, y * 0.9, 2) > 0.7) c = mul3(c, 0.7);
    return add3(c, hx('#ffb050'), warm * 0.9);
  }
  if (y < COPE_B) {
    // its front: slabs with joints, a lit edge along the top
    const g = fbm(x * 0.05, y * 0.3, 3);
    let c = lerp3(hx('#26203a'), hx('#3a3250'), g);
    if (((x + 30) % 92) < 2) c = mul3(c, 0.4);
    if (y < COPE + 1.5) c = add3(c, hx('#ffd080'), 0.35 + warm * 0.8);
    return add3(c, hx('#c06a20'), warm * 0.45);
  }
  // brick, darkening down
  const bh = 9;
  const row = Math.floor((y - COPE_B) / bh);
  const bx = (x + (row % 2) * 13) / 26;
  const fb = bx - Math.floor(bx);
  const fz = (y - COPE_B) / bh - row;
  let c = lerp3(hx('#2a1420'), hx('#4a2028'), hash(Math.floor(bx), row));
  c = mul3(c, 0.85 + 0.3 * fbm(x * 0.4, y * 0.4, 2));
  if (fb < 0.07 || fz < 0.14) c = hx('#100a14');
  c = add3(c, hx('#c05a20'), warm * 0.4 * (1 - smooth(COPE_B, H, y) * 0.7));
  return mul3(c, 1 - 0.4 * smooth(COPE_B, H, y));
}

function backPx(x: number, y: number, o: Float32Array): void {
  put(o, parapet(x, y) ?? skyline(x, y) ?? sky(x, y));
}

// ——— the balloon ———

/** The event balloon: its envelope's middle and radii (card units), floating up left of the jar. */
const BAL = { x: 168, y: 80, rx: 25, ry: 29 };

function balloonPx(x: number, y: number, o: Float32Array): void {
  const u = (x - BAL.x) / BAL.rx;
  const v = (y - BAL.y) / BAL.ry;
  // a balloon's teardrop: narrower towards its knot
  const w = 1 - 0.18 * smooth(0.0, 1.0, v);
  const r = len2(u / w, v);
  if (r > 1.06) return;
  if (r > 1) {
    put(o, hx(INK), 1);
    return;
  }
  const nz = Math.sqrt(Math.max(0, 1 - r * r));
  const n: V3 = [u / w, v, nz];
  // red rubber: lit gold from the strike below right, the night's violet above left, a hard window highlight
  let c = mul3(hx('#d8301e'), 0.35);
  c = add3(c, [216 * 1.0, 80 * 0.8, 40 * 0.4], Math.max(0, n[0] * 0.55 + n[1] * 0.6 + nz * 0.3) * 0.9);
  c = add3(c, hx('#7a5ab0'), Math.max(0, -n[0] * 0.5 - n[1] * 0.6) * 0.45);
  c = add3(c, hx('#ffc060'), smooth(0.5, 1, r) * Math.max(0, n[0] * 0.6 + n[1]) * 1.3);
  if (len2(u + 0.38, (v + 0.42) * 0.8) < 0.18) c = lerp3(c, hx('#fff4f0'), 0.85);
  // the gold coin emblem with its $
  const cr = len2(u - 0.05, v - 0.08);
  if (cr < 0.42) {
    c = cr > 0.36 ? hx(INK) : lerp3(hx('#e8a020'), hx('#ffe070'), sat(0.6 - v * 0.8 + u * 0.3));
    // the $: an S and a bar, inked
    const sx = (u - 0.05) / 0.3;
    const sy = (v - 0.08) / 0.3;
    const s = Math.abs(sy) < 0.95 && Math.abs(sx) < 0.12;
    const sRing = Math.abs(len2(sx + 0.05 * Math.sign(sy), (Math.abs(sy) - 0.38) * 1.1) - 0.36) < 0.12 && (sy < 0 ? sx < 0.25 || sy < -0.4 : sx > -0.25 || sy > 0.4);
    if (s || sRing) c = hx(INK);
  }
  put(o, c, 1);
}

// ——— the devices ———

/** A coin in the bolt: a gold disc at (x, y), `r` across, tilted to `tilt` (0 face-on … 1 edge-on) and turned to
 *  `rot`; its edge's thickness below, a raised rim, a struck star, a glint, a bold ink outline. */
function coin(ctx: Ctx, x: number, y: number, r: number, tilt: number, rot: number, hot: number): void {
  const ry = r * (1 - 0.7 * tilt);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  // the edge: a band of milled gold under the face
  const th = Math.max(2, r * 0.32 * tilt + 1.5);
  ctx.beginPath();
  ctx.ellipse(0, th, r, ry, 0, 0, TAU);
  ctx.fillStyle = INK;
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(0, th, r - 1.2, ry - 1.2, 0, 0, TAU);
  ctx.fillStyle = '#a05a10';
  ctx.fill();
  // the face
  ctx.beginPath();
  ctx.ellipse(0, 0, r, ry, 0, 0, TAU);
  const g = ctx.createLinearGradient(-r, -ry, r, ry);
  g.addColorStop(0, '#fff6c0');
  g.addColorStop(0.35, '#ffd040');
  g.addColorStop(1, '#c87a10');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.stroke();
  // the raised rim and the struck star
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 0.74, ry * 0.74, 0, 0, TAU);
  ctx.strokeStyle = rgba('#8a4a08', 0.8);
  ctx.lineWidth = 1.3;
  ctx.stroke();
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i / 10) * TAU;
    const rr = i % 2 ? r * 0.18 : r * 0.42;
    const px = Math.cos(a) * rr;
    const py = (Math.sin(a) * rr * ry) / r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = '#e8a020';
  ctx.fill();
  ctx.strokeStyle = rgba('#7a4006', 0.8);
  ctx.lineWidth = 1;
  ctx.stroke();
  // a hard glint on its upper left, and the strike's heat
  ctx.beginPath();
  ctx.ellipse(-r * 0.42, -ry * 0.42, r * 0.22, ry * 0.12 + 0.6, -0.6, 0, TAU);
  ctx.fillStyle = 'rgba(255,255,250,0.95)';
  ctx.fill();
  if (hot > 0) {
    ctx.globalCompositeOperation = 'lighter';
    ctx.beginPath();
    ctx.ellipse(0, 0, r, ry, 0, 0, TAU);
    ctx.fillStyle = rgba('#ffb040', 0.35 * hot);
    ctx.fill();
  }
  ctx.restore();
}

/** The bolt: a hot glow along its zigzag, then its coins, larger towards the jar. */
function bolt(ctx: Ctx): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const [w, col, a] of [
    [22, '#ff9a30', 0.18],
    [9, '#ffc050', 0.35],
    [3, '#fff4c0', 0.7],
  ] as const) {
    ctx.beginPath();
    BOLT.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.strokeStyle = rgba(col, a);
    ctx.lineWidth = w;
    ctx.stroke();
  }
  ctx.restore();
  // a crisp white-hot core along the zigzag, inked, so the bolt's shape reads between the coins
  ctx.save();
  ctx.lineJoin = 'miter';
  ctx.lineCap = 'round';
  for (const [w, col] of [
    [7.5, INK],
    [4, '#fff8d8'],
  ] as const) {
    ctx.beginPath();
    BOLT.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.strokeStyle = col;
    ctx.lineWidth = w;
    ctx.stroke();
  }
  ctx.restore();
  // the coins along it: a few on each leg of the zigzag
  const pts: [number, number, number][] = [];
  for (let i = 0; i + 1 < BOLT.length; i++) {
    const [ax, ay] = BOLT[i];
    const [bx, by] = BOLT[i + 1];
    const L = len2(bx - ax, by - ay);
    const n = Math.max(1, Math.round(L / 27));
    for (let k = 0; k < n; k++) pts.push([ax + ((bx - ax) * k) / n, ay + ((by - ay) * k) / n, (i + k / n) / (BOLT.length - 1)]);
  }
  pts.forEach(([x, y, t], i) => coin(ctx, x, y, 7.5 + 3.5 * t, 0.2 + 0.6 * hash(i, 8), -0.6 + 1.2 * hash(i, 9), t));
}

/** The TIPS label taped on the jar's front: a cream card, its hand lettering, a strip of tape. */
function label(ctx: Ctx): void {
  const [x, y] = CAM.proj([0, -R, -0.28]);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.05);
  ctx.beginPath();
  ctx.roundRect(-34, -14, 68, 28, 4);
  const g = ctx.createLinearGradient(-34, 0, 34, 0);
  g.addColorStop(0, '#d8c090');
  g.addColorStop(0.3, '#fff2d0');
  g.addColorStop(0.75, '#f0dcae');
  g.addColorStop(1, '#a08860');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  ctx.stroke();
  ctx.font = '700 19px Fredoka, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#2a1a30';
  ctx.fillText('TIPS', 0, 1.5);
  // the gold of the pile glowing through its edges
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = rgba('#ff9a30', 0.12);
  ctx.fillRect(-34, 6, 68, 8);
  ctx.restore();
}

/** The strike's burst on the rod's tip: a jagged star, white-hot, orange tips. */
function burst(ctx: Ctx, x: number, y: number, r: number): void {
  glowAt(ctx, x, y, r * 3, '#ffb040', 0.5);
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.beginPath();
  const n = 8;
  for (let i = 0; i < n * 2; i++) {
    const a = 0.2 + (i / (n * 2)) * TAU;
    const rr = i % 2 ? r * 0.38 : r * (0.7 + 0.5 * hash(i, 15));
    if (i === 0) ctx.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    else ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  ctx.closePath();
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.5, '#fff0a0');
  g.addColorStop(1, '#ffa030');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
}

/** The balloon's knot and its string trailing in the wind. */
function knot(ctx: Ctx): void {
  const kx = BAL.x + 3;
  const ky = BAL.y + BAL.ry;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(kx - 4, ky + 5);
  ctx.lineTo(kx + 4, ky + 5);
  ctx.lineTo(kx, ky - 1);
  ctx.closePath();
  ctx.fillStyle = '#a8261a';
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(kx, ky + 5);
  ctx.bezierCurveTo(kx - 12, ky + 16, kx - 2, ky + 26, kx - 18, ky + 38);
  ctx.strokeStyle = '#6a4a3a';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.restore();
}

/** The earth cable: braided copper from the strap down over the coping and the wall. */
function cable(ctx: Ctx): void {
  const [sx, sy] = CAM.proj([R * 0.8, -R * 0.6, -0.44]);
  const pts: [number, number][] = [
    [sx, sy],
    [sx + 26, sy + 30],
    [sx + 34, COPE - 2],
    [sx + 42, COPE + 14],
    [sx + 42, 284],
  ];
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const path = (): void => {
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  };
  path();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 9;
  ctx.stroke();
  path();
  ctx.strokeStyle = '#b8683a';
  ctx.lineWidth = 6;
  ctx.stroke();
  ctx.setLineDash([2, 2.5]);
  path();
  ctx.strokeStyle = '#ffc080';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.setLineDash([]);
  // its clamp: a copper plate bolted to the bricks, the cable running into it
  const [px, py] = pts[pts.length - 1];
  ctx.beginPath();
  ctx.roundRect(px - 10, py - 4, 20, 14, 3);
  ctx.fillStyle = '#9a5428';
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  ctx.stroke();
  ctx.fillStyle = '#ffc890';
  ctx.fillRect(px - 8, py - 2.5, 16, 1.6);
  for (const bx of [-5.5, 5.5]) {
    ctx.beginPath();
    ctx.arc(px + bx, py + 4, 2, 0, TAU);
    ctx.fillStyle = '#e0a060';
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  ctx.restore();
}

const L = keyLight({ x: HEART_S[0], y: HEART_S[1] - 10, col: '#ffb030', reach: 280, dark: '#0a0618', fill: '#3a2a6a', hot: '#fff4d0', rimCol: '#ffd890' });

export const TIPMAGNET_CARD: CardSceneSpec = {
  id: 'tipmagnet',
  frame: 'window',
  motion: 'still',
  focus: { x: 318, y: 172, r: 112 },
  budget: 1.5 * 1048576,
  layers: [
    {
      id: 'back',
      draw: (ctx) => {
        pixels(ctx, { x: 0, y: 0, w: W, h: H }, backPx, 2);
        L.surround(ctx, 0.4);
        // the jar's glow on the coping and the wall round its foot
        const [fx, fy] = CAM.proj([0, 0, Z0]);
        L.pool(ctx, fx, COPE - 2, 190, 14, 0.85);
        L.pool(ctx, fx, COPE + 16, 150, 18, 0.35);
        L.contact(ctx, fx, fy + 2, 66, 5, 1);
        L.contact(ctx, fx, fy + 1, 50, 2.5, 1);
        glowAt(ctx, HEART_S[0], HEART_S[1], 130, '#ff9a30', 0.2);
        cable(ctx);
      },
    },
    { id: 'balloon', draw: (ctx) => pixels(ctx, { x: BAL.x - BAL.rx - 4, y: BAL.y - BAL.ry - 4, w: BAL.rx * 2 + 8, h: BAL.ry * 2 + 8 }, balloonPx, 2) },
    {
      id: 'jar',
      draw: (ctx) => traceSolid(ctx, BOX, 2, sample, (a, b) => (a === 0 || b === 0 ? 3.2 : 1.6), hex(INK), 60),
    },
    {
      id: 'fx',
      draw: (ctx) => {
        knot(ctx);
        label(ctx);
        // a few coins that bounced off the jar, lying on the coping, lit by its glow
        for (const [x, dy, r, rot] of [
          [166, -3, 8, 0.1],
          [186, -1, 7, -0.2],
          [452, -2, 8, 0.15],
        ] as const) coin(ctx, x, COPE + dy, r, 0.8, rot, 0.5);
        glowAt(ctx, HEART_S[0], HEART_S[1] - 6, 90, '#ffc050', 0.3);
        bolt(ctx);
        burst(ctx, TIP_S[0], TIP_S[1], 15);
      },
    },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.22, cool: 0.28, sat: 0.12 }),
  shade: L.shade({ w: W, h: H }, 0.3, 0.55),
};

registerCardScene(TIPMAGNET_CARD);
