// Rage Peel's card (Rare: a still and one idle beat; pick RP5 from the feet budget re-gate, the wasp nest; painted in
// Rare batch 31, 2026-12-17). The card makes the peel hit harder and the feet come faster, so: at dusk a paper wasp nest
// hangs from a branch, and a peel's blade has just knocked it; it swings, split open down its front, and a furious stream
// of wasps pours out of the split and comes at us (the faster feet). No foot: only the peel's blade tip, from the side.
//
// Lit with the kit's lighting pass (keyLight): the one light is inside the nest, which glows like an amber paper
// lantern through its layered paper, angry red at the split; the dusk sun is down behind the trees at the right, only a
// pink rim on the right edges. The nest is painted pixel by pixel (an egg of scalloped paper bands round its axis, each
// band its own wood's colour, its lip lit and the band under it shadowed, the light coming through thinner where it
// faces us), every wasp a crisp little body (striped abdomen, dark thorax, a blur of wings) on a tapered streak.
//
// Far to near: the dusk sky and the far treeline, the branch and its leaves, the stream of wasps (still); the nest with
// the wasps crawling out of its split (a sprite, swinging on its stalk); the peel's blade tip (a sprite). Live: the
// peel draws back and knocks the nest again, a flash at the blade, the nest swings, the split flares and a fresh burst
// of wasps pours out (top). All loop the nest swings, wasps circle it and keep pouring out of the split, and the
// split throbs (the ambient: loops never pause).

import { type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { glowAt, glowFast } from '../../art/scene/kit';
import { softly } from '../../art/scene/paint';
import { RARE_BUDGET, type RareAmbient, flash, rareLive } from '../../art/scene/rare';
import { type Ctx, makeCanvas, rgba } from '../../art/util';
import { type CardLive, registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
const TAU = Math.PI * 2;
const INK = '#0e0a12';

/** The nest's stalk top on the branch (its pivot), its swing in the still (the bottom kicked out to the right), its
 *  length (stalk to the entrance) and its widest half-width. */
const ST: [number, number] = [262, 30];
const TILT = -0.13;
const NL = 214;
const NR = 80;
const CT = Math.cos(TILT);
const SN = Math.sin(TILT);
/** A point of the nest's own frame (u across, v down from the stalk top) on the card. */
const toCard = (u: number, v: number): [number, number] => [ST[0] + u * CT - v * SN, ST[1] + u * SN + v * CT];

/** The glow inside it (card units): the one light. */
const GC = toCard(4, 128);
const L = keyLight({ x: GC[0], y: GC[1], col: '#ff9a2a', reach: 210, dark: '#0a0818', fill: '#2a2046', hot: '#fff2c8', rimCol: '#ffc070' });

/** The split down its front (nest units): a zigzag tear, widest in the middle. */
const SPLIT: [number, number][] = [
  [10, 104],
  [24, 120],
  [20, 134],
  [38, 150],
  [34, 162],
  [52, 178],
  [58, 194],
];
/** Where the wasps leave it (card units). */
const EXIT = toCard(36, 156);
/** The sun's direction for the rim (down behind the trees at the right). */
const SUN: [number, number] = [0.85, 0.25];

/** The peel's blade: its tip where it knocked the nest's left flank (card units), how thick its face shows, its slope. */
const TIP: [number, number] = [197, 150];
const BLADE = { h: 44, slope: 0.05 };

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
type RGB = [number, number, number];
const hex = (h: string): RGB => {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const lerp3 = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
/** A soft shoulder for bright values (so a hot light rolls off to white rather than clipping). */
const tone = (v: number): number => (v < 170 ? v : 255 - 85 * Math.exp(-(v - 170) / 85));

/** Paint a box pixel by pixel in the context's own resolution: `px(x, y, out)` (card units) fills out[0..3] (rgb
 *  0…255, alpha 0…1); the result is laid over what's painted. `ss` samples a pixel ss × ss times (for fine edges). */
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

/** The light reaching (x, y) from the nest (0…1). */
const glowAtPt = (x: number, y: number, reach = 150): number => 1 / (1 + (Math.hypot(x - GC[0], y - GC[1]) / reach) ** 2);

// ——— the sky and the trees ———

/** The dusk: deep navy overhead to a plum and a rose glow low at the right where the sun has gone down behind the far
 *  treeline; a few first stars; the treeline a dark band of rounded crowns, rimmed pink on their tops at the right. */
function sky(ctx: Ctx): void {
  pixels(ctx, { x: 0, y: 0, w: W, h: H }, (x, y, o) => {
    const t = y / H;
    let c = lerp3(hex('#10122e'), hex('#2e1f4c'), smooth(0, 0.6, t));
    c = lerp3(c, hex('#6a2c4e'), smooth(0.45, 1, t) * 0.8);
    // the afterglow low at the right
    const g = Math.exp(-((x - 600) ** 2) / (2 * 220 * 220) - ((y - 330) ** 2) / (2 * 120 * 120));
    c = lerp3(c, hex('#ff8a5a'), g * 0.85);
    // a little cloud banding
    const band = smooth(0.55, 0.75, fbm(x * 0.006, y * 0.03, 3)) * smooth(0.3, 0.8, t);
    c = lerp3(c, hex('#8a3a5a'), band * 0.35 * (0.4 + g));
    if (y < 130 && hash(Math.floor(x), Math.floor(y)) > 0.9986) c = lerp3(c, hex('#e8e8ff'), 0.6);
    o[0] = c[0];
    o[1] = c[1];
    o[2] = c[2];
    o[3] = 1;
  });
  // the far treeline: rounded crowns in two depths, the far one hazier
  for (const [y0, col, amp, seed] of [
    [244, '#2a1838', 18, 3],
    [262, '#120c1e', 22, 7],
  ] as const) {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(0, H);
    for (let x = 0; x <= W; x += 4) {
      const y = y0 - amp * Math.abs(Math.sin(x * 0.03 + seed)) * (0.6 + 0.4 * vnoise(x * 0.05, seed)) - 10 * vnoise(x * 0.012, seed + 4);
      ctx.lineTo(x, y);
    }
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fill();
  }
  // a band of evening mist between the ridges, warm at the right
  softly(ctx, { x: 0, y: 200, w: W, h: 100 }, (c) => {
    const mg = c.createLinearGradient(0, 0, W, 0);
    mg.addColorStop(0, rgba('#5a3a6a', 0.25));
    mg.addColorStop(1, rgba('#ff8a6a', 0.5));
    c.fillStyle = mg;
    c.beginPath();
    c.ellipse(W * 0.5, 250, W * 0.7, 9, 0, 0, TAU);
    c.fill();
  });
  // the sun's pink rim along the nearer crowns at the right
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const [y0, amp, seed, x0, a] of [
    [244, 18, 3, 120, 0.4],
    [262, 22, 7, 60, 0.75],
  ] as const) {
    ctx.beginPath();
    for (let x = x0; x <= W; x += 4) {
      const y = y0 - amp * Math.abs(Math.sin(x * 0.03 + seed)) * (0.6 + 0.4 * vnoise(x * 0.05, seed)) - 10 * vnoise(x * 0.012, seed + 4);
      if (x === x0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    const g = ctx.createLinearGradient(x0, 0, W, 0);
    g.addColorStop(0, rgba('#ff7a5a', 0));
    g.addColorStop(1, rgba('#ff8a5a', a));
    ctx.strokeStyle = g;
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }
  ctx.restore();
}

// ——— the branch and leaves ———

/** The branch's lower edge at x (it runs across the top, sagging a little, thinner to the right). */
const branchY = (x: number): number => 38 - x * 0.03 + 4 * Math.sin(x * 0.012);
const branchW = (x: number): number => 15 - x * 0.012;

/** The branch: rough bark, dark, its top caught by the sun's rim, its underside warmed by the nest below it. */
function branch(ctx: Ctx): void {
  pixels(ctx, { x: 0, y: 0, w: W, h: 60 }, (x, y, o) => {
    const yb = branchY(x);
    const bw = branchW(x);
    const yt = yb - bw;
    if (y < yt - 1 || y > yb + 1) return;
    const s = (y - yt) / bw; // 0 the top … 1 the underside
    const nyc = s * 2 - 1;
    const bark = fbm(x * 0.09, y * 0.5, 3);
    const fur = Math.abs(Math.sin(x * 0.4 + bark * 6)) ** 6;
    let c = lerp3(hex('#3a2a28'), hex('#1e1416'), smooth(0.35, 0.75, bark));
    c = lerp3(c, hex('#120a0e'), fur * 0.5);
    const shade = 0.35 + 0.45 * Math.sqrt(Math.max(0, 1 - nyc * nyc));
    let R = c[0] * shade;
    let G = c[1] * shade;
    let B = c[2] * shade * 1.2;
    // the nest's glow on its underside, near the stalk
    const lit = glowAtPt(x, yb + 40, 120) * smooth(0.4, 1, s);
    R += 200 * lit;
    G += 90 * lit;
    B += 20 * lit;
    // the sun's rim along the top, stronger to the right
    const rim = (1 - smooth(0.04, 0.2, s)) * (0.25 + 0.75 * smooth(150, 560, x));
    R += 230 * rim;
    G += 110 * rim;
    B += 90 * rim;
    const ink = smooth(-0.02, 0.03, -s) + smooth(0.95, 1.04, s);
    o[0] = tone(R * (1 - ink) + 10 * ink);
    o[1] = tone(G * (1 - ink) + 8 * ink);
    o[2] = tone(B * (1 - ink) + 14 * ink);
    o[3] = 1 - smooth(1.02, 1.08, s);
  });
}

interface Leaf {
  x: number;
  y: number;
  len: number;
  ang: number;
  wid: number;
}
/** Leaves hanging off the branch: a few near the nest, their undersides lit by it; the rest dark against the sky. */
const LEAVES: Leaf[] = [
  { x: 120, y: 38, len: 40, ang: 1.9, wid: 0.36 },
  { x: 150, y: 36, len: 46, ang: 2.4, wid: 0.34 },
  { x: 196, y: 34, len: 38, ang: 1.5, wid: 0.38 },
  { x: 330, y: 28, len: 44, ang: 1.1, wid: 0.34 },
  { x: 362, y: 27, len: 40, ang: 0.6, wid: 0.36 },
  { x: 414, y: 25, len: 46, ang: 1.4, wid: 0.32 },
  { x: 470, y: 22, len: 42, ang: 0.9, wid: 0.36 },
  { x: 520, y: 21, len: 38, ang: 1.7, wid: 0.34 },
  { x: 40, y: 40, len: 44, ang: 1.2, wid: 0.34 },
  { x: 70, y: 40, len: 36, ang: 2.2, wid: 0.36 },
];

function leaf(ctx: Ctx, lf: Leaf): void {
  const { x, y, len, ang, wid } = lf;
  const tx = x + Math.cos(ang) * len;
  const ty = y + Math.sin(ang) * len;
  const nx = -Math.sin(ang);
  const ny = Math.cos(ang);
  const w = len * wid;
  const p = new Path2D();
  p.moveTo(x, y);
  p.bezierCurveTo(x + Math.cos(ang) * len * 0.3 + nx * w, y + Math.sin(ang) * len * 0.3 + ny * w, x + Math.cos(ang) * len * 0.8 + nx * w * 0.5, y + Math.sin(ang) * len * 0.8 + ny * w * 0.5, tx, ty);
  p.bezierCurveTo(x + Math.cos(ang) * len * 0.8 - nx * w * 0.5, y + Math.sin(ang) * len * 0.8 - ny * w * 0.5, x + Math.cos(ang) * len * 0.3 - nx * w, y + Math.sin(ang) * len * 0.3 - ny * w, x, y);
  const mx = (x + tx) / 2;
  const my = (y + ty) / 2;
  const lit = glowAtPt(mx, my, 110);
  const [lx, ly] = L.towards(mx, my);
  const g = ctx.createLinearGradient(mx + lx * w, my + ly * w, mx - lx * w, my - ly * w);
  g.addColorStop(0, lit > 0.25 ? '#e8823a' : '#3a2e3a');
  g.addColorStop(0.45, lit > 0.25 ? '#6a3a26' : '#221a28');
  g.addColorStop(1, '#120c16');
  ctx.fillStyle = g;
  ctx.fill(p);
  // its midrib and a few veins
  ctx.strokeStyle = rgba(lit > 0.25 ? '#ffb070' : '#4a3a4a', 0.5);
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(tx, ty);
  for (let i = 1; i < 5; i++) {
    const t = i / 5;
    const bx = x + (tx - x) * t;
    const by = y + (ty - y) * t;
    for (const s of [-1, 1]) {
      ctx.moveTo(bx, by);
      ctx.lineTo(bx + Math.cos(ang) * len * 0.1 + s * nx * w * 0.55 * (1 - t * 0.6), by + Math.sin(ang) * len * 0.1 + s * ny * w * 0.55 * (1 - t * 0.6));
    }
  }
  ctx.stroke();
  // the rim on the edge facing the nest
  if (lit > 0.18) {
    ctx.save();
    ctx.clip(p);
    ctx.strokeStyle = rgba('#ffd08a', Math.min(0.9, lit * 1.8));
    ctx.lineWidth = 3;
    ctx.translate(-lx * 1.6, -ly * 1.6);
    ctx.stroke(p);
    ctx.restore();
  }
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.2;
  ctx.stroke(p);
}

// ——— the nest ———

/** The nest's half-width at v (its own frame): a narrow neck at the stalk, an egg fattest a little below the middle,
 *  rounding in to the entrance at the bottom. */
const prof = (v: number): number => {
  const t = (v - 14) / (NL - 14);
  if (t <= 0 || t >= 1.02) return 0;
  return 6 + (NR - 6) * Math.sin(Math.PI * Math.min(1, t) ** 1.2) ** 0.55;
};

/** The paper's colours (each band is made of patches of different wood). */
const PAPER: RGB[] = ['#c9b796', '#a99479', '#8c7660', '#dac9a6', '#b2916a', '#9a8a7a', '#c4a27a'].map(hex);

/** The split's half-width at a along it (0…1). */
const SPLIT_W = (a: number): number => 1.5 + 6.5 * Math.sin(Math.PI * a) ** 0.8;

/** Distance from (u, v) to the split's centre line, and how far along it (0…1). */
function splitAt(u: number, v: number): [number, number] {
  let best = 1e9;
  let along = 0;
  for (let i = 0; i < SPLIT.length - 1; i++) {
    const [ax, ay] = SPLIT[i];
    const [bx, by] = SPLIT[i + 1];
    const dx = bx - ax;
    const dy = by - ay;
    const l2 = dx * dx + dy * dy;
    const t = sat(((u - ax) * dx + (v - ay) * dy) / l2);
    const d = Math.hypot(u - ax - dx * t, v - ay - dy * t);
    if (d < best) {
      best = d;
      along = (i + t) / (SPLIT.length - 1);
    }
  }
  return [best, along];
}

/** The nest pixel by pixel: scalloped bands of paper wound round an egg, each band's lower lip curling over the next
 *  (lit, with a shadow under it), the colours in patches; lit from within, the light through the paper strongest where
 *  it faces us and thinnest (a lantern), double where the bands overlap; red-hot along the split; the sun's pink rim on
 *  its right edge, a cool one on its left, an ink line. */
function nestPx(x: number, y: number, o: Float32Array): void {
  const dx = x - ST[0];
  const dy = y - ST[1];
  const u = dx * CT + dy * SN;
  const v = -dx * SN + dy * CT;
  const r = prof(v);
  if (r <= 0.5) return;
  const w = u / r;
  if (Math.abs(w) > 1.03) return;
  const wc = Math.max(-1, Math.min(1, w));
  const nz = Math.sqrt(Math.max(0, 1 - wc * wc));
  // the bands: round the egg (their scallops spaced round it, not across the picture), bowed down in the middle (seen
  // a little from above), their lower edges scalloped
  const arcU = Math.asin(wc) * r;
  const q = (v + 13 * nz) / 11;
  let k = Math.floor(q);
  let f = q - k - 0.34 * Math.abs(Math.sin(arcU * 0.078 + hash(k, 1) * 6));
  if (f < 0) {
    k -= 1;
    f += 1;
  }
  // the band's paper: thin wavy stripes of different woods along it, fibres
  const stripe = Math.floor(f * 2.6 + 1.6 * fbm(arcU * 0.03 + k * 7, k * 0.3, 2) + k * 1.7);
  let col = PAPER[Math.floor(hash(stripe, 9) * PAPER.length)];
  const fibre = vnoise(arcU * 0.35 + k * 13, f * 3 + k) * 0.6 + vnoise(arcU * 1.1, v * 0.4) * 0.4;
  col = lerp3(col, hex('#5a4a3e'), smooth(0.55, 0.85, fibre) * 0.3);
  col = lerp3(col, hex('#efe2c4'), smooth(0.25, 0.05, fibre) * 0.25);
  // the overlap: the band above's lip casting a shadow over the top of this one, this band's own lip curling at its foot
  const under = 1 - smooth(0.0, 0.28, f);
  const lip = smooth(0.8, 0.97, f);
  // the light through the paper: brightest at the core, facing us; less through the overlaps
  const core = Math.exp(-(((v - 128) / 92) ** 2)) * 0.75 + 0.35;
  const [sd, sAlong] = splitAt(u, v);
  const red = Math.exp(-sd / 24) * (0.5 + 0.5 * Math.sin(Math.PI * sAlong));
  let T = core * (0.25 + 0.75 * nz ** 0.8) * (1 - under * 0.6) * (0.75 + 0.25 * fibre) * (1 + lip * 0.35);
  T = T * (1 + red * 1.1);
  // the paper's own colour, dim in the dusk's fill, lit from inside
  const amber = lerp3(hex('#ffb040'), hex('#ff2a10'), sat(red * 1.6));
  const pc = col.map((c) => c / 220) as RGB;
  let R = col[0] * 0.14 + amber[0] * T * pc[0] * 1.15;
  let G = col[1] * 0.12 + amber[1] * T * pc[1] * 1.05;
  let B = col[2] * 0.18 + amber[2] * T * pc[2] * 0.9;
  // the shadow under the lip above, a crisp dark line at its edge
  const edgeLine = 1 - smooth(0.0, 0.1, f);
  R *= 1 - under * 0.35 - edgeLine * 0.55;
  G *= 1 - under * 0.4 - edgeLine * 0.6;
  B *= 1 - under * 0.3 - edgeLine * 0.5;
  // the lip catching the light from the split and the core
  R += 60 * lip * T;
  G += 34 * lip * T;
  B += 10 * lip * T;
  // the form: darker towards its silhouette (more paper to pass through), a hot sheen at the centre
  const roll = 0.55 + 0.45 * nz;
  R *= roll;
  G *= roll ** 1.3;
  B *= roll ** 1.5;
  // the split itself: a white-hot crack inside the red
  const sw = SPLIT_W(sAlong);
  const crack = 1 - smooth(sw * 0.55, sw, sd);
  const crackCore = 1 - smooth(0, sw * 0.4, sd);
  R = R * (1 - crack) + 255 * crack;
  G = G * (1 - crack) + (90 + 150 * crackCore) * crack;
  B = B * (1 - crack) + (30 + 160 * crackCore) * crack;
  // the torn edge of the split: a dark ragged lip just outside the glow
  const torn = smooth(sw * 0.9, sw * 1.2, sd) * (1 - smooth(sw * 1.3, sw * 1.9, sd)) * smooth(0.04, 0.2, sAlong) * (1 - smooth(0.9, 1, sAlong));
  R *= 1 - torn * 0.45;
  G *= 1 - torn * 0.55;
  B *= 1 - torn * 0.5;
  // rims: the sun's pink on the right (the side facing it), the sky's cool violet on the left
  const edge = smooth(0.7, 0.96, Math.abs(wc));
  const facing = Math.sign(wc) * (CT * SUN[0] + SN * SUN[1]);
  const pink = edge * smooth(0.0, 0.6, facing) * 1.3 + smooth(0.88, 0.97, Math.abs(wc)) * smooth(0.2, 0.7, facing) * 0.7;
  const cool = edge * smooth(0.1, -0.7, facing) * 0.6;
  R += 255 * pink + 40 * cool;
  G += 120 * pink + 40 * cool;
  B += 110 * pink + 110 * cool;
  // the ink line
  const ink = smooth(0.95, 1.0, Math.abs(w)) * (1 - pink * 0.3);
  o[0] = tone(R * (1 - ink) + 14 * ink);
  o[1] = tone(G * (1 - ink) + 8 * ink);
  o[2] = tone(B * (1 - ink) + 12 * ink);
  o[3] = 1 - smooth(1.0, 1.03, Math.abs(w));
}

/** The nest's box on the card at its still swing (and a margin for the wasps at its split). */
const NEST_BOX = (() => {
  const xs: number[] = [];
  const ys: number[] = [];
  for (let v = 0; v <= NL + 2; v += 4) {
    for (const s of [-1, 1]) {
      const [x, y] = toCard(s * (prof(v) + 4), v);
      xs.push(x);
      ys.push(y);
    }
  }
  const x0 = Math.floor(Math.min(...xs)) - 4;
  const y0 = Math.max(0, Math.floor(Math.min(...ys)) - 8);
  return { x: x0, y: y0, w: Math.ceil(Math.max(...xs)) + 26 - x0, h: Math.ceil(Math.max(...ys)) + 8 - y0 };
})();

/** The stalk: a short dark petiole of paper from the branch down into the nest's neck. */
function stalk(ctx: Ctx): void {
  const [x1, y1] = toCard(0, 20);
  ctx.save();
  ctx.fillStyle = rgba('#000000', 0.45);
  ctx.beginPath();
  ctx.ellipse(ST[0], branchY(ST[0]) - 1, 9, 3, 0, 0, TAU);
  ctx.fill();
  ctx.lineCap = 'round';
  for (const [lw, col] of [[7, INK], [4.4, '#4a3a30'], [1.4, '#a88a5a']] as const) {
    ctx.strokeStyle = col;
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.moveTo(ST[0] - 1, branchY(ST[0]) - 4);
    ctx.quadraticCurveTo(ST[0] + 1, ST[1] + 4, x1, y1);
    ctx.stroke();
  }
  ctx.restore();
}

/** The torn flaps of paper bent out at the split's edges, lit red from inside, and the entrance hole at the bottom. */
function tears(ctx: Ctx): void {
  ctx.save();
  ctx.translate(ST[0], ST[1]);
  ctx.rotate(TILT);
  // the torn lips: a ragged strip of paper along each side of the split, bent out, its torn edge lit hot from inside
  const N = 40;
  const pt = (a: number): [number, number, number, number] => {
    const f = a * (SPLIT.length - 1);
    const i = Math.min(SPLIT.length - 2, Math.floor(f));
    const t = f - i;
    const [ax, ay] = SPLIT[i];
    const [bx, by] = SPLIT[i + 1];
    const l = Math.hypot(bx - ax, by - ay);
    return [ax + (bx - ax) * t, ay + (by - ay) * t, -(by - ay) / l, (bx - ax) / l];
  };
  for (const side of [-1, 1]) {
    const inner: [number, number][] = [];
    const outer: [number, number][] = [];
    for (let j = 0; j <= N; j++) {
      const a = j / N;
      const [x, y, nx, ny] = pt(a);
      const w0 = SPLIT_W(a) * 0.8;
      const jag = (j % 2 ? 1 : 0.35) * (2 + 4 * Math.sin(Math.PI * a)) * (0.6 + 0.8 * hash(j, side + 40));
      inner.push([x + nx * w0 * side, y + ny * w0 * side]);
      outer.push([x + nx * (w0 + jag) * side, y + ny * (w0 + jag) * side]);
    }
    const p = new Path2D();
    [...inner, ...outer.reverse()].forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y)));
    p.closePath();
    ctx.fillStyle = side > 0 ? '#ffb45a' : '#e8783a';
    ctx.fill(p);
    ctx.strokeStyle = rgba(INK, 0.85);
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    outer.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.stroke();
  }
  // the entrance: a little round mouth at the bottom, glowing in its throat
  const ey = NL - 3;
  ctx.fillStyle = '#2a0a06';
  ctx.beginPath();
  ctx.ellipse(1, ey, 7, 3.4, 0, 0, TAU);
  ctx.fill();
  const g = ctx.createRadialGradient(1, ey - 0.5, 0.5, 1, ey, 6);
  g.addColorStop(0, '#ffd890');
  g.addColorStop(0.6, '#d8401a');
  g.addColorStop(1, rgba('#4a0a04', 0));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(1, ey, 6, 2.6, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.ellipse(1, ey, 7, 3.4, 0, 0, TAU);
  ctx.stroke();
  ctx.restore();
}

function nest(ctx: Ctx): void {
  stalk(ctx);
  pixels(ctx, NEST_BOX, nestPx, 2);
  tears(ctx);
  // the dent where the blade pressed into the paper: a dark crescent round the blade's tip
  ctx.save();
  ctx.globalCompositeOperation = 'source-atop';
  const dg = ctx.createRadialGradient(TIP[0] + 4, TIP[1], 2, TIP[0] + 4, TIP[1], 26);
  dg.addColorStop(0, rgba('#1a0804', 0.7));
  dg.addColorStop(0.5, rgba('#2a1008', 0.35));
  dg.addColorStop(1, rgba('#2a1008', 0));
  ctx.fillStyle = dg;
  ctx.beginPath();
  ctx.ellipse(TIP[0] + 4, TIP[1], 18, 30, 0, 0, TAU);
  ctx.fill();
  ctx.restore();
  // the split's hot heart, and wasps crawling out of it
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const [mx, my] = toCard(30, 146);
  glowAt(ctx, mx, my, 34, '#ff5a1a', 0.5);
  glowAt(ctx, mx, my, 12, '#fff0c0', 0.6);
  ctx.restore();
  for (const [u, v, a, s] of [
    [24, 126, -0.4, 9],
    [40, 158, 0.3, 10],
    [54, 182, 0.9, 9],
  ] as const) {
    const [x, y] = toCard(u + 6, v);
    wasp(ctx, x, y, a, s, 0);
  }
}

// ——— the wasps ———

/** A wasp at (x, y) flying towards `ang`, its body `s` long: a pointed abdomen banded yellow and black, a dark thorax,
 *  a round head with a big eye, a blur of wings over its back, legs trailing, an ink edge; a warm spot of the nest's
 *  light on its near side when close; `trail` long a tapered streak behind it. */
function wasp(ctx: Ctx, x: number, y: number, ang: number, s: number, trail: number): void {
  const lit = glowAtPt(x, y, 160);
  const [lx, ly] = L.towards(x, y);
  ctx.save();
  ctx.translate(x, y);
  // the streak: a tapered wedge back along its flight, warm and see-through
  if (trail > 0) {
    ctx.save();
    ctx.rotate(ang);
    const p = new Path2D();
    p.moveTo(-s * 0.2, -s * 0.2);
    p.quadraticCurveTo(-s * 0.2 - trail * 0.5, -s * 0.12, -s * 0.2 - trail, 0);
    p.quadraticCurveTo(-s * 0.2 - trail * 0.5, s * 0.12, -s * 0.2, s * 0.2);
    p.closePath();
    ctx.fillStyle = rgba(lit > 0.3 ? '#ffb060' : '#d89a7a', 0.38);
    ctx.fill(p);
    ctx.strokeStyle = rgba('#ffe0b0', 0.35);
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.moveTo(-s * 0.3, 0);
    ctx.lineTo(-s * 0.2 - trail * 0.8, 0);
    ctx.stroke();
    ctx.restore();
  }
  ctx.rotate(ang);
  const lw = Math.min(1.1, 0.4 + s * 0.04);
  // which side of it faces the nest (its frame's +y or −y)
  const up = -lx * Math.sin(ang) + ly * Math.cos(ang) < 0;
  // legs: thin, hanging back under it
  if (s > 9) {
    ctx.strokeStyle = '#2a1a10';
    ctx.lineWidth = Math.max(0.5, s * 0.03);
    ctx.beginPath();
    for (const [k, o] of [[1, 0.1], [1, 0.02], [-1, 0.06]] as const) {
      ctx.moveTo(s * o, k * s * 0.06);
      ctx.lineTo(s * (o - 0.12), k * s * 0.2);
      ctx.lineTo(s * (o - 0.3), k * s * 0.24);
    }
    ctx.stroke();
  }
  // the abdomen: a long pointed spindle behind a thin waist, banded black and yellow, a sting at its tip
  const ab = new Path2D();
  ab.moveTo(-s * 0.09, 0);
  ab.bezierCurveTo(-s * 0.13, -s * 0.15, -s * 0.46, -s * 0.15, -s * 0.66, 0);
  ab.bezierCurveTo(-s * 0.46, s * 0.15, -s * 0.13, s * 0.15, -s * 0.09, 0);
  ctx.fillStyle = '#ffe02a';
  ctx.fill(ab);
  ctx.save();
  ctx.clip(ab);
  ctx.fillStyle = '#140c08';
  for (const b of [0.17, 0.3, 0.43]) ctx.fillRect(-s * (b + 0.065), -s, s * 0.075, s * 2);
  ctx.fillRect(-s * 0.7, -s, s * 0.14, s * 2);
  // its round form: lit on the nest's side, shaded on the other
  const g = ctx.createLinearGradient(0, -s * 0.15, 0, s * 0.15);
  g.addColorStop(0, rgba(up ? '#fff6c8' : '#1a0600', up ? 0.6 : 0.55));
  g.addColorStop(0.5, rgba('#000000', 0));
  g.addColorStop(1, rgba(up ? '#1a0600' : '#fff6c8', up ? 0.55 : 0.6));
  ctx.fillStyle = g;
  ctx.fillRect(-s, -s, s * 2, s * 2);
  ctx.restore();
  ctx.strokeStyle = INK;
  ctx.lineWidth = lw;
  ctx.stroke(ab);
  if (s > 8) {
    ctx.beginPath();
    ctx.moveTo(-s * 0.66, 0);
    ctx.lineTo(-s * 0.76, 0);
    ctx.stroke();
  }
  // the thorax: black with yellow marks, the waist a thin stalk to the abdomen
  ctx.fillStyle = '#1e140c';
  ctx.beginPath();
  ctx.ellipse(s * 0.06, 0, s * 0.13, s * 0.095, 0, 0, TAU);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#ffcc1a';
  ctx.beginPath();
  ctx.ellipse(s * 0.02, -s * 0.05, s * 0.05, s * 0.02, 0, 0, TAU);
  ctx.ellipse(s * 0.02, s * 0.05, s * 0.05, s * 0.02, 0, 0, TAU);
  ctx.fill();
  // the head: a dark crown, a yellow face, a big dark eye
  ctx.fillStyle = '#ffcc1a';
  ctx.beginPath();
  ctx.ellipse(s * 0.25, 0, s * 0.075, s * 0.085, 0, 0, TAU);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#120a06';
  ctx.beginPath();
  ctx.ellipse(s * 0.24, up ? -s * 0.03 : s * 0.03, s * 0.05, s * 0.04, 0, 0, TAU);
  ctx.fill();
  // antennae, angry: forward and out
  if (s > 8) {
    ctx.strokeStyle = '#1a120c';
    ctx.lineWidth = Math.max(0.5, s * 0.028);
    ctx.beginPath();
    ctx.moveTo(s * 0.3, -s * 0.03);
    ctx.quadraticCurveTo(s * 0.4, -s * 0.12, s * 0.48, -s * 0.13);
    ctx.moveTo(s * 0.3, s * 0.03);
    ctx.quadraticCurveTo(s * 0.4, s * 0.12, s * 0.48, s * 0.13);
    ctx.stroke();
  }
  // the wings: narrow, smoky amber, swept back over the abdomen, a fainter blurred pair beating
  for (const k of [-1, 1]) {
    ctx.fillStyle = rgba('#ffe6b0', 0.18);
    ctx.beginPath();
    ctx.ellipse(-s * 0.08, k * s * 0.2, s * 0.24, s * 0.07, k * 0.9, 0, TAU);
    ctx.fill();
    ctx.fillStyle = rgba('#f0d8b0', 0.5);
    ctx.beginPath();
    ctx.ellipse(-s * 0.16, k * s * 0.11, s * 0.27, s * 0.06, k * 0.25, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = rgba('#fff4e0', 0.7);
    ctx.lineWidth = Math.max(0.4, lw * 0.6);
    ctx.stroke();
  }
  ctx.restore();
  // the nest's hot rim on its near side
  if (lit > 0.12 && s > 6) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = rgba('#ff8a2a', Math.min(0.6, lit));
    ctx.beginPath();
    ctx.arc(x + lx * s * 0.12, y + ly * s * 0.12, s * 0.12, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
}

interface Flyer {
  x: number;
  y: number;
  a: number;
  s: number;
  tr: number;
}

/** The stream, placed once: out of the split, sweeping down and right and coming at us (bigger as it comes), then
 *  curling up and away off the right; a few wild ones darting off it. */
const STREAM: Flyer[] = (() => {
  const out: Flyer[] = [];
  const P = (t: number): [number, number] => {
    // a cubic from the exit, out and down towards us, up and away to the right
    const p0 = EXIT;
    const p1: [number, number] = [EXIT[0] + 60, EXIT[1] + 28];
    const p2: [number, number] = [440, 168];
    const p3: [number, number] = [620, 96];
    const m = 1 - t;
    return [m * m * m * p0[0] + 3 * m * m * t * p1[0] + 3 * m * t * t * p2[0] + t * t * t * p3[0], m * m * m * p0[1] + 3 * m * m * t * p1[1] + 3 * m * t * t * p2[1] + t * t * t * p3[1]];
  };
  for (let i = 0; i < 34; i++) {
    const t = 0.03 + (i / 34) * 0.92 + (hash(i, 1) - 0.02) * 0.02;
    const [px, py] = P(t);
    const [qx, qy] = P(t + 0.01);
    const a = Math.atan2(qy - py, qx - px) + (hash(i, 2) - 0.5) * 0.7;
    const spread = (6 + 50 * Math.sin(Math.PI * Math.min(1, t * 1.3))) * (hash(i, 3) - 0.5) * 2;
    const nx = -(qy - py);
    const ny = qx - px;
    const nl = Math.hypot(nx, ny) || 1;
    // nearer (bigger) in the middle of the sweep
    const near = Math.sin(Math.PI * Math.min(1, t * 1.4));
    const s = 8 + 28 * near * (0.55 + 0.45 * hash(i, 4));
    out.push({ x: px + (nx / nl) * spread, y: py + (ny / nl) * spread, a, s, tr: s * (2 + hash(i, 5) * 1.8) });
  }
  // the wild ones: off the stream every which way
  for (let i = 0; i < 9; i++) {
    const a = -2.4 + hash(i, 11) * 4.2;
    const d = 40 + hash(i, 12) * 110;
    const x = EXIT[0] + Math.cos(a) * d * 1.2 + 30;
    const y = EXIT[1] + Math.sin(a) * d * 0.7;
    if (x < EXIT[0] - 10 && y > 90) continue;
    out.push({ x, y, a: a + (hash(i, 13) - 0.5), s: 8 + hash(i, 14) * 8, tr: 12 + hash(i, 15) * 14 });
  }
  // the jet: a knot of them just out of the split
  for (let i = 0; i < 8; i++) {
    const t = 0.01 + hash(i, 61) * 0.14;
    const [px, py] = P(t);
    const a = -0.2 + (hash(i, 62) - 0.5) * 1.6;
    out.push({ x: px + (hash(i, 63) - 0.3) * 40, y: py + (hash(i, 64) - 0.5) * 46, a, s: 8 + hash(i, 65) * 6, tr: 14 + hash(i, 66) * 12 });
  }
  // the nearest: a few big ones right at us, clear of the nest, so they read as wasps at shop size
  for (const [x, y, a, sz] of [
    [392, 118, -0.55, 46],
    [424, 196, 0.2, 58],
    [482, 136, -0.25, 46],
    [372, 230, 0.5, 42],
    [446, 82, -0.7, 38],
    [516, 196, 0.05, 40],
  ] as const) out.push({ x, y, a, s: sz, tr: sz * 2 });
  return out.sort((p, q) => p.s - q.s);
})();

function stream(ctx: Ctx): void {
  // the swarm's warm haze along the stream (their wings catching the glow)
  softly(ctx, { x: 200, y: 40, w: 360, h: 260 }, (c) => {
    c.fillStyle = rgba('#ff8a3a', 0.08);
    for (const f of STREAM) {
      c.beginPath();
      c.arc(f.x, f.y, Math.min(10, f.s * 0.8), 0, TAU);
      c.fill();
    }
  }, 0.25, 'lighter');
  for (const f of STREAM) wasp(ctx, f.x, f.y, f.a, f.s, f.tr);
}

// ——— the peel ———

/** The blade's top edge at x (it rises gently to the tip). */
const bladeY = (x: number): number => TIP[1] - BLADE.h * 0.5 + (TIP[0] - x) * BLADE.slope;

/** The peel's blade tip, in from the left, from the side and a little above: a thin board of ash, its broad top face
 *  foreshortened (the far edge high, the near edge low), its front edge slanting back to the near corner with rounded
 *  corners and a bevel, the board's thickness a thin strip along its near edge and its end; the grain running along it;
 *  the nest's glow hot on its tip and falling off back along it, the dusk's cool on its far edge; the knock's flash
 *  where it met the paper. */
function peel(ctx: Ctx): void {
  const x0 = -10;
  const top = (x: number) => bladeY(x);
  const bot = (x: number) => bladeY(x) + BLADE.h;
  /** The front edge: the far corner forward, the near corner back. */
  const far: [number, number] = [TIP[0] - 4, top(TIP[0])];
  const near: [number, number] = [TIP[0] - 16, bot(TIP[0] - 16)];
  const T = 4;
  const face = new Path2D();
  face.moveTo(x0, top(x0));
  face.lineTo(far[0] - 9, far[1] + 0.4);
  face.quadraticCurveTo(far[0] + 1, far[1], far[0] + 1, far[1] + 9);
  face.lineTo(TIP[0] + 1, TIP[1]);
  face.lineTo(near[0] + 5, near[1] - 8);
  face.quadraticCurveTo(near[0] + 2, near[1], near[0] - 8, near[1]);
  face.lineTo(x0, bot(x0));
  face.closePath();
  // the thickness: under the near edge and under the front edge's near half
  const edge = new Path2D();
  edge.moveTo(x0, bot(x0));
  edge.lineTo(near[0] - 8, near[1]);
  edge.quadraticCurveTo(near[0] + 2, near[1], near[0] + 5, near[1] - 8);
  edge.lineTo(TIP[0] + 1, TIP[1]);
  edge.lineTo(TIP[0] + 1, TIP[1] + T);
  edge.lineTo(near[0] + 5, near[1] - 8 + T);
  edge.quadraticCurveTo(near[0] + 2, near[1] + T, near[0] - 8, near[1] + T);
  edge.lineTo(x0, bot(x0) + T);
  edge.closePath();
  L.lit(ctx, { x: x0, y: top(x0) - 6, w: TIP[0] - x0 + 14, h: BLADE.h + 24 }, (c) => {
    c.fillStyle = '#4a2e16';
    c.fill(edge);
    const g = c.createLinearGradient(0, top(TIP[0]), 0, bot(TIP[0]));
    g.addColorStop(0, '#e0c08a');
    g.addColorStop(1, '#c8a46e');
    c.fillStyle = g;
    c.fill(face);
    c.save();
    c.clip(face);
    // the grain: long wavy lines along it, converging a little to the left (it runs away from us)
    for (let i = 0; i < 16; i++) {
      const k = (i + 0.5) / 16;
      c.strokeStyle = rgba(i % 3 ? '#8a6438' : '#5a3a1e', 0.5 + hash(i, 22) * 0.25);
      c.lineWidth = 0.5 + hash(i, 21) * 0.8;
      c.beginPath();
      for (let x = x0; x <= TIP[0] + 4; x += 5) {
        const yv = top(x) + BLADE.h * k + 1.2 * Math.sin(x * 0.04 + i * 1.3) + 2 * Math.sin(x * 0.011 + i);
        if (x === x0) c.moveTo(x, yv);
        else c.lineTo(x, yv);
      }
      c.stroke();
    }
    // flour dusted on it, and a dark char mark from the oven near the front
    for (let i = 0; i < 60; i++) {
      c.fillStyle = rgba('#fff8e8', 0.25 + hash(i, 25) * 0.3);
      const x = x0 + hash(i, 23) * (TIP[0] - x0);
      c.fillRect(x, top(x) + hash(i, 24) * BLADE.h, 1, 1);
    }
    c.fillStyle = rgba('#3a2410', 0.3);
    c.beginPath();
    c.ellipse(TIP[0] - 40, TIP[1] + 6, 16, 6, 0.05, 0, TAU);
    c.fill();
    c.restore();
    // the bevel: a bright band along the front edge
    c.strokeStyle = rgba('#fff2d8', 0.8);
    c.lineWidth = 2.2;
    c.beginPath();
    c.moveTo(far[0] - 9, far[1] + 1.6);
    c.quadraticCurveTo(far[0] - 0.5, far[1] + 1.4, far[0] - 0.5, far[1] + 9);
    c.lineTo(TIP[0] - 0.5, TIP[1]);
    c.lineTo(near[0] + 3.5, near[1] - 8);
    c.stroke();
  }, { reach: 230, rim: 1, rimW: 3, a: 1.3, also: [{ x: 120, y: -200, col: '#8a8ad8', a: 0.4, reach: 500, rim: 0.6, rimW: 2 }] });
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.5;
  ctx.stroke(face);
  ctx.stroke(edge);
  flour(ctx);
  knock(ctx);
}

/** Flour knocked off the blade by the blow: a pale puff off its front, lit warm by the nest, and specks thrown up. */
function flour(ctx: Ctx): void {
  softly(ctx, { x: TIP[0] - 60, y: TIP[1] - 40, w: 70, h: 80 }, (c) => {
    for (const [dx, dy, r, a] of [
      [-14, -16, 12, 0.35],
      [-26, -8, 10, 0.3],
      [-8, 10, 9, 0.25],
      [-34, 4, 8, 0.2],
    ] as const) {
      c.fillStyle = rgba('#ffe6c8', a);
      c.beginPath();
      c.arc(TIP[0] + dx, TIP[1] + dy, r, 0, TAU);
      c.fill();
    }
  }, 0.5);
  for (let i = 0; i < 14; i++) {
    const a = -Math.PI * (0.55 + hash(i, 71) * 0.6);
    const d = 10 + hash(i, 72) * 26;
    ctx.fillStyle = rgba('#fff4e0', 0.5 + hash(i, 73) * 0.4);
    ctx.fillRect(TIP[0] - 6 + Math.cos(a) * d, TIP[1] + Math.sin(a) * d * 0.8, 1.6, 1.6);
  }
}
/** The blade's box (and room for its rim and the knock's flash). */
const PEEL_BOX = { x: 0, y: Math.floor(bladeY(-10)) - 30, w: TIP[0] + 36, h: BLADE.h + 46 };

/** The knock: a white-gold star where the blade met the paper, impact ticks. */
function knock(ctx: Ctx): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  glowAt(ctx, TIP[0] + 2, TIP[1], 42, '#ffb050', 0.65);
  glowAt(ctx, TIP[0] + 2, TIP[1], 14, '#fffbe8', 0.95);
  ctx.restore();
  ctx.strokeStyle = '#fff0c8';
  ctx.lineCap = 'round';
  for (const [i, a] of [-2.1, -1.65, -1.2, 1.2, 1.65, 2.1].entries()) {
    const r0 = 13;
    const r1 = 26 + (i % 2) * 9;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(TIP[0] + 2 + Math.cos(a) * r0, TIP[1] + Math.sin(a) * r0);
    ctx.lineTo(TIP[0] + 2 + Math.cos(a) * r1, TIP[1] + Math.sin(a) * r1);
    ctx.stroke();
  }
}

/** The swing: three motion lines hugging the nest's lower left flank (it is swinging away from the knock, to the
 *  right), thick in the middle and tapering. */
function swing(ctx: Ctx): void {
  ctx.lineCap = 'round';
  for (const [off, v0, v1] of [
    [9, 132, 196],
    [17, 146, 204],
    [25, 162, 208],
  ] as const) {
    const N = 16;
    for (let i = 0; i < N; i++) {
      const va = v0 + ((v1 - v0) * i) / N;
      const vb = v0 + ((v1 - v0) * (i + 1)) / N;
      const [xa, ya] = toCard(-(prof(va) + off), va);
      const [xb, yb] = toCard(-(prof(vb) + off), vb);
      const m = Math.sin((Math.PI * (i + 0.5)) / N);
      ctx.strokeStyle = rgba('#ffe2c0', 0.75 * m);
      ctx.lineWidth = 0.6 + 2 * m;
      ctx.beginPath();
      ctx.moveTo(xa, ya);
      ctx.lineTo(xb, yb);
      ctx.stroke();
    }
  }
}

// ——— the picture ———

/** The ground under the nest: its warm light caught along the near treeline's crowns and pooled softly on the dark
 *  below them, so the bottom of the picture isn't a flat black band. */
function ground(ctx: Ctx): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.beginPath();
  for (let x = 60; x <= 480; x += 4) {
    const y = 262 - 22 * Math.abs(Math.sin(x * 0.03 + 7)) * (0.6 + 0.4 * vnoise(x * 0.05, 7)) - 10 * vnoise(x * 0.012, 11);
    if (x === 60) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  const g = ctx.createLinearGradient(60, 0, 480, 0);
  g.addColorStop(0, rgba('#ff8a3a', 0));
  g.addColorStop(0.45, rgba('#ff9a4a', 0.45));
  g.addColorStop(1, rgba('#ff8a3a', 0));
  ctx.strokeStyle = g;
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.restore();
  // a soft pool of it on the dark under the trees
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.translate(GC[0] + 10, 290);
  ctx.scale(1, 0.16);
  const pool = ctx.createRadialGradient(0, 0, 0, 0, 0, 190);
  pool.addColorStop(0, rgba('#a8482a', 0.3));
  pool.addColorStop(0.5, rgba('#7a3424', 0.14));
  pool.addColorStop(1, rgba('#5a2a2a', 0));
  ctx.fillStyle = pool;
  ctx.fillRect(-190, -190, 380, 380);
  ctx.restore();
}

function world(ctx: Ctx): void {
  sky(ctx);
  ground(ctx);
  L.surround(ctx, 0.55);
  // the nest's glow on the air round it
  L.bloom(ctx, 0.5, 80);
  branch(ctx);
  for (const lf of LEAVES) leaf(ctx, lf);
  swing(ctx);
  stream(ctx);
}

/** The burst's baked wasp: where it is baked (heading right), its size, and its box (the streak runs back to the left). */
const BW: [number, number] = [520, 40];
const BW_S = 22;
const BW_BOX = { x: BW[0] - Math.ceil(BW_S * 2.2), y: BW[1] - Math.ceil(BW_S * 0.7), w: Math.ceil(BW_S * 3), h: Math.ceil(BW_S * 1.4) };

export const RAGEPEEL_CARD: CardSceneSpec = {
  id: 'ragepeel',
  frame: 'window',
  motion: 'idle',
  focus: { x: 300, y: 152, r: 118 },
  budget: RARE_BUDGET,
  layers: [
    { id: 'world', draw: (ctx) => world(ctx) },
    { id: 'nest', motion: 'sprite', box: NEST_BOX, draw: (ctx) => nest(ctx) },
    { id: 'peel', motion: 'sprite', box: PEEL_BOX, draw: (ctx) => peel(ctx) },
    // the burst's wasp, baked once alone (only the beat draws it, turned and scaled, a dozen times)
    { id: 'bwasp', motion: 'sprite', liveOnly: true, box: BW_BOX, draw: (ctx) => wasp(ctx, BW[0], BW[1], 0, BW_S, BW_S * 1.6) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.12, cool: 0.3, sat: 0.1 }),
  shade: L.shade({ w: W, h: H }, 0.5, 0.45),
};

/** The beat (0…1): the peel draws back while the nest swings back towards it, then the knock (at KNOCK): a flash, the
 *  nest kicked out and swinging down to the still's place, the split flaring, a fresh burst of wasps. */
const KNOCK = 0.32;
/** The fresh burst, placed once: each wasp's heading off the exit, speed, size. */
const BURST = Array.from({ length: 12 }, (_, i) => ({ a: -0.3 + (hash(i, 31) - 0.4) * 1.8, v: 120 + hash(i, 32) * 160, s: 9 + hash(i, 33) * 9 }));

/** How far (x, y) is inside the nest swung by `rot` about its stalk (card units; < 0 outside). */
function inNest(x: number, y: number, rot: number): number {
  // back into the nest's own frame: unswing, then untilt
  const c = Math.cos(-rot);
  const sn = Math.sin(-rot);
  const dx = (x - ST[0]) * c - (y - ST[1]) * sn;
  const dy = (x - ST[0]) * sn + (y - ST[1]) * c;
  const u = dx * CT + dy * SN;
  const v = -dx * SN + dy * CT;
  if (v < 10 || v > NL + 2) return -99;
  return prof(v) - Math.abs(u);
}

/** The wasps circling the nest: each on its own tilted loop round it (centre, radii, tilt), its laps a loop, size. */
const CIRCLERS = Array.from({ length: 8 }, (_, i) => ({
  cx: ST[0] + 4 + hash(i, 401) * 24,
  cy: ST[1] + 70 + hash(i, 402) * 120,
  rx: 96 + hash(i, 403) * 40,
  ry: 22 + hash(i, 404) * 26,
  tilt: (hash(i, 405) - 0.5) * 0.6,
  n: 1 + (i % 2),
  dir: i % 3 === 1 ? -1 : 1,
  ph: hash(i, 406),
  s: 20 + hash(i, 407) * 8,
}));
/** Wasps still pouring out of the split: their heading (off to the right and at us), how far they get, size. */
const POUR = Array.from({ length: 7 }, (_, i) => ({ a: -0.75 + hash(i, 411) * 1.25, d: 220 + hash(i, 412) * 120, s: 14 + hash(i, 413) * 8, f0: (i + hash(i, 414) * 0.5) / 7 }));

/** The ambient (all loop, under the beat): the nest keeps swinging on its stalk, wasps circle it on their loops (hidden
 *  where a loop passes behind it), more keep pouring out of the split and coming at us, and the split's heat throbs.
 *  Whole cycles a loop. */
function rageAmbient(k: CardLive): RareAmbient {
  const nestS = k.sprite('nest');
  const bw = k.image('bwasp');
  const circ = k.calm ? CIRCLERS.slice(0, 3) : CIRCLERS;
  const pour = k.calm ? POUR.slice(0, 3) : POUR;
  const drawWasp = (ctx: Ctx, x: number, y: number, ang: number, sz: number, a: number) => {
    const sc = sz / BW_S;
    ctx.save();
    ctx.globalAlpha = a;
    ctx.translate(x, y);
    ctx.rotate(ang);
    // (heading left: rolled over, so it stays the right way up; through a thin edge-on moment as it turns, never a pop)
    ctx.scale(sc, sc * Math.max(-1, Math.min(1, Math.cos(ang) / 0.25)));
    ctx.drawImage(bw.img, bw.box.x - BW[0], bw.box.y - BW[1], bw.box.w, bw.box.h);
    ctx.restore();
  };
  return {
    update(p) {
      // the swing carried on: a pendulum's sway on its stalk (2 a loop) with a slower drift under it
      nestS.rotation += 0.022 * Math.sin(TAU * 2 * p) + 0.006 * Math.sin(TAU * p + 1.2);
    },
    draw(ctx, p) {
      const rot = nestS.rotation;
      // the split throbbing hot
      const [mx, my] = toCard(30, 146);
      const c = Math.cos(rot);
      const sn = Math.sin(rot);
      const hx = ST[0] + (mx - ST[0]) * c - (my - ST[1]) * sn;
      const hy = ST[1] + (mx - ST[0]) * sn + (my - ST[1]) * c;
      glowFast(ctx, hx, hy, 40, '#ff5a1a', 0.16 + 0.14 * Math.sin(TAU * 3 * p) ** 2);
      // the circlers, far side first
      const ws = circ.map((w) => {
        const th = TAU * (w.dir * w.n * p + w.ph);
        const ex = Math.cos(th) * w.rx;
        const ey = Math.sin(th) * w.ry;
        const x = w.cx + ex * Math.cos(w.tilt) - ey * Math.sin(w.tilt);
        const y = w.cy + ex * Math.sin(w.tilt) + ey * Math.cos(w.tilt) + 4 * Math.sin(TAU * 5 * p + w.ph * 9);
        // heading: along the loop
        const tx = -Math.sin(th) * w.rx * w.dir;
        const ty = Math.cos(th) * w.ry * w.dir;
        const ang = Math.atan2(tx * Math.sin(w.tilt) + ty * Math.cos(w.tilt), tx * Math.cos(w.tilt) - ty * Math.sin(w.tilt));
        return { x, y, ang, z: Math.sin(th), s: w.s * (0.85 + 0.2 * Math.sin(th)) };
      });
      ws.sort((a, b) => a.z - b.z);
      for (const w of ws) {
        // behind the nest on the loop's far side, and off the blade
        const hide = w.z < 0 ? smooth(-4, 6, inNest(w.x, w.y, rot)) : 0;
        const a = (1 - hide) * (w.x < TIP[0] + 14 && w.y > bladeY(w.x) - 10 && w.y < bladeY(w.x) + BLADE.h + 10 ? 0 : 1);
        if (a > 0.02) drawWasp(ctx, w.x, w.y, w.ang, w.s, a);
      }
      // still pouring out of the split, coming at us
      for (const w of pour) {
        const f = (w.f0 + 2 * p) % 1;
        const x = hx + Math.cos(w.a) * w.d * f;
        const y = hy + Math.sin(w.a) * w.d * f * 0.7 + 30 * f * f + 6 * Math.sin(TAU * 7 * p + w.f0 * 20);
        const a = smooth(0.02, 0.14, f) * (1 - smooth(0.75, 1, f));
        if (a > 0.02) drawWasp(ctx, x, y, w.a + 0.3 * f, w.s * (0.45 + 1.35 * f), a);
      }
    },
  };
}

registerCardScene(
  RAGEPEEL_CARD,
  rareLive({
    loop: 5,
    at: 1.4,
    dur: 2.4,
    sprites: { nest: 1, peel: 1 },
    setup(k) {
      const nestS = k.sprite('nest');
      const peelS = k.sprite('peel');
      nestS.pivot = [ST[0], ST[1]];
      peelS.pivot = [TIP[0], TIP[1]];
      const bw = k.image('bwasp');
      return {
        beat(u) {
          if (u < KNOCK) {
            const p = u / KNOCK;
            // back towards hanging straight, the peel drawn back then lunging in
            nestS.rotation = 0.12 * smooth(0, 1, p);
            peelS.x = p < 0.7 ? -34 * smooth(0, 1, p / 0.7) : -34 * (1 - smooth(0, 1, (p - 0.7) / 0.3));
          } else {
            const q = (u - KNOCK) / (1 - KNOCK);
            nestS.rotation = 0.12 * Math.exp(-q * 4) * Math.cos(q * Math.PI * 2.6) * (1 - smooth(0.85, 1, q));
            peelS.x = -6 * Math.sin(Math.min(1, q * 4) * Math.PI) * (1 - q);
          }
        },
        draw(ctx, u) {
          const f = flash(u - KNOCK, 0.3);
          if (f > 0) {
            glowFast(ctx, TIP[0] + 2, TIP[1], 46, '#ffb050', 0.7 * f);
            glowFast(ctx, TIP[0] + 2, TIP[1], 16, '#fffbe8', 0.9 * f);
          }
          if (u > KNOCK) {
            const q = (u - KNOCK) / (1 - KNOCK);
            const fl = Math.sin(Math.min(1, q * 2) * Math.PI);
            if (fl > 1e-3) glowFast(ctx, EXIT[0] - 6, EXIT[1] - 8, 50, '#ff4a1a', 0.55 * fl);
            const tt = q * 1.3;
            if (tt < 1) {
              ctx.save();
              ctx.globalAlpha = 1 - tt * tt;
              for (const b of BURST) {
                const sc = (b.s * (0.6 + 0.6 * tt)) / BW_S;
                ctx.save();
                ctx.translate(EXIT[0] + Math.cos(b.a) * b.v * tt, EXIT[1] + Math.sin(b.a) * b.v * tt * 0.7 + 20 * tt);
                ctx.rotate(b.a);
                ctx.scale(sc, sc);
                ctx.drawImage(bw.img, bw.box.x - BW[0], bw.box.y - BW[1], bw.box.w, bw.box.h);
                ctx.restore();
              }
              ctx.restore();
            }
          }
        },
      };
    },
    ambient: rageAmbient,
  }),
);
