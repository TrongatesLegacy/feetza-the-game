// Pizza Cutter's card (Rare: a still and one idle beat; the gate's PC4, the pizza: straight down on a big pizza under a
// pendant lamp, the pendant's pool the light, the table dark round it, the loop the hero, no tablecloth; painted in Rare
// batch 21, 2026-12-17; t2, 2026-12-24, re-pitched with no foot: Clumsy Clara's toes, seen from above at the right edge,
// are gone, Tron: "not every card art needs to include a foot"). The card throws a pizza cutter like a boomerang that
// hits out and back, so: we look straight down on a round walnut table at night, a big pepperoni pizza in the pendant
// lamp's pool. A pizza cutter, thrown from off the table on the right, has flown out low across the table, whipped round
// the pizza's far (left) side and come back across the top, carving a glowing out-and-back loop through the cheese,
// and now bites its way out through the crust on its way back to the thrower: a hot flash, embers and crumbs of crust
// spat out ahead of it across the table. Every few seconds it whips round the loop's end again and bites out again.
//
// Lit with the kit's lighting pass (keyLight): the one light is the pendant above the pizza (just up and left of its
// middle), warm; its pool falls on the pizza and fades across the table into a plum dark; the floor past the table's
// edge is near black. The pizza is painted pixel by pixel as one height field (the crust's ring with its bubbles and
// char, the sauce, the cheese's melt and blisters, cupped pepperoni with grease, basil) lit by the lamp as a point
// light, the carved loop a molten groove through it.
//
// Far to near: the floor, the table and the pizza with its groove (still); the loop's glow (still); the cutter (a
// sprite that flies round the loop's end). Live: the cutter's hot head, the bite's flash (top); and all loop (the
// ambient) heat running along the carved loop, steam rising off the hot pie, the pendant's pool breathing a little, the
// wheel still biting the crust, embers and crumbs spitting off it.

import { type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { glowAt, glowFast } from '../../art/scene/kit';
import { RARE_BUDGET, type RareAmbient, flash, rareLive, spring } from '../../art/scene/rare';
import { texture } from '../../art/scene/texture';
import { twinkle } from '../../art/scene/treasure';
import { type Ctx, makeCanvas, mix, rgba } from '../../art/util';
import { type CardLive, type CardSprite, registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
const TAU = Math.PI * 2;
const INK = '#0e0a0c';

/** The pizza: its middle and radius. */
const PZ = { x: 262, y: 150, r: 126 };
/** The round table: its middle and radius (its edge runs down the right of the picture). */
const TABLE = { x: 250, y: 150, r: 262 };
/** The pendant lamp, straight above a point just up and left of the pizza's middle, and its height (units). */
const LAMP = { x: 242, y: 126, z: 280 };

/** The loop: out low across the table from the right, round the pizza's far side, back across the top and out through
 *  its crust, then off towards the thrower on the right. Three cubic pieces. */
type Pt = [number, number];
const OUT: [Pt, Pt, Pt, Pt] = [[600, 218], [420, 236], [140, 252], [106, 150]];
const BACK: [Pt, Pt, Pt, Pt] = [[106, 150], [78, 30], [300, -10], [372, 188]];
const AWAY: [Pt, Pt, Pt, Pt] = [[372, 188], [360, 254], [470, 272], [600, 262]];

/** Where the cutter's wheel bites out through the crust (the loop's end, on the crust's outer ring). */
const NICK: Pt = [376, 186];

/** The one light: the pendant, warm. */
const L = keyLight({ x: LAMP.x, y: LAMP.y, col: '#ffb85a', reach: 210, dark: '#0c0610', fill: '#3a2c4a', hot: '#fff4d8', rimCol: '#ffd89a' });

// ——— noise ———

function hash(i: number, j: number): number {
  let n = Math.imul(i, 374761393) + Math.imul(j, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function vnoise(x: number, y: number): number {
  const i = Math.floor(x);
  const j = Math.floor(y);
  const fx = x - i;
  const fy = y - j;
  const u = fx * fx * (3 - 2 * fx);
  const v = fy * fy * (3 - 2 * fy);
  const a = hash(i, j);
  const b = hash(i + 1, j);
  const c = hash(i, j + 1);
  const d = hash(i + 1, j + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

function fbm(x: number, y: number, oct = 4): number {
  let s = 0;
  let a = 0.5;
  let f = 1;
  for (let o = 0; o < oct; o++) {
    s += a * vnoise(x * f, y * f);
    f *= 2.03;
    a *= 0.5;
  }
  return s / (1 - 0.5 ** oct);
}

const sat = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);
const smooth = (a: number, b: number, x: number): number => {
  const t = sat((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

// ——— the loop's path ———

function bez(p: [Pt, Pt, Pt, Pt], t: number): Pt {
  const q = 1 - t;
  const a = q * q * q;
  const b = 3 * q * q * t;
  const c = 3 * q * t * t;
  const d = t * t * t;
  return [a * p[0][0] + b * p[1][0] + c * p[2][0] + d * p[3][0], a * p[0][1] + b * p[1][1] + c * p[2][1] + d * p[3][1]];
}

/** A piece sampled evenly along its length: n points. */
function sampled(p: [Pt, Pt, Pt, Pt], n: number): Pt[] {
  const raw: Pt[] = [];
  for (let i = 0; i <= 400; i++) raw.push(bez(p, i / 400));
  const len = [0];
  for (let i = 1; i < raw.length; i++) len.push(len[i - 1] + Math.hypot(raw[i][0] - raw[i - 1][0], raw[i][1] - raw[i - 1][1]));
  const total = len[len.length - 1];
  const out: Pt[] = [];
  let j = 0;
  for (let i = 0; i < n; i++) {
    const s = (i / (n - 1)) * total;
    while (j < len.length - 2 && len[j + 1] < s) j++;
    const f = (s - len[j]) / (len[j + 1] - len[j] || 1);
    out.push([raw[j][0] + (raw[j + 1][0] - raw[j][0]) * f, raw[j][1] + (raw[j + 1][1] - raw[j][1]) * f]);
  }
  return out;
}

const OUT_PTS = sampled(OUT, 180);
const BACK_PTS = sampled(BACK, 200);
const AWAY_PTS = sampled(AWAY, 80);
/** The carved part: out and back (the cutter doesn't cut on its way away). */
const CARVE = [...OUT_PTS, ...BACK_PTS];

/** The distance from (x, y) to the carved loop (units), to the nearest of its sampled points (run once, at prebuild). */
function cutDist(x: number, y: number): number {
  let best = 1e9;
  for (let i = 0; i < CARVE.length; i++) {
    const dx = x - CARVE[i][0];
    const dy = y - CARVE[i][1];
    const d = dx * dx + dy * dy;
    if (d < best) best = d;
  }
  return Math.sqrt(best);
}

// ——— the pizza ———

/** The pepperoni: where each slice lies on the pizza (units from its middle) and its radius. */
const PEPS: [number, number, number][] = [];
{
  let s = 7;
  const rnd = () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
  for (let tries = 0; tries < 400 && PEPS.length < 17; tries++) {
    const a = rnd() * TAU;
    const rr = Math.sqrt(rnd()) * PZ.r * 0.7;
    const x = Math.cos(a) * rr;
    const y = Math.sin(a) * rr;
    const r = 14 + rnd() * 3;
    if (PEPS.every(([px, py, pr]) => Math.hypot(px - x, py - y) > pr + r + 3)) PEPS.push([x, y, r]);
  }
}
/** Basil leaves: where, their length, their turn. */
const BASIL: [number, number, number, number][] = [[-30, -8, 13, 0.6], [44, 30, 12, -0.9], [-60, 52, 11, 2.2], [18, -62, 12, 1.4], [76, -30, 10, -0.2]];

const CHEESE: [number, number, number] = [250, 212, 120];
const CHEESE_BR: [number, number, number] = [196, 120, 48];
const SAUCE: [number, number, number] = [178, 40, 22];
const CRUST: [number, number, number] = [214, 150, 80];
const CRUST_BR: [number, number, number] = [150, 84, 34];
const CHAR: [number, number, number] = [52, 26, 14];
const PEP: [number, number, number] = [176, 44, 30];
const PEP_DK: [number, number, number] = [96, 18, 14];
const LEAF: [number, number, number] = [46, 100, 38];
const BREAD: [number, number, number] = [236, 196, 140];

/** What's at a point of the pizza (units from its middle): its height and its material. */
interface Px {
  h: number;
  col: [number, number, number];
  /** How glossy (cheese a little, grease a lot). */
  gloss: number;
  /** The carved groove's heat (0…1). */
  hot: number;
}

const lerp3 = (a: [number, number, number], b: [number, number, number], t: number): [number, number, number] => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

function pizzaAt(lx: number, ly: number, cut: number, out: Px): void {
  const r = Math.hypot(lx, ly);
  const R = PZ.r;
  const ring = R * 0.86;
  // the crust's ring: a rounded rise with baked bubbles, charred spots on its crown
  if (r > ring) {
    const t = (r - ring) / (R - ring);
    const bub = fbm(Math.atan2(ly, lx) * 14, r * 0.12, 3);
    out.h = 10 * Math.pow(Math.sin(Math.PI * Math.min(1, t * 0.95 + 0.05)), 0.6) * (0.85 + 0.3 * bub) + 1;
    const brown = smooth(0.3, 0.8, t) * 0.6 + bub * 0.4;
    out.col = lerp3(CRUST, CRUST_BR, sat(brown));
    const ch = smooth(0.72, 0.82, fbm(lx * 0.09 + 5, ly * 0.09, 3)) * smooth(0.2, 0.6, t);
    out.col = lerp3(out.col, CHAR, ch * 0.85);
    // flour dust on the crust's outer edge
    out.col = lerp3(out.col, [240, 228, 200], smooth(0.7, 1, t) * 0.35 * vnoise(lx * 0.5, ly * 0.5));
    out.gloss = 0.1;
  } else {
    // the cheese over the sauce: thick in the middle, thinner towards the crust where the sauce shows through
    const melt = fbm(lx * 0.045, ly * 0.045, 4);
    const fine = vnoise(lx * 0.3, ly * 0.3);
    const cover = melt + 0.35 - smooth(0.6, 1, r / ring) * 0.45;
    const cheese = smooth(0.42, 0.5, cover);
    out.h = 3 + cheese * (1.5 + melt * 2.5 + fine * 0.6);
    // browned blisters on the cheese
    const blister = smooth(0.68, 0.78, fbm(lx * 0.08 + 11, ly * 0.08 + 3, 3));
    out.h += blister * 1.4;
    out.col = lerp3(lerp3(SAUCE, [210, 70, 34], fine * 0.4), lerp3(CHEESE, CHEESE_BR, blister * 0.8), cheese);
    out.gloss = 0.25 + cheese * 0.25;
    // the pepperoni: cupped discs, dark at their rims, a pool of grease in the cup
    for (const [px, py, pr] of PEPS) {
      const d = Math.hypot(lx - px, ly - py);
      if (d < pr) {
        const t = d / pr;
        out.h = Math.max(out.h, 5) + 1.2 + t * t * 1.6;
        out.col = lerp3(PEP, PEP_DK, smooth(0.78, 1, t) * 0.45 + 0.3 * vnoise(lx * 0.4, ly * 0.4));
        // fat flecks and the grease in the cup
        if (vnoise(lx * 0.7 + px, ly * 0.7) > 0.78) out.col = lerp3(out.col, [230, 150, 120], 0.5);
        out.gloss = 0.4 + (1 - t) * 0.5;
        break;
      }
    }
    for (const [bx, by, bl, ba] of BASIL) {
      const c = Math.cos(-ba);
      const s = Math.sin(-ba);
      const u = (lx - bx) * c - (ly - by) * s;
      const v = (lx - bx) * s + (ly - by) * c;
      const half = bl * 0.42 * Math.sin(Math.PI * sat(u / bl + 0.5));
      if (Math.abs(u) < bl / 2 && Math.abs(v) < half) {
        out.h = Math.max(out.h, 5.5) + 0.6 * (1 - Math.abs(v) / (half || 1));
        out.col = lerp3(LEAF, [90, 150, 60], 0.3 * (1 - Math.abs(v) / (half || 1)) - (Math.abs(v) < 0.6 ? 0.4 : 0));
        out.gloss = 0.5;
        break;
      }
    }
  }
  // the carved groove: cut down to the bread, the cheese shoved up in a lip either side, hot
  out.hot = 0;
  if (cut < 9 && r < R + 2) {
    const g = smooth(3.4, 1.2, cut);
    const lip = Math.exp(-((cut - 4.4) ** 2) / 2.2) * 2.2;
    out.h = out.h * (1 - g) + 0.5 * g + lip * (1 - g);
    out.col = lerp3(out.col, lerp3(BREAD, [255, 230, 160], 0.3), g);
    out.col = lerp3(out.col, CHEESE_BR, lip * 0.12);
    out.hot = smooth(5, 0.5, cut);
    out.gloss = Math.max(out.gloss, 0.5 * (1 - g));
  }
}

/** The pizza pixel by pixel: one height field lit by the pendant as a point light (its pool falling off across the
 *  pie), the shade warm-dark, the cheese and the grease catching its highlight, the groove glowing from inside. */
function pizza(ctx: Ctx): void {
  const m = ctx.getTransform();
  const k = Math.hypot(m.a, m.b) || 1;
  const R = PZ.r + 3;
  const I0 = Math.floor(m.e + (PZ.x - R) * k);
  const J0 = Math.floor(m.f + (PZ.y - R) * k);
  const N = Math.ceil(R * 2 * k) + 2;
  const Hh = new Float32Array(N * N);
  const cols = new Float32Array(N * N * 3);
  const gl = new Float32Array(N * N);
  const hot = new Float32Array(N * N);
  const A = new Float32Array(N * N);
  const px: Px = { h: 0, col: [0, 0, 0], gloss: 0, hot: 0 };
  for (let j = 0; j < N; j++) {
    const y = (J0 + j + 0.5 - m.f) / k;
    for (let i = 0; i < N; i++) {
      const x = (I0 + i + 0.5 - m.e) / k;
      const lx = x - PZ.x;
      const ly = y - PZ.y;
      // the pie's edge, a little ragged
      const edge = PZ.r * (1 + 0.012 * (vnoise(Math.atan2(ly, lx) * 9, 3) - 0.5));
      const r = Math.hypot(lx, ly);
      const a = sat((edge - r) * k + 0.5);
      if (a <= 0) continue;
      const p = j * N + i;
      pizzaAt(lx, ly, cutDist(x, y), px);
      A[p] = a;
      Hh[p] = px.h;
      cols[p * 3] = px.col[0];
      cols[p * 3 + 1] = px.col[1];
      cols[p * 3 + 2] = px.col[2];
      gl[p] = px.gloss;
      hot[p] = px.hot;
    }
  }
  const [cv, cx] = makeCanvas(N, N);
  const img = cx.createImageData(N, N);
  const d = img.data;
  for (let j = 0; j < N; j++) {
    const y = (J0 + j + 0.5 - m.f) / k;
    for (let i = 0; i < N; i++) {
      const p = j * N + i;
      if (A[p] <= 0) continue;
      const x = (I0 + i + 0.5 - m.e) / k;
      const hl = i > 0 && A[p - 1] > 0 ? Hh[p - 1] : 0;
      const hr = i < N - 1 && A[p + 1] > 0 ? Hh[p + 1] : 0;
      const hu = j > 0 && A[p - N] > 0 ? Hh[p - N] : 0;
      const hd = j < N - 1 && A[p + N] > 0 ? Hh[p + N] : 0;
      let nx = -((hr - hl) * k) / 2;
      let ny = -((hd - hu) * k) / 2;
      let nz = 1;
      const nl = Math.hypot(nx, ny, nz);
      nx /= nl;
      ny /= nl;
      nz /= nl;
      // the lamp, a point above
      let lx = LAMP.x - x;
      let ly = LAMP.y - y;
      let lz = LAMP.z - Hh[p];
      const ll = Math.hypot(lx, ly, lz);
      lx /= ll;
      ly /= ll;
      lz /= ll;
      const dist = Math.hypot(LAMP.x - x, LAMP.y - y);
      const pool = 1 / (1 + (dist / 150) ** 2.2);
      const diff = Math.max(0, nx * lx + ny * ly + nz * lz);
      // its highlight (the eye straight above)
      const hx = lx;
      const hy = ly;
      const hz = lz + 1;
      const hn = Math.hypot(hx, hy, hz);
      const spec = Math.pow(Math.max(0, (nx * hx + ny * hy + nz * hz) / hn), 60) * gl[p];
      const ao = 0.75 + 0.25 * sat(Hh[p] / 4);
      const lit = (0.14 + 0.76 * diff * pool) * ao;
      let r = cols[p * 3] * lit * 1.0 + 26 * (1 - pool);
      let g = cols[p * 3 + 1] * lit * 0.96 + 14 * (1 - pool);
      let b = cols[p * 3 + 2] * lit * 0.88 + 30 * (1 - pool);
      r += 255 * spec * pool * 1.3;
      g += 240 * spec * pool * 1.3;
      b += 210 * spec * pool * 1.3;
      // the groove glowing from inside: white-hot at its middle, orange at its lips
      const h = hot[p];
      if (h > 0) {
        r += 255 * h;
        g += (150 + 100 * h * h) * h;
        b += (40 + 180 * h * h * h) * h;
      }
      const q = p * 4;
      d[q] = r > 255 ? 255 : r;
      d[q + 1] = g > 255 ? 255 : g;
      d[q + 2] = b > 255 ? 255 : b;
      d[q + 3] = A[p] * 255;
    }
  }
  cx.putImageData(img, 0, 0);
  // its shadow on the table, thrown away from the lamp, and a dark under its edge
  L.contact(ctx, PZ.x + 6, PZ.y + 6, PZ.r * 1.02, PZ.r * 1.0, 0.75);
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(cv, I0, J0);
  ctx.restore();
  cv.width = cv.height = 0;
  // a thin ink line round the pie
  ctx.strokeStyle = rgba(INK, 0.7);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(PZ.x, PZ.y, PZ.r - 0.3, 0, TAU);
  ctx.stroke();
}

// ——— the table ———

/** The floor past the table's edge (terracotta tiles in the dark), the round walnut table (its planks, grain, a lip
 *  bevelled round its edge), crumbs and flour; then the dark falling in round the pendant's pool. */
function table(ctx: Ctx): void {
  // the floor
  ctx.fillStyle = '#2a1410';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = rgba('#0a0406', 0.8);
  ctx.lineWidth = 2;
  for (let x = 0; x < W; x += 48) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, H);
    ctx.stroke();
  }
  for (let y = 0; y < H; y += 48) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }
  // the table's shadow on the floor, thrown away from the lamp
  ctx.fillStyle = rgba('#000000', 0.6);
  ctx.beginPath();
  ctx.arc(TABLE.x + 10, TABLE.y + 6, TABLE.r + 4, 0, TAU);
  ctx.fill();
  // the table: walnut planks running across, each its own tone, grain along them
  ctx.save();
  ctx.beginPath();
  ctx.arc(TABLE.x, TABLE.y, TABLE.r, 0, TAU);
  ctx.clip();
  for (let i = 0, y = -8; y < H + 10; i++, y += 46) {
    const g = ctx.createLinearGradient(0, y, 0, y + 46);
    const base = mix('#6a3e22', '#8a5430', hash(i, 3));
    g.addColorStop(0, mix(base, '#000000', 0.15));
    g.addColorStop(0.5, base);
    g.addColorStop(1, mix(base, '#000000', 0.25));
    ctx.fillStyle = g;
    ctx.fillRect(0, y, W, 46);
    texture(ctx, 'wood', 'alpha', { x: -40 + hash(i, 4) * 60, y, w: W + 80, h: 46 }, { scale: 160, alpha: 0.9 });
    // the seam between planks
    ctx.fillStyle = rgba('#140806', 0.9);
    ctx.fillRect(0, y + 45, W, 1.6);
    ctx.fillStyle = rgba('#c08850', 0.25);
    ctx.fillRect(0, y + 46.6, W, 0.8);
  }
  // varnish: the lamp's broad reflection on the wood
  glowAt(ctx, LAMP.x + 30, LAMP.y + 20, 260, '#ffcf90', 0.16);
  ctx.restore();
  // the table's edge: a rounded lip catching the light on its inner rim
  ctx.strokeStyle = '#2a140a';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(TABLE.x, TABLE.y, TABLE.r - 3, 0, TAU);
  ctx.stroke();
  ctx.strokeStyle = rgba('#ffc888', 0.55);
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(TABLE.x, TABLE.y, TABLE.r - 5.5, -0.6, 0.6);
  ctx.stroke();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(TABLE.x, TABLE.y, TABLE.r, 0, TAU);
  ctx.stroke();
  // crumbs, flour and a few crust flakes thrown off by the cut
  for (let i = 0; i < 60; i++) {
    const a = hash(i, 9) * TAU;
    const rr = PZ.r + 6 + hash(i, 10) * 70;
    const x = PZ.x + Math.cos(a) * rr;
    const y = PZ.y + Math.sin(a) * rr;
    if (Math.hypot(x - TABLE.x, y - TABLE.y) > TABLE.r - 8) continue;
    ctx.fillStyle = hash(i, 11) > 0.6 ? rgba('#f0e4cc', 0.5) : '#c08040';
    ctx.beginPath();
    ctx.ellipse(x, y, 0.8 + hash(i, 12) * 1.8, 0.6 + hash(i, 13) * 1.2, a, 0, TAU);
    ctx.fill();
  }
}

/** The loop's glow over the pizza and the table: wide, warm and soft, a hotter line inside, a white core over the
 *  groove; off the pizza (where the cutter flew above the table) a fainter streak of its light. */
function loopGlow(ctx: Ctx): void {
  const stroke = (pts: Pt[], w: number, col: string, a: number) => {
    ctx.strokeStyle = rgba(col, a);
    ctx.lineWidth = w;
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.stroke();
  };
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  // (the softness from a blur on wide strokes, painted small)
  ctx.filter = 'blur(6px)';
  stroke(CARVE, 26, '#ff7a20', 0.3);
  ctx.filter = 'blur(2.5px)';
  stroke(CARVE, 9, '#ffa040', 0.55);
  ctx.filter = 'none';
  // the streak where it flew off towards the thrower, fading
  for (let i = 1; i < AWAY_PTS.length; i++) {
    const t = i / AWAY_PTS.length;
    ctx.strokeStyle = rgba('#ffb060', 0.75 * (1 - t * 0.8));
    ctx.lineWidth = 6 * (1 - t) + 1.5;
    ctx.beginPath();
    ctx.moveTo(AWAY_PTS[i - 1][0], AWAY_PTS[i - 1][1]);
    ctx.lineTo(AWAY_PTS[i][0], AWAY_PTS[i][1]);
    ctx.stroke();
  }
  // over the table (off the pie), the wake is light in the air: a thin hot line
  const off = (pts: Pt[]) => pts.filter(([x, y]) => Math.hypot(x - PZ.x, y - PZ.y) > PZ.r - 2);
  ctx.fillStyle = rgba('#ffd890', 0.7);
  for (const [x, y] of off(CARVE)) ctx.fillRect(x - 0.9, y - 0.9, 1.8, 1.8);
  ctx.restore();
}

function world(ctx: Ctx): void {
  table(ctx);
  L.surround(ctx, 0.86);
  L.pool(ctx, LAMP.x + 10, LAMP.y + 20, 230, 230, 0.32);
  pizza(ctx);
  loopGlow(ctx);
}

// ——— the cutter ———

/** The cutter's heading where it bites out through the crust (along the loop, towards the thrower). */
const HEAD_E = Math.atan2(BACK_PTS[BACK_PTS.length - 1][1] - BACK_PTS[BACK_PTS.length - 4][1], BACK_PTS[BACK_PTS.length - 1][0] - BACK_PTS[BACK_PTS.length - 4][0]);
/** The cutter at rest: its wheel at the nick. */
const WHEEL: Pt = [NICK[0] - 19, NICK[1] + 19];
const WR = 27;

/** The pizza cutter, lying flat as it spins through the air: a polished steel wheel (a bevelled edge, a hub and its
 *  rivet), the fork, a red grip trailing back along the loop; motion arcs round the wheel. Drawn at (x, y) heading `a`
 *  (the handle trails behind). */
function cutter(ctx: Ctx, x: number, y: number, a: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(a);
  // the spin's arcs round the wheel
  ctx.lineCap = 'round';
  for (let i = 0; i < 3; i++) {
    ctx.strokeStyle = rgba('#fff0d0', 0.5 - i * 0.12);
    ctx.lineWidth = 2 - i * 0.4;
    ctx.beginPath();
    ctx.arc(0, 0, WR + 5 + i * 4, Math.PI * 0.6 + i * 0.2, Math.PI * 1.4 - i * 0.1);
    ctx.stroke();
  }
  // the handle: a red grip and its steel fork, trailing behind the wheel
  const hx0 = -WR * 0.4;
  const hx1 = -WR - 60;
  ctx.fillStyle = '#9aa0aa';
  ctx.beginPath();
  ctx.moveTo(4, -4);
  ctx.lineTo(hx0 - 14, -5);
  ctx.lineTo(hx0 - 14, 5);
  ctx.lineTo(4, 4);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.2;
  ctx.stroke();
  const gr = ctx.createLinearGradient(0, -8, 0, 8);
  gr.addColorStop(0, '#ff7a66');
  gr.addColorStop(0.35, '#d8261c');
  gr.addColorStop(1, '#6a0c0a');
  ctx.fillStyle = gr;
  ctx.beginPath();
  ctx.moveTo(hx0 - 12, -7);
  ctx.lineTo(hx1 + 6, -8.5);
  ctx.quadraticCurveTo(hx1 - 3, 0, hx1 + 6, 8.5);
  ctx.lineTo(hx0 - 12, 7);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // the grip's ridges and its lamp highlight
  ctx.strokeStyle = rgba('#3a0606', 0.6);
  ctx.lineWidth = 1;
  for (let i = 0; i < 6; i++) {
    const gx = hx0 - 20 - i * 7;
    ctx.beginPath();
    ctx.moveTo(gx, -7.5);
    ctx.lineTo(gx, 7.5);
    ctx.stroke();
  }
  ctx.strokeStyle = rgba('#ffe0d0', 0.75);
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(hx0 - 14, -4.5);
  ctx.lineTo(hx1 + 8, -5.5);
  ctx.stroke();
  // the hanging hole
  ctx.fillStyle = '#1a0606';
  ctx.beginPath();
  ctx.ellipse(hx1 + 9, 0, 3, 2.2, 0, 0, TAU);
  ctx.fill();
  // the wheel: steel, brushed in rings, its bevelled edge bright, the lamp's streak across it
  const wg = ctx.createRadialGradient(-6, -6, 2, 0, 0, WR);
  wg.addColorStop(0, '#f4f6fa');
  wg.addColorStop(0.55, '#a8b0bc');
  wg.addColorStop(0.85, '#6a7280');
  wg.addColorStop(1, '#e8ecf2');
  ctx.fillStyle = wg;
  ctx.beginPath();
  ctx.arc(0, 0, WR, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = rgba('#ffffff', 0.25);
  ctx.lineWidth = 0.6;
  for (let r = 5; r < WR - 2; r += 2.2) {
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, TAU);
    ctx.stroke();
  }
  // the hot edge where it has been cutting
  ctx.strokeStyle = rgba('#ffb050', 0.9);
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(0, 0, WR - 1.2, -0.4, 1.6);
  ctx.stroke();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.arc(0, 0, WR, 0, TAU);
  ctx.stroke();
  // the lamp's streak and the hub
  ctx.strokeStyle = rgba('#ffffff', 0.8);
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(0, 0, WR * 0.62, Math.PI * 1.05, Math.PI * 1.45);
  ctx.stroke();
  ctx.fillStyle = '#5a606a';
  ctx.beginPath();
  ctx.arc(0, 0, 6, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = '#e8ecf2';
  ctx.beginPath();
  ctx.arc(-1.2, -1.2, 2.2, 0, TAU);
  ctx.fill();
  ctx.restore();
}

/** The cutter at rest, biting out through the crust, with its shadow on the pizza under it (it's in the air). */
function cutterAtRest(ctx: Ctx): void {
  ctx.save();
  ctx.globalAlpha = 0.45;
  ctx.filter = 'brightness(0) blur(2.5px)';
  cutter(ctx, WHEEL[0] + 8, WHEEL[1] + 10, HEAD_E);
  ctx.restore();
  cutter(ctx, WHEEL[0], WHEEL[1], HEAD_E);
}

/** The bite in the still: a hot flash where the wheel cuts out through the crust, embers and crumbs of crust spat out
 *  ahead of it across the table. */
function nick(ctx: Ctx): void {
  // the loop's hot head, where the cutter has just come round
  glowAt(ctx, WHEEL[0] - 6, WHEEL[1] - 20, 40, '#ff9a30', 0.45);
  glowAt(ctx, NICK[0], NICK[1], 60, '#ffb040', 0.5);
  glowAt(ctx, NICK[0], NICK[1], 18, '#fff6d8', 0.8);
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < 12; i++) {
    const a = SPRAY + (hash(i, 51) - 0.5) * 1.3;
    const r0 = 6 + hash(i, 52) * 6;
    const r1 = r0 + 12 + hash(i, 53) * 26;
    ctx.strokeStyle = rgba(i % 3 ? '#ffd070' : '#fff8e0', 0.9);
    ctx.lineWidth = 1.2 + hash(i, 54);
    ctx.beginPath();
    ctx.moveTo(NICK[0] + Math.cos(a) * r0, NICK[1] + Math.sin(a) * r0);
    ctx.lineTo(NICK[0] + Math.cos(a) * r1, NICK[1] + Math.sin(a) * r1);
    ctx.stroke();
  }
  // crumbs of crust flying out with them, each lit on its side towards the lamp
  for (let i = 0; i < 9; i++) {
    const a = SPRAY + (hash(i, 55) - 0.5) * 1.1;
    const r = 14 + hash(i, 56) * 34;
    crumb(ctx, NICK[0] + Math.cos(a) * r, NICK[1] + Math.sin(a) * r, 1.4 + hash(i, 57) * 1.6, a + hash(i, 58) * 3, 1);
  }
  ctx.restore();
  twinkle(ctx, NICK[0] + 4, NICK[1] - 4, 14, 1);
}

/** Which way the bite throws its embers and crumbs: ahead of the cutter and out across the table. */
const SPRAY = HEAD_E - 0.35;

/** A crumb of crust: a little baked lump, its lamp side lit. */
function crumb(ctx: Ctx, x: number, y: number, r: number, rot: number, a: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.fillStyle = rgba('#5a2e12', a);
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 1.25, r, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = rgba('#e0a860', a);
  ctx.beginPath();
  ctx.ellipse(-r * 0.3, -r * 0.25, r * 0.7, r * 0.55, 0, 0, TAU);
  ctx.fill();
  ctx.restore();
}

const NICK_BOX = { x: NICK[0] - 80, y: NICK[1] - 64, w: 150, h: 130 };
const CUT_BOX = { x: WHEEL[0] - 110, y: WHEEL[1] - 110, w: 160, h: 160 };

export const PIZZACUTTER_CARD: CardSceneSpec = {
  id: 'pizzacutter',
  frame: 'window',
  motion: 'idle',
  focus: { x: 290, y: 150, r: 130 },
  budget: RARE_BUDGET,
  textures: ['wood'],
  layers: [
    { id: 'world', draw: (ctx) => world(ctx) },
    { id: 'cutter', motion: 'sprite', box: CUT_BOX, draw: (ctx) => cutterAtRest(ctx) },
    { id: 'nick', motion: 'sprite', box: NICK_BOX, draw: (ctx) => nick(ctx) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.24, cool: 0.3, sat: 0.12 }),
  shade: L.shade({ w: W, h: H }, 0.5, 0.3),
};

/** The beat (0…1): the cutter flies off the crust along its wake and out past the card's right edge to the thrower
 *  (to IN), is thrown again and comes back in from that edge, out low across the table along the loop (to TURN), round
 *  its far end and whips back along the top to bite out through the crust again at HIT. Never faded: always on its
 *  path or off the card. */
const IN = 0.1;
const TURN = 0.4;
const HIT = 0.68;
/** Its spin through the beat: winding up as it leaves, on round the loop, four whole turns by the bite (so it comes to
 *  rest at its resting turn), slowing as it lands. */
const spin = (u: number): number => {
  const k = Math.min(1, u / HIT);
  return Math.PI * 8 * (1 - (1 - k) ** 1.6);
};

/** A point along the return (0 the loop's far end … 1 the nick) and its heading. */
function on(pts: Pt[], t: number): [number, number, number] {
  const n = pts.length - 1;
  const f = Math.max(0, Math.min(n - 1e-6, t * n));
  const i = Math.floor(f);
  const u = f - i;
  const a = pts[i];
  const b = pts[i + 1];
  return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, Math.atan2(b[1] - a[1], b[0] - a[0])];
}
const along = (t: number): [number, number, number] => on(BACK_PTS, t);
/** Where the loop ends (the nick) and its heading there, which the still's cutter is drawn along. */
const END = along(1);
/** Past the away path's end (off the card's right), how far on it flies before it's thrown back (units). */
const AWAY_ON = 140;

// ——— live: the loop stays hot (the ambient) ———

/** How much of a sprite covers a point on the card (0…1), from its baked image's alpha sampled once at a third of its
 *  size, taken back through its live placing (Stampede's coverOf). */
function coverOf(k: CardLive, id: string, s: CardSprite, step = 3): (x: number, y: number) => number {
  const { img, box } = k.image(id);
  const gw = Math.ceil(box.w / step);
  const gh = Math.ceil(box.h / step);
  let a: Uint8Array | null = null;
  return (x, y) => {
    if (!a) {
      const [c, g] = makeCanvas(gw, gh);
      g.drawImage(img, 0, 0, gw, gh);
      const d = g.getImageData(0, 0, gw, gh).data;
      c.width = c.height = 0;
      a = new Uint8Array(gw * gh);
      for (let i = 0; i < a.length; i++) a[i] = d[i * 4 + 3];
    }
    const [px, py] = s.pivot;
    const dx = x - px - s.x;
    const dy = y - py - s.y;
    const cs = Math.cos(-s.rotation);
    const sn = Math.sin(-s.rotation);
    const lx = (dx * cs - dy * sn) / s.scaleX + px;
    const ly = (dx * sn + dy * cs) / s.scaleY + py;
    const gx = Math.floor((lx - box.x) / step);
    const gy = Math.floor((ly - box.y) / step);
    if (gx < 0 || gy < 0 || gx >= gw || gy >= gh) return 0;
    return a[gy * gw + gx] / 255;
  };
}

/** A light swelling (k > 0) or sinking (k < 0) round (x, y), out to r: it scales what's already lit there instead of
 *  adding over it, so the dark stays dark (card-double's flameLight). */
function poolLight(ctx: Ctx, x: number, y: number, r: number, k: number): void {
  if (Math.abs(k) < 0.005) return;
  ctx.save();
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  const col = k > 0 ? '#5a3410' : '#7a6a78';
  const a = Math.min(1, Math.abs(k));
  g.addColorStop(0, rgba(col, a));
  g.addColorStop(0.5, rgba(col, a * 0.6));
  g.addColorStop(1, rgba(col, 0));
  ctx.globalCompositeOperation = k > 0 ? 'color-dodge' : 'multiply';
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.restore();
}

/** The ambient (all loop, under the beat): heat running along the carved loop the way the cutter went (bright pulses
 *  sliding out and round and back to the crust, kept off the cutter, which lies over it); steam rising off
 *  the hot pie in slow curling wisps; the pendant's pool breathing a little; the wheel still biting the crust
 *  (the nick's flash flickering, sparks spitting off it up and away). A function of the loop's phase p only, so the
 *  loop is seamless. */
function cutterAmbient(k: CardLive): RareAmbient {
  const ct = k.sprite('cutter');
  const nk = k.sprite('nick');
  const onCutter = coverOf(k, 'cutter', ct);
  const clear = (x: number, y: number) => 1 - onCutter(x, y);
  const PULSES = 3;
  const TAIL = 34;
  const N = CARVE.length;
  const NW = k.calm ? 3 : 8;
  const wisps = Array.from({ length: NW }, (_, i) => {
    const a = hash(i, 61) * TAU;
    const r = Math.sqrt(hash(i, 62)) * PZ.r * 0.75;
    return { x: PZ.x + Math.cos(a) * r, y: PZ.y + Math.sin(a) * r, f0: i / NW + hash(i, 63) * 0.08, dx: (hash(i, 64) - 0.5) * 50, dy: -10 - hash(i, 65) * 30, curl: 1 + Math.floor(hash(i, 66) * 2), ph: hash(i, 67) * TAU, s: 22 + hash(i, 68) * 18 };
  });
  const NS = k.calm ? 3 : 8;
  const sparks = Array.from({ length: NS }, (_, i) => ({ f0: i / NS + hash(i, 71) * 0.05, ang: SPRAY + (hash(i, 72) - 0.5) * 1.2, sp: 60 + hash(i, 73) * 60, crumb: i % 2 === 1 }));
  const SPARK_C = 6;
  return {
    update(p) {
      // (the grinding: the nick's flash flickers, wherever the beat has it)
      nk.alpha *= 0.86 + 0.07 * Math.sin(TAU * (17 * p)) + 0.07 * Math.sin(TAU * (31 * p + 0.3));
    },
    draw(ctx, p) {
      // the pendant's pool breathing: the lamp's warm light swelling and sinking a little
      poolLight(ctx, LAMP.x + 10, LAMP.y + 20, 230, 0.07 * Math.sin(TAU * 2 * p) + 0.03 * Math.sin(TAU * (5 * p + 0.3)));
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      // heat running along the groove: each pulse a bright head with a fading tail, out and round and back
      for (let j = 0; j < PULSES; j++) {
        const head = ((j / PULSES + 2 * p) % 1) * (N + TAIL);
        for (let s = 0; s < TAIL; s += 2) {
          const i = Math.floor(head) - s;
          if (i < 1 || i >= N) continue;
          const [x0, y0] = CARVE[i - 1];
          const [x1, y1] = CARVE[i];
          const c = clear((x0 + x1) / 2, (y0 + y1) / 2);
          // (in at the start of the loop and out at the nick: never a pop)
          const ends = Math.min(1, i / 20, (N - i) / 20);
          const a = (1 - s / TAIL) ** 1.5 * c * ends;
          if (a < 0.03) continue;
          ctx.strokeStyle = rgba('#ff9a3a', 0.45 * a);
          ctx.lineWidth = 9;
          ctx.beginPath();
          ctx.moveTo(x0, y0);
          ctx.lineTo(x1, y1);
          ctx.stroke();
          ctx.strokeStyle = rgba('#fff0c0', 0.75 * a);
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.moveTo(x0, y0);
          ctx.lineTo(x1, y1);
          ctx.stroke();
        }
      }
      // embers and crumbs off the crust: thrown out ahead of the wheel across the table, the embers cooling as they go,
      // the crumbs tumbling and coming to rest as they fade
      const lit = nk.alpha;
      for (const sp of sparks) {
        const f = (sp.f0 + SPARK_C * p) % 1;
        const t = f / 0.6;
        if (t >= 1) continue;
        const life = Math.min(1, t / 0.1) * (1 - t) * lit;
        if (life < 0.03) continue;
        // (slowing as they skid across the table: straight down on it, no fall)
        const at = (tt: number): Pt => {
          const d = sp.sp * (1 - (1 - tt) ** 2) * 0.6;
          return [NICK[0] + Math.cos(sp.ang) * d, NICK[1] + Math.sin(sp.ang) * d];
        };
        const [x0, y0] = at(Math.max(0, t - 0.14));
        const [x1, y1] = at(t);
        if (sp.crumb) {
          ctx.save();
          ctx.globalCompositeOperation = 'source-over';
          crumb(ctx, x1, y1, 1.6, sp.ang + t * 9, life);
          ctx.restore();
          continue;
        }
        for (const [w, c, al] of [[4, '#ff7a20', 0.45], [1.9, '#ffd070', 1], [1, '#fff8e0', 1]] as const) {
          ctx.strokeStyle = rgba(c, al * life);
          ctx.lineWidth = w;
          ctx.beginPath();
          ctx.moveTo(x0, y0);
          ctx.lineTo(x1, y1);
          ctx.stroke();
        }
      }
      ctx.restore();
      // steam rising off the pie towards us: soft wisps swelling, curling and thinning out
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      for (const w of wisps) {
        const f = (w.f0 + p) % 1;
        const a = Math.sin(Math.PI * f) ** 1.5 * 0.45;
        if (a < 0.01) continue;
        const cx = w.x + w.dx * f + Math.sin(TAU * (w.curl * p) + w.ph) * 8 * f;
        const cy = w.y + w.dy * f + Math.cos(TAU * (w.curl * p) + w.ph) * 6 * f;
        const r = w.s * (0.6 + f);
        for (let b = 0; b < 3; b++) {
          const ox = Math.cos(w.ph + b * 2.1 + TAU * p) * r * 0.35;
          const oy = Math.sin(w.ph + b * 2.1 + TAU * p) * r * 0.25;
          const c = clear(cx + ox, cy + oy);
          if (c < 0.05) continue;
          const g = ctx.createRadialGradient(cx + ox, cy + oy, 0, cx + ox, cy + oy, r);
          g.addColorStop(0, rgba('#fff6e8', a * c));
          g.addColorStop(0.6, rgba('#ffe8cc', a * c * 0.4));
          g.addColorStop(1, rgba('#ffe8cc', 0));
          ctx.fillStyle = g;
          ctx.fillRect(cx + ox - r, cy + oy - r, r * 2, r * 2);
        }
      }
      ctx.restore();
    },
  };
}

registerCardScene(
  PIZZACUTTER_CARD,
  rareLive({
    loop: 5,
    at: 1.2,
    dur: 2.2,
    sprites: { cutter: 1, nick: 1 },
    setup(k) {
      const ct = k.sprite('cutter');
      const nk = k.sprite('nick');
      ct.pivot = [WHEEL[0], WHEEL[1]];
      let u0 = -1;
      let hx = 0;
      let hy = 0;
      return {
        beat(u) {
          u0 = u;
          if (u < IN) {
            // away off the crust along its wake, out past the card's right edge, spinning
            const t = u / IN;
            let [x, y, a] = on(AWAY_PTS, Math.min(1, t * 1.25));
            if (t > 0.8) {
              const k = (t - 0.8) / 0.2;
              x += Math.cos(a) * AWAY_ON * k;
              y += Math.sin(a) * AWAY_ON * k;
            }
            ct.x = x - END[0];
            ct.y = y - END[1];
            // (turning from its resting heading onto the wake's, spinning up)
            ct.rotation = (a - END[2]) * Math.min(1, t * 4) + spin(u);
            ct.alpha = 1;
            hx = x;
            hy = y;
          } else if (u < TURN) {
            // thrown again: in from the right edge, out low across the table along the loop to its far end
            const t = (u - IN) / (TURN - IN);
            const [x, y, a] = on(OUT_PTS, t);
            ct.x = x - END[0];
            ct.y = y - END[1];
            ct.rotation = a - END[2] + spin(u);
            ct.alpha = 1;
            hx = x;
            hy = y;
          } else if (u < HIT) {
            // round the loop's far end and back along the top, spinning, faster as it comes
            const t = (u - TURN) / (HIT - TURN);
            const e = t * t * (3 - 2 * t) * 0.15 + t * 0.85;
            const [x, y, a] = along(e);
            ct.x = x - END[0];
            ct.y = y - END[1];
            ct.rotation = a - END[2] + spin(u);
            ct.alpha = 1;
            hx = x;
            hy = y;
          } else {
            ct.x = ct.y = 0;
            ct.rotation = 0;
            ct.alpha = 1;
          }
          // the still's flash and sparks go out as the cutter leaves and are back at the nick
          nk.alpha = u < HIT ? Math.max(0, 1 - u / 0.08) : 1;
          // the cutter bucks as its wheel bites the crust
          const j = u >= HIT ? spring((u - HIT) / (1 - HIT), 3, 0.05) : 0;
          if (u >= HIT) ct.rotation = -0.12 * j;
        },
        rest() {
          u0 = -1;
        },
        draw(ctx) {
          const u = u0;
          if (u < 0) return;
          // the cutter's hot head as it carves round again
          if (u < HIT) {
            // (swelling up as it leaves the bite's glow)
            const g = Math.min(1, u / 0.05);
            glowFast(ctx, hx, hy, 34, '#ffa040', 0.6 * g);
            glowFast(ctx, hx, hy, 12, '#fff4d0', 0.9 * g);
          }
          // the bite: a flash, a twinkle
          const f = flash(Math.max(0, u - HIT), 0.3);
          if (f > 0) {
            glowFast(ctx, NICK[0], NICK[1], 70, '#ffc050', 0.6 * f);
            twinkle(ctx, NICK[0] + 8, NICK[1] - 10, 22 * f, f);
          }
        },
      };
    },
    ambient: cutterAmbient,
  }),
);
