// Tip Storm's card (Rare; Rare fix run F, 2026-12-22, to Tron's note: "maybe do an actual storm but raining money
// instead of this for an easy seem less loop"). "15% of kills: +3 tips" told as weather: a thunderstorm over a small
// Italian street at dusk, and what comes down is money: gold tip coins and banknotes falling in slanting sheets, as
// rain does, off a pizzeria's striped awning in three spouts on to heaps along its drip line, bouncing off the wet
// cobbles and lying strewn across them. No foot.
//
// Lit by one key: the pizzeria's shop window, warm, low on the left. It lights the awning's underside, the heaps and
// the coins nearest it, and streaks the wet cobbles; the storm is a cold slate dark round it.
//
// Far to near (all traced per pixel, inked where parts meet): the storm sky and the far side of the piazza (a
// campanile, low roofs); the cobbles (wet basalt setts, puddles mirroring the window); the pizzeria (stucco, the
// window, the door, shuttered windows above), its awning (red and cream canvas, a scalloped valance lettered
// PIZZERIA); the heaps and every lying coin, each a milled disc with a stamped slice; banknotes plastered on the wet.
//
// Motion: the money rain falls all loop long, each piece on a whole number of falls a loop, so the loop is seamless
// by construction; the three spouts pour, coins hop off the heaps where they land, notes flutter down. The beat on
// top: a gust, then lightning behind the campanile, the sky and the street flashing cold, and a burst of notes thrown
// across on the wind.

import { type CardSceneSpec } from '../../art/scene/card';
import { glowFast } from '../../art/scene/kit';
import { type Sample, type V3, camera, cross, dot, norm, reflect, traceSolid } from '../../art/scene/march';
import { type RGB, add3, fbm, hash, hex, lerp3, mul3, pixels, put, sat, smooth, vnoise } from '../../art/scene/pixels';
import { RARE_BUDGET, bump, rise } from '../../art/scene/rare';
import { twinkle } from '../../art/scene/treasure';
import { type Ctx, makeCanvas, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
const INK = '#120a08';
const HEX: Record<string, RGB> = {};
const hx = (h: string): RGB => (HEX[h] ??= hex(h));
const len2 = (a: number, b: number): number => Math.sqrt(a * a + b * b);
const rnd = (i: number, k: number): number => hash(i * 7 + 3, k * 13 + 1);
const TAU = Math.PI * 2;

// ——— the camera: the eye at the origin, looking level along +y (z up), standing in the street ———

const K = 330;
const CX = 300;
const CY = 150;
/** The eye looking a little down (radians). */
const PITCH = 0.1;
const CP = Math.cos(PITCH);
const SP = Math.sin(PITCH);
const CAM = camera({ cx: CX, cy: CY, k: K, pitch: PITCH, dist: 0 });
const EYE: V3 = [0, 0, 0];
/** The cobbles' level (the eye stands this high over them). */
const G = -2.75;
/** The eye turned to the left, towards the shop (radians), and that turn's sine and cosine. */
const YAW = -0.3;
const YC = Math.cos(YAW);
const YS = Math.sin(YAW);
/** The unit ray from the eye through a point of the card (world). */
function ray(sx: number, sy: number): V3 {
  const r = CAM.ray(sx, sy);
  return [r[0] * YC + r[1] * YS, -r[0] * YS + r[1] * YC, r[2]];
}
/** The view's forward direction (world). */
const FWD: V3 = [CP * YS, CP * YC, -SP];
/** A world point's depth along the view. */
const depthOf = (p: V3): number => dot(p, FWD);
/** A world point on the card. */
function proj(p: V3): [number, number] {
  const q = CAM.proj([p[0] * YC - p[1] * YS, p[0] * YS + p[1] * YC, p[2]]);
  return [q[0], q[1]];
}
/** The world point on the card at (sx, sy) at view depth d. */
function unproj(sx: number, sy: number, d: number): V3 {
  const r = ray(sx, sy);
  const t = d / dot(r, FWD);
  return [r[0] * t, r[1] * t, r[2] * t];
}

// ——— the street ———

/** The pizzeria: a low one-storey building, its front a plane at x = XL from its near end (YB0) to its far corner;
 *  its parapet's top. */
const XL = -3.2;
const YB0 = -1;
const CORNER = 12.5;
const ROOF = G + 3.6;
/** The far side of the piazza (a row of low buildings across at depth FAR). */
const FAR = 26;
/** The awning: fixed to the wall at ZA, its front edge out at XF and down at ZF, from Y0 to Y1; its valance's drop. */
const ZA = G + 2.95;
const XF = -1.6;
const ZF = G + 2.45;
const Y0 = 0.4;
const Y1 = 10.4;
const VAL = 0.34;
/** The shop window (along the front, heights) and the door. */
const WIN = { y0: 1.6, y1: 7.0, z0: G + 0.5, z1: G + 2.3 };
const DOOR = { y0: 7.5, y1: 8.6, z0: G, z1: G + 2.35 };
/** The window's light: the key. Where it stands (just out of the glass) and its colour. */
const WL: V3 = [XL + 0.4, 4.5, G + 1.2];
const WCOL: RGB = [1.0, 0.6, 0.26];
/** The storm's light from the sky: cold, dim. */
const AMB: RGB = [0.16, 0.19, 0.25];

/** The spouts: where the money pours off the valance (depth), and its heap's peak height. */
const SPOUTS = [
  { y: 5.0, h: 0.62, r: 0.6 },
  { y: 6.8, h: 0.58, r: 0.56 },
  { y: 9.0, h: 0.52, r: 0.52 },
];
const SPOUT_X = XF + 0.12;

/** The heaps along the drip line: their height at (x, y) over the cobbles. */
function heapH(x: number, y: number): number {
  let h = 0;
  for (const s of SPOUTS) {
    const d = len2((x - SPOUT_X) * 1.05, (y - s.y) * 0.9) / s.r;
    if (d < 1.6) h = Math.max(h, s.h * Math.max(0, 1 - d * d * 0.42) ** 1.3);
  }
  // a low ridge joining them along the drip line
  if (y > 4.4 && y < 9.7) h = Math.max(h, 0.12 * Math.exp(-(((x - SPOUT_X) / 0.32) ** 2)));
  if (h <= 0) return 0;
  return h * (0.94 + 0.12 * fbm(x * 5 + 3, y * 5, 2));
}
const HEAP_BOX = { x0: SPOUT_X - 0.95, x1: SPOUT_X + 0.95, y0: 4.1, y1: 10.0, h: 0.68 };

/** The campanile's place along the far row (world x). */
const CAMP = 4.6;
/** The far row's roofline at world x (depth FAR): its top over the cobbles, and whether it's the campanile. */
function farTop(wx: number): [number, number] {
  if (Math.abs(wx - CAMP) < 0.9) {
    // the campanile: its shaft, a belfry, a short spire
    const c = Math.abs(wx - CAMP);
    return [c < 0.2 ? 9.4 - c * 4 : c < 0.55 ? 8.4 - c * 1.6 : 7.2, 1];
  }
  const block = Math.floor((wx + 40) / 3.3);
  const base = 2.6 + 1.6 * rnd(block, 3);
  // a pitched roof on some
  const f = ((wx + 40) / 3.3) % 1;
  const pitch = rnd(block, 4) > 0.5 ? 0.6 * (1 - Math.abs(f - 0.5) * 2) : 0;
  const dome = Math.abs(wx - 13) < 1.9 ? 2.2 * Math.sqrt(Math.max(0, 1 - ((wx - 13) / 1.9) ** 2)) : 0;
  return [base + pitch + dome, 0];
}

// ——— the coins: each a milled disc ———

interface Coin {
  c: V3;
  ax: V3;
  u: V3;
  v: V3;
  r: number;
  id: number;
}
const HIT_N: V3 = [0, 0, 0];
let HIT_CAP = false;
const CR = 0.085;
const CH = 0.012;
let NEXT_ID = 0;
function mkCoin(c: V3, ax: V3, r = CR): Coin {
  const a = norm(ax);
  const t = Math.abs(a[2]) < 0.9 ? cross(a, [0, 0, 1]) : cross(a, [1, 0, 0]);
  const u = norm(t);
  const v = cross(a, u);
  const id = 30 + (NEXT_ID++ % 200);
  return { c, ax: a, u, v, r, id };
}
const tumble = (i: number, k: number): V3 => norm([rnd(i, k) * 2 - 1, rnd(i, k + 1) * 2 - 1, rnd(i, k + 2) * 2 - 1]);

/** A ray against a coin of half-thickness h (iq's capped cylinder): the distance, its normal in HIT_N. */
function hitCoinScaled(ro: V3, rd: V3, c: Coin, h: number): number {
  const ba: V3 = [c.ax[0] * 2 * h, c.ax[1] * 2 * h, c.ax[2] * 2 * h];
  const oc: V3 = [ro[0] - (c.c[0] - c.ax[0] * h), ro[1] - (c.c[1] - c.ax[1] * h), ro[2] - (c.c[2] - c.ax[2] * h)];
  const baba = dot(ba, ba);
  const bard = dot(ba, rd);
  const baoc = dot(ba, oc);
  const k2 = baba - bard * bard;
  const k1 = baba * dot(oc, rd) - baoc * bard;
  const k0 = baba * dot(oc, oc) - baoc * baoc - c.r * c.r * baba;
  let hh = k1 * k1 - k2 * k0;
  if (hh < 0 || Math.abs(k2) < 1e-9) return -1;
  hh = Math.sqrt(hh);
  let t = (-k1 - hh) / k2;
  const y = baoc + t * bard;
  if (y > 0 && y < baba && t > 0) {
    for (let k = 0; k < 3; k++) HIT_N[k] = (oc[k] + t * rd[k] - (ba[k] * y) / baba) / c.r;
    HIT_CAP = false;
    return t;
  }
  t = ((y < 0 ? 0 : baba) - baoc) / bard;
  if (t > 0 && Math.abs(k1 + k2 * t) < hh) {
    const s = Math.sign(y) / Math.sqrt(baba);
    for (let k = 0; k < 3; k++) HIT_N[k] = ba[k] * s;
    HIT_CAP = true;
    return t;
  }
  return -1;
}

/** The face's relief at (u, v) (in the coin's radii): a raised rim and a stamped pizza slice. */
function relief(u: number, v: number): number {
  const rr = len2(u, v);
  const rim = smooth(0.74, 0.8, rr) * smooth(0.99, 0.93, rr);
  const y = -v;
  const wedge = smooth(0.04, -0.02, Math.abs(u) - (y + 0.42) * 0.52) * smooth(-0.44, -0.38, y) * smooth(0.5, 0.44, y);
  const crust = smooth(0.06, 0.0, Math.abs(len2(u, y + 0.42) - 0.9)) * smooth(0.05, -0.02, Math.abs(u) - 0.42) * 0.5;
  const pep = smooth(0.11, 0.07, len2(u + 0.09, y - 0.18)) + smooth(0.09, 0.05, len2(u - 0.1, y - 0.0));
  return rim + 0.75 * wedge + crust - 0.35 * pep * wedge;
}

/** What a coin mirrors: the storm sky (pale low, slate high), the wet street, and the warm window off to the left. */
function env(r: V3, at: V3): RGB {
  let c: RGB;
  if (r[2] > 0) c = lerp3([0.5, 0.56, 0.6], [0.16, 0.19, 0.27], Math.min(1, r[2] * 2.2));
  else c = lerp3([0.2, 0.19, 0.2], [0.1, 0.09, 0.1], Math.min(1, -r[2] * 2));
  // the window: a broad warm bright patch towards it
  const w = norm([WL[0] - at[0], WL[1] - at[1], WL[2] - at[2]]);
  const s = Math.max(0, dot(r, w));
  const near = 1 / (1 + 0.25 * len2(WL[0] - at[0], WL[1] - at[1]) ** 2);
  return add3(c, [2.6, 1.6, 0.7], (s ** 14 * 1.8 + s ** 3 * 0.35) * (0.35 + near));
}

const RAMP: [number, RGB][] = [
  [0, [34, 14, 2]],
  [0.25, [100, 48, 6]],
  [0.55, [186, 116, 16]],
  [0.9, [244, 186, 46]],
  [1.35, [255, 230, 128]],
  [2.0, [255, 252, 225]],
];
function goldRamp(I: number): RGB {
  if (I <= 0) return [...RAMP[0][1]];
  for (let i = 1; i < RAMP.length; i++) {
    if (I < RAMP[i][0]) {
      const [a, ca] = RAMP[i - 1];
      const [b, cb] = RAMP[i];
      return lerp3(ca, cb, (I - a) / (b - a));
    }
  }
  return add3(RAMP[RAMP.length - 1][1], [255, 255, 255], (I - 2) * 0.3);
}

/** The window's light reaching p with normal n: its strength (0 … ~2). */
function winLight(p: V3, n: V3): number {
  // the window is a long light: from the nearest point along it
  const wy = Math.min(WIN.y1 - 0.4, Math.max(WIN.y0 + 0.4, p[1]));
  const l: V3 = [WL[0] - p[0], wy - p[1], WL[2] - p[2]];
  const d2 = dot(l, l);
  const ln = norm(l);
  // the window throws its light out into the street, not along its own wall
  const out = smooth(-0.15, 0.4, -ln[0]);
  return (Math.max(0, dot(n, ln)) * 3.4 * out) / (d2 + 0.7);
}

function shadeCoin(p: V3, rd: V3, c: Coin, nIn: V3, cap: boolean): RGB {
  let n: V3 = nIn;
  const q: V3 = [p[0] - c.c[0], p[1] - c.c[1], p[2] - c.c[2]];
  const qu = dot(q, c.u) / c.r;
  const qv = dot(q, c.v) / c.r;
  let cav = 1;
  if (cap) {
    const e = 0.03;
    const h0 = relief(qu, qv);
    const du = (relief(qu + e, qv) - relief(qu - e, qv)) / (2 * e);
    const dv = (relief(qu, qv + e) - relief(qu, qv - e)) / (2 * e);
    const k = 0.27 * Math.sign(dot(nIn, c.ax));
    n = norm([n[0] - (c.u[0] * du + c.v[0] * dv) * k, n[1] - (c.u[1] * du + c.v[1] * dv) * k, n[2] - (c.u[2] * du + c.v[2] * dv) * k]);
    cav = 0.78 + 0.22 * sat(h0 + 0.3);
  } else {
    const ph = Math.atan2(qv, qu);
    const g = 0.35 * Math.sin(ph * 90);
    const tg: V3 = [-Math.sin(ph) * c.u[0] + Math.cos(ph) * c.v[0], -Math.sin(ph) * c.u[1] + Math.cos(ph) * c.v[1], -Math.sin(ph) * c.u[2] + Math.cos(ph) * c.v[2]];
    n = norm([n[0] + tg[0] * g, n[1] + tg[1] * g, n[2] + tg[2] * g]);
    cav = 0.85;
  }
  const rf = reflect(rd, n);
  const e = env(rf, p);
  const nv = Math.max(0, -dot(n, rd));
  const fres = 0.82 + 0.18 * (1 - nv) ** 4;
  const wl = winLight(p, n);
  const I = cav * ((0.3 * e[0] + 0.55 * e[1] + 0.15 * e[2]) * fres * 0.95 + 0.12 + 0.55 * wl);
  const out = goldRamp(I);
  out[2] += 34 * sat(e[2] - e[0]) * 0.7;
  return add3(out, [255, 220, 150], (1 - nv) ** 2 * Math.min(1, wl) * 0.8);
}

// ——— the lying coins: on the heaps, strewn over the cobbles ———

const COINS: Coin[] = [];
/** The strewn coins the rain's landers come down on (each a lander's spot): their index in COINS. */
const LANDS: number[] = [];
/** The banknotes plastered on the wet cobbles: each its middle, its turn, its half size (long, short). */
const NOTES_DOWN: { x: number; y: number; a: number; l: number; s: number }[] = [];
let MADE = false;
/** The lying money, placed once (on the cobbles the eye can see). */
function makeWorld(): void {
  if (MADE) return;
  MADE = true;
  // the heaps' skins: coins lying every way over each mound
  for (let i = 0; i < 1100; i++) {
    const x = HEAP_BOX.x0 + rnd(i, 1) * (HEAP_BOX.x1 - HEAP_BOX.x0);
    const y = HEAP_BOX.y0 + rnd(i, 2) * (HEAP_BOX.y1 - HEAP_BOX.y0);
    const h = heapH(x, y);
    if (h < 0.03) continue;
    const e = 0.04;
    const nx = -(heapH(x + e, y) - heapH(x - e, y)) / (2 * e);
    const ny = -(heapH(x, y + e) - heapH(x, y - e)) / (2 * e);
    const tl = tumble(i, 3);
    COINS.push(mkCoin([x, y, G + h + 0.004 + rnd(i, 4) * 0.02], norm([nx + tl[0] * 0.6, ny + tl[1] * 0.6, 1]), CR * (0.92 + 0.12 * rnd(i, 5))));
  }
  // on the awning: gathered along its front bar (the canvas sags to it), most where it spills over, a few up the slope
  const slope = (ZF - ZA) / (XF - XL);
  for (let i = 0; i < 900; i++) {
    const y = Y0 + 0.3 + rnd(i, 61) * (Y1 - Y0 - 0.6);
    let near = 0;
    for (const sp of SPOUTS) near = Math.max(near, Math.exp(-(((y - sp.y) / 0.6) ** 2)));
    const up = rnd(i, 62) ** (2.5 - near) * (0.25 + 0.35 * near);
    if (rnd(i, 63) > 0.35 + 0.65 * near && up > 0.08) continue;
    const x = XF - 0.05 - up * (XF - XL);
    const pile = 0.05 * near * (1 - up * 3) * rnd(i, 64);
    const z = ZF + (x - XF) * slope + CH + 0.004 + Math.max(0, pile);
    const tl = tumble(i, 65);
    COINS.push(mkCoin([x, y, z], norm([-slope + tl[0] * 0.5, tl[1] * 0.5, 1]), CR * (0.92 + 0.12 * rnd(i, 66))));
  }
  // strewn over the street: thick round the heaps, thinning out across the piazza (picked on the card, so each is in view)
  const spouts = SPOUTS.map((sp) => proj([SPOUT_X, sp.y, G]));
  for (let i = 0; i < 700 && COINS.length < 1500; i++) {
    const near = rnd(i, 12) < 0.5;
    const sp = spouts[i % 3];
    const sx = near ? sp[0] + (rnd(i, 13) - 0.35) * 150 : rnd(i, 13) * W;
    const sy = near ? sp[1] + (rnd(i, 14) - 0.4) * 50 : CY + 34 + rnd(i, 14) ** 1.6 * (H - CY - 20);
    const g = groundAt(sx, sy);
    if (!g || heapH(g[0], g[1]) > 0.01) continue;
    const tl = tumble(i, 15);
    COINS.push(mkCoin([g[0], g[1], G + CH + 0.003], norm([tl[0] * 0.22, tl[1] * 0.22, 1]), CR * (0.95 + 0.1 * rnd(i, 16))));
    if (sy > 170 && sy < 285 && LANDS.length < 18 && rnd(i, 17) < 0.3) LANDS.push(COINS.length - 1);
  }
  for (const [sx, sy, a] of [
    [430, 262, 0.5],
    [520, 210, -0.3],
    [330, 282, 1.1],
    [470, 186, 0.2],
    [150, 268, -0.8],
    [395, 222, 0.9],
  ] as const) {
    const g = groundAt(sx, sy);
    if (g) NOTES_DOWN.push({ x: g[0], y: g[1], a, l: 0.2, s: 0.1 });
  }
}

/** The coins binned by where they fall on the card. */
const BIN = 10;
const BW = Math.ceil(W / BIN);
const BH = Math.ceil(H / BIN);
function binCoins(list: Coin[]): Coin[][] {
  const bins: Coin[][] = Array.from({ length: BW * BH }, () => []);
  for (const c of list) {
    const [sx, sy] = proj(c.c);
    const sr = (K * (c.r + CH)) / depthOf(c.c) + 2;
    for (let j = Math.max(0, Math.floor((sy - sr) / BIN)); j <= Math.min(BH - 1, Math.floor((sy + sr) / BIN)); j++) {
      for (let i = Math.max(0, Math.floor((sx - sr) / BIN)); i <= Math.min(BW - 1, Math.floor((sx + sr) / BIN)); i++) bins[j * BW + i].push(c);
    }
  }
  return bins;
}
let BINS: Coin[][] | null = null;

// ——— the banknotes plastered on the wet cobbles ———

/** A note's face pattern at (u, v) in −1…1: 0 paper, 1 its green print. */
function notePrint(u: number, v: number): number {
  const border = Math.abs(u) > 0.86 || Math.abs(v) > 0.78 ? 1 : 0;
  const inner = Math.abs(Math.abs(u) - 0.8) < 0.03 || Math.abs(Math.abs(v) - 0.7) < 0.05 ? 1 : 0;
  const oval = Math.abs(len2(u / 0.34, v / 0.55) - 1) < 0.12 ? 1 : 0;
  const face = len2(u / 0.22, (v + 0.05) / 0.38) < 1 ? 0.6 : 0;
  const lines = Math.abs(u) > 0.42 && Math.abs(u) < 0.78 && Math.abs(v) < 0.5 && Math.sin(v * 40) > 0.6 ? 0.55 : 0;
  return Math.max(border, inner, oval, face, lines);
}

// ——— the PIZZERIA lettering on the valance (a mask painted once) ———

let LETTERS: Uint8ClampedArray | null = null;
const LET_W = 512;
const LET_H = 48;
function letters(): Uint8ClampedArray {
  if (LETTERS) return LETTERS;
  const [cv, cx] = makeCanvas(LET_W, LET_H);
  cx.fillStyle = '#fff';
  cx.font = `800 40px Fredoka, sans-serif`;
  cx.textAlign = 'center';
  cx.textBaseline = 'middle';
  const word = 'PIZZERIA';
  for (let i = 0; i < word.length; i++) cx.fillText(word[i], ((i + 0.5) / word.length) * LET_W, LET_H / 2 + 2);
  LETTERS = cx.getImageData(0, 0, LET_W, LET_H).data;
  cv.width = cv.height = 0;
  return LETTERS;
}
const letterAt = (u: number, v: number): number => {
  const L = letters();
  const i = Math.floor(u * LET_W);
  const j = Math.floor(v * LET_H);
  if (i < 0 || j < 0 || i >= LET_W || j >= LET_H) return 0;
  return L[(j * LET_W + i) * 4 + 3] / 255;
};

// ——— the sky ———

function skyPx(x: number, y: number): RGB {
  // slate dark overhead, a sick pale band low behind the town where the storm's edge lets the last light under
  const hz = 118;
  const gy = sat(y / hz);
  let c = lerp3(hx('#0e121c'), hx('#232b3a'), sat(gy * 1.2));
  // the cloud deck: heavy billows hanging in rows, their bellies dark, their lower lips lit by the band
  const wx = x * 0.0075 + 0.7 * fbm(x * 0.004 + 3, y * 0.012, 3);
  const wy = y * 0.022 - 0.4 * fbm(x * 0.006, y * 0.01 + 7, 2);
  const d = fbm(wx, wy, 5);
  const d2 = fbm(wx + 0.01, wy - 0.07, 5);
  const body = smooth(0.42, 0.62, d);
  const lip = sat((d - d2) * 7) * body;
  c = lerp3(c, hx('#2e3848'), body * 0.8);
  c = lerp3(c, hx('#6a7484'), lip * (0.35 + 0.5 * gy));
  c = lerp3(c, hx('#090b12'), smooth(0.62, 0.8, d) * 0.55 * (1 - gy * 0.6));
  // the band, under the deck, behind the town
  const band = smooth(0.55, 1, gy) * (1 - 0.5 * body);
  c = lerp3(c, lerp3(hx('#7a8274'), hx('#a49a78'), sat((x - 300) / 260)), band * 0.75);
  // fine texture
  c = mul3(c, 0.96 + 0.06 * vnoise(x * 0.5 - y * 0.15, y * 0.05));
  return c;
}

// ——— the scene, traced ———

/** Parts: 1 cobbles, 2 the wall, 3 the window, 4 the awning's underside, 5 the valance, 6 the far row, 7 the heaps,
 *  8 the door, 9 a note, 10 the awning's near flap, 11 the plinth; coins 30 and up. */
function hitAwning(rd: V3): [number, number] {
  // its underside: the plane through the wall line (XL, ZA) and the front edge (XF, ZF)
  let best = -1;
  let part = 0;
  {
    const nx = ZA - ZF;
    const nz = XF - XL;
    // plane: nx*(x - XL) + nz*(z - ZA) = 0
    const den = nx * rd[0] + nz * rd[2];
    if (Math.abs(den) > 1e-6) {
      const t = (nx * XL + nz * ZA) / den;
      const y = rd[1] * t;
      const x = rd[0] * t;
      if (t > 0 && y > Y0 && y < Y1 && x > XL && x < XF) {
        best = t;
        // from above (its top, the canvas the money lands on) or below
        part = nx * rd[0] + nz * rd[2] < 0 ? 14 : 4;
      }
    }
  }
  // the valance: a vertical strip at XF from ZF down VAL, its hem scalloped
  if (rd[0] < 0) {
    const t = XF / rd[0];
    const y = rd[1] * t;
    const z = rd[2] * t;
    if (t > 0 && y > Y0 && y < Y1) {
      const sc = (y - Y0) / 0.42;
      const hem = ZF - VAL + 0.05 * (1 - Math.abs(((sc % 1) + 1) % 1 - 0.5) * 2) ** 0.6;
      if (z < ZF && z > ZF - VAL - 0.06 && z > hem - 0.06 + 0.06 * (1 - Math.sin(Math.PI * (((sc % 1) + 1) % 1)))) {
        if (best < 0 || t < best) {
          best = t;
          part = 5;
        }
      }
    }
  }
  // the near flap: a triangle at Y0 from the wall to the front edge
  if (rd[1] > 0) {
    const t = Y0 / rd[1];
    const x = rd[0] * t;
    const z = rd[2] * t;
    const s = (x - XL) / (XF - XL);
    if (t > 0 && s > 0 && s < 1) {
      const top = ZA + (ZF - ZA) * s;
      const bot = ZA - 0.5 + (ZF - VAL - (ZA - 0.5)) * s;
      if (z < top && z > bot && (best < 0 || t < best)) {
        best = t;
        part = 10;
      }
    }
  }
  return [best, part];
}

let SEE_COINS = true;
const DBG = false;
/** What the eye meets through (x, y): its distance, its part, the coin it hit. */
const TR = { t: 0, part: 0, hit: null as Coin | null, hn: [0, 0, 1] as V3, hcap: false, rd: [0, 1, 0] as V3 };
function traceAt(x: number, y: number): void {
  const rd = ray(x, y);
  let t = Infinity;
  let part = 0;
  // the cobbles
  if (rd[2] < 0) {
    const tg = G / rd[2];
    if (tg * rd[1] < FAR + 0.01) {
      t = tg;
      part = 1;
    }
  }
  // the wall
  if (rd[0] < 0) {
    const tw = XL / rd[0];
    const yy = rd[1] * tw;
    const zz = rd[2] * tw;
    if (tw < t && yy > YB0 && yy < CORNER && zz < ROOF && zz > G) {
      t = tw;
      part = 2;
      if (zz > ROOF - 0.32) part = 12;
      if (yy > WIN.y0 && yy < WIN.y1 && zz > WIN.z0 && zz < WIN.z1) part = 3;
      else if (yy > DOOR.y0 && yy < DOOR.y1 && zz < DOOR.z1) part = 8;
      else if (zz < G + 0.42) part = 11;
    }
  }
  // the building's near end, facing us
  if (rd[1] > 0) {
    const te = YB0 / rd[1];
    const xx = rd[0] * te;
    const zz = rd[2] * te;
    if (te < t && xx < XL && zz < ROOF && zz > G) {
      t = te;
      part = zz > ROOF - 0.32 ? 12 : 13;
    }
  }
  // the far row
  if (rd[1] > 0 && t === Infinity) {
    const tf = FAR / rd[1];
    const wx = rd[0] * tf;
    const zz = rd[2] * tf;
    const [top] = farTop(wx);
    if (zz < G + top && zz > G) {
      t = tf;
      part = 6;
    }
  }
  // the awning
  const [ta, pa] = hitAwning(rd);
  if (ta > 0 && ta < t) {
    t = ta;
    part = pa;
  }
  // the heaps: a height field, marched between where the ray drops under their top and where it meets the cobbles
  if (rd[2] < 0) {
    const t0 = (G + HEAP_BOX.h) / rd[2];
    const t1 = Math.min(t, G / rd[2]);
    if (t0 < t1) {
      const n = 48;
      let prev = 1;
      for (let i = 0; i <= n; i++) {
        const tt = t0 + ((t1 - t0) * i) / n;
        const px = rd[0] * tt;
        const py = rd[1] * tt;
        if (px < HEAP_BOX.x0 || px > HEAP_BOX.x1 || py < HEAP_BOX.y0 || py > HEAP_BOX.y1) {
          prev = 1;
          continue;
        }
        const f = rd[2] * tt - (G + heapH(px, py));
        if (f < 0 && heapH(px, py) > 0.004) {
          // refine between the last two
          let lo = tt - (t1 - t0) / n;
          let hi = tt;
          if (prev <= 0) lo = tt;
          for (let k = 0; k < 6; k++) {
            const m = (lo + hi) / 2;
            if (rd[2] * m - (G + heapH(rd[0] * m, rd[1] * m)) < 0) hi = m;
            else lo = m;
          }
          if (hi < t) {
            t = hi;
            part = 7;
          }
          break;
        }
        prev = f;
      }
    }
  }
  // the coins
  let hit: Coin | null = null;
  let hn: V3 = [0, 0, 1];
  let hcap = false;
  if (SEE_COINS && BINS) {
    const bx = Math.floor(x / BIN);
    const by = Math.floor(y / BIN);
    if (bx >= 0 && bx < BW && by >= 0 && by < BH) {
      for (const c of BINS[by * BW + bx]) {
        const tc = hitCoinScaled(EYE, rd, c, CH);
        if (tc > 0 && tc < t) {
          t = tc;
          hit = c;
          hn = [HIT_N[0], HIT_N[1], HIT_N[2]];
          hcap = HIT_CAP;
        }
      }
    }
  }
  TR.t = t;
  TR.part = part;
  TR.hit = hit;
  TR.hn = hn;
  TR.hcap = hcap;
  TR.rd = rd;
}
function sample(x: number, y: number): Sample | null {
  traceAt(x, y);
  const { t, part, rd } = TR;
  let hn = TR.hn;
  if (t === Infinity) return null;
  const p: V3 = [rd[0] * t, rd[1] * t, rd[2] * t];
  if (TR.hit) {
    if (dot(hn, rd) > 0) hn = [-hn[0], -hn[1], -hn[2]];
    return { id: TR.hit.id, c: shadeCoin(p, rd, TR.hit, hn, TR.hcap) };
  }
  return { id: part, c: shadePart(p, rd, part, x, y) };
}
/** How far the eye sees through (x, y) before it meets the world (coins aside). */
function sceneT(x: number, y: number): number {
  const was = SEE_COINS;
  SEE_COINS = false;
  traceAt(x, y);
  SEE_COINS = was;
  return TR.t;
}
/** The point of the cobbles (or a heap) at (x, y), if that's what the eye meets there. */
function groundAt(x: number, y: number): V3 | null {
  const t = sceneT(x, y);
  if (TR.part !== 1 || t === Infinity) return null;
  return [TR.rd[0] * t, TR.rd[1] * t, TR.rd[2] * t];
}

/** Light a matte surface: the storm's cold fill from above, the window's warm key. */
function matte(alb: RGB, p: V3, n: V3, ao = 1): RGB {
  const wl = winLight(p, n);
  const sky = (0.55 + 0.45 * Math.max(0, n[2])) * ao;
  return [255 * alb[0] * (AMB[0] * sky * 1.6 + WCOL[0] * wl), 255 * alb[1] * (AMB[1] * sky * 1.6 + WCOL[1] * wl), 255 * alb[2] * (AMB[2] * sky * 1.6 + WCOL[2] * wl)];
}

/** The shop window seen straight on (or in a mirror): the warm room behind the glass, at a wall point (y, z). */
function windowAt(y: number, z: number): RGB {
  const u = (y - WIN.y0) / (WIN.y1 - WIN.y0);
  const v = (z - WIN.z0) / (WIN.z1 - WIN.z0);
  // the room: warm, brightest high in the middle (the pendant lamps), the oven's mouth glowing low at the back
  let c = lerp3(hx('#b0581c'), hx('#ffcf7a'), sat(0.3 + v * 0.7 - Math.abs(u - 0.5) * 0.5));
  c = add3(c, [255, 120, 30], 0.7 * Math.exp(-(((u - 0.68) / 0.1) ** 2) - (((v - 0.32) / 0.12) ** 2)));
  for (const lx of [0.22, 0.5, 0.78]) c = add3(c, [255, 240, 190], 0.9 * Math.exp(-(((u - lx) / 0.035) ** 2) - (((v - 0.86) / 0.05) ** 2)));
  // the counter's dark top across low down, pizzas' silhouettes on it
  if (v < 0.26) c = mul3(c, 0.45 + 0.2 * v);
  if (v > 0.24 && v < 0.3 && Math.abs(((u * 4) % 1) - 0.5) < 0.3) c = mul3(c, 0.6);
  // the frame: mullions into three panes, a transom, and the glass's own cold reflections
  const fu = Math.min(Math.abs(u - 1 / 3), Math.abs(u - 2 / 3), u, 1 - u);
  const fv = Math.min(Math.abs(v - 0.78), v, 1 - v);
  if (fu < 0.018 || fv < 0.025) return hx('#2a1810');
  const streak = smooth(0.9, 1, Math.sin((u * 3 + v * 1.4) * 5.2)) * 0.25;
  return add3(c, [90, 110, 140], streak);
}

function cobbleAt(gx: number, gy: number, foot: number): { alb: RGB; n: V3; wet: number; puddle: number } {
  // basalt setts in courses across the street, staggered
  const sy = gy / 0.2;
  const row = Math.floor(sy);
  const sx = gx / 0.24 + (row % 2) * 0.5 + rnd(row, 1) * 0.3;
  const col = Math.floor(sx);
  const fx = sx - col - 0.5;
  const fy = sy - row - 0.5;
  const id = hash(col * 3 + 7, row * 5 + 1);
  const e = Math.max(Math.abs(fx) * 1.04, Math.abs(fy));
  // (far off, where a sett is a few pixels or less, the pattern fades to its average: no moiré)
  const fine = smooth(0.09, 0.035, foot);
  const dome = smooth(0.5, 0.32, e);
  const n: V3 = norm([-fx * 0.9 * (1 - dome * 0.6) * fine, -fy * 0.9 * (1 - dome * 0.6) * fine, 1]);
  let alb = lerp3([0.27, 0.25, 0.25], lerp3([0.2, 0.19, 0.2], [0.36, 0.33, 0.32], id), fine);
  alb = mul3(alb, 0.85 + 0.25 * vnoise(gx * 30, gy * 30) * fine + 0.12 * (1 - fine) * vnoise(gx * 3, gy * 3));
  // the joints: dark and wet
  const joint = smooth(0.4, 0.5, e) * fine;
  alb = lerp3(alb, [0.06, 0.05, 0.05], joint + (1 - fine) * 0.25);
  // puddles in the dips
  const pd = fbm(gx * 0.55 + 11, gy * 0.42, 3);
  const puddle = smooth(0.6, 0.66, pd);
  return { alb, n: puddle > 0.5 ? [0, 0, 1] : n, wet: 0.35 + 0.65 * joint, puddle };
}

/** Where a mirrored ray off the street goes: the window (warm), the awning's lit underside, or the sky. */
function mirror(p: V3, r: V3): RGB {
  if (r[0] < 0) {
    const t = (XL - p[0]) / r[0];
    const y = p[1] + r[1] * t;
    const z = p[2] + r[2] * t;
    if (y > WIN.y0 && y < WIN.y1 && z > WIN.z0 && z < WIN.z1) return windowAt(y, z);
    if (y > DOOR.y0 && y < DOOR.y1 && z < DOOR.z1) return [110, 60, 26];
  }
  const up = sat(r[2] * 3);
  return lerp3([96, 104, 100], [26, 32, 44], up);
}

function shadePart(p: V3, rd: V3, part: number, sx: number, sy: number): RGB {
  const [x, y, z] = p;
  if (DBG) return [[0,0,0],[60,60,60],[200,150,90],[255,220,0],[255,0,255],[255,0,0],[80,80,160],[255,200,0],[90,40,20],[0,255,0],[0,255,255],[120,120,120],[255,255,255],[0,0,255]][part] as RGB;
  if (part === 1) {
    // the cobbles: wet basalt, the window streaking across them, puddles holding the sky and the window
    const cb = cobbleAt(x, y, Math.hypot(x, y, z) / K / Math.max(0.15, -rd[2]));
    let note = -1;
    let nu = 0;
    let nv = 0;
    for (let i = 0; i < NOTES_DOWN.length; i++) {
      const nd = NOTES_DOWN[i];
      const dx = x - nd.x;
      const dy = y - nd.y;
      const u = (dx * Math.cos(nd.a) + dy * Math.sin(nd.a)) / nd.l;
      const v = (-dx * Math.sin(nd.a) + dy * Math.cos(nd.a)) / nd.s;
      if (Math.abs(u) < 1 && Math.abs(v) < 1) {
        note = i;
        nu = u;
        nv = v;
      }
    }
    if (note >= 0) {
      // a banknote stuck flat to the wet: pale green paper, darkened by the wet in blotches, its print
      const pr = notePrint(nu, nv);
      let alb = lerp3([0.62, 0.72, 0.56], [0.22, 0.38, 0.26], pr);
      alb = mul3(alb, 0.8 + 0.2 * fbm(nu * 3 + note, nv * 3, 2));
      return add3(matte(alb, p, [0, 0, 1]), [60, 70, 80], 0.1);
    }
    let c = matte(cb.alb, p, cb.n, 0.9);
    // the wet: a mirror, rough on the stones, clean on the puddles
    const n = cb.n;
    const r = reflect(rd, n);
    const cosi = Math.max(0, -dot(rd, n));
    const fres = 0.05 + 0.95 * (1 - cosi) ** 5;
    const jitter: V3 = cb.puddle > 0.5 ? [0, 0, 0] : [(vnoise(x * 40, y * 40) - 0.5) * 0.08, 0, (vnoise(x * 40 + 9, y * 40) - 0.5) * 0.06];
    const m = mirror(p, norm([r[0] + jitter[0], r[1], r[2] + jitter[2]]));
    const k = cb.puddle > 0.5 ? 0.25 + 0.75 * fres : (0.12 + 0.6 * fres) * cb.wet;
    c = lerp3(c, m, Math.min(0.92, k));
    if (cb.puddle > 0.5) {
      // the puddle's rim of wet stones, and rings where the rain hit it
      const cx = Math.floor(x / 0.9);
      const cy = Math.floor(y / 0.9);
      const rr = len2(x - (cx + 0.2 + 0.6 * hash(cx, cy)) * 0.9, (y - (cy + 0.2 + 0.6 * hash(cy, cx + 3)) * 0.9) * 1.2);
      const ring = smooth(0.02, 0, Math.abs(rr - 0.12 - 0.15 * hash(cx + 7, cy))) * smooth(10, 4, y);
      c = add3(c, [60, 66, 72], ring * 0.5);
    }
    // the heaps' shade round their feet, and the gold's warm bounce on the wet beyond it
    const hd = heapH(x - 0.12, y + 0.05) + 0.5 * heapH(x - 0.3, y + 0.1);
    let nearHeap = 0;
    for (const sp of SPOUTS) nearHeap = Math.max(nearHeap, Math.exp(-((len2(x - SPOUT_X, y - sp.y) / (sp.r * 1.7)) ** 2)));
    c = mul3(c, 1 - Math.min(0.6, hd * 3) - 0.25 * nearHeap * (hd > 0 ? 0 : 1));
    c = add3(c, [120, 80, 20], 0.18 * nearHeap * (1 - Math.min(1, hd * 4)));
    // the far piazza fades into the storm's air
    const far = smooth(6, FAR, y);
    c = lerp3(c, [58, 64, 70], far * 0.55);
    return c;
  }
  if (part === 2 || part === 11 || part === 8 || part === 12 || part === 13) {
    // the walls: old ochre stucco gone cold in the storm, patched, stained by the rain; a stone plinth along the foot,
    // a moulded cornice and parapet along the top
    const end = part === 13 || (part === 12 && Math.abs(y - YB0) < 0.01);
    const u = end ? x : y;
    const v = z - G;
    const n: V3 = end ? [0, -1, 0] : [1, 0, 0];
    let alb: RGB = lerp3([0.66, 0.5, 0.34], [0.78, 0.62, 0.42], fbm(u * 1.4, v * 1.4, 4));
    alb = mul3(alb, 0.85 + 0.2 * fbm(u * 7, v * 7, 2));
    if (fbm(u * 0.9 + 5, v * 1.1, 3) > 0.64) alb = lerp3(alb, [0.5, 0.32, 0.26], 0.55);
    if (Math.abs(vnoise(u * 3, v * 0.6) - 0.5) < 0.01) alb = mul3(alb, 0.75);
    const streak = smooth(0.55, 0.85, vnoise(u * 6, v * 0.5)) * smooth(ROOF - G, ROOF - G - 2, v);
    alb = mul3(alb, 1 - 0.3 * streak);
    if (part === 12) {
      // the cornice: pale stone in courses, a dark drip under it, its top edge catching the sky
      const c = ROOF - z;
      alb = lerp3([0.62, 0.6, 0.56], [0.74, 0.72, 0.66], fbm(u * 5, v * 9, 3));
      if (c > 0.24) alb = mul3(alb, 0.55);
      else if (c < 0.05) alb = mul3(alb, 1.25);
      else if (Math.abs(c - 0.14) < 0.02) alb = mul3(alb, 0.7);
    }
    if (part === 11) alb = lerp3([0.34, 0.33, 0.32], [0.46, 0.44, 0.42], fbm(u * 3, v * 9, 3));
    if (part === 8) {
      // the door: dark varnished wood, a lit glass panel
      const du = (y - DOOR.y0) / (DOOR.y1 - DOOR.y0);
      const dv = v / (DOOR.z1 - DOOR.z0);
      if (du > 0.14 && du < 0.86 && dv > 0.48 && dv < 0.92) return mul3(windowAt(4.2, WIN.z0 + (WIN.z1 - WIN.z0) * dv), 0.85);
      alb = lerp3([0.16, 0.08, 0.05], [0.26, 0.14, 0.08], Math.sin(du * 40) * 0.5 + 0.5);
    }
    if (part === 13) {
      // a drainpipe down the end wall's corner, a lamp bracket
      if (Math.abs(x - (XL - 0.25)) < 0.05) alb = [0.12, 0.13, 0.14];
    }
    let c = matte(alb, p, n, 0.8);
    // round the shop window: its spill on the reveal, the awning's warm bounce on the wall under it
    if (!end) {
      const nearWin = Math.exp(-(((y - (WIN.y0 + WIN.y1) / 2) / 3) ** 2) - (((z - WIN.z1) / 0.6) ** 2));
      c = add3(c, [190, 104, 40], 0.35 * nearWin * (z < ZA ? 1 : 0.3));
    }
    return c;
  }
  if (part === 3) return windowAt(y, z);
  if (part === 14) {
    // the awning's top: red and cream canvas in stripes down its slope, wet, sagging between the frame's arms into
    // shallow troughs, the storm's light on it and the sky's sheen; its front bar where the money gathers
    const stripe = Math.floor((y - Y0) / 0.42) % 2 === 0;
    let alb: RGB = stripe ? [0.74, 0.15, 0.11] : [0.92, 0.85, 0.7];
    alb = mul3(alb, 0.86 + 0.14 * fbm(y * 6, x * 6, 3));
    // grime run down the slope in the creases
    alb = mul3(alb, 1 - 0.18 * smooth(0.6, 0.9, vnoise(y * 9, x * 1.5)));
    const ph = ((y - Y0) / 1.55) % 1;
    const sag = Math.sin(ph * Math.PI);
    const s0 = (x - XL) / (XF - XL);
    const n: V3 = norm([ZA - ZF + 0.25 * sag * s0, 0.35 * Math.cos(ph * Math.PI) * s0, XF - XL]);
    // the storm's light: a dull grey dome, brighter towards the pale band low in the far sky
    const dome = (0.36 + 0.2 * n[2] + 0.12 * Math.max(0, n[1])) * (1 - 0.25 * sag * s0);
    let c: RGB = [255 * alb[0] * dome * 1.02, 255 * alb[1] * dome * 1.04, 255 * alb[2] * dome * 1.12];
    // the wet sheen: the storm's pale band mirrored, strongest across the troughs
    const r = reflect(rd, n);
    const cosi = Math.max(0, -dot(rd, n));
    const fres = 0.04 + 0.96 * (1 - cosi) ** 5;
    c = add3(c, mirror(p, r), Math.min(0.35, fres * 0.9));
    // the frame's arms show as ridges under the canvas; the front bar a dark iron rail
    if (ph < 0.03 || ph > 0.97) c = mul3(c, 1.25);
    if (s0 > 0.97) c = [34, 26, 24];
    if (s0 < 0.04) c = mul3(c, 0.55);
    return c;
  }
  if (part === 4 || part === 10) {
    // the awning's underside: red and cream canvas lit from below by the window, the light through it warm
    const stripe = Math.floor((y - Y0) / 0.36) % 2 === 0;
    let alb: RGB = stripe ? [0.72, 0.16, 0.12] : [0.9, 0.82, 0.66];
    alb = mul3(alb, 0.88 + 0.12 * fbm(y * 8, x * 8, 2));
    // the canvas sags between the frame's arms: the folds shade
    const fold = Math.sin(((y - Y0) / 1.55) * Math.PI);
    const n: V3 = norm([-(ZA - ZF), 0.12 * Math.cos(((y - Y0) / 1.55) * Math.PI), -(XF - XL)]);
    let c = matte(alb, p, n, 0.7);
    c = mul3(c, 0.85 + 0.15 * Math.abs(fold));
    // the frame's arms: dark iron rods under it
    if (Math.abs(((y - Y0) % 1.55) - 0.0) < 0.035 || Math.abs(((y - Y0) % 1.55) - 1.55) < 0.035) c = [30, 22, 20];
    if (part === 10) c = mul3(c, 0.85);
    return c;
  }
  if (part === 5) {
    // the valance: its stripes, its scallops, PIZZERIA in cream on the red; lit cold from the sky, warm at its foot
    const u = (y - 2.3) / (Y1 - 0.5 - 2.3);
    const v = (ZF - z) / VAL;
    const stripe = Math.floor((y - Y0) / 0.36) % 2 === 0;
    let alb: RGB = stripe ? [0.7, 0.14, 0.1] : [0.86, 0.78, 0.62];
    // a red band carries the lettering
    const band = v > 0.12 && v < 0.88;
    if (band) alb = [0.6, 0.1, 0.08];
    const lt = band ? letterAt(u, (v - 0.12) / 0.76) : 0;
    alb = lerp3(alb, [1.0, 0.94, 0.78], lt);
    alb = mul3(alb, 0.9 + 0.1 * fbm(y * 9, z * 30, 2));
    let c = matte(alb, p, [1, 0, 0.2], 0.9);
    // the storm's grey light on the canvas, the gold heaps' warm bounce up its foot
    c = add3(c, mul3(alb, 255), 0.16);
    c = add3(c, [150, 90, 30], 0.3 * smooth(0.2, 1, v) * Math.exp(-(((y - 5.4) / 3) ** 2)));
    // the wet sheen on the canvas
    c = add3(c, [70, 80, 90], 0.12 * smooth(0.3, 0, v));
    c = add3(c, [180, 90, 30], 0.25 * smooth(0.6, 1, v) * smooth(Y1, Y0, y));
    return c;
  }
  if (part === 6) {
    // the far side of the piazza: blue-grey in the storm's air, a few lit windows, the campanile
    const tf = FAR / rd[1];
    const wx = rd[0] * tf;
    const [, bell] = farTop(wx);
    const v = z - G;
    let c: RGB = lerp3([46, 52, 64], [60, 66, 78], fbm(wx * 2, v * 2, 3));
    if (bell) {
      c = lerp3([54, 58, 72], [70, 72, 86], fbm(wx * 4, v * 3, 3));
      if (v > 7.6 && v < 9.0 && Math.abs(wx - 7.1) < 0.4) c = [24, 26, 36];
    } else {
      const block = Math.floor((wx + 40) / 3.3);
      const wxi = ((wx + 40) % 0.8) / 0.8;
      const wvi = (v % 1.2) / 1.2;
      if (wxi > 0.35 && wxi < 0.65 && wvi > 0.35 && wvi < 0.75 && v > 0.8) {
        const lit = rnd(Math.floor((wx + 40) / 0.8), Math.floor(v / 1.2)) > 0.78;
        c = lit ? [220, 150, 70] : [30, 34, 44];
      }
      void block;
    }
    // the far air between
    return lerp3(c, [92, 100, 98], 0.25);
  }
  if (part === 7) {
    // the heap's bed between its coins: gold in shadow
    const e = 0.03;
    const n = norm([-(heapH(x + e, y) - heapH(x - e, y)) / (2 * e), -(heapH(x, y + e) - heapH(x, y - e)) / (2 * e), 1]);
    const g = fbm(x * 30, y * 30, 2);
    const wl = winLight(p, n);
    return goldRamp((0.12 + 0.3 * wl) * (0.6 + 0.5 * g));
  }
  void sx;
  void sy;
  return [255, 0, 255];
}

function inkW(a: number, b: number): number {
  const ca = a >= 30;
  const cb = b >= 30;
  if (ca && cb) return 0.8;
  if (ca || cb) {
    const o = ca ? b : a;
    return o === 7 ? 0.6 : o === 0 ? 1.1 : 1.0;
  }
  if (a === 0 || b === 0) {
    const o = a || b;
    return o === 6 ? 0.5 : o === 1 ? 0 : 1.4;
  }
  if ((a === 1 && b === 6) || (a === 6 && b === 1)) return 0;
  if ((a === 2 && b === 11) || (a === 11 && b === 2)) return 0.7;
  if ((a === 1 && b === 9) || (a === 9 && b === 1)) return 0.7;
  if ((a === 1 && b === 7) || (a === 7 && b === 1)) return 1.0;
  return 1.3;
}

// ——— the money that falls: coin and note sprites ———

const SPR = 40;
/** A coin seen at eight turns (face on to edge on), lit by the window from the lower left and the storm above. */
function coinSprites(): HTMLCanvasElement[] {
  const out: HTMLCanvasElement[] = [];
  for (let i = 0; i < 1; i++) {
    const turn = 0;
    const cn = mkCoin([0, 0, 0], norm([0.2, -Math.cos(turn), Math.sin(turn)]), 1);
    const [cv, cx] = makeCanvas(SPR, SPR);
    const R0 = SPR / 2 - 2.5;
    const at: V3 = [XF + 0.8, 4.5, G + 1.6];
    const samp = (x: number, y: number): Sample | null => {
      const ro: V3 = [(x - SPR / 2) / R0, -5, -(y - SPR / 2) / R0];
      const rd: V3 = [0, 1, 0];
      const t = hitCoinScaled(ro, rd, cn, (CH / CR) * 1.6);
      if (t < 0) return null;
      let hn: V3 = [HIT_N[0], HIT_N[1], HIT_N[2]];
      if (dot(hn, rd) > 0) hn = [-hn[0], -hn[1], -hn[2]];
      const p: V3 = [ro[0] + rd[0] * t, ro[1] + rd[1] * t, ro[2] + rd[2] * t];
      // lit as a coin out in the street a little way from the window
      const world: V3 = [at[0] + p[0] * 0.05, at[1] + p[1] * 0.05, at[2] + p[2] * 0.05];
      const c: Coin = { ...cn, c: at, r: 0.05 };
      // (a touch brighter than the lying ones: each falling coin catches the light on its way down)
      return { id: 1, c: mul3(shadeCoin(world, rd, c, hn, HIT_CAP), 1.22) };
    };
    traceSolid(cx, { x: 0, y: 0, w: SPR, h: SPR }, 2, samp, () => 2.2, hex(INK));
    out.push(cv);
  }
  return mips(out[0]);
}

/** A sprite and its halvings down to 4 px: a small coin drawn from a big sprite would alias and shimmer as it moves. */
function mips(c: HTMLCanvasElement): HTMLCanvasElement[] {
  const out = [c];
  while (out[out.length - 1].width > 6) {
    const p = out[out.length - 1];
    const [m, mx] = makeCanvas(Math.ceil(p.width / 2), Math.ceil(p.height / 2));
    mx.imageSmoothingQuality = 'high';
    mx.drawImage(p, 0, 0, m.width, m.height);
    out.push(m);
  }
  return out;
}
/** The card px a unit draws to now (set each frame), to pick a sprite's size. */
let SCALE = 1;
/** The mip of a sprite to draw `w` card units wide. */
function mip(spr: HTMLCanvasElement[], w: number): HTMLCanvasElement {
  const px = w * SCALE;
  let i = 0;
  while (i < spr.length - 1 && spr[i + 1].width >= px) i++;
  return spr[i];
}

const NW = 64;
const NH = 34;
/** A banknote's two faces (front, back) painted once. */
function noteSprites(): HTMLCanvasElement[] {
  return mips(noteSprite(0));
}
function noteSprite(side: number): HTMLCanvasElement {
  return [side].map(() => {
    const [cv, cx] = makeCanvas(NW, NH);
    pixels(cx, { x: 0, y: 0, w: NW, h: NH }, (x, y, o) => {
      const u = (x - NW / 2) / (NW / 2 - 2);
      const v = (y - NH / 2) / (NH / 2 - 2);
      if (Math.abs(u) > 1 || Math.abs(v) > 1) return;
      const edge = Math.max(Math.abs(u) * (NW / 2 - 2), Math.abs(v) * (NH / 2 - 2));
      const pr = side ? Math.max(Math.abs(u) > 0.86 || Math.abs(v) > 0.78 ? 1 : 0, len2(u / 0.3, v / 0.5) < 1 ? 0.7 : 0) : notePrint(u, v);
      let c: RGB = lerp3([226, 236, 206], [70, 124, 84], pr * 0.8);
      // a crease across, lit on one side
      c = mul3(c, 1 + 0.12 * Math.sign(u - 0.05) * smooth(0.2, 0, Math.abs(u - 0.05)));
      c = mul3(c, 0.88 + 0.12 * fbm(u * 3, v * 3, 2));
      if (edge > NH / 2 - 2.3) c = lerp3(c, [40, 70, 48], 0.85);
      put(o, c);
    }, 2);
    return cv;
  })[0];
}

// ——— the rain: every piece on a whole number of falls a loop ———

const LOOP = 6;
/** The gust and the lightning: when (s) and how long. */
const BEAT = { at: 2.4, dur: 1.9 };
/** The still's moment: the bolt's afterglow, the burst of notes on its way. */
const STILL_T = BEAT.at + BEAT.dur * (0.42 + 0.22 * 0.52);
/** The wind's slant (card px across a px down: from the right, the money blowing to the left). */
const SLANT = -0.3;

/** A coin's fall on the card (px/s) at depth d: about 4 m/s, the nearest held to a speed the eye can follow. */
const fallV = (d: number): number => Math.min(300, (K * 4.2) / d);

interface Drop {
  /** Where it lands (or leaves the card), its depth, its size (px half width). */
  lx: number;
  ly: number;
  d: number;
  s: number;
  /** Its falls a loop, its phase, its spin (turns a fall), its fall's share of the cycle (the rest is its bounce). */
  n: number;
  ph: number;
  spin: number;
  fall: number;
  lands: boolean;
  /** The heap: it lands on gold and sinks into it. */
  heap: boolean;
  /** Far: a streak of gold (too small to see turn), its length (px). */
  far: boolean;
  len: number;
}

/** Whether a piece falling at view depth d down the line from (x0, top) to (lx, ly) on the card stays in front of the
 *  world all the way (never behind the shop, its awning or a heap). */
function clearFall(lx: number, ly: number, d: number): boolean {
  for (let k = 0; k <= 12; k++) {
    const y = -20 + ((ly - 2 + 20) * k) / 12;
    const x = lx - SLANT * (ly - y);
    if (x < -10 || x > W + 10 || y < 0 || y > H) continue;
    const p = unproj(x, y, d);
    if (sceneT(x, y) < Math.hypot(p[0], p[1], p[2]) - 0.05) return false;
  }
  return true;
}

function makeDrops(): Drop[] {
  makeWorld();
  const out: Drop[] = [];
  const add = (lx: number, ly: number, d: number, lands: boolean, heap: boolean, i: number) => {
    const s = Math.max(1.2, (K * CR * 1.15) / d);
    const v = fallV(d);
    const fall = lands ? 0.86 : 1;
    // whole falls a loop, each long enough to start off the top
    const need = (ly + 40 + s * 2) / v;
    const n = Math.max(1, Math.floor((LOOP * fall) / need));
    const far = d > 8.5;
    out.push({ lx, ly, d, s, n, ph: rnd(i, 7), spin: 1 + Math.floor(rnd(i, 8) * 3), fall: far ? 1 : fall, lands, heap, far, len: far ? 4 + v * 0.05 : 0 });
  };
  let i = 0;
  // near, big: in front of everything, falling past the foot of the card
  for (let k = 0; k < 60 && out.length < 24; k++, i++) {
    const lx = -30 + rnd(i, 2) * (W + 80);
    const d = 1.6 + rnd(i, 1) * 2.6;
    if (clearFall(lx, H + 30, d)) add(lx, H + 30, d, false, false, i);
  }
  // the middle: landing on the street's strewn coins and on the heaps
  for (const li of LANDS) {
    const c = COINS[li];
    const [sx, sy] = proj(c.c);
    const d = depthOf(c.c);
    if (clearFall(sx, sy, d)) add(sx, sy - 1, d, true, false, i);
    i++;
  }
  for (let k = 0; k < 24; k++, i++) {
    const sp = SPOUTS[k % 3];
    const y = sp.y + (rnd(i, 3) - 0.5) * 1.2;
    const x = SPOUT_X + 0.15 + rnd(i, 4) * 0.55;
    const h = heapH(x, y);
    if (h < 0.06) continue;
    const q: V3 = [x, y, G + h];
    const [sx, sy] = proj(q);
    if (clearFall(sx, sy, depthOf(q))) add(sx, sy, depthOf(q), true, true, i);
  }
  // across the street and the piazza, near to far
  let mid = 0;
  for (let k = 0; k < 700 && out.length < 420; k++, i++) {
    const lx = -20 + rnd(i, 6) * (W + 60);
    // (more of them landing near: the sheets read as coins, not specks)
    const ly = 108 + rnd(i, 5) ** 0.85 * (H - 100);
    const g = groundAt(lx, ly);
    if (!g) continue;
    const d = depthOf(g);
    // (the sprites a frame kept in hand: past so many near ones, only far streaks)
    if (d < 8.5 && (mid += 1) > 70) continue;
    if (clearFall(lx, ly, d)) add(lx, ly, d, true, false, i);
  }
  return out.sort((a, b) => b.d - a.d);
}

interface Flutter {
  /** Its line of fall: x at the top, its depth, its half size, falls a loop, phase, sway (px), sways and flips a fall. */
  x0: number;
  d: number;
  s: number;
  n: number;
  ph: number;
  sway: number;
  sw: number;
  fl: number;
  rot: number;
}
/** A fluttering note's place at its phase c (0…1 of its fall), pushed left by the gust's `push`. */
function flutterAt(f: Flutter, c: number, push: number): [number, number] {
  const P = LOOP / f.n;
  const v = (K * 1.5) / f.d;
  const top = -f.s * 1.5;
  const y = top + c * Math.max(H + f.s * 3, v * P);
  return [f.x0 + SLANT * 1.4 * (y - top) + Math.sin(c * TAU * f.sw + f.rot) * f.sway - push, y];
}

function makeNotes(): Flutter[] {
  makeWorld();
  const out: Flutter[] = [];
  for (let i = 0; i < 60 && out.length < 11; i++) {
    const d = 2.2 + rnd(i, 21) * 3.4;
    const s = (K * 0.11) / d;
    const f: Flutter = { x0: 40 + rnd(i, 22) * 620, d, s, n: d < 3 ? 2 : 1, ph: rnd(i, 23), sway: 10 + rnd(i, 24) * 20, sw: 1 + Math.floor(rnd(i, 25) * 2), fl: 2 + Math.floor(rnd(i, 26) * 3), rot: rnd(i, 27) * TAU };
    // (never behind the shop or its awning on its way down)
    let ok = true;
    for (let k = 0; k <= 16 && ok; k++) {
      const [x, y] = flutterAt(f, k / 16, 0);
      if (x < -s || x > W + s || y < 0 || y > H) continue;
      const pt = unproj(x, y, d);
      if (sceneT(x, y) < Math.hypot(pt[0], pt[1], pt[2]) + 0.1) ok = false;
    }
    if (ok) out.push(f);
  }
  return out.sort((a, b) => b.d - a.d);
}

/** The three spouts on the card: where each pours off the valance's hem and where it lands on its heap. */
const SPOUT_PX = SPOUTS.map((s) => {
  const lip = proj([XF + 0.06, s.y, ZF + 0.03]);
  const land = proj([SPOUT_X, s.y, G + s.h * 0.95]);
  return { lip, land, s: (K * CR) / depthOf([SPOUT_X, s.y, 0]) };
});

/** Where the bolt leaves the cloud base (card y), inside every crop. */
const BOLT_TOP = 30;
/** The bolt: a jagged path from the cloud base down behind the campanile, with two forks (card px, made once). */
const BOLT: [number, number][][] = (() => {
  const main: [number, number][] = [];
  // (it comes down behind the far roofs, right of the campanile)
  let lo = CAMP + 1;
  let hi = CAMP + 30;
  for (let k = 0; k < 30; k++) {
    const m = (lo + hi) / 2;
    if (proj([m, FAR, G])[0] < 430) lo = m;
    else hi = m;
  }
  const end = proj([lo, FAR, G + farTop(lo)[0] + 0.05]);
  const x0 = end[0] - 34;
  for (let i = 0; i <= 14; i++) {
    const k = i / 14;
    const wob = i === 0 || i === 14 ? 0 : (rnd(i, 81) - 0.5) * 22 * Math.sin(k * Math.PI);
    main.push([x0 + (end[0] - x0) * k + wob, BOLT_TOP + (end[1] - BOLT_TOP) * k]);
  }
  const forks: [number, number][][] = [main];
  for (const [at, dir, len] of [
    [4, 1, 6],
    [8, -1, 5],
  ] as const) {
    const f: [number, number][] = [main[at]];
    let [fx, fy] = main[at];
    for (let i = 0; i < len; i++) {
      fx += dir * (6 + rnd(at * 10 + i, 82) * 8);
      fy += 6 + rnd(at * 10 + i, 83) * 6;
      f.push([fx, fy]);
    }
    forks.push(f);
  }
  return forks;
})();

/** The beat at loop time t: the gust (0…1), the flash (0…1, a flicker), the bolt's light. */
function beatAt(t: number): { gust: number; flash: number; bolt: number; u: number } {
  const u = (t - BEAT.at) / BEAT.dur;
  if (u <= 0 || u >= 1) return { gust: 0, flash: 0, bolt: 0, u: -1 };
  const gust = bump(u, 0.35);
  // the strike: 0.42 … 0.62 of the beat, two flickers
  const k = (u - 0.42) / 0.22;
  const bolt = k > 0 && k < 1 ? Math.max(rise(k, 0.18) * (1 - smooth(0.3, 0.45, k)), 0.85 * bump(sat((k - 0.42) / 0.5), 0.25)) : 0;
  const flash = bolt * 0.6 + 0.2 * bump(sat((u - 0.4) / 0.45), 0.15);
  return { gust, flash, bolt, u };
}
/** How far (card px, leftwards) the gust has pushed something airborne since loop time t0, to t. */
function gustShift(t0: number, t: number): number {
  const G1 = (tt: number): number => {
    // the gust's push integrated: a smooth step over the beat's window
    const u = (tt - BEAT.at) / BEAT.dur;
    return u <= 0 ? 0 : u >= 1 ? 1 : u * u * u * (u * (u * 6 - 15) + 10);
  };
  let s = G1(t) - G1(t0);
  if (t < t0) s += 1;
  return s * 70;
}

/** A coin tumbling: its face squashed through edge-on and over (a continuous turn, `turn` in sixteenths of a turn),
 *  tipped by `tilt`. */
function drawCoin(ctx: Ctx, spr: HTMLCanvasElement[], x: number, y: number, s: number, turn: number, tilt = 0.4): void {
  const k = Math.cos((turn / 16) * TAU);
  // (through zero, never clamped: a clamp would flip the sprite in one frame)
  const sy = k;
  if (s < 2.2) {
    ctx.drawImage(mip(spr, s * 2 * Math.max(0.5, Math.abs(sy))), x - s, y - s * Math.abs(sy), s * 2, s * 2 * Math.abs(sy));
    return;
  }
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  ctx.scale(1, sy);
  // (the sprite's size picked for its squashed height too, so a coin turning edge-on never shimmers)
  ctx.drawImage(mip(spr, s * 2 * Math.max(0.5, Math.abs(sy))), -s, -s, s * 2, s * 2);
  ctx.restore();
}

function drawNote(ctx: Ctx, spr: HTMLCanvasElement[], x: number, y: number, s: number, rot: number, flip: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  const k = Math.cos(flip);
  // (paper: it bends as it turns, never a flat card)
  ctx.transform(1, 0.18 * Math.sin(flip * 2), 0.22 * Math.sin(flip), k, 0, 0);
  ctx.drawImage(mip(spr, s * 2 * Math.max(0.5, Math.abs(k))), -s, -s * (NH / NW), s * 2, s * 2 * (NH / NW));
  ctx.restore();
}

interface Kit {
  coins: HTMLCanvasElement[];
  notes: HTMLCanvasElement[];
  drops: Drop[];
  flutter: Flutter[];
}
let KIT: Kit | null = null;
const kit = (): Kit => (KIT ??= { coins: coinSprites(), notes: noteSprites(), drops: makeDrops(), flutter: makeNotes() });

/** The splash a coin throws up off the wet where it lands: droplets out and down (age 0…1). */
function splash(ctx: Ctx, x: number, y: number, s: number, age: number): void {
  if (age <= 0 || age >= 1) return;
  const a = 1 - age;
  // the ring spreading on the wet
  ctx.strokeStyle = rgba('#d8e4ec', 0.5 * a);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.ellipse(x, y, s * (0.8 + 2.6 * age), s * (0.3 + 0.9 * age), 0, 0, TAU);
  ctx.stroke();
  // a crown of droplets thrown up and out, falling back
  ctx.fillStyle = rgba('#e8f0f6', 0.85 * a);
  for (let j = 0; j < 7; j++) {
    const ang = Math.PI + ((j + 0.5) / 7) * Math.PI;
    const r = s * (0.6 + 2.4 * age);
    const yy = y + Math.sin(ang) * r * 1.1 * (1 - age) + s * 1.6 * age * age;
    const dz = Math.max(1.2, s * 0.22);
    ctx.fillRect(x + Math.cos(ang) * r - dz / 2, yy - dz / 2, dz, dz);
  }
}

/** The whole moving layer at loop time t. */
function scene(ctx: Ctx, t: number): void {
  const k = kit();
  const m = ctx.getTransform();
  SCALE = Math.hypot(m.a, m.b) || 1;
  const b = beatAt(t);
  // the flash first lights the sky behind the bolt (under the money)
  if (b.flash > 0.001) {
    glowFast(ctx, BOLT[0][14][0], 40, 260, '#9fb4ff', 0.5 * b.flash);
    glowFast(ctx, BOLT[0][14][0], 70, 130, '#dfe8ff', 0.45 * b.flash);
    // the cloud base it leaves, lit from inside
    glowFast(ctx, BOLT[0][0][0], BOLT_TOP - 6, 70, '#c8d4ff', 0.3 * b.bolt);
  }
  if (b.bolt > 0.001) {
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.globalCompositeOperation = 'lighter';
    for (const [w, col, a] of [
      [16, '#4a68ff', 0.28],
      [7, '#a8bcff', 0.6],
      [2.6, '#ffffff', 1],
    ] as const) {
      ctx.strokeStyle = rgba(col, a * b.bolt);
      ctx.lineWidth = w;
      BOLT.forEach((path, pi) => {
        ctx.lineWidth = pi ? w * 0.6 : w;
        ctx.beginPath();
        path.forEach(([x, y], j) => (j ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
        ctx.stroke();
      });
    }
    ctx.restore();
  }
  // the far rain: streaks of gold in the wind's slant, each running into the ground where it lands (one path a shade)
  const dir = norm([-SLANT, 1, 0]);
  for (const [lo, hi, col, w] of [
    [17, 99, '#b0a280', 1.2],
    [8.5, 17, '#e8c474', 1.7],
  ] as const) {
    ctx.beginPath();
    for (const d of k.drops) {
      if (!d.far || d.d < lo || d.d >= hi) continue;
      const P = LOOP / d.n;
      const c = (((t / P + d.ph) % 1) + 1) % 1;
      // the head runs on a streak's length under the ground (unseen) so the streak shortens into it as it lands
      const hy = d.ly + d.len - (1 - c) * P * fallV(d.d);
      const ty = Math.min(d.ly, hy - d.len * dir[1]);
      const by = Math.min(hy, d.ly);
      if (by < -4 || by - ty < 0.05) continue;
      ctx.moveTo(d.lx - SLANT * (d.ly - ty), ty);
      ctx.lineTo(d.lx - SLANT * (d.ly - by), by);
    }
    ctx.strokeStyle = col;
    ctx.lineWidth = w;
    ctx.lineCap = 'round';
    ctx.stroke();
  }
  // the rain of coins
  for (const d of k.drops) {
    if (d.far) continue;
    const P = LOOP / d.n;
    const c = (((t / P + d.ph) % 1) + 1) % 1;
    const v = fallV(d.d);
    const t0 = t - c * P;
    const push = d.lands ? 0 : gustShift(((t0 % LOOP) + LOOP) % LOOP, t) * (2.2 / d.d);
    if (c < d.fall) {
      // falling: in the wind's slant, turning over
      const left = (d.fall - c) * P * v;
      const y = d.ly - left;
      if (y < -d.s * 2) continue;
      const x = d.lx - SLANT * left - push;
      drawCoin(ctx, k.coins, x, y, d.s, (c / d.fall) * d.spin * 16 + d.ph * 16);
    } else if (d.lands) {
      // landed: a hop off what it hit, turning down flat on to the coin lying there (or the heap), and gone into it
      const a = (c - d.fall) / (1 - d.fall);
      const q = Math.min(1, a / 0.7);
      const hop = Math.sin(q * Math.PI) * d.s * 1.5;
      const flat = (Math.acos(Math.min(0.9, (-G / d.d) * 1.1)) / TAU) * 16;
      const turn = 16 * d.spin + d.ph * 16;
      const endTurn = Math.ceil(turn / 16) * 16 + flat;
      // (it settles and sinks into the gold under it: shrinking away, never popping out)
      const sink = 1 - smooth(0.45, 0.7, a);
      if (a < 0.7) drawCoin(ctx, k.coins, d.lx - Math.sin(q * Math.PI) * d.s * 0.8, d.ly - hop + d.s * 0.4 * (1 - sink), d.s * sink, turn + (endTurn - turn) * q, 0.4 * (1 - q));
      if (!d.heap) splash(ctx, d.lx, d.ly, d.s, a / 0.5);
      if (a < 0.25) glowFast(ctx, d.lx, d.ly, d.s * 3, '#ffd070', 0.35 * (1 - a / 0.25) * rise(a, 0.05));
    }
  }
  // the spouts: off the valance's hem, down on to their heaps
  for (let si = 0; si < SPOUT_PX.length; si++) {
    const sp = SPOUT_PX[si];
    const fallH = sp.land[1] - sp.lip[1];
    const T = Math.sqrt((2 * fallH) / 900);
    for (let j = 0; j < 30; j++) {
      const i = si * 40 + j;
      const n = Math.round(LOOP / (T * 1.15)) + (j % 3);
      const P = LOOP / n;
      const c = (((t / P + rnd(i, 31)) % 1) + 1) % 1;
      const tt = c * P;
      const vx = 14 + rnd(i, 32) * 26;
      const x0 = sp.lip[0] + (rnd(i, 33) - 0.5) * sp.s * 2;
      const sz = sp.s * (0.9 + 0.2 * rnd(i, 34));
      // (a whole number of turns over the fall, so it lands as it left the lip)
      const spin = 16 * (1 + (j % 2));
      if (tt < T) {
        const x = x0 + vx * tt;
        const y = sp.lip[1] + 450 * tt * tt;
        // tipping over the bar: it comes up into sight from behind it, growing from a sliver
        drawCoin(ctx, k.coins, x, y, sz * (0.35 + 0.65 * rise(tt, 0.06)), rnd(i, 35) * 16 + (tt / T) * spin);
      } else {
        // the hop off the heap, sinking into it
        const a = (tt - T) / (P - T);
        if (a < 0.6) {
          const x = x0 + vx * T + (rnd(i, 36) - 0.5) * 30 * a;
          const y = sp.land[1] - Math.sin((a / 0.6) * Math.PI) * 10;
          drawCoin(ctx, k.coins, x, y, sz * (1 - smooth(0.35, 0.6, a)), rnd(i, 35) * 16 + spin + a * 10);
        }
      }
    }
  }
  // the notes fluttering down, carried by the wind
  for (const f of k.flutter) {
    const P = LOOP / f.n;
    const c = (((t / P + f.ph) % 1) + 1) % 1;
    const t0 = t - c * P;
    const [x, y] = flutterAt(f, c, gustShift(((t0 % LOOP) + LOOP) % LOOP, t) * (3 / f.d));
    if (y > H + f.s * 1.5) continue;
    drawNote(ctx, k.notes, x, y, f.s, f.rot + Math.sin(c * TAU * f.sw) * 0.6, c * TAU * f.fl);
  }
  // the gust's burst: notes thrown in from the right, whirled across and out on the left
  if (b.u > 0) {
    for (let i = 0; i < 9; i++) {
      const st = 0.12 + rnd(i, 41) * 0.25;
      const q = (b.u - st) / 0.55;
      if (q <= 0 || q >= 1) continue;
      // (near: blown past in front of everything, never behind the awning)
      const d = 1.3 + rnd(i, 42) * 0.8;
      const s = (K * 0.13) / d;
      const x = W + s * 2 - q * (W + s * 4 + 120) ;
      const y = 40 + rnd(i, 43) * 190 + Math.sin(q * TAU * (1 + rnd(i, 44))) * 26 + q * 40;
      drawNote(ctx, k.notes, x, y, s, q * TAU * (0.6 + rnd(i, 45)) * (i % 2 ? 1 : -1), q * TAU * (2 + Math.floor(rnd(i, 46) * 3)));
    }
  }
  // glints off the heaps, now and then
  for (let i = 0; i < 4; i++) {
    const sp = SPOUT_PX[i % 3];
    const ph = (((t / LOOP) * (i + 2) + rnd(i, 51)) % 1 + 1) % 1;
    const g = bump(ph, 0.5) * smooth(0.7, 1, Math.sin(ph * Math.PI));
    if (g > 0.01) twinkle(ctx, sp.land[0] + (rnd(i, 52) - 0.5) * 50, sp.land[1] + 6 + rnd(i, 53) * 14, 12 * g, g, ph * 2);
  }
  // the flash: the whole street lit cold for an instant
  if (b.flash > 0.001) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    // the sky lit to its cloud bellies, the street's wet catching it cold, the near shop least
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, rgba('#8aa0d8', 0.5 * b.flash));
    g.addColorStop(0.42, rgba('#7890c8', 0.36 * b.flash));
    g.addColorStop(0.6, rgba('#6078b0', 0.16 * b.flash));
    g.addColorStop(1, rgba('#6078b0', 0.24 * b.flash));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }
}

// ——— the layers ———

export const TIPSTORM_CARD: CardSceneSpec = {
  id: 'tipstorm',
  frame: 'window',
  motion: 'idle',
  focus: { x: 250, y: 160, r: 118 },
  budget: RARE_BUDGET,
  layers: [
    {
      id: 'world',
      draw: (ctx) => {
        pixels(ctx, { x: 0, y: 0, w: W, h: H }, (x, y, o) => put(o, skyPx(x, y)));
        makeWorld();
        BINS ??= binCoins(COINS);
        SEE_COINS = true;
        traceSolid(ctx, { x: 0, y: 0, w: W, h: H }, 2, sample, inkW, hex(INK), 60);
        // the window's warm air under the awning, and its pool on the street
        glowFast(ctx, 110, 175, 150, '#ff9a3a', 0.16);
        glowFast(ctx, 210, 250, 120, '#ffb050', 0.1);
      },
    },
    { id: 'moment', stillOnly: true, motion: 'sprite', draw: (ctx) => scene(ctx, STILL_T) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  shade: (ctx) => {
    const g = ctx.createRadialGradient(200, 190, 120, 260, 160, 420);
    g.addColorStop(0, 'rgba(8,10,20,0)');
    g.addColorStop(1, 'rgba(8,10,20,0.5)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  },
};

registerCardScene(TIPSTORM_CARD, (k) => {
  let t = 0;
  return {
    loop: LOOP,
    *prepare() {
      // (in slices: the lying money, the sprites, the rain's paths)
      makeWorld();
      yield 0;
      const coins = coinSprites();
      yield 0;
      const notes = noteSprites();
      yield 0;
      const drops = makeDrops();
      yield 0;
      KIT ??= { coins, notes, drops, flutter: makeNotes() };
      yield 0;
    },
    update(_dt, time) {
      t = ((time % LOOP) + LOOP) % LOOP;
    },
    draw(ctx) {
      scene(ctx, k.calm ? STILL_T : t);
    },
  };
});
