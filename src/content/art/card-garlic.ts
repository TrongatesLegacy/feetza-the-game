// Garlic Breath's card (Rare: a still and one idle beat; pick GB5 from the feet budget re-gate, the stall; painted in Rare
// batch 29, 2026-12-17). The card breathes garlic on the feet near the pizza, a steady hurt, so: a Provençal market
// stall under the plane trees, garlic braids hanging over a garlic pizza on a striped cloth, and off the pizza a green
// waft of garlic breath rolls into the next stall, where a bucket of cut sunflowers wilts in it. No foot.
//
// Lit with the kit's lighting pass (keyLight): the one light is the waft itself, a sickly glowing green, brightest at
// its core. It lights the plane leaves' undersides overhead, the braids' near side, the pizza and the flowers; the low
// sun from the left is only a warm rim on the left edges, never outshining it; the trees fall away to a deep green dark.
// The waft is one gas cloud: a few big lobes under one outline (each a shaded ball, a hard terminator from the sun's
// side, creases where they overlap), a lit core, translucent at its edges with a cool rim inside a dark line, and
// wisps that curl off it.
//
// Far to near: the trees and the light through them, the next stall's awning, post and counter, the leaves overhead,
// the braids, the pizza on its cloth, the bucket, the plume off the pizza and the waft (on its own layer, laid over
// see-through), the wilting flowers (all still); the drooping sunflower's head (the one sprite).
// Live: the waft's glow rolls over the flowers, a fresh curl rising off the pizza; a sunflower droops.

import { type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { glowAt, glowFast } from '../../art/scene/kit';
import { softly } from '../../art/scene/paint';
import { RARE_BUDGET, type RareAmbient, bump, rareLive } from '../../art/scene/rare';
import { type Ctx, makeCanvas, rgba } from '../../art/util';
import { type CardLive, registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
const TAU = Math.PI * 2;
const INK = '#0c1608';

/** The waft's glowing core (card units): the one light. */
const KC: [number, number] = [338, 128];
const L = keyLight({ x: KC[0], y: KC[1], col: '#9eea3a', reach: 220, dark: '#04100c', fill: '#1e3a2c', hot: '#eaffb0', rimCol: '#d8ff8a' });

/** The pizza on its board (its middle, half its width and depth on the card). */
const PZ = { x: 212, y: 236, rx: 86, ry: 22 };
/** The bucket in the next stall (its mouth's middle, its half width, its height). */
const BK = { x: 420, y: 204, rx: 38, h: 58 };
/** The cloth's top edge and the counter's front. */
const CLOTH = 248;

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
const mixc = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
/** A soft shoulder for bright values (a hot light rolls off to white rather than clipping). */
const tone = (v: number): number => (v < 170 ? v : 255 - 85 * Math.exp(-(v - 170) / 85));
const css = (c: RGB, a = 1): string => `rgba(${Math.round(Math.max(0, Math.min(255, c[0])))},${Math.round(Math.max(0, Math.min(255, c[1])))},${Math.round(Math.max(0, Math.min(255, c[2])))},${a})`;

/** Paint a box pixel by pixel in the context's own resolution: `px(x, y, out)` (card units) fills out[0..3] (rgb
 *  0…255, alpha 0…1); the result is laid over what's painted. */
function pixels(ctx: Ctx, box: { x: number; y: number; w: number; h: number }, px: (x: number, y: number, out: Float32Array) => void): void {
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
  for (let j = 0; j < NJ; j++) {
    const y = (J0 + j + 0.5 - m.f) / k;
    for (let i = 0; i < NI; i++) {
      const x = (I0 + i + 0.5 - m.e) / k;
      out[3] = 0;
      px(x, y, out);
      if (out[3] <= 0) continue;
      const q = (j * NI + i) * 4;
      d[q] = out[0];
      d[q + 1] = out[1];
      d[q + 2] = out[2];
      d[q + 3] = Math.min(1, out[3]) * 255;
    }
  }
  cx.putImageData(img, 0, 0);
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(cv, I0, J0);
  ctx.restore();
  cv.width = cv.height = 0;
}

// ——— the light ———

/** How much of the waft's glow reaches (x, y) (0…1). */
const glowOf = (x: number, y: number, reach = 150): number => 1 / (1 + (Math.hypot(x - KC[0], (y - KC[1]) * 1.1) / reach) ** 2);
const GREEN: RGB = [0.62, 1.0, 0.3];
const SUN: RGB = [1.0, 0.72, 0.4];

/** A painted form's colour: its albedo, how much the waft's glow falls on it (k, 0…1, its terminator already in), and
 *  the sun's rim on it (0…1); the shade a deep cool green, never black. */
function lightUp(alb: RGB, k: number, x: number, y: number, sun = 0): RGB {
  const g = glowOf(x, y);
  const lit = 0.25 + 1.6 * g;
  const r = alb[0] * (0.2 + GREEN[0] * k * lit) + 14 + alb[0] * SUN[0] * sun * 0.9;
  const gg = alb[1] * (0.24 + GREEN[1] * k * lit) + 22 + alb[1] * SUN[1] * sun * 0.9;
  const b = alb[2] * (0.24 + GREEN[2] * k * lit) + 18 + alb[2] * SUN[2] * sun * 0.9;
  return [tone(r), tone(gg), tone(b)];
}

/** A shape filled with a gradient from its waft-facing side (lit green) to its far side (cool dark), its sun side
 *  rimmed warm, an ink line round it. */
function litFill(ctx: Ctx, p: Path2D, cx: number, cy: number, r: number, alb: RGB, o: { ink?: number; sun?: number; lw?: number } = {}): void {
  const dx = KC[0] - cx;
  const dy = KC[1] - cy;
  const dl = Math.hypot(dx, dy) || 1;
  const ux = dx / dl;
  const uy = dy / dl;
  const g = ctx.createLinearGradient(cx + ux * r, cy + uy * r, cx - ux * r, cy - uy * r);
  g.addColorStop(0, css(lightUp(alb, 1, cx, cy)));
  g.addColorStop(0.45, css(lightUp(alb, 0.75, cx, cy)));
  g.addColorStop(0.6, css(lightUp(alb, 0.12, cx, cy)));
  g.addColorStop(1, css(lightUp(alb, 0, cx, cy)));
  ctx.fillStyle = g;
  ctx.fill(p);
  if (o.sun) {
    ctx.save();
    ctx.clip(p);
    ctx.strokeStyle = css(mixc(alb, [255, 200, 130], 0.6), 0.55 * o.sun);
    ctx.lineWidth = 3;
    ctx.translate(2, 0);
    ctx.stroke(p);
    ctx.restore();
  }
  if (o.ink !== 0) {
    ctx.strokeStyle = rgba(INK, o.ink ?? 0.85);
    ctx.lineWidth = o.lw ?? 1.3;
    ctx.stroke(p);
  }
}

// ——— the market under the trees ———

/** The trunks: a plane tree's peeling camouflage bark (cream, olive and grey patches). */
const TRUNKS = [
  { x: 34, w: 30 },
  { x: 536, w: 26 },
];

function backdrop(ctx: Ctx): void {
  pixels(ctx, { x: 0, y: 0, w: W, h: H }, (x, y, o) => {
    // the far square through the trees: warm low sun haze at the left, going to green shade at the right
    const t = x / W;
    let c: RGB = mixc([150, 120, 70], [40, 70, 50], smooth(0, 0.6, t));
    c = mixc(c, [24, 44, 34], smooth(40, 200, y) * 0.6);
    // far foliage blobs
    const f = fbm(x * 0.018, y * 0.03, 4);
    c = mixc(c, [30, 56, 34], smooth(0.45, 0.6, f) * smooth(160, 0, y));
    // sun flecks through the leaves at the left
    if (fbm(x * 0.06 + 9, y * 0.06, 3) > 0.68 && x < 200 && y < 170) c = mixc(c, [255, 214, 150], 0.35 * (1 - t * 2));
    // the far stalls' shapes, dim, low down
    if (y > 150 && y < 240) {
      const k = Math.floor(x / 70);
      const top = 150 + hash(k, 3) * 30;
      if (y > top) c = mixc(c, mixc([60, 50, 40], [40, 60, 70], hash(k, 4)), 0.5);
      if (y > top && y < top + 6) c = mixc(c, hash(k, 5) > 0.5 ? [180, 60, 50] : [200, 180, 90], 0.45);
    }
    // the trunks
    for (const tr of TRUNKS) {
      const d = (x - tr.x) / tr.w;
      if (Math.abs(d) < 1 && y < CLOTH + 10) {
        const p = fbm(x * 0.07, y * 0.025, 3);
        let bark: RGB = p > 0.55 ? [190, 182, 150] : p > 0.45 ? [120, 120, 90] : [90, 96, 84];
        // round
        const sh = Math.sqrt(1 - d * d);
        bark = [bark[0] * (0.35 + 0.65 * sh), bark[1] * (0.35 + 0.65 * sh), bark[2] * (0.35 + 0.65 * sh)];
        // the sun on its left side
        if (d < -0.3) bark = mixc(bark, [255, 200, 140], 0.25 * (1 - (d + 1) / 0.7));
        c = mixc(bark, [20, 30, 24], 0.1);
      }
    }
    // the ground at the very bottom (under the counters)
    if (y > 284) c = mixc(c, [20, 24, 18], 0.7);
    o[0] = c[0];
    o[1] = c[1];
    o[2] = c[2];
    o[3] = 1;
  });
}

/** The low sun's shafts through the trees from the left: warm, soft and weak (never as bright as the waft). */
function sunShafts(ctx: Ctx): void {
  softly(ctx, { x: 0, y: 0, w: W, h: H }, (c) => {
    c.globalCompositeOperation = 'lighter';
    for (const [y0, w, a] of [[30, 26, 0.12], [80, 18, 0.1], [118, 30, 0.08]] as const) {
      const g = c.createLinearGradient(0, 0, 360, 0);
      g.addColorStop(0, rgba('#ffd090', a));
      g.addColorStop(1, rgba('#ffd090', 0));
      c.fillStyle = g;
      c.beginPath();
      c.moveTo(0, y0);
      c.lineTo(360, y0 + 120);
      c.lineTo(360, y0 + 120 + w * 1.6);
      c.lineTo(0, y0 + w);
      c.closePath();
      c.fill();
    }
  }, 0.25);
}

/** The next stall at the right: its striped awning's edge and a crate under the bucket. */
function nextStall(ctx: Ctx): void {
  // the awning's scalloped edge, red and cream, across the top right
  for (let i = 0; i < 6; i++) {
    const x = 380 + i * 32;
    const p = new Path2D();
    p.moveTo(x, 0);
    p.lineTo(x + 32, 0);
    p.lineTo(x + 32, 22);
    p.quadraticCurveTo(x + 16, 36, x, 22);
    p.closePath();
    litFill(ctx, p, x + 16, 18, 22, i % 2 ? [228, 214, 180] : [190, 56, 46], { sun: 0 });
  }
  // its corner post, rising from its counter to the awning
  const post = new Path2D();
  post.rect(364, 0, 12, BK.y + BK.h);
  litFill(ctx, post, 370, 120, 10, [70, 50, 34]);
  // its counter: bare planks, a different stall from the pizza's cloth, a dark gap between
  const top = BK.y + BK.h - 6;
  const cr = new Path2D();
  cr.rect(360, top, 220, H - top + 4);
  litFill(ctx, cr, 440, top + 20, 60, [150, 110, 70]);
  ctx.fillStyle = rgba('#e8ffb0', 0.35);
  ctx.fillRect(360, top, 220, 2.4);
  ctx.strokeStyle = rgba(INK, 0.6);
  ctx.lineWidth = 1;
  for (const yy of [top + 12, top + 26]) {
    ctx.beginPath();
    ctx.moveTo(360, yy);
    ctx.lineTo(W, yy);
    ctx.stroke();
  }
}

/** A plane leaf: five pointed lobes, its veins from the stalk; seen from below (the underside lit green by the waft
 *  where it's near, the sun warm through the far ones). */
function planeLeaf(ctx: Ctx, x: number, y: number, r: number, rot: number): void {
  const p = new Path2D();
  const N = 5;
  const pts: [number, number][] = [];
  for (let i = 0; i <= 60; i++) {
    const a = -Math.PI / 2 + (i / 60) * TAU;
    // lobes at the five tips (the leaf's top three biggest)
    const lobe = Math.abs(Math.cos(((a + Math.PI / 2) * N) / 2)) ** 0.7;
    const base = 0.5 + 0.5 * lobe * (a > Math.PI * 0.3 && a < Math.PI * 0.7 ? 0.3 : 1);
    pts.push([Math.cos(a) * r * base, Math.sin(a) * r * base]);
  }
  pts.forEach(([px, py], i) => (i ? p.lineTo(px, py) : p.moveTo(px, py)));
  p.closePath();
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  const g = glowOf(x, y, 120);
  const under: RGB = mixc([60, 96, 40], [190, 255, 110], sat(g * 1.4));
  const gr = ctx.createRadialGradient(0, r * 0.4, 0, 0, 0, r);
  gr.addColorStop(0, css(mixc(under, [255, 255, 200], g * 0.3)));
  gr.addColorStop(1, css(mixc(under, [20, 40, 26], 0.5)));
  ctx.fillStyle = gr;
  ctx.fill(p);
  // the veins
  ctx.strokeStyle = css(mixc(under, [255, 255, 220], 0.35), 0.8);
  ctx.lineWidth = 0.9;
  for (let i = 0; i < N; i++) {
    const a = -Math.PI / 2 + (i / N) * TAU;
    ctx.beginPath();
    ctx.moveTo(0, r * 0.35);
    ctx.lineTo(Math.cos(a) * r * 0.85, Math.sin(a) * r * 0.85);
    ctx.stroke();
  }
  ctx.strokeStyle = rgba(INK, 0.7);
  ctx.lineWidth = 1.1;
  ctx.stroke(p);
  ctx.restore();
}

/** The leaves overhead, along the top: their undersides catching the waft. */
const LEAVES: [number, number, number, number][] = [
  [246, -4, 46, 2.9], [306, -10, 54, 3.3], [364, 8, 42, 2.7], [420, -6, 48, 3.6], [470, 20, 34, 2.6],
];

// ——— the garlic ———

/** A garlic bulb: papery white, faint violet streaks down its cloves, its root tuft at the bottom, its neck into the
 *  braid above; lit green on the waft's side and rimmed warm by the sun on the left. */
function bulb(ctx: Ctx, x: number, y: number, r: number, rot: number, seed: number): void {
  // its outline in its own frame (turned with it below)
  const p = new Path2D();
  p.moveTo(0, -r * 1.15);
  p.bezierCurveTo(r * 0.35, -r * 0.8, r * 1.05, -r * 0.5, r * 1.0, r * 0.15);
  p.bezierCurveTo(r * 0.95, r * 0.75, r * 0.4, r * 0.95, 0, r * 0.92);
  p.bezierCurveTo(-r * 0.4, r * 0.95, -r * 0.95, r * 0.75, -r * 1.0, r * 0.15);
  p.bezierCurveTo(-r * 1.05, -r * 0.5, -r * 0.35, -r * 0.8, 0, -r * 1.15);
  p.closePath();
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  const g = glowOf(x, y, 140);
  const dx = KC[0] - x;
  const dy = KC[1] - y;
  const a = Math.atan2(dy, dx) - rot;
  const gr = ctx.createLinearGradient(Math.cos(a) * r, Math.sin(a) * r, -Math.cos(a) * r, -Math.sin(a) * r);
  gr.addColorStop(0, css(mixc([236, 240, 210], [210, 255, 150], g * 0.8)));
  gr.addColorStop(0.5, css(mixc([200, 196, 186], [150, 200, 110], g * 0.5)));
  gr.addColorStop(1, css([70, 76, 80]));
  ctx.fillStyle = gr;
  ctx.fill(p);
  // the cloves' seams and violet streaks
  ctx.clip(p);
  for (let i = -2; i <= 2; i++) {
    const sx = i * r * 0.42;
    ctx.strokeStyle = rgba('#8a6a9a', 0.35 + hash(seed, i + 4) * 0.2);
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(sx * 0.3, -r);
    ctx.quadraticCurveTo(sx * 1.3, 0, sx * 0.8, r * 0.9);
    ctx.stroke();
    ctx.strokeStyle = rgba('#3a3a34', 0.4);
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.moveTo(sx * 0.3 + r * 0.2, -r);
    ctx.quadraticCurveTo(sx * 1.3 + r * 0.2, 0, sx * 0.8 + r * 0.2, r * 0.9);
    ctx.stroke();
  }
  // the sun's warm rim on the left
  ctx.strokeStyle = rgba('#ffd9a0', 0.55);
  ctx.lineWidth = 2.4;
  ctx.translate(2, 0);
  ctx.stroke(p);
  // the waft's green rim on the right
  ctx.strokeStyle = rgba('#c8ff70', 0.75);
  ctx.translate(-4, 0);
  ctx.stroke(p);
  ctx.restore();
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.strokeStyle = rgba(INK, 0.85);
  ctx.lineWidth = 1.2;
  ctx.stroke(p);
  // the root tuft
  ctx.strokeStyle = rgba('#c8b890', 0.8);
  ctx.lineWidth = 0.8;
  for (let i = -3; i <= 3; i++) {
    ctx.beginPath();
    ctx.moveTo(i * 1.2, r * 0.9);
    ctx.lineTo(i * 2.2, r * 1.2 + hash(seed, i + 9) * 3);
    ctx.stroke();
  }
  // a glint
  ctx.fillStyle = rgba('#ffffff', 0.55 + g * 0.3);
  ctx.beginPath();
  ctx.ellipse(r * 0.35, -r * 0.3, r * 0.18, r * 0.36, 0.4, 0, TAU);
  ctx.fill();
  ctx.restore();
}

/** The braids: two plaits of garlic hanging from the stall's pole, bulbs in pairs down a braid of dry stems. */
const BRAIDS = [
  { x: 132, top: 6, n: 6, sway: -0.06 },
  { x: 214, top: 0, n: 5, sway: 0.05 },
];

function braids(ctx: Ctx): void {
  // the pole across the top left
  const pole = new Path2D();
  pole.rect(70, -6, 200, 12);
  litFill(ctx, pole, 170, 0, 30, [130, 90, 56], { sun: 0.6 });
  for (const [bi, b] of BRAIDS.entries()) {
    // the braid of stems: a twisted rope down the middle
    const len = b.n * 19;
    ctx.save();
    ctx.lineCap = 'round';
    for (let i = 0; i < b.n * 3; i++) {
      const y0 = b.top + i * (len / (b.n * 3));
      const s = i % 2 ? 1 : -1;
      ctx.strokeStyle = css(mixc([200, 176, 120], [150, 210, 100], glowOf(b.x, y0) * 0.6));
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(b.x - s * 4 + b.sway * y0, y0);
      ctx.lineTo(b.x + s * 4 + b.sway * (y0 + 7), y0 + 7);
      ctx.stroke();
      ctx.strokeStyle = rgba(INK, 0.6);
      ctx.lineWidth = 0.8;
      ctx.stroke();
    }
    ctx.restore();
    // the bulbs, in pairs either side, bigger towards the bottom; the last one alone
    for (let i = 0; i < b.n; i++) {
      const y = b.top + 18 + i * 19;
      const r = 9 + i * 0.9;
      const xx = b.x + b.sway * y;
      if (i === b.n - 1) {
        bulb(ctx, xx, y + 6, r + 2, (hash(bi, i) - 0.5) * 0.3, bi * 10 + i);
      } else {
        bulb(ctx, xx - r * 0.9, y, r, -0.35 + (hash(bi, i) - 0.5) * 0.3, bi * 10 + i);
        bulb(ctx, xx + r * 0.9, y + 4, r, 0.35 + (hash(bi, i + 5) - 0.5) * 0.3, bi * 10 + i + 50);
      }
    }
  }
}

// ——— the pizza on its cloth ———

/** The striped cloth: a Provençal print (ochre and blue stripes with a small flower in the blue), a band along the
 *  bottom, its front edge hanging over the counter. */
function cloth(ctx: Ctx): void {
  pixels(ctx, { x: 60, y: CLOTH - 4, w: 300, h: H - CLOTH + 4 }, (x, y, o) => {
    // its top edge, a little wavy, and its right end
    const top = CLOTH + Math.sin(x * 0.05) * 1.5;
    if (y < top || x > 340 + (y - CLOTH) * 0.2) return;
    // perspective: the stripes run back from us, fanning
    const u = (x - 200) / (1 + (y - CLOTH) * 0.012);
    const band = Math.floor((u + 400) / 18);
    let c: RGB = band % 2 ? [214, 168, 58] : [52, 84, 150];
    if (band % 2 === 0 && Math.abs(((u + 400) % 18) - 9) < 2 && Math.abs((y % 10) - 5) < 2) c = [236, 220, 170];
    // the fold over the counter's front edge
    const edge = CLOTH + 22;
    let k: number;
    if (y > edge) k = 0.4;
    else k = 0.5 + 0.5 * smooth(CLOTH, CLOTH + 10, y) * (1 - smooth(edge - 4, edge, y));
    const g = glowOf(x, y);
    c = lightUp(c, k * (0.6 + 0.4 * g), x, y, smooth(160, 60, x) * 0.4);
    if (Math.abs(y - edge) < 0.8) c = mixc(c, [20, 24, 16], 0.6);
    // the pizza's shadow on the cloth
    const sd = Math.hypot((x - PZ.x - 8) / (PZ.rx * 1.05), (y - PZ.y - PZ.ry * 0.7) / (PZ.ry * 1.1));
    if (sd < 1) c = mixc(c, [10, 20, 14], 0.55 * smooth(1, 0.7, sd));
    o[0] = c[0];
    o[1] = c[1];
    o[2] = c[2];
    o[3] = 1;
  });
}

/** Garlic slices on the pizza (its own units: −1…1 across, −1…1 deep). */
const SLICES = Array.from({ length: 16 }, (_, i) => ({ u: (hash(i, 21) - 0.5) * 1.5, v: (hash(i, 22) - 0.5) * 1.4, r: 0.08 + hash(i, 23) * 0.05 }));

/** The pizza seen low: its crust rim, bubbling cheese with roast garlic slices and herbs, the board under it; lit green
 *  from above by the waft rising off it. */
function pizza(ctx: Ctx): void {
  // the board
  const bd = new Path2D();
  bd.ellipse(PZ.x, PZ.y + 6, PZ.rx + 14, PZ.ry + 8, 0, 0, TAU);
  litFill(ctx, bd, PZ.x, PZ.y + 6, PZ.rx, [150, 104, 60], { sun: 0.9 });
  pixels(ctx, { x: PZ.x - PZ.rx - 2, y: PZ.y - PZ.ry - 8, w: PZ.rx * 2 + 4, h: PZ.ry * 2 + 16 }, (x, y, o) => {
    const u = (x - PZ.x) / PZ.rx;
    const v = (y - PZ.y) / PZ.ry;
    const rho = Math.hypot(u, v);
    // the crust's front lip stands up a little
    const lip = Math.hypot(u, (y - PZ.y - 4) / PZ.ry);
    if (rho > 1 && lip > 1) return;
    let c: RGB;
    let k: number;
    if (rho > 0.86 || (lip <= 1 && rho > 1)) {
      // the crust: golden, browned on its top, blistered
      const t = smooth(0.86, 1, rho);
      c = mixc([230, 170, 90], [170, 100, 44], fbm(x * 0.2, y * 0.3, 3) * 0.6);
      if (fbm(x * 0.15 + 4, y * 0.3, 3) > 0.66) c = [80, 40, 18];
      k = 0.9 - 0.5 * t * sat(v + 0.2);
    } else {
      // cheese with sauce peeking, garlic slices, herbs
      const n = fbm(x * 0.15, y * 0.3, 3);
      c = mixc([250, 226, 150], [236, 186, 90], n);
      c = mixc(c, [196, 60, 30], smooth(0.64, 0.72, fbm(x * 0.1 + 3, y * 0.2, 3)) * 0.8);
      if (fbm(x * 0.4, y * 0.8, 2) > 0.74) c = [60, 110, 40];
      for (const s of SLICES) {
        const d = Math.hypot(u - s.u, (v - s.v) * 0.5);
        if (d < s.r) c = mixc([250, 236, 200], [210, 160, 80], smooth(s.r * 0.5, s.r, d));
      }
      k = 0.8 + 0.2 * n;
    }
    c = lightUp(c, k, x, y, smooth(0, -0.9, u) * 0.35);
    if (Math.abs(rho - 1) < 0.03 || (rho > 1 && Math.abs(lip - 1) < 0.04)) c = mixc(c, [30, 16, 8], 0.8);
    o[0] = c[0];
    o[1] = c[1];
    o[2] = c[2];
    o[3] = 1;
  });
  // the waft's light along the far crust's top (a lit rim), the sun's on its near left
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = rgba('#efffb8', 0.75);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(PZ.x, PZ.y, PZ.rx - 2, PZ.ry - 1.5, 0, Math.PI * 1.1, Math.PI * 1.95);
  ctx.stroke();
  ctx.strokeStyle = rgba('#ffd9a0', 0.6);
  ctx.beginPath();
  ctx.ellipse(PZ.x, PZ.y + 3, PZ.rx - 1, PZ.ry, 0, Math.PI * 0.7, Math.PI * 1.0);
  ctx.stroke();
  ctx.restore();
}

// ——— the bucket and the flowers ———

/** A sunflower head: a ring of petals round a dark seed disc, its face tipped (tilt), its petals drooping (wilt). */
function sunflower(ctx: Ctx, x: number, y: number, r: number, rot: number, tilt: number, wilt: number, seed: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(1, tilt);
  const g = glowOf(x, y, 120);
  const N = 14;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * TAU + hash(seed, i) * 0.2;
    // drooping petals hang down
    const droop = wilt * Math.max(0, Math.sin(a)) * 0.9;
    const len = r * (1.05 - wilt * 0.25 * hash(seed, i + 30));
    const ax = Math.cos(a);
    const ay = Math.sin(a) + droop;
    const p = new Path2D();
    p.moveTo(ax * r * 0.45 - ay * r * 0.12, ay * r * 0.45 + ax * r * 0.12);
    p.quadraticCurveTo(ax * len * 0.9 - ay * r * 0.18, ay * len * 0.9 + ax * r * 0.18, ax * len * 1.25, ay * len * 1.25);
    p.quadraticCurveTo(ax * len * 0.9 + ay * r * 0.18, ay * len * 0.9 - ax * r * 0.18, ax * r * 0.45 + ay * r * 0.12, ay * r * 0.45 - ax * r * 0.12);
    p.closePath();
    const lit = 0.5 + 0.5 * Math.max(0, -ay);
    const tip = mixc(mixc([150, 110, 20], [255, 214, 60], lit), [120, 84, 30], wilt * 0.4 * hash(seed, i + 50));
    ctx.fillStyle = css(mixc(tip, [200, 255, 110], g * 0.45 * lit));
    ctx.fill(p);
    ctx.strokeStyle = rgba(INK, 0.7);
    ctx.lineWidth = 0.8;
    ctx.stroke(p);
  }
  const dg = ctx.createRadialGradient(-r * 0.15, -r * 0.15, 0, 0, 0, r * 0.5);
  dg.addColorStop(0, '#6a4a20');
  dg.addColorStop(1, '#24140a');
  ctx.fillStyle = dg;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.48, 0, TAU);
  ctx.fill();
  ctx.fillStyle = rgba('#c8a050', 0.5);
  for (let i = 0; i < 12; i++) {
    const a = i * 2.4;
    const d = Math.sqrt(i / 12) * r * 0.4;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * d, Math.sin(a) * d, 0.9, 0, TAU);
    ctx.fill();
  }
  ctx.strokeStyle = rgba(INK, 0.85);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.48, 0, TAU);
  ctx.stroke();
  ctx.restore();
}

/** A stem from (x0, y0) bending over to (x1, y1) (a wilting curve), with a limp leaf. */
function stem(ctx: Ctx, x0: number, y0: number, cx: number, cy: number, x1: number, y1: number, leaf = 0): void {
  ctx.save();
  ctx.lineCap = 'round';
  const g = glowOf(cx, cy, 120);
  ctx.strokeStyle = rgba(INK, 0.85);
  ctx.lineWidth = 4.2;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.quadraticCurveTo(cx, cy, x1, y1);
  ctx.stroke();
  ctx.strokeStyle = css(mixc([70, 110, 40], [170, 240, 90], g));
  ctx.lineWidth = 2.6;
  ctx.stroke();
  if (leaf) {
    const lx = (x0 + 2 * cx) / 3;
    const ly = (y0 + 2 * cy) / 3;
    const p = new Path2D();
    p.moveTo(lx, ly);
    p.quadraticCurveTo(lx + leaf * 14, ly - 2, lx + leaf * 20, ly + 14);
    p.quadraticCurveTo(lx + leaf * 8, ly + 10, lx, ly);
    p.closePath();
    litFill(ctx, p, lx + leaf * 10, ly + 6, 12, [80, 130, 50], { lw: 1 });
  }
  ctx.restore();
}

/** The flowers in the bucket: sunflowers hanging their heads in the waft (one, the drooping sprite's, apart), a few
 *  petals fallen on the crate. Each: its stem's start in the bucket, bend, head, size, tip and wilt. */
const FLOWERS = [
  { x0: 402, cx: 376, cy: 100, x1: 354, y1: 186, r: 23, rot: 1.6, tilt: 0.45, wilt: 1, leaf: -1 },
  { x0: 428, cx: 472, cy: 104, x1: 484, y1: 190, r: 24, rot: -1.55, tilt: 0.45, wilt: 0.95, leaf: 1 },
  { x0: 436, cx: 494, cy: 160, x1: 498, y1: 224, r: 19, rot: -1.6, tilt: 0.4, wilt: 1, leaf: 0 },
];
/** The one that droops in the beat: its stem's start, the pivot where it bends, its head. */
const DROOP = { x0: 416, px: 416, py: 140, x1: 396, y1: 116, r: 24 };

function bucket(ctx: Ctx): void {
  const { x, y, rx, h } = BK;
  // the zinc pail: tapering down, ridged, lit green on its waft side, a dark mouth
  const p = new Path2D();
  p.moveTo(x - rx, y);
  p.lineTo(x - rx * 0.78, y + h);
  p.quadraticCurveTo(x, y + h + 8, x + rx * 0.78, y + h);
  p.lineTo(x + rx, y);
  p.closePath();
  litFill(ctx, p, x, y + h / 2, rx, [150, 160, 166], { sun: 0.7 });
  ctx.save();
  ctx.clip(p);
  ctx.strokeStyle = rgba('#e0ffe0', 0.35);
  ctx.lineWidth = 1.4;
  for (const yy of [y + 14, y + 34]) {
    ctx.beginPath();
    ctx.moveTo(x - rx, yy);
    ctx.quadraticCurveTo(x, yy + 6, x + rx, yy);
    ctx.stroke();
  }
  // a hard specular down its left, from the waft
  ctx.fillStyle = rgba('#f0ffd8', 0.5);
  ctx.fillRect(x - rx * 0.55, y, 5, h);
  ctx.restore();
  const m = new Path2D();
  m.ellipse(x, y, rx, 8, 0, 0, TAU);
  ctx.fillStyle = '#121a10';
  ctx.fill(m);
  ctx.strokeStyle = css([200, 220, 200]);
  ctx.lineWidth = 2;
  ctx.stroke(m);
  L.contact(ctx, x, y + h + 2, rx * 0.95, 5, 0.95);
}

function flowers(ctx: Ctx): void {
  for (const f of FLOWERS) stem(ctx, f.x0, BK.y + 2, f.cx, f.cy, f.x1, f.y1, f.leaf);
  stem(ctx, DROOP.x0, BK.y + 2, DROOP.px + 4, DROOP.py + 30, DROOP.px, DROOP.py, 0);
  for (const [i, f] of FLOWERS.entries()) sunflower(ctx, f.x1, f.y1 + f.r * 0.4, f.r, f.rot, f.tilt, f.wilt, i + 1);
  // fallen petals on the crate's top and the cloth
  for (let i = 0; i < 14; i++) {
    const px = BK.x - 70 + hash(i, 41) * 140;
    const py = BK.y + BK.h - 2 + hash(i, 42) * 14;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(hash(i, 43) * TAU);
    ctx.fillStyle = css([210, 170, 50]);
    ctx.beginPath();
    ctx.ellipse(0, 0, 7, 2.6, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = rgba(INK, 0.6);
    ctx.lineWidth = 0.6;
    ctx.stroke();
    ctx.restore();
  }
}

/** The drooping sunflower's head and the top of its stem (the sprite): its head nodding down round the bend. */
function droopFlower(ctx: Ctx): void {
  stem(ctx, DROOP.px, DROOP.py, DROOP.px - 2, DROOP.py - 18, DROOP.x1 + 4, DROOP.y1 + 10);
  sunflower(ctx, DROOP.x1, DROOP.y1, DROOP.r, 0.95, 0.65, 0.75, 7);
}
/** The droop sprite's box: the head and the stem's top above the pivot, with room for the petals. */
const DROOP_BOX = { x: DROOP.x1 - DROOP.r * 1.8, y: DROOP.y1 - DROOP.r * 1.6, w: DROOP.r * 3.6, h: DROOP.py - DROOP.y1 + DROOP.r * 2 };

// ——— the waft ———

/** The waft's lobes (x, y, r) and how far forward each sits (later ones in front): a rolling cloud, its tail rising
 *  off the pizza at the left, its head rolling down over the bucket at the right; wider than tall. */
const LOBES: [number, number, number][] = [
  [262, 184, 22],
  [294, 144, 40],
  [350, 102, 50],
  [414, 110, 44],
  [456, 148, 28],
  [330, 168, 36],
  [394, 158, 40],
];

/** The broad dome the lobes sit on. */
const DOME = { x: 350, y: 140, rx: 135, ry: 72 };

/** The lobes back to front: the higher ones behind the lower. */
const ORDER = [...LOBES.entries()].sort((p, q) => p[1][1] - q[1][1]);

/** A lobe's radius at angle a: a little uneven (gas, not a ball). */
const lobeR = (r: number, i: number, a: number): number => r * (1 + 0.03 * Math.sin(3 * a + i * 1.7) + 0.02 * Math.sin(5 * a + i * 2.9));
function lobePath(p: Path2D, x: number, y: number, r: number, i: number): void {
  for (let k = 0; k <= 48; k++) {
    const a = (k / 48) * TAU;
    const rr = lobeR(r, i, a);
    if (k) p.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    else p.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  p.closePath();
}

/** Tendrils of gas curling off the waft's edge: each from a root inside a lobe, heading out and curling over, thick at
 *  the root and tapering to a point. */
const TENDRILS: { x: number; y: number; a: number; len: number; curl: number; w: number }[] = [
  { x: 272, y: 118, a: -2.3, len: 78, curl: 4.4, w: 13 },
  { x: 380, y: 72, a: -1.6, len: 70, curl: 4.2, w: 12 },
  { x: 462, y: 112, a: -0.5, len: 72, curl: -4.2, w: 12 },
  { x: 248, y: 196, a: 2.9, len: 50, curl: 3.6, w: 10 },
];
/** The plume of gas rising off the pizza into the waft's tail: its foot on the pizza, its top in the tail, and its half
 *  widths there. */
const PLUME = { x0: PZ.x + 22, y0: PZ.y - 8, w0: 32, x1: 262, y1: 186, w1: 20 };

/** The plume: soft, no ink, faint where it leaves the pizza and thickening as it rises into the waft, with a few pale
 *  wavy currents up it. */
function plume(ctx: Ctx): void {
  const { x0, y0, w0, x1, y1, w1 } = PLUME;
  const p = new Path2D();
  p.moveTo(x0 - w0, y0);
  p.bezierCurveTo(x0 - w0 * 0.4, y0 - 20, x1 - w1 * 1.4, y1 + 16, x1 - w1, y1);
  p.lineTo(x1 + w1, y1);
  p.bezierCurveTo(x1 + w1 * 0.6, y1 + 18, x0 + w0 * 0.8, y0 - 14, x0 + w0, y0);
  p.quadraticCurveTo(x0, y0 + 6, x0 - w0, y0);
  p.closePath();
  ctx.save();
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  g.addColorStop(0, rgba('#e4ffa0', 0.8));
  g.addColorStop(0.55, rgba('#b0e458', 0.6));
  g.addColorStop(1, rgba('#9ad848', 0.85));
  ctx.fillStyle = g;
  ctx.fill(p);
  ctx.clip(p);
  ctx.lineCap = 'round';
  ctx.strokeStyle = rgba('#f4ffc8', 0.7);
  ctx.lineWidth = 2.2;
  for (const f of [-0.6, -0.2, 0.2, 0.6]) {
    ctx.beginPath();
    for (let i = 0; i <= 16; i++) {
      const t = i / 16;
      const x = x0 + (x1 - x0) * t + f * (w0 + (w1 - w0) * t) + Math.sin(t * 7 + f * 3) * 3;
      const y = y0 + (y1 - y0) * t;
      if (i) ctx.lineTo(x, y);
      else ctx.moveTo(x, y);
    }
    ctx.stroke();
  }
  ctx.restore();
}

function tendrilPath(t: (typeof TENDRILS)[number]): { p: Path2D; x0: number; y0: number; x1: number; y1: number } {
  const N = 28;
  const c: [number, number, number][] = [];
  let x = t.x;
  let y = t.y;
  for (let i = 0; i <= N; i++) {
    const u = i / N;
    const h = t.a + t.curl * u ** 1.6;
    c.push([x, y, h]);
    x += (Math.cos(h) * t.len) / N;
    y += (Math.sin(h) * t.len) / N;
  }
  const lt: [number, number][] = [];
  const rt: [number, number][] = [];
  for (const [i, [px, py, h]] of c.entries()) {
    const w = t.w * (1 - i / N) ** 0.9 + 0.6;
    lt.push([px - Math.sin(h) * w, py + Math.cos(h) * w]);
    rt.push([px + Math.sin(h) * w, py - Math.cos(h) * w]);
  }
  const p = new Path2D();
  [...lt, ...rt.reverse()].forEach(([px, py], i) => (i ? p.lineTo(px, py) : p.moveTo(px, py)));
  p.closePath();
  return { p, x0: t.x, y0: t.y, x1: c[N][0], y1: c[N][1] };
}

/** The waft: one cartoon gas cloud. Its outline (every lobe) stroked thick in a dark green ink first and filled over,
 *  so only the outside edge shows; then each lobe back to front (the higher ones behind), lit from the sun's side, upper
 *  left, pale lime on its crown to olive at its lower right, a thin crease along its lower arc where it overlaps the
 *  one behind; over the whole a broad shade on its lower right third (the big terminator), a core glowing from inside,
 *  curling streaks of brighter gas, and a bright rim just inside the ink. A green haze round it outside (see-through). */
function waftBody(ctx: Ctx): void {
  const all = new Path2D();
  for (const [i, [x, y, r]] of LOBES.entries()) lobePath(all, x, y, r, i);
  ctx.save();
  // the haze round it: the gas thinning out past its edge (see-through)
  ctx.globalCompositeOperation = 'lighter';
  for (const [x, y, r] of LOBES) glowAt(ctx, x, y, r * 1.7, '#8ce03a', 0.09);
  ctx.restore();
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.strokeStyle = rgba('#b8f070', 0.22);
  ctx.lineWidth = 9;
  ctx.stroke(all);
  ctx.strokeStyle = rgba('#122a08', 0.72);
  ctx.lineWidth = 2.8;
  ctx.stroke(all);
  ctx.fillStyle = '#6aa82a';
  ctx.fill(all);
  ctx.clip(all);
  for (const [i, [x, y, r]] of ORDER) {
    const lg = ctx.createLinearGradient(x - r * 0.55, y - r * 0.8, x + r * 0.45, y + r * 0.9);
    lg.addColorStop(0, '#e6ffa0');
    lg.addColorStop(0.32, '#b4ea5a');
    lg.addColorStop(0.58, '#7cc032');
    lg.addColorStop(0.62, '#5a9826');
    lg.addColorStop(1, '#2e5a16');
    ctx.fillStyle = lg;
    const lp = new Path2D();
    lobePath(lp, x, y, r, i);
    ctx.fill(lp);
    // the crease along its lower arc
    ctx.strokeStyle = rgba('#163208', 0.7);
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (let k = 0; k <= 20; k++) {
      const a = 0.25 + (k / 20) * 2.35;
      const rr = lobeR(r, i, a) - 0.6;
      if (k) ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
      else ctx.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    ctx.stroke();
  }
  // a cool teal rim just inside its outline (the gas thinning at its edge)
  ctx.strokeStyle = rgba('#5ad0a8', 0.35);
  ctx.lineWidth = 10;
  ctx.stroke(all);
  // the big terminator: the lower right third of the whole waft in shade
  ctx.globalCompositeOperation = 'multiply';
  const sh = ctx.createLinearGradient(DOME.x - DOME.rx * 0.6, DOME.y - DOME.ry * 0.9, DOME.x + DOME.rx * 0.7, DOME.y + DOME.ry * 1.1);
  sh.addColorStop(0, '#ffffff');
  sh.addColorStop(0.5, '#ffffff');
  sh.addColorStop(0.62, '#8aa080');
  sh.addColorStop(1, '#4a5a48');
  ctx.fillStyle = sh;
  ctx.fillRect(DOME.x - 220, DOME.y - 140, 440, 280);
  // the core glowing from inside, and curling streaks of brighter gas
  ctx.globalCompositeOperation = 'lighter';
  glowAt(ctx, KC[0], KC[1], 84, '#c8ff70', 0.55, 0.8);
  glowAt(ctx, KC[0], KC[1], 40, '#fbffe0', 0.45, 0.8);
  // currents in the gas: soft pale spirals turning inside it
  ctx.lineCap = 'round';
  for (const [x, y, r, a0, sp] of [[318, 128, 26, 2.6, 1], [396, 112, 30, 3.4, -1], [372, 160, 22, 0.4, 1], [280, 170, 16, 3, -1]] as const) {
    ctx.strokeStyle = rgba('#f0ffc0', 0.4);
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    for (let k = 0; k <= 30; k++) {
      const u = k / 30;
      const a = a0 + sp * u * 4.2;
      const rr = r * (1 - 0.65 * u);
      if (k) ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.7);
      else ctx.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.7);
    }
    ctx.stroke();
  }
  ctx.restore();
}

/** The cartoon stink lines in the waft over the flowers: wavy, pale. */
function stinkLines(ctx: Ctx): void {
  ctx.save();
  ctx.lineCap = 'round';
  for (const [x0, y0] of [[376, 118], [420, 92], [468, 118]] as const) {
    for (const [col, lw] of [[rgba('#0c1c06', 0.75), 4.2], [rgba('#f0ffc0', 0.95), 2]] as const) {
      ctx.strokeStyle = col;
      ctx.lineWidth = lw;
      ctx.beginPath();
      for (let i = 0; i <= 16; i++) {
        const t = i / 16;
        const x = x0 + Math.sin(t * Math.PI * 2.5) * 5;
        const y = y0 - t * 40;
        if (i) ctx.lineTo(x, y);
        else ctx.moveTo(x, y);
      }
      ctx.stroke();
    }
  }
  ctx.restore();
}

/** The waft on its own layer, then laid over the picture see-through: nearly solid at its lit core, thinning towards
 *  its edges so the leaves and the next stall show through (gas, not a balloon). */
function waft(ctx: Ctx): void {
  plume(ctx);
  const [c, x] = makeCanvas(ctx.canvas.width, ctx.canvas.height);
  x.setTransform(ctx.getTransform());
  waftBody(x);
  x.globalCompositeOperation = 'destination-in';
  const m = x.createRadialGradient(KC[0], KC[1] + 10, 0, KC[0], KC[1] + 10, 190);
  m.addColorStop(0, rgba('#000000', 1));
  m.addColorStop(0.35, rgba('#000000', 0.95));
  m.addColorStop(0.7, rgba('#000000', 0.62));
  m.addColorStop(1, rgba('#000000', 0.2));
  x.fillStyle = m;
  x.fillRect(KC[0] - 400, KC[1] - 400, 800, 800);
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(c, 0, 0);
  ctx.restore();
  c.width = 0;
  c.height = 0;
  // the wisps curling off it: no ink, coming out of the body, thinning to nothing at their tips
  ctx.save();
  for (const t of TENDRILS.map(tendrilPath)) {
    const tg = ctx.createLinearGradient(t.x0, t.y0, t.x1, t.y1);
    tg.addColorStop(0, rgba('#b8ec60', 0));
    tg.addColorStop(0.18, rgba('#b8ec60', 0.85));
    tg.addColorStop(0.65, rgba('#d4f88a', 0.5));
    tg.addColorStop(1, rgba('#e8ffb8', 0));
    ctx.fillStyle = tg;
    ctx.fill(t.p);
    const eg = ctx.createLinearGradient(t.x0, t.y0, t.x1, t.y1);
    eg.addColorStop(0, rgba('#f4ffd0', 0));
    eg.addColorStop(0.25, rgba('#f4ffd0', 0.6));
    eg.addColorStop(1, rgba('#f4ffd0', 0));
    ctx.strokeStyle = eg;
    ctx.lineWidth = 1.2;
    ctx.stroke(t.p);
  }
  ctx.restore();
}

// ——— the picture ———

function world(ctx: Ctx): void {
  backdrop(ctx);
  sunShafts(ctx);
  L.surround(ctx, 0.75);
  nextStall(ctx);
  // the waft's glow on everything round it, under the props
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  glowAt(ctx, KC[0], KC[1] + 10, 230, '#7ad030', 0.13, 0.8);
  ctx.restore();
  for (const [x, y, r, rot] of LEAVES) planeLeaf(ctx, x, y, r, rot);
  braids(ctx);
  cloth(ctx);
  L.contact(ctx, PZ.x + 6, PZ.y + PZ.ry + 6, PZ.rx * 1.1, 10, 1);
  pizza(ctx);
  bucket(ctx);
  // the green light thrown on the pizza and the bucket from above
  L.pool(ctx, PZ.x + 20, PZ.y - 4, 90, 20, 0.2);
  L.pool(ctx, BK.x - 10, BK.y + 10, 60, 30, 0.16);
  // the waft's own bloom behind it, then the waft; the flowers wilting in front of its lower edge
  L.bloom(ctx, 0.35, 70);
  waft(ctx);
  flowers(ctx);
  stinkLines(ctx);
}

// ——— the ambient: what keeps moving between the droops (loops never pause) ———

/** The breath's way up: off the pizza, up the plume into the waft's tail and on into its body (a cubic). */
const BREATH: [number, number][] = [[PLUME.x0, PLUME.y0 - 2], [PLUME.x0 + 4, PLUME.y0 - 30], [PLUME.x1 - 6, PLUME.y1 + 8], [PLUME.x1 + 30, PLUME.y1 - 34]];
const breathAt = (t: number): [number, number] => {
  const q = 1 - t;
  const [a, b, c, d] = BREATH;
  return [q * q * q * a[0] + 3 * q * q * t * b[0] + 3 * q * t * t * c[0] + t * t * t * d[0], q * q * q * a[1] + 3 * q * q * t * b[1] + 3 * q * t * t * c[1] + t * t * t * d[1]];
};
/** Wisps curling up off the waft's top and drifting right in the breeze: where each leaves the cloud. */
const WISPS: [number, number][] = [[350, 58], [404, 66], [298, 108], [268, 128], [382, 60]];
/** Sun flecks through the plane leaves on the cloth at the left, swaying as the leaves move in the breeze. */
const FLECKS = Array.from({ length: 14 }, (_, i) => ({ x: 70 + hash(i, 91) * 150, y: CLOTH + 22 + hash(i, 92) * 30, r: 8 + hash(i, 93) * 8, n: 2 + (i % 3), ph: hash(i, 94) }));
/** How far (x, y) is off the pizza and its board: 0 on it, 1 clear (the flecks are on the cloth, faded out at the
 *  board's edge rather than popping). */
const offPizza = (x: number, y: number): number => Math.max(0, Math.min(1, (Math.hypot((x - PZ.x) / (PZ.rx + 12), (y - PZ.y) / (PZ.ry + 10)) - 1) * 4));

/** The ambient: the garlic breath keeps rising off the pizza, swelling up the plume into the waft; the waft's glow
 *  breathes; wisps curl up off its top and drift away on the breeze; and sun flecks through the plane leaves sway on
 *  the cloth. The droop rides on top. */
function garlicAmbient(k: CardLive): RareAmbient {
  const flecks = k.calm ? FLECKS.slice(0, 5) : FLECKS;
  return {
    draw(ctx, p) {
      ctx.save();
      // the waft breathing: its glow swelling and easing
      const br = 0.5 + 0.5 * Math.sin(TAU * 2 * p);
      glowFast(ctx, KC[0], KC[1] + 6, 150, '#8ee040', 0.06 + 0.08 * br);
      glowFast(ctx, KC[0], KC[1], 44, '#e4ffa0', 0.1 + 0.12 * br);
      // the breath rising up the plume: puffs swelling as they go, pale currents running up inside them
      for (let i = 0; i < 6; i++) {
        const t = (((3 * p + i / 6) % 1) + 1) % 1;
        const [x, y] = breathAt(t);
        glowFast(ctx, x + 4 * Math.sin(TAU * (t * 2 + i * 0.3)), y, 10 + 18 * t, '#d0ff78', 0.32 * Math.sin(Math.PI * t));
      }
      ctx.lineCap = 'round';
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 4; i++) {
        const t0 = (((4 * p + i * 0.27) % 1) + 1) % 1;
        const f = (i / 3 - 0.5) * 1.2;
        ctx.strokeStyle = rgba('#f4ffc8', 0.5 * Math.sin(Math.PI * t0));
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        for (let j = 0; j <= 6; j++) {
          const t = Math.min(1, t0 * 0.8 + j * 0.03);
          const [x, y] = breathAt(t * 0.75);
          const px = x + f * (PLUME.w0 + (PLUME.w1 - PLUME.w0) * t) * 0.8 + Math.sin(t * 7 + f * 3) * 3;
          if (j) ctx.lineTo(px, y);
          else ctx.moveTo(px, y);
        }
        ctx.stroke();
      }
      ctx.globalCompositeOperation = 'source-over';
      // the wisps curling off the top, drifting right and thinning
      for (let i = 0; i < WISPS.length; i++) {
        const [wx, wy] = WISPS[i];
        const q = (((p + i / WISPS.length) % 1) + 1) % 1;
        const a = Math.sin(Math.PI * q) * (1 - 0.3 * q);
        const x0 = wx + q * 30;
        const y0 = wy - q * 40;
        ctx.strokeStyle = rgba('#d4f880', 0.8 * a);
        ctx.lineWidth = 3.8 - 2 * q;
        ctx.beginPath();
        for (let j = 0; j <= 12; j++) {
          const t = j / 12;
          const x = x0 + Math.sin(t * Math.PI * 2.2 + TAU * q + i) * (4 + 4 * q) + t * 6;
          const y = y0 - t * (16 + 10 * q);
          if (j) ctx.lineTo(x, y);
          else ctx.moveTo(x, y);
        }
        ctx.stroke();
        glowFast(ctx, x0 + 2, y0 - 8, 12 + 8 * q, '#b8ec60', 0.2 * a);
      }
      // the sun flecks on the cloth
      for (const f of flecks) {
        const sx = f.x + 5 * Math.sin(TAU * (f.n * p + f.ph));
        const sy = f.y + 1.2 * Math.sin(TAU * (f.n * p + f.ph) * 2);
        const a = 0.8 * offPizza(sx, sy) * (0.62 + 0.38 * Math.max(0, Math.sin(TAU * ((f.n + 1) * p + f.ph * 1.7))));
        if (a <= 0.01) continue;
        ctx.save();
        ctx.translate(sx, sy);
        ctx.scale(1, 0.4);
        glowFast(ctx, 0, 0, f.r, '#ffc870', a);
        ctx.restore();
      }
      ctx.restore();
    },
  };
}

export const GARLIC_CARD: CardSceneSpec = {
  id: 'garlic',
  frame: 'window',
  motion: 'idle',
  focus: { x: 316, y: 156, r: 120 },
  budget: RARE_BUDGET,
  layers: [
    { id: 'world', draw: (ctx) => world(ctx) },
    { id: 'droop', motion: 'sprite', box: DROOP_BOX, draw: (ctx) => droopFlower(ctx) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.1, cool: 0.32, sat: 0.06 }),
  shade: L.shade({ w: W, h: H }, 0.6, 0.42),
};

registerCardScene(
  GARLIC_CARD,
  rareLive({
    loop: 5,
    at: 1,
    dur: 3,
    sprites: { droop: 1 },
    ambient: garlicAmbient,
    setup(k) {
      const dr = k.sprite('droop');
      dr.pivot = [DROOP.px, DROOP.py];
      return {
        beat(u) {
          // the sunflower nods over as it reaches it, and lifts again slowly
          dr.rotation = -0.85 * bump(u, 0.55);
        },
        draw(ctx, u) {
          // a fresh curl rising off the pizza
          const t = u * 1.4;
          if (t < 1) {
            const a = Math.sin(t * Math.PI);
            glowFast(ctx, PZ.x + 10 + 40 * t, PZ.y - 20 - 60 * t, 16 + 10 * t, '#b8ff60', 0.45 * a);
          }
          // the glow over the flowers as the waft reaches them
          const g = bump(u, 0.5);
          if (g > 1e-3) glowFast(ctx, BK.x - 10, BK.y - 40, 70, '#a0ff40', 0.3 * g);
        },
      };
    },
  }),
);
