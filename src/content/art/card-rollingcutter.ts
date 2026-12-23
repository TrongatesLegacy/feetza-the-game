// Rolling Cutter's card (Rare: a still and one idle beat; pick RC4 from the feet budget re-gate, the cheese-rolling
// hill; painted in Rare batch 36, 2026-12-17). Every few seconds the card sends a cutter wheel rolling through a lane of
// feet, so: a pizza cutter bounding down a steep English hill (a cheese-rolling hill, its small cheese wheel running
// ahead), seen low and from the side, mid-bounce; behind it the lane it has cut up the slope, a glowing seam in the turf
// broken where it was in the air, a torn divot at each landing. No foot.
//
// Lit with the kit's lighting pass (keyLight): the one light is the cutter's blade, its edge burning white-gold from
// the run (a ring of light round it, temper colours inside the edge), warming the grass under it and the lane behind
// it. The low evening sun sits on the crest behind a clump of beeches: it rims the blade, the handle and the hill's
// skyline gold, and lays the hill's face, which looks at us, in a green shade. Past the hill, far below, the vale.
//
// Far to near: the sky, the sun on the crest and its beeches, the vale and its far hills, the hill's face, the lane,
// the divots and the hops, the cheese, the near grass (still); the cutter (a sprite). Live: the wheel drops, lands on
// the lane with a flash and a spray of turf, cuts on and bounds back up.

import { type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { glowAt, glowFast } from '../../art/scene/kit';
import { RARE_BUDGET, type RareAmbient, bump, flash, rareLive } from '../../art/scene/rare';
import { pxPerUnit } from '../../art/style/kit';
import { type Ctx, makeCanvas, rgba } from '../../art/util';
import { type CardLive, registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
const TAU = Math.PI * 2;
const INK = '#0c120c';

/** The cutter: its blade's middle and radius (mid-bounce), and the angle its handle points (up and to the right). */
const C = { x: 318, y: 138, r: 96 };
const TH = -0.48;
const DIR: [number, number] = [Math.cos(TH), Math.sin(TH)];
const NRM: [number, number] = [-Math.sin(TH), Math.cos(TH)];
/** The low sun, sitting on the crest. */
const SUN = { x: 152, y: 70, r: 15 };
/** The light: the blade's burning edge. */
const L = keyLight({ x: C.x, y: C.y + 20, col: '#ffc860', reach: 240, dark: '#08140e', fill: '#2a4638', hot: '#fff4d0', rimCol: '#ffe0a0' });

// ——— noise and colour ———

type RGB = [number, number, number];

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
function hex(h: string): RGB {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
const lerp3 = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
function norm3(v: [number, number, number]): [number, number, number] {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
}
const dot3 = (a: readonly number[], b: readonly number[]): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** A soft shoulder for bright values (a hot light rolls off to white rather than clipping). */
const tone = (v: number): number => (v < 170 ? v : 255 - 85 * Math.exp(-(v - 170) / 85));

/** Paint a box pixel by pixel in the context's own resolution: `px(x, y, out)` (card units) fills out[0..3] (rgb
 *  0…255, alpha 0…1); the result is laid over what's painted. */
function pixels(ctx: Ctx, box: { x: number; y: number; w: number; h: number }, px: (x: number, y: number, out: Float32Array) => void, ss = 1): void {
  const m = ctx.getTransform();
  const k = Math.hypot(m.a, m.b) || 1;
  const I0 = Math.floor(m.e + box.x * k);
  const J0 = Math.floor(m.f + box.y * k);
  const NI = Math.ceil(box.w * k) + 2;
  const NJ = Math.ceil(box.h * k) + 2;
  const [cv, cx] = makeCanvas(NI, NJ);
  const img = cx.createImageData(NI, NJ);
  const d = img.data;
  const out = new Float32Array(4);
  const n = ss * ss;
  for (let j = 0; j < NJ; j++) {
    for (let i = 0; i < NI; i++) {
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;
      for (let s = 0; s < n; s++) {
        const x = (I0 + i + ((s % ss) + 0.5) / ss - m.e) / k;
        const y = (J0 + j + (Math.floor(s / ss) + 0.5) / ss - m.f) / k;
        out[3] = 0;
        px(x, y, out);
        const al = Math.min(1, Math.max(0, out[3]));
        if (al <= 0) continue;
        r += out[0] * al;
        g += out[1] * al;
        b += out[2] * al;
        a += al;
      }
      if (a <= 0) continue;
      const q = (j * NI + i) * 4;
      d[q] = r / a;
      d[q + 1] = g / a;
      d[q + 2] = b / a;
      d[q + 3] = (a / n) * 255;
    }
  }
  cx.putImageData(img, 0, 0);
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(cv, I0, J0);
  ctx.restore();
  cv.width = cv.height = 0;
}

// ——— the hill ———

/** The hill's skyline: a near-level crest at the left falling away ever steeper to the right, its grass ragged. */
const skyline = (x: number): number => 64 + 150 * Math.pow(Math.max(0, x) / W, 1.45) + 2.2 * (vnoise(x * 0.9, 3) - 0.5) + 3 * Math.sin(x * 0.03) - 7 * Math.exp(-(((x - 190) / 40) ** 2));
/** The vale's far hills (their tops). */
const farHills = (x: number): number => 118 + 7 * Math.sin(x * 0.012 + 1) + 6 * (fbm(x * 0.01, 7, 3) - 0.5);
/** The beeches on the crest: how deep into the clump (x, y) is (0 at its edge, more inside, below 0 outside). */
function inTrees(x: number, y: number): number {
  if (x > 140) return -1;
  // two crowns, the nearer taller
  const top = Math.min(-6 + 46 * ((x - 34) / 70) ** 2, 22 + 40 * ((x - 108) / 34) ** 2) + 12 * (fbm(x * 0.05, 1, 3) - 0.5);
  return (y - top) / 9 + (fbm(x * 0.11, y * 0.11, 3) - 0.5) * 2.4 - smooth(116, 140, x) * 3;
}

/** The blade's light reaching (x, y), 0…1. */
const bladeLight = (x: number, y: number): number => 1 / (1 + (Math.hypot(x - C.x, (y - C.y - 50) * 1.3) / 120) ** 2);

/** The world pixel by pixel: the evening sky warm round the low sun, dusky higher; a clump of beeches on the crest
 *  backlit (lit through at its edges, the sun in its gaps); the vale far below past the hill (hazy fields and hedges,
 *  gold far off, in the hill's long shadow near); the hill's face towards us in a green shade, chunky with humps and
 *  tussocks, its skyline rimmed gold, buttercups; the blade's warm light on the grass round it. */
function worldPx(x: number, y: number, o: Float32Array): void {
  let c: RGB;
  const sk = skyline(x);
  const ds = Math.hypot(x - SUN.x, (y - SUN.y) * 1.25);
  if (y < sk) {
    // the sky: warm at the horizon and round the sun, dusky blue-violet higher and away
    const hy = sat(y / 130);
    c = lerp3(hex('#4a5486'), hex('#d89a72'), hy ** 1.6);
    c = lerp3(c, hex('#ffd49a'), Math.exp(-ds / 90) * 0.85);
    c = lerp3(c, hex('#fff2c8'), Math.exp(-ds / 34));
    // streaks of cloud, their undersides lit warm near the sun, violet away
    const cl = smooth(0.5, 0.72, fbm(x * 0.007 + 3, y * 0.045, 4)) * smooth(14, 32, y) * (1 - smooth(70, 100, y));
    c = lerp3(c, lerp3(hex('#7a5a86'), hex('#ffc898'), Math.exp(-ds / 160)), cl * 0.75);
    if (ds < SUN.r) c = hex('#fffcf0');
    // the vale past the hill: far hills, then fields
    const fh = farHills(x);
    if (y > fh) {
      const dv = (y - fh) / Math.max(1, sk - fh);
      // the far hills: hazy blue-violet, their tops in the last sun
      let v = lerp3(hex('#8a7a9a'), hex('#6a7086'), smooth(0, 10, y - fh));
      v = lerp3(v, hex('#ffd8a8'), smooth(2, 0, y - fh) * 0.7);
      if (y > fh + 8) {
        // fields in patches, hedges between, gold-lit far, the hill's shadow over the near ones
        const fx = x * 0.05 + fbm(x * 0.02, y * 0.08, 2) * 1.6 + y * 0.03;
        const fy = y * 0.3 + fbm(x * 0.03, 5, 2) * 1.2;
        const cell = hash(Math.floor(fx), Math.floor(fy));
        let f = lerp3(hex('#7a9448'), hex('#c8b058'), cell);
        if (cell > 0.8) f = hex('#5a7a3a');
        const hedge = Math.min(Math.abs(fx - Math.round(fx)), Math.abs(fy - Math.round(fy)) * 1.6);
        f = lerp3(f, hex('#3a4a2a'), smooth(0.05, 0.015, hedge) * 0.5);
        if (hash(Math.floor(fx * 3), Math.floor(fy * 2) + 50) > 0.93) f = lerp3(f, hex('#2a3a20'), 0.7);
        const shadow = smooth(-20, 30, (y - fh) * 5 - (x - 330));
        f = lerp3(lerp3(f, hex('#ffe0a8'), 0.18), [f[0] * 0.38, f[1] * 0.5, f[2] * 0.62], shadow);
        v = lerp3(f, hex('#c8a088'), (1 - sat(dv * 1.5)) * 0.45);
      }
      c = v;
    }
    // the beeches on the crest: dark, lit through at their ragged edges, the sun in their gaps
    const t = inTrees(x, y);
    if (t > 0 && y < sk + 2) {
      let tr = lerp3(hex('#1a2614'), hex('#2a3418'), fbm(x * 0.2, y * 0.2, 2));
      const edge = 1 - smooth(0, 1.1, t);
      tr = lerp3(tr, hex('#e8c060'), edge * (0.35 + 0.65 * Math.exp(-ds / 70)));
      // the trunks below the crowns, in the gap the sun shines through
      const crownBottom = sk - 14 + 6 * fbm(x * 0.08, 9, 2);
      if (y > crownBottom) {
        const trunk = [22, 54, 80, 112].some((tx, i) => Math.abs(x - tx - (y - sk) * 0.08 * (i - 1.5)) < 2.4 - i * 0.3);
        if (!trunk) tr = c;
        else tr = hex('#1a1c12');
      }
      const gap = t < 2.4 && fbm(x * 0.3 + 5, y * 0.3, 2) > 0.66 ? 1 : 0;
      c = gap ? lerp3(c, hex('#fff0c0'), 0.3) : tr;
    }
  } else {
    // the hill's face: grass in a green shade
    const dd = y - sk;
    let g = lerp3(hex('#3e6a36'), hex('#16301c'), smooth(0, 120, dd));
    // deeper into the shade low and near (the near slope in the hill's own shadow)
    g = lerp3(g, hex('#061410'), smooth(130, 300, y) * 0.62 + smooth(200, 0, x) * smooth(110, 300, y) * 0.3);
    // a cool cast in the shade (the evening sky's fill)
    g = lerp3(g, [g[0] * 0.8, g[1] * 0.95, g[2] * 1.25], smooth(20, 120, dd) * 0.6);
    // chunky humps: the parts that face the sky lighter, the undersides darker
    const hy0 = fbm(x * 0.007, y * 0.018, 2);
    const hy1 = fbm(x * 0.007, (y + 5) * 0.018, 2);
    const face = Math.max(-1, Math.min(1, (hy0 - hy1) * 30));
    g = face > 0 ? lerp3(g, hex('#6a9a52'), face * 0.6) : lerp3(g, hex('#081a10'), -face * 0.65);
    // grass: fine vertical blades, tussocks with their tops catching light
    const blade = vnoise(x * 0.8, y * 0.16 + x * 0.03);
    g = lerp3(g, blade > 0.5 ? hex('#4e7c40') : hex('#14281a'), Math.abs(blade - 0.5) * 0.3);
    const tus = fbm(x * 0.05 + 11, y * 0.11, 3);
    g = lerp3(g, hex('#0e1e14'), smooth(0.58, 0.8, tus) * 0.35);
    // the skyline rimmed gold, most near the sun: the grass lit through
    const rimK = (0.45 + 0.9 * Math.exp(-Math.abs(x - SUN.x) / 140)) * Math.exp(-dd / 3.2);
    g = lerp3(g, hex('#ffe08a'), sat(rimK));
    g = lerp3(g, hex('#a0a048'), Math.exp(-dd / 14) * 0.25 * Math.exp(-Math.abs(x - SUN.x) / 200));
    // buttercups and clover, bigger nearer
    const fs = 7 + dd * 0.06;
    const fi = Math.floor(x / fs);
    const fj = Math.floor(y / fs);
    const fh = hash(fi + 300, fj);
    if (fh > 0.9) {
      const cx = (fi + 0.5 + (hash(fi, fj + 7) - 0.5) * 0.6) * fs;
      const cy = (fj + 0.5 + (hash(fi + 3, fj) - 0.5) * 0.6) * fs;
      const rr = 0.6 + dd * 0.012;
      const dist = Math.hypot(x - cx, y - cy);
      if (dist < rr) g = lerp3(g, fh > 0.96 ? hex('#e8e0c8') : hex('#e8c030'), 0.65 * (1 - dist / rr));
    }
    c = g;
  }
  // the blade's warm light on what's near it
  const bl = bladeLight(x, y) * (y > sk ? 1 : 0.35);
  c = [c[0] + 120 * bl * bl, c[1] + 86 * bl * bl, c[2] + 26 * bl * bl];
  o[0] = tone(c[0]);
  o[1] = tone(c[1]);
  o[2] = tone(c[2]);
  o[3] = 1;
}

/** The sun's glow and its rays fanning out through the beeches and over the crest. */
function sun(ctx: Ctx): void {
  glowAt(ctx, SUN.x, SUN.y, 150, '#ffb860', 0.28);
  glowAt(ctx, SUN.x, SUN.y, 56, '#ffe6b0', 0.55);
  glowAt(ctx, SUN.x, SUN.y, 20, '#ffffff', 0.7);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 9; i++) {
    const a = -Math.PI + 0.25 + i * 0.36 + (hash(i, 2) - 0.5) * 0.15;
    const len = 90 + hash(i, 3) * 110;
    const wdt = 0.05 + hash(i, 4) * 0.05;
    const g = ctx.createRadialGradient(SUN.x, SUN.y, 10, SUN.x, SUN.y, len);
    g.addColorStop(0, rgba('#ffe8b8', 0.22));
    g.addColorStop(1, rgba('#ffe8b8', 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(SUN.x, SUN.y);
    ctx.arc(SUN.x, SUN.y, len, a - wdt, a + wdt);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

// ——— the lane ———

type Pt = [number, number];
/** The lane's line down the slope: from the crest by the sun to under the wheel and on (the stretch it hasn't cut). */
const LANE_KEYS: Pt[] = [
  [172, 90],
  [146, 146],
  [160, 206],
  [228, 258],
  [C.x, 276],
  [400, 312],
];
function catmull(p: Pt[], n: number): Pt[] {
  const out: Pt[] = [];
  for (let i = 0; i < p.length - 1; i++) {
    const p0 = p[Math.max(0, i - 1)];
    const p1 = p[i];
    const p2 = p[i + 1];
    const p3 = p[Math.min(p.length - 1, i + 2)];
    for (let k = 0; k < n; k++) {
      const t = k / n;
      const t2 = t * t;
      const t3 = t2 * t;
      const f = (a: number, b: number, c2: number, d: number) => 0.5 * (2 * b + (-a + c2) * t + (2 * a - 5 * b + 4 * c2 - d) * t2 + (-a + 3 * b - 3 * c2 + d) * t3);
      out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  out.push(p[p.length - 1]);
  return out;
}
const LANE = catmull(LANE_KEYS, 24);
/** The cut part ends under the wheel (key 4). */
const CUT_END = 4 * 24;
/** A point along the cut part, s 0 (the crest) … 1 (under the wheel). */
function laneAt(s: number): Pt {
  const f = sat(s) * CUT_END;
  const i = Math.min(CUT_END - 1, Math.floor(f));
  const t = f - i;
  return [LANE[i][0] + (LANE[i + 1][0] - LANE[i][0]) * t, LANE[i][1] + (LANE[i + 1][1] - LANE[i][1]) * t];
}
/** Where the blade was on the ground (it cut) and in the air (it didn't): a long run off the crest, a hop, a shorter
 *  cut, and the hop it's in now. */
const CUTS: [number, number][] = [
  [0, 0.4],
  [0.55, 0.84],
];
/** The lane's width (perspective: wider nearer). */
const laneW = (s: number): number => 2 + 4.4 * s;
/** The lane's sideways direction at s (unit, pointing down-left of it). */
function laneSide(s: number): Pt {
  const [ax, ay] = laneAt(s - 0.01);
  const [bx, by] = laneAt(s + 0.01);
  const l = Math.hypot(bx - ax, by - ay) || 1;
  return [-(by - ay) / l, (bx - ax) / l];
}

/** Fill a ribbon along the lane from s0 to s1, `w(s)` wide (card units), `off` lane widths to the side, in `fill`
 *  (one shape, so its pieces never double up where they meet). */
function ribbon(ctx: Ctx, s0: number, s1: number, w: (s: number) => number, fill: string, off = 0): void {
  const n = Math.max(4, Math.round((s1 - s0) * 120));
  const l: Pt[] = [];
  const r: Pt[] = [];
  for (let i = 0; i <= n; i++) {
    const t = s0 + ((s1 - s0) * i) / n;
    const [x, y] = laneAt(t);
    const [nx, ny] = laneSide(t);
    // tapered to points at its ends
    const hw = (w(t) / 2) * Math.min(1, (i / n) * 8, ((n - i) / n) * 8 + 0.15);
    const o = off * laneW(t);
    l.push([x + nx * (o + hw), y + ny * (o + hw)]);
    r.push([x + nx * (o - hw), y + ny * (o - hw)]);
  }
  ctx.fillStyle = fill;
  ctx.beginPath();
  [...l, ...r.reverse()].forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.fill();
}

/** The lane: a narrow band of grass laid flat by the run (paler, its blades combed along it, a sheen), down the slope
 *  from the crest to under the wheel; down its middle the cut, a seam parted in the turf, its lower lip catching the
 *  light and the blade's heat still glowing white-gold in it, brighter the fresher it is. */
function lane(ctx: Ctx): void {
  ctx.save();
  ctx.lineCap = 'butt';
  // the laid band, paler, a sheen down its middle
  ribbon(ctx, 0, 1, (t) => laneW(t) * 7, rgba('#a8d080', 0.2));
  ribbon(ctx, 0, 1, (t) => laneW(t) * 3.6, rgba('#c8f0a0', 0.18));
  // its edges: the standing grass either side, darker
  for (const off of [-3.6, 3.6]) ribbon(ctx, 0, 1, (t) => laneW(t) * 0.8, rgba('#06140a', 0.35), off);
  // its blades combed flat along it: short pale strokes scattered over the band
  ctx.lineCap = 'round';
  for (let i = 0; i < 140; i++) {
    const s = hash(i, 71);
    const [x, y] = laneAt(s);
    const [nx, ny] = laneSide(s);
    const [x2, y2] = laneAt(Math.min(1, s + 0.03));
    const o = (hash(i, 72) - 0.5) * 5.5 * laneW(s);
    ctx.strokeStyle = rgba(hash(i, 73) > 0.4 ? '#c8e08a' : '#183018', 0.4);
    ctx.lineWidth = 0.5 + laneW(s) * 0.15;
    ctx.beginPath();
    ctx.moveTo(x + nx * o, y + ny * o);
    ctx.lineTo(x + (x2 - x) * 0.6 + nx * o, y + (y2 - y) * 0.6 + ny * o);
    ctx.stroke();
  }
  ctx.lineCap = 'butt';
  for (const [s0, s1] of CUTS) {
    // the groove and its lit lower lip
    ribbon(ctx, s0, s1, (t) => laneW(t) * 1.1 + 1, rgba('#061004', 0.9));
    ribbon(ctx, s0, s1, (t) => laneW(t) * 0.3, rgba('#d0e898', 0.6), -0.75);
    // the heat in it
    ctx.globalCompositeOperation = 'lighter';
    for (const [k, col, a] of [
      [4.5, '#ff9a30', 0.22],
      [2, '#ffb850', 0.3],
      [0.65, '#ffd27a', 0.85],
      [0.28, '#fffbe8', 1],
    ] as const) {
      // brighter the fresher (nearer the wheel)
      ribbon(ctx, s0, s1, (t) => Math.max(0.5, laneW(t) * k), rgba(col, a * (0.55 + 0.45 * s1)));
    }
    ctx.globalCompositeOperation = 'source-over';
  }
  ctx.restore();
}

/** A torn divot where the blade landed: a dark scar of earth with a lit lip, clods and blades of grass thrown about. */
function divot(ctx: Ctx, s: number, seed: number): void {
  const [x, y] = laneAt(s);
  const w = laneW(s);
  const [nx, ny] = laneSide(s);
  const ang = Math.atan2(nx, -ny);
  ctx.save();
  // the scar: torn earth, a ragged rim of turf, its far lip lit
  ctx.fillStyle = '#1e1208';
  ctx.beginPath();
  for (let i = 0; i <= 16; i++) {
    const a = (i / 16) * TAU;
    const rr = 1 + (hash(seed, i % 16) - 0.5) * 0.45;
    const px = Math.cos(a) * w * 3.2 * rr;
    const py = Math.sin(a) * w * 2.6 * rr;
    const X = x + px * Math.cos(ang) - py * Math.sin(ang);
    const Y = y + px * Math.sin(ang) + py * Math.cos(ang);
    if (i) ctx.lineTo(X, Y);
    else ctx.moveTo(X, Y);
  }
  ctx.closePath();
  ctx.fill();
  // crumbs of earth in it
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = rgba('#5a3a1c', 0.9);
    ctx.beginPath();
    ctx.arc(x + (hash(seed, i + 80) - 0.5) * w * 3, y + (hash(seed, i + 90) - 0.5) * w * 2.4, w * 0.35, 0, TAU);
    ctx.fill();
  }
  // clods and grass thrown off ahead of it
  for (let i = 0; i < 6; i++) {
    const a = -1.9 + hash(seed, i) * 1.9;
    const dd = w * (4 + hash(seed, i + 9) * 7);
    const cx = x + Math.cos(a) * dd;
    const cy = y + Math.sin(a) * dd * 0.8;
    const r = w * (0.35 + hash(seed, i + 20) * 0.45);
    ctx.fillStyle = '#3a2614';
    ctx.beginPath();
    ctx.ellipse(cx, cy, r * 1.2, r, a, 0, TAU);
    ctx.fill();
    ctx.fillStyle = rgba('#ffd890', 0.5);
    ctx.beginPath();
    ctx.ellipse(cx - r * 0.3, cy - r * 0.4, r * 0.5, r * 0.3, a, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

/** The hops: faint bright arcs from where the blade left the ground to where it came down; the last one rising from the
 *  last cut to the wheel (its rim's lowest point). */
function hops(ctx: Ctx): void {
  ctx.save();
  ctx.lineCap = 'round';
  const arcs: [Pt, Pt, number][] = [];
  for (let i = 0; i < CUTS.length - 1; i++) arcs.push([laneAt(CUTS[i][1]), laneAt(CUTS[i + 1][0]), 0.4 + i * 0.2]);
  arcs.push([laneAt(CUTS[CUTS.length - 1][1]), [C.x - 6, C.y + C.r + 1], 1]);
  arcs.forEach(([a, b, k], i) => {
    const lift = 10 + Math.hypot(b[0] - a[0], b[1] - a[1]) * 0.35;
    const cx = (a[0] + b[0]) / 2 - 4;
    const cy = Math.min(a[1], b[1]) - lift;
    for (const [w, col, al] of [
      [5, '#ffb040', 0.18],
      [1.6, '#fff0c0', 0.6],
    ] as const) {
      ctx.strokeStyle = rgba(col, al * k);
      ctx.lineWidth = w * (0.6 + 0.4 * k);
      ctx.setLineDash(i === arcs.length - 1 ? [] : [6, 4]);
      ctx.beginPath();
      ctx.moveTo(a[0], a[1]);
      ctx.quadraticCurveTo(cx, cy, b[0], b[1]);
      ctx.stroke();
    }
  });
  ctx.setLineDash([]);
  ctx.restore();
}

// ——— the cheese ———

const CHEESE = { x: 452, y: 236, r: 20 };
/** A small cheese wheel running on ahead, tumbling: an orange rind, a pale face, its own speed lines and shadow. */
function cheese(ctx: Ctx): void {
  const { x, y, r } = CHEESE;
  L.contact(ctx, x + 2, y + r + 10, r * 1.1, 4, 0.8);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(0.5);
  // the side (rind): a band between two ellipses
  const th = r * 0.55;
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.ellipse(-th * 0.5, 0, r * 0.45 + 1.2, r + 1.2, 0, Math.PI / 2, -Math.PI / 2);
  ctx.ellipse(th * 0.5, 0, r * 0.45 + 1.2, r + 1.2, 0, -Math.PI / 2, Math.PI / 2);
  ctx.closePath();
  ctx.fill();
  const g = ctx.createLinearGradient(0, -r, 0, r);
  g.addColorStop(0, '#ffb050');
  g.addColorStop(0.45, '#d8641c');
  g.addColorStop(1, '#6a2a10');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(-th * 0.5, 0, r * 0.45, r, 0, Math.PI / 2, -Math.PI / 2);
  ctx.ellipse(th * 0.5, 0, r * 0.45, r, 0, -Math.PI / 2, Math.PI / 2);
  ctx.closePath();
  ctx.fill();
  // the face towards the blade (left), pale, lit warm by it
  const f = ctx.createRadialGradient(-th * 0.5 - 2, -3, 1, -th * 0.5, 0, r);
  f.addColorStop(0, '#fff0b0');
  f.addColorStop(1, '#d8a850');
  ctx.fillStyle = f;
  ctx.beginPath();
  ctx.ellipse(-th * 0.5, 0, r * 0.45, r, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = rgba('#8a4a18', 0.8);
  ctx.lineWidth = 1;
  ctx.stroke();
  // the sun's rim along its top
  ctx.strokeStyle = rgba('#fff0c0', 1);
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.ellipse(th * 0.5, 0, r * 0.45, r, 0, -Math.PI / 2 - 0.3, -0.3);
  ctx.stroke();
  ctx.restore();
  // its hop: a dashed arc back to where it last touched
  ctx.save();
  ctx.strokeStyle = rgba('#fff0c8', 0.55);
  ctx.lineCap = 'round';
  ctx.lineWidth = 1.1;
  ctx.setLineDash([4, 3]);
  ctx.beginPath();
  ctx.moveTo(x - r - 3, y + 2);
  ctx.quadraticCurveTo(x - r - 22, y - 12, x - r - 44, y + 20);
  ctx.stroke();
  ctx.restore();
}

// ——— the grass ———

/** Tussocks on the face: fans of blades, dark at the root, their tips lit through gold by the sun behind the hill,
 *  bigger nearer; none on the lane or under the wheel. */
function tussocks(ctx: Ctx): void {
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < 46; i++) {
    const x = hash(i, 31) * W;
    const sk = skyline(x);
    const y = sk + 8 + hash(i, 32) * (H - sk - 20);
    if (Math.hypot(x - C.x, y - C.y) < C.r + 24) continue;
    let near = 99;
    for (let s = 0; s <= 1; s += 0.05) {
      const [lx, ly] = laneAt(s);
      near = Math.min(near, Math.hypot(x - lx, y - ly));
    }
    if (near < 12) continue;
    const sc = 0.5 + ((y - sk) / 150) * 1.1;
    const nb = 7 + Math.floor(hash(i, 33) * 6);
    for (let b = 0; b < nb; b++) {
      const a = -Math.PI / 2 + (b / (nb - 1) - 0.5) * 1.5 + (hash(i, b + 40) - 0.5) * 0.3;
      const len = (6 + hash(i, b + 60) * 8) * sc;
      const ex = x + Math.cos(a) * len;
      const ey = y + Math.sin(a) * len;
      ctx.strokeStyle = '#10200f';
      ctx.lineWidth = 1.3 * sc;
      ctx.beginPath();
      ctx.moveTo(x + (b - nb / 2) * 0.6 * sc, y);
      ctx.quadraticCurveTo(x + Math.cos(a) * len * 0.4, y + Math.sin(a) * len * 0.7, ex, ey);
      ctx.stroke();
      ctx.strokeStyle = rgba('#e8d27a', 0.5 + 0.3 * Math.exp(-Math.abs(x - SUN.x) / 200));
      ctx.lineWidth = 0.7 * sc;
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(a) * len * 0.7, y + Math.sin(a) * len * 0.7);
      ctx.lineTo(ex, ey);
      ctx.stroke();
    }
    // the shade at its root
    ctx.fillStyle = rgba('#081408', 0.35);
    ctx.beginPath();
    ctx.ellipse(x + 2 * sc, y + 1, 7 * sc, 1.8 * sc, 0, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

/** The face's grass, blade by blade: short dark strokes leaning downhill, their tips lit through (gold near the crest
 *  and the sun, warm near the wheel), longer and sparser nearer. */
function blades(ctx: Ctx): void {
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < 1400; i++) {
    const x = hash(i, 91) * W;
    const sk = skyline(x);
    const y = sk + 2 + hash(i, 92) ** 0.8 * (H - sk);
    const near = sat((y - sk) / 160);
    const len = 3 + near * 9 + hash(i, 93) * 3;
    const lean = (hash(i, 94) - 0.35) * len * 0.5;
    const bl = bladeLight(x, y);
    ctx.strokeStyle = rgba(hash(i, 95) > 0.5 ? '#0c1c10' : '#1c3a1e', 0.55);
    ctx.lineWidth = 0.6 + near * 0.9;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + lean, y - len);
    ctx.stroke();
    const tip = Math.max(Math.exp(-(y - sk) / 30) * (0.4 + 0.6 * Math.exp(-Math.abs(x - SUN.x) / 180)), bl * 0.9);
    if (tip > 0.08) {
      ctx.strokeStyle = rgba(bl > 0.3 ? '#ffc870' : '#e8d880', Math.min(0.8, tip));
      ctx.lineWidth = 0.6 + near * 0.4;
      ctx.beginPath();
      ctx.moveTo(x + lean * 0.6, y - len * 0.6);
      ctx.lineTo(x + lean, y - len);
      ctx.stroke();
    }
  }
  ctx.restore();
}

/** Turf thrown up where the blade last left the ground: clods and torn blades in the air, falling behind it. */
function thrown(ctx: Ctx): void {
  const [x, y] = laneAt(CUTS[CUTS.length - 1][1]);
  ctx.save();
  for (let i = 0; i < 9; i++) {
    const a = -2.2 + hash(i, 61) * 1.5;
    const d = 8 + hash(i, 62) * 34;
    const cx = x + Math.cos(a) * d;
    const cy = y + Math.sin(a) * d * 0.9;
    const r = 1.4 + hash(i, 63) * 2.4;
    if (i % 3 === 2) {
      ctx.strokeStyle = '#6a9a48';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(a * 3) * r * 2.4, cy + Math.sin(a * 3) * r * 2.4);
      ctx.stroke();
      continue;
    }
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.ellipse(cx, cy, r * 1.25 + 0.6, r + 0.6, a, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#4a3018';
    ctx.beginPath();
    ctx.ellipse(cx, cy, r * 1.25, r, a, 0, TAU);
    ctx.fill();
    ctx.fillStyle = rgba('#ffc870', 0.7);
    ctx.beginPath();
    ctx.ellipse(cx + r * 0.35, cy + r * 0.2, r * 0.5, r * 0.35, a, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

// ——— the near grass ———

/** Tall blades along the bottom (the camera is low in the grass), dark against the slope with their tips lit through
 *  by the sun; lower in the middle so the landing stays clear. */
function nearGrass(ctx: Ctx): void {
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < 170; i++) {
    const x = hash(i, 1) * (W + 20) - 10;
    const mid = Math.exp(-(((x - C.x) / 90) ** 2));
    const edge = Math.max(smooth(200, 0, x), smooth(440, 580, x));
    const h = (14 + hash(i, 2) * 30 + edge * 34 * hash(i, 8)) * (1 - mid * 0.85);
    const lean = (hash(i, 3) - 0.4) * 14;
    const y0 = H + 4;
    const y1 = y0 - h;
    ctx.strokeStyle = hash(i, 4) > 0.5 ? '#0e1e10' : '#162a16';
    ctx.lineWidth = 1.6 + hash(i, 5) * 1.6;
    ctx.beginPath();
    ctx.moveTo(x, y0);
    ctx.quadraticCurveTo(x + lean * 0.3, y0 - h * 0.6, x + lean, y1);
    ctx.stroke();
    // the tip lit through
    ctx.strokeStyle = rgba(hash(i, 6) > 0.5 ? '#e8d070' : '#b8c860', 0.55);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x + lean * 0.75, y1 + h * 0.2);
    ctx.lineTo(x + lean, y1);
    ctx.stroke();
  }
  ctx.restore();
}

// ——— the cutter ———

/** Which part of the cutter (x, y) is on, top-most first: 'hub', 'tang' (with its 'rivet's), 'ferrule', 'handle' (with its
 *  hanging 'hole'), 'disc'. */
type Part = 'hub' | 'tang' | 'rivet' | 'ferrule' | 'handle' | 'hole' | 'disc' | '';
const HUB_R = 0.19;
const TANG_END = 1.1;
const FER = [1.06, 1.22];
const HANDLE = [1.22, 1.76];
function handleHW(s: number): number {
  const t = (s - HANDLE[0]) / (HANDLE[1] - HANDLE[0]);
  let hw = 0.135 + 0.05 * Math.sin(Math.PI * Math.min(1, t * 1.05)) - 0.02 * smooth(0, 0.12, 0.12 - t);
  if (t > 0.86) hw *= Math.sqrt(Math.max(0, 1 - ((t - 0.86) / 0.14) ** 2));
  return hw;
}

/** The cutter pixel by pixel (x, y in card units): a steel blade seen flat on, brushed in rings, its bevel catching the
 *  sky, its edge burning white-gold from the run with temper colours (straw, bronze, violet, blue) creeping in from it; a
 *  domed chrome hub on a steel tang with two rivets; a chrome ferrule; a red lacquered handle with a hanging hole. The
 *  sun rims its upper-left edges gold; the steel reflects the evening sky above and the green slope below. */
function cutterPx(x: number, y: number, o: Float32Array): void {
  const R = C.r;
  const dx = (x - C.x) / R;
  const dy = (y - C.y) / R;
  const rr = Math.hypot(dx, dy);
  const s = dx * DIR[0] + dy * DIR[1];
  const q = dx * NRM[0] + dy * NRM[1];
  let part: Part = '';
  let u = 0;
  // top-most first
  if (rr < HUB_R) part = 'hub';
  else if (s > 0 && s < TANG_END && Math.abs(q) < 0.16 - 0.05 * (s / TANG_END)) {
    part = 'tang';
    u = q / (0.16 - 0.05 * (s / TANG_END));
    for (const rs of [0.48, 0.88]) if (Math.hypot(s - rs, q) < 0.045) part = 'rivet';
  } else if (s > FER[0] && s < FER[1] && Math.abs(q) < 0.15) {
    part = 'ferrule';
    u = q / 0.15;
  } else if (s >= FER[1] && s < HANDLE[1] && Math.abs(q) < handleHW(s)) {
    part = 'handle';
    u = q / handleHW(s);
    if (Math.hypot(s - 1.65, q) < 0.04) part = 'hole';
  } else if (rr < 1) part = 'disc';
  if (!part) return;

  const SUN_IN: [number, number, number] = norm3([-0.62, -0.5, 0.2]);
  let col: RGB;
  let n: [number, number, number];
  let edgeInk = 0;
  const env = (r: [number, number, number]): RGB => {
    // up: the evening sky (warm low, dusky high, the sun up-left); down: the green slope; straight back: the vale in shade
    const up = -r[1];
    const sky = lerp3(hex('#e8b080'), hex('#6a6e9a'), sat(up * 1.6));
    const grd = lerp3(hex('#4a5a40'), hex('#18301c'), sat(-up * 2));
    let e = lerp3(grd, sky, smooth(-0.45, 0.45, up));
    // straight back at us: the vale behind the camera, in the hill's shade
    e = lerp3(e, hex('#3e4a5a'), smooth(0.7, 0.97, r[2]));
    const toSun = Math.max(0, r[0] * -0.7 + r[1] * -0.55 + r[2] * -0.2);
    e = lerp3(e, hex('#fff0c0'), toSun ** 6);
    return e;
  };
  const shadeMetal = (nn: [number, number, number], base: RGB, refl: number, heat: number): RGB => {
    const r: [number, number, number] = [2 * nn[2] * nn[0], 2 * nn[2] * nn[1], 2 * nn[2] * nn[2] - 1];
    const e = env(r);
    const diff = 0.3 + 0.45 * Math.max(0, -nn[1]) + 0.25 * nn[2];
    let c = lerp3([base[0] * diff, base[1] * diff, base[2] * diff], e, refl);
    // the sun's rim on edges turned to it
    const rim = smooth(0.15, 0.6, dot3(nn, SUN_IN)) * (1 - nn[2] * 0.6);
    c = lerp3(c, hex('#ffdc90'), sat(rim * 1.3));
    // the blade's own heat bouncing up on the faces turned to it (the tang and hub face the edge only a little)
    c = [c[0] + 30 * heat, c[1] + 20 * heat, c[2] + 6 * heat];
    return c;
  };

  if (part === 'disc') {
    const ang = Math.atan2(dy, dx);
    const bev = smooth(0.86, 1, rr);
    const tilt = bev * 1.3 + 0.22 * rr;
    n = norm3([(dx / rr) * tilt, (dy / rr) * tilt, 1]);
    // brushed in rings: streaks along the circles, and the brushing's bright band across it (towards the sun)
    const brush = vnoise(rr * 90, ang * 2.5) * 0.6 + vnoise(rr * 220, ang * 6) * 0.4;
    const aniso = Math.abs(Math.cos(ang - Math.atan2(-0.55, -0.7))) ** 4;
    col = shadeMetal(n, hex('#8a9098'), 0.7, 0.2);
    col = lerp3(col, [col[0] * (0.82 + brush * 0.36), col[1] * (0.82 + brush * 0.36), col[2] * (0.82 + brush * 0.36)], 1 - bev * 0.5);
    col = lerp3(col, [col[0] * 0.62, col[1] * 0.66, col[2] * 0.74], (1 - aniso) * (1 - bev) * 0.6);
    col = lerp3(col, hex('#fff0c8'), aniso * 0.9 * (1 - bev) * (0.3 + 0.7 * rr));
    // the plate's core shade, away from the sun (lower left), so it reads as a dished plate, not flat grey
    const away = sat((dy - dx) * 0.707 * 0.9 + 0.1);
    col = lerp3(col, [col[0] * 0.55, col[1] * 0.6, col[2] * 0.7], away ** 1.5 * 0.45 * (1 - bev));
    // the bevel's ground line (where the flat meets the bevel)
    col = lerp3(col, hex('#1a1e22'), smooth(0.012, 0, Math.abs(rr - 0.86)) * 0.6);
    // temper colours creeping in from the hot edge, then the edge itself burning white-gold
    const tb = (rr - 0.78) / 0.2;
    if (tb > 0) {
      const tc = tb < 0.35 ? lerp3(hex('#5a70a8'), hex('#a07858'), tb / 0.35) : lerp3(hex('#a07848'), hex('#ffd070'), (tb - 0.35) / 0.65);
      col = lerp3(col, tc, 0.3 * smooth(0, 0.5, tb));
    }
    const burn = smooth(0.87, 0.95, rr);
    col = lerp3(col, hex('#ffc050'), burn * 0.85);
    col = lerp3(col, hex('#fffcf0'), smooth(0.93, 0.99, rr));
    // the hub's shadow on the plate below-right (the sky's fill from up-left)
    col = lerp3(col, [col[0] * 0.55, col[1] * 0.6, col[2] * 0.65], smooth(HUB_R + 0.08, HUB_R, Math.hypot(dx + 0.03, dy - 0.04)) * (1 - burn));
  } else if (part === 'hub') {
    const hr = rr / HUB_R;
    const nz = Math.sqrt(Math.max(0, 1 - hr * hr));
    n = norm3([(dx / HUB_R) * 0.9, (dy / HUB_R) * 0.9, nz + 0.15]);
    col = shadeMetal(n, hex('#a0a6ae'), 0.8, 0.3);
    // the axle's screw slot
    const slot = Math.abs(dx * 0.6 + dy * 0.8) < 0.012 && hr < 0.45;
    if (slot) col = lerp3(col, hex('#101418'), 0.8);
    col = lerp3(col, hex('#fffaf0'), smooth(0.04, 0.0, Math.hypot(dx / HUB_R + 0.35, dy / HUB_R + 0.4) - 0.12) * 0.9);
    edgeInk = smooth(0.88, 1, hr);
  } else if (part === 'tang' || part === 'rivet') {
    n = norm3([NRM[0] * u * u * u * 0.9, NRM[1] * u * u * u * 0.9, 1]);
    col = shadeMetal(n, hex('#b0b8c4'), 0.42, 0.1);
    // a fine brushed grain along it
    const gr = vnoise(s * 30, q * 260);
    col = [col[0] * (0.9 + gr * 0.2), col[1] * (0.9 + gr * 0.2), col[2] * (0.9 + gr * 0.2)];
    edgeInk = smooth(0.82, 1, Math.abs(u));
    if (part === 'rivet') {
      const rv = Math.min(Math.hypot(s - 0.48, q), Math.hypot(s - 0.88, q)) / 0.045;
      const rn = norm3([0, 0, 1]);
      col = lerp3(shadeMetal(rn, hex('#b0b6bc'), 0.7, 0.2), hex('#fff4d8'), smooth(0.5, 0.1, rv) * 0.7);
      col = lerp3(col, hex('#20242a'), smooth(0.75, 1, rv) * 0.8);
    }
  } else if (part === 'ferrule') {
    const nz = Math.sqrt(Math.max(0, 1 - u * u));
    n = norm3([NRM[0] * u, NRM[1] * u, nz]);
    col = shadeMetal(n, hex('#b8bcc2'), 0.85, 0.1);
    // its rolled ridges
    const fr = (s - FER[0]) / (FER[1] - FER[0]);
    col = lerp3(col, hex('#202428'), (smooth(0.1, 0.0, Math.abs(fr - 0.33)) + smooth(0.1, 0.0, Math.abs(fr - 0.66))) * 0.6);
    edgeInk = smooth(0.85, 1, Math.abs(u));
  } else {
    // the handle: red lacquer over turned wood, glossy
    const nz = Math.sqrt(Math.max(0, 1 - u * u));
    n = norm3([NRM[0] * u, NRM[1] * u, nz]);
    const t = (s - HANDLE[0]) / (HANDLE[1] - HANDLE[0]);
    let base = lerp3(hex('#c02a1e'), hex('#8a1810'), vnoise(s * 18, q * 40) * 0.5);
    base = lerp3(base, hex('#6a120c'), smooth(0.2, 0.0, t) * 0.4);
    const diff = 0.28 + 0.6 * Math.max(0, dot3(n, norm3([0.1, -0.9, 0.4])));
    col = [base[0] * diff, base[1] * diff, base[2] * diff];
    // the sky's long highlight along its top and the warm blade light on its underside
    const hv = norm3([0.15, -0.55, 1]);
    const sp = Math.max(0, dot3(n, hv)) ** 28;
    col = lerp3(col, hex('#fff0e0'), sp * 0.85);
    col = lerp3(col, hex('#ff9a50'), smooth(0.2, 0.9, u) * 0.35 * (1 - t * 0.6));
    const rim = smooth(0.1, 0.55, dot3(n, SUN_IN)) * (1 - nz * 0.5);
    col = lerp3(col, hex('#ffc888'), sat(rim * 1.2));
    edgeInk = smooth(0.84, 1, Math.abs(u)) * (1 - rim);
    if (part === 'hole') {
      const hd = Math.hypot(s - 1.65, q) / 0.04;
      col = lerp3(hex('#1a0806'), hex('#ffb070'), smooth(0.6, 1, hd) * 0.5);
      edgeInk = 0;
    }
  }
  col = lerp3(col, hex('#120a08'), edgeInk * 0.85);
  o[0] = tone(col[0]);
  o[1] = tone(col[1]);
  o[2] = tone(col[2]);
  o[3] = 1;
}

/** The cutter: a ring of light round its burning edge (behind it), the blade and its handle painted, its spin's arcs
 *  trailing round its back, a glint where the sun rims the edge. */
function cutter(ctx: Ctx): void {
  const R = C.r;
  ctx.save();
  // the ring of light round the edge (plain alpha: this layer is a sprite)
  const g = ctx.createRadialGradient(C.x, C.y, R * 0.92, C.x, C.y, R + 20);
  g.addColorStop(0, rgba('#ffe8a0', 0));
  g.addColorStop(0.28, rgba('#fff4c8', 0.95));
  g.addColorStop(0.42, rgba('#ffc860', 0.55));
  g.addColorStop(1, rgba('#ff9a30', 0));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(C.x, C.y, R + 20, 0, TAU);
  ctx.fill();
  // its spin: arcs trailing round the back of the edge
  ctx.lineCap = 'round';
  for (let i = 0; i < 3; i++) {
    const rr = R + 7 + i * 5;
    ctx.strokeStyle = rgba('#fff0c0', 0.6 - i * 0.15);
    ctx.lineWidth = 1.6 - i * 0.3;
    ctx.beginPath();
    ctx.arc(C.x, C.y, rr, 0.25 + i * 0.1, 1.25 - i * 0.12);
    ctx.stroke();
  }
  ctx.restore();
  // supersampled more finely when the card is drawn small (its edges stay clean)
  pixels(ctx, { x: C.x - R - 2, y: C.y - R * 1.2, w: R * 2.95, h: R * 2.25 }, cutterPx, pxPerUnit(ctx) < 1.5 ? 3 : 2);
  // the glint where the sun catches the edge (up and left), a four-point star
  const ga = Math.atan2(-0.55, -0.7);
  const gx = C.x + Math.cos(ga) * R;
  const gy = C.y + Math.sin(ga) * R;
  ctx.save();
  ctx.fillStyle = rgba('#fffef4', 0.95);
  for (const [a, l, w] of [
    [0.3, 30, 1.6],
    [0.3 + Math.PI / 2, 18, 1.3],
  ] as const) {
    ctx.save();
    ctx.translate(gx, gy);
    ctx.rotate(a);
    ctx.beginPath();
    ctx.moveTo(-l, 0);
    ctx.lineTo(0, -w);
    ctx.lineTo(l, 0);
    ctx.lineTo(0, w);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.beginPath();
  ctx.arc(gx, gy, 3, 0, TAU);
  ctx.fill();
  ctx.restore();
}

// ——— the picture ———

const CUT_BOX = { x: C.x - C.r - 24, y: C.y - C.r * 1.25 - 6, w: C.r * 3.0 + 26, h: C.r * 2.25 + 32 };

/** Where the blade will come down (the lane under it). */
const LAND = laneAt(1);

function world(ctx: Ctx): void {
  pixels(ctx, { x: 0, y: 0, w: W, h: H }, worldPx);
  sun(ctx);
  L.surround(ctx, 0.58);
  blades(ctx);
  tussocks(ctx);
  lane(ctx);
  CUTS.slice(1).forEach(([s0], i) => divot(ctx, s0, i + 1));
  L.bloom(ctx, 0.4, 80);
  // the ring's warm light on the turf under it, and the wheel's shadow there (it's in the air)
  glowAt(ctx, LAND[0], LAND[1] - 6, 120, '#ffb040', 0.4, 0.4);
  L.contact(ctx, LAND[0] + 4, LAND[1] + 1, C.r * 0.8, 10, 1);
  L.contact(ctx, LAND[0] + 4, LAND[1] + 1, C.r * 0.48, 5, 1);
  ctx.fillStyle = rgba('#040a06', 0.7);
  ctx.beginPath();
  ctx.ellipse(LAND[0] + 4, LAND[1] + 1, C.r * 0.32, 2.8, 0, 0, TAU);
  ctx.fill();
  hops(ctx);
  thrown(ctx);
  cheese(ctx);
  nearGrass(ctx);
}

export const ROLLINGCUTTER_CARD: CardSceneSpec = {
  id: 'rollingcutter',
  frame: 'window',
  motion: 'idle',
  focus: { x: C.x + 20, y: C.y + 12, r: 120 },
  budget: RARE_BUDGET,
  layers: [
    { id: 'world', draw: (ctx) => world(ctx) },
    { id: 'cutter', motion: 'sprite', box: CUT_BOX, draw: (ctx) => cutter(ctx) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.12, cool: 0.32, sat: 0.1 }),
  shade: L.shade({ w: W, h: H }, 0.45, 0.4),
};

/** The sun's rays as the still fans them: each its angle, its length, its half-width (radians). */
const RAYS = Array.from({ length: 9 }, (_, i) => ({ a: -Math.PI + 0.25 + i * 0.36 + (hash(i, 2) - 0.5) * 0.15, len: 90 + hash(i, 3) * 110, w: 0.05 + hash(i, 4) * 0.05 }));

/** The cutter's outline in its own frame (about C): the ring of light round the blade and the handle out along DIR. */
function cutterShape(p: Path2D): void {
  p.moveTo(C.x + C.r + 21, C.y);
  p.arc(C.x, C.y, C.r + 21, 0, TAU);
  const a = C.r * 0.9;
  const b = C.r * 1.9;
  const hw = 17;
  p.moveTo(C.x + DIR[0] * a + NRM[0] * hw, C.y + DIR[1] * a + NRM[1] * hw);
  p.lineTo(C.x + DIR[0] * b + NRM[0] * hw, C.y + DIR[1] * b + NRM[1] * hw);
  p.lineTo(C.x + DIR[0] * b - NRM[0] * hw, C.y + DIR[1] * b - NRM[1] * hw);
  p.lineTo(C.x + DIR[0] * a - NRM[0] * hw, C.y + DIR[1] * a - NRM[1] * hw);
  p.closePath();
}

/** Place the cutter sprite's transform on ctx (its pivot is the hub, C). */
function onCutter(ctx: CanvasRenderingContext2D, cut: { x: number; y: number; rotation: number; scaleX: number; scaleY: number }): void {
  ctx.translate(C.x + cut.x, C.y + cut.y);
  ctx.rotate(cut.rotation);
  ctx.scale(cut.scaleX, cut.scaleY);
  ctx.translate(-C.x, -C.y);
}

/** The ambient (all loop, under the beat): the blade spinning, streaks of its burning edge's light running round it
 *  (clockwise: it rolls down the hill to the right), kept off the handle; the sun's rays swelling and fading in turn
 *  behind the wheel; the fresh cut's heat breathing out of the seam in sparks that flicker and die. */
function cutterAmbient(k: CardLive): RareAmbient {
  const cut = k.sprite('cutter');
  /** The handle's band, for the streaks to stop short of (its own frame). */
  const handle = new Path2D();
  {
    const hw = 13;
    const a = C.r * 0.9;
    const b = C.r * 1.4;
    handle.rect(0, 0, W, H);
    handle.moveTo(C.x + DIR[0] * a + NRM[0] * hw, C.y + DIR[1] * a + NRM[1] * hw);
    handle.lineTo(C.x + DIR[0] * b + NRM[0] * hw, C.y + DIR[1] * b + NRM[1] * hw);
    handle.lineTo(C.x + DIR[0] * b - NRM[0] * hw, C.y + DIR[1] * b - NRM[1] * hw);
    handle.lineTo(C.x + DIR[0] * a - NRM[0] * hw, C.y + DIR[1] * a - NRM[1] * hw);
    handle.closePath();
  }
  const NS = k.calm ? 10 : 32;
  const sparks = Array.from({ length: NS }, (_, i) => {
    const seg = CUTS[i % 2];
    return { s: seg[0] + (0.08 + 0.84 * hash(i, 61)) * (seg[1] - seg[0]), c: 2 + Math.floor(hash(i, 62) * 3), ph: hash(i, 63), o: (hash(i, 64) - 0.5) * 1.2 };
  });
  return {
    draw(ctx, p) {
      // the rays and the seam's sparks, behind the wheel
      ctx.save();
      const clip = new Path2D();
      clip.rect(-W, -H, 3 * W, 3 * H);
      const m = new DOMMatrix().translate(C.x + cut.x, C.y + cut.y).rotate((cut.rotation * 180) / Math.PI).scale(cut.scaleX, cut.scaleY).translate(-C.x, -C.y);
      const cs = new Path2D();
      cutterShape(cs);
      clip.addPath(cs, m);
      ctx.clip(clip, 'evenodd');
      ctx.globalCompositeOperation = 'lighter';
      RAYS.forEach((r, i) => {
        const a = 0.13 * (0.5 + 0.5 * Math.sin(TAU * (2 * p + i * 0.29))) ** 2;
        if (a < 0.005) return;
        const g = ctx.createRadialGradient(SUN.x, SUN.y, 10, SUN.x, SUN.y, r.len * 1.1);
        g.addColorStop(0, rgba('#ffe8b8', a));
        g.addColorStop(1, rgba('#ffe8b8', 0));
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(SUN.x, SUN.y);
        ctx.arc(SUN.x, SUN.y, r.len * 1.1, r.a - r.w * 0.8, r.a + r.w * 0.8);
        ctx.closePath();
        ctx.fill();
      });
      ctx.globalCompositeOperation = 'source-over';
      // the seam's sparks: each flares, lifts a little and dies, two or three times a loop (behind the wheel, too, when
      // it comes down by the seam)
      for (const sp of sparks) {
        const v = (sp.c * p + sp.ph) % 1;
        if (v > 0.45) continue;
        const f = v / 0.45;
        const a = Math.sin(Math.PI * f);
        const [x, y] = laneAt(sp.s);
        const [nx, ny] = laneSide(sp.s);
        const o = sp.o * laneW(sp.s);
        glowFast(ctx, x + nx * o, y + ny * o - f * (4 + 6 * sp.s), 3.5 + 2 * sp.s, '#ffb850', a);
        glowFast(ctx, x + nx * o, y + ny * o - f * (4 + 6 * sp.s), 1.8 + sp.s, '#fffbe8', 0.95 * a);
      }
      ctx.restore();
      // the streaks round the blade's edge, in the cutter's own frame, kept off the handle
      ctx.save();
      onCutter(ctx, cut);
      ctx.clip(handle, 'evenodd');
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      const spin = 4 * p;
      for (let j = 0; j < 3; j++) {
        const head = TAU * (spin + j / 3) + j * 0.4;
        const rr = C.r + 8 + j * 4;
        for (let q = 0; q < 6; q++) {
          ctx.strokeStyle = rgba('#fff0c0', (0.9 - j * 0.18) * (1 - q / 6));
          ctx.lineWidth = 2.4 - j * 0.45;
          ctx.beginPath();
          ctx.arc(C.x, C.y, rr, head - (q + 1) * 0.16, head - q * 0.16);
          ctx.stroke();
        }
      }
      ctx.restore();
    },
  };
}

/** The beat (0…1): the wheel drops to the lane and lands (HIT): a flash, a ring and a spray of turf, the new cut glowing,
 *  a squash; then it bounds back up to the top of its hop (the still), its handle swinging with it. */
const HIT = 0.3;
const DROP = LAND[1] - (C.y + C.r) - 2;
registerCardScene(
  ROLLINGCUTTER_CARD,
  rareLive({
    loop: 5,
    at: 1.2,
    dur: 1.6,
    sprites: { cutter: 1 },
    ambient: cutterAmbient,
    setup(k) {
      const cut = k.sprite('cutter');
      cut.pivot = [C.x, C.y];
      return {
        beat(u) {
          const fall = u < HIT ? (u / HIT) ** 2 : (1 - (u - HIT) / (1 - HIT)) ** 2;
          cut.y = DROP * fall;
          cut.x = -4 * fall;
          const sq = u >= HIT ? bump((u - HIT) / 0.2, 0.3) : 0;
          cut.scaleX = 1 + 0.05 * sq;
          cut.scaleY = 1 - 0.07 * sq;
          // the squash pivots on the hub, so drop it by what it takes off the bottom: the blade stays on the lane
          cut.y += C.r * (1 - cut.scaleY);
          cut.rotation = 0.12 * bump(u, HIT);
        },
        draw(ctx, u) {
          const f = flash(u - HIT, 0.3);
          if (f > 0) {
            glowFast(ctx, LAND[0], LAND[1], 90, '#ffc860', 0.8 * f);
            glowFast(ctx, LAND[0], LAND[1], 22, '#fffbe8', 0.9 * f);
          }
          const q = (u - HIT) / 0.55;
          if (q > 0 && q < 1) {
            ctx.save();
            // a ring thrown out over the turf
            ctx.strokeStyle = rgba('#fff0c0', 0.7 * (1 - q));
            ctx.lineWidth = 2.2 * (1 - q) + 0.5;
            ctx.beginPath();
            ctx.ellipse(LAND[0], LAND[1], 20 + 90 * q, 5 + 18 * q, 0.3, 0, TAU);
            ctx.stroke();
            // the new cut glowing ahead of the landing, cooling
            ctx.globalCompositeOperation = 'lighter';
            ctx.strokeStyle = rgba('#ffd27a', 0.9 * (1 - q));
            ctx.lineWidth = 3;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(LAND[0] - 6, LAND[1] - 4);
            ctx.lineTo(LAND[0] + 34, LAND[1] + 14);
            ctx.stroke();
            ctx.globalCompositeOperation = 'source-over';
            // turf thrown up
            ctx.globalAlpha = 1 - q * q;
            for (let i = 0; i < 7; i++) {
              const a = -2.6 + i * 0.36 + (hash(i, 5) - 0.5) * 0.3;
              const v = 50 + hash(i, 6) * 60;
              const x = LAND[0] + Math.cos(a) * v * q;
              const y = LAND[1] + Math.sin(a) * v * q + 120 * q * q;
              const r = 1.8 + hash(i, 7) * 2;
              ctx.fillStyle = i % 3 ? '#3a2614' : '#4a7a30';
              ctx.beginPath();
              ctx.ellipse(x, y, r * 1.2, r, a, 0, TAU);
              ctx.fill();
            }
            ctx.restore();
          }
        },
      };
    },
  }),
);
