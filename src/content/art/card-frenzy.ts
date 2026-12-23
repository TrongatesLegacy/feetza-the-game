// Frenzy's card (Rare: a still and one idle beat; the feet budget re-gate's FR5, the sewing machine; painted in Rare
// batch 26, finished in batch 27, 2026-12-17). The card gives a chance to hit twice and a little more speed, so: in a
// tailor's shop at night an old black-and-gold sewing machine runs flat out, framed close on its head and needle (the
// needle bar about a third of the clear band, the arm and pillar running out of the right edge, the spool on its pin
// spinning on top), its needle a blur hammering double stitches (big slanted gold pairs) across a band of pizza-red
// cloth. Where the needle meets the cloth is the brightest point in the picture. Every few seconds the needle strikes
// twice, each a flash and a ring across the cloth, and a new pair of stitches appears. No foot (no treadle, no pedal,
// no presser foot).
//
// Lit with the kit's lighting pass (keyLight): the one light is the machine's own small brass lamp, clamped under the
// arm beside the head, warm amber on the needle bar, the gold decals, the steel and the cloth under the needle; the
// japanned black falls off into the shop's plum dark, rimmed cool by the night. Bolts of cloth at the left edge, dim.
// The machine is painted pixel by pixel: one silhouette (head, arm and pillar, filleted) bevelled into a rounded casting,
// black enamel with a sharp lamp highlight and a broad sheen, gold decals (scrolls, a laurel medallion with a slice)
// laid into it, a chrome faceplate; the bed a slab with its top and front faces, a gold band and a steel slide plate.
//
// Far to near: the shop, the machine, the cloth and its stitches, the needle's blur (still); the needle and the newest
// pair's two stitches (sprites). Live: the strike's flash and ring (top); all loop the needle keeps running, its point
// flaring as it goes in, the spool's glint races round, the thread shivers and dust drifts in the lamp (the ambient:
// loops never pause).

import { type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { type Box, glowAt, glowFast } from '../../art/scene/kit';
import { softly } from '../../art/scene/paint';
import { RARE_BUDGET, type RareAmbient, ambientMotes, flash, rareLive, rise } from '../../art/scene/rare';
import { twinkle } from '../../art/scene/treasure';
import { type Ctx, makeCanvas, rgba } from '../../art/util';
import { type CardLive, registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
const TAU = Math.PI * 2;

/** The machine is painted in its own units and shown close up, framed on the head and needle (the needle bar about a
 *  third of the clear band, the arm and pillar running out of the right edge): T maps its units to the card's (the
 *  needle's point, NEEDLE, to NC), zoom sets a context to draw in them. */
const Z = 1.6;
const NC: [number, number] = [250, 240];
const PV: [number, number] = [(NC[0] - 194 * Z) / (1 - Z), (NC[1] - 211 * Z) / (1 - Z)];
const T = (x: number, y: number): [number, number] => [PV[0] + (x - PV[0]) * Z, PV[1] + (y - PV[1]) * Z];
/** The card's right and bottom edges in machine units (what of the machine is in the picture). */
const VIS_RIGHT = PV[0] + (W - PV[0]) / Z;
const VIS_BOTTOM = PV[1] + (H - PV[1]) / Z;
const TB = (b: { x: number; y: number; w: number; h: number }): { x: number; y: number; w: number; h: number } => {
  const [x, y] = T(b.x, b.y);
  return { x: Math.floor(x), y: Math.floor(y), w: Math.ceil(b.w * Z) + 2, h: Math.ceil(b.h * Z) + 2 };
};
function zoom(ctx: Ctx): void {
  ctx.translate(PV[0] * (1 - Z), PV[1] * (1 - Z));
  ctx.scale(Z, Z);
}
function zoomed(ctx: Ctx, draw: () => void): void {
  ctx.save();
  zoom(ctx);
  draw();
  ctx.restore();
}

/** The lamp's bulb (the one light; machine units): under the arm beside the head, shining down on the needle. */
const LAMP: [number, number] = [238, 158];
const LAMP_C = T(LAMP[0], LAMP[1]);
const L = keyLight({ x: LAMP_C[0], y: LAMP_C[1], col: '#ffa040', reach: 230, dark: '#0a0610', fill: '#2a2844', hot: '#fff0d0', rimCol: '#ffd59a' });
/** The light's height in front of the picture (for the shaders), and its colour (0…1). */
const LZ = 46;
const LC: [number, number, number] = [1, 0.66, 0.3];
/** The cool night fill, from the upper left in front. */
const FILL: [number, number, number] = [0.42, 0.46, 0.72];
const FD: [number, number, number] = (() => {
  const v = [-0.5, -0.65, 0.58];
  const l = Math.hypot(v[0], v[1], v[2]);
  return [v[0] / l, v[1] / l, v[2] / l];
})();

/** Where the needle meets the cloth. */
const NEEDLE: [number, number] = [194, 211];
/** The bed: its top face's back and front edges, its front face's foot. */
const BED = { y0: 194, y1: 224, y2: 248, xb0: 140, xb1: 456, xf0: 126, xf1: 470 };
/** The stitch line's height on the cloth, the stitch pairs' pitch, and the newest pair (by the needle). */
const SY = 211;
const PITCH = 25;
/** The gap between a pair's two stitches. */
const TWIN = 7;
const PAIR0 = NEEDLE[0] + 6;
/** The spool on its pin on the arm. */
const SPOOL = { x: 290, y: 80, r: 12, h: 26 };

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

/** Paint a box pixel by pixel in the context's own resolution: `px(x, y, out)` (card units) fills out[0..3] (rgb
 *  0…255, alpha 0…1); the result is laid over what's painted. */
function pixels(ctx: Ctx, box: Box, px: (x: number, y: number, out: Float32Array) => void): void {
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
      d[q + 3] = out[3] * 255;
    }
  }
  cx.putImageData(img, 0, 0);
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(cv, I0, J0);
  ctx.restore();
  cv.width = cv.height = 0;
}

// ——— light ———

/** The lamp's and the fill's light on a point (x, y) with normal n: [diffuse, sharp highlight, broad sheen, fill]. */
function light(x: number, y: number, nx: number, ny: number, nz: number, shine = 70): [number, number, number, number] {
  const lx = LAMP[0] - x;
  const ly = LAMP[1] - y;
  const ll = Math.hypot(lx, ly, LZ);
  const att = 1 / (1 + (ll / 125) ** 2);
  const l0 = lx / ll;
  const l1 = ly / ll;
  const l2 = LZ / ll;
  const dif = Math.max(0, nx * l0 + ny * l1 + nz * l2) * att;
  const hx = l0;
  const hy = l1;
  const hz = l2 + 1;
  const hl = Math.hypot(hx, hy, hz);
  const ndh = Math.max(0, (nx * hx + ny * hy + nz * hz) / hl);
  const spec = ndh ** shine * att * 2.4;
  const sheen = ndh ** 7 * att;
  const fill = Math.max(0, nx * FD[0] + ny * FD[1] + nz * FD[2]);
  return [dif, spec, sheen, fill];
}

// ——— the machine's casting ———

function sdRoundBox(x: number, y: number, cx: number, cy: number, hw: number, hh: number, r: number): number {
  const qx = Math.abs(x - cx) - hw + r;
  const qy = Math.abs(y - cy) - hh + r;
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
}

function smin(a: number, b: number, k: number): number {
  const h = sat(0.5 + (0.5 * (b - a)) / k);
  return b + (a - b) * h - k * h * (1 - h);
}

/** The head (left), the arm and the pillar (right) as one casting: its signed distance, card units. */
function castD(x: number, y: number): number {
  const head = sdRoundBox(x, y, 184, 130.5, 36, 34.5, 14);
  // the arm swells a little towards the pillar
  const arm = sdRoundBox(x, y, 314, 118 - 2 * smooth(220, 414, x), 124, 22 + 2 * smooth(220, 414, x), 20);
  // the pillar: wider at its foot
  const hw = 26 + 10 * smooth(120, 206, y);
  const pillar = Math.max(Math.abs(x - 410) - hw, 110 - y, y - 200);
  return smin(smin(head, arm, 12), pillar, 20);
}

/** The gold decals' mask (painted once, card units × MS): scrolls, a laurel medallion with a slice, a head ornament. */
const MS = 4;
let decalMask: { w: number; h: number; a: Uint8ClampedArray } | null = null;

function spiral(c: Ctx, cx: number, cy: number, r0: number, a0: number, turns: number, dir: number): void {
  c.beginPath();
  const n = 40;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const r = r0 * (1 - 0.78 * t);
    const a = a0 + dir * t * turns * TAU;
    const px = cx + Math.cos(a) * r;
    const py = cy + Math.sin(a) * r;
    if (i) c.lineTo(px, py);
    else c.moveTo(px, py);
  }
  c.stroke();
}

function leaf(c: Ctx, x: number, y: number, a: number, l: number, w: number): void {
  c.beginPath();
  c.ellipse(x, y, l, w, a, 0, TAU);
  c.fill();
}

/** A scroll from (x0, y) out to (x1, y): a waved stem with leaves along it and a spiral at each end. */
function scroll(c: Ctx, x0: number, x1: number, y: number, amp: number): void {
  const s = Math.sign(x1 - x0);
  c.lineWidth = 1.4;
  c.beginPath();
  for (let i = 0; i <= 30; i++) {
    const t = i / 30;
    const px = x0 + (x1 - x0) * t;
    const py = y + Math.sin(t * TAU * 1.2) * amp * (1 - t * 0.4);
    if (i) c.lineTo(px, py);
    else c.moveTo(px, py);
  }
  c.stroke();
  for (let i = 1; i < 6; i++) {
    const t = i / 6;
    const px = x0 + (x1 - x0) * t;
    const py = y + Math.sin(t * TAU * 1.2) * amp * (1 - t * 0.4);
    const up = Math.cos(t * TAU * 1.2) > 0 ? -1 : 1;
    leaf(c, px + s * 2, py + up * 3.2, s * up * 0.7, 3.6, 1.3);
  }
  c.lineWidth = 1.2;
  spiral(c, x1 - s * 3, y + Math.sin(TAU * 1.2) * amp * 0.6 - 3, 6, s > 0 ? Math.PI : 0, 1.4, s);
}

function paintDecals(c: Ctx): void {
  c.strokeStyle = '#fff';
  c.fillStyle = '#fff';
  c.lineCap = 'round';
  // the medallion on the arm: a laurel ring round a slice
  const mx = 308;
  const my = 118;
  c.lineWidth = 1.6;
  c.beginPath();
  c.ellipse(mx, my, 27, 15, 0, 0, TAU);
  c.stroke();
  c.lineWidth = 0.7;
  c.beginPath();
  c.ellipse(mx, my, 23, 11.5, 0, 0, TAU);
  c.stroke();
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * TAU;
    const px = mx + Math.cos(a) * 30.5;
    const py = my + Math.sin(a) * 17.5;
    leaf(c, px, py, a + Math.PI / 2 + 0.5, 3.2, 1.3);
  }
  // the slice: a wedge, its crust an arc, three pepperoni cut out
  c.beginPath();
  c.moveTo(mx - 12, my - 6);
  c.quadraticCurveTo(mx, my - 11, mx + 12, my - 6);
  c.lineTo(mx, my + 9);
  c.closePath();
  c.fill();
  c.save();
  c.globalCompositeOperation = 'destination-out';
  for (const [px, py] of [[-5, -3], [4, -3], [0, 3]]) {
    c.beginPath();
    c.arc(mx + px, my + py, 2, 0, TAU);
    c.fill();
  }
  c.restore();
  c.lineWidth = 0.8;
  c.beginPath();
  c.moveTo(mx - 10, my - 5);
  c.quadraticCurveTo(mx, my - 9, mx + 10, my - 5);
  c.stroke();
  // the scrolls either side of it
  scroll(c, mx - 34, mx - 92, my, 6);
  scroll(c, mx + 34, mx + 92, my, 6);
  // the head: a lozenge and scrolls down its face
  const hx = 186;
  const hy = 134;
  c.lineWidth = 1.3;
  c.beginPath();
  c.moveTo(hx, hy - 12);
  c.lineTo(hx + 9, hy);
  c.lineTo(hx, hy + 12);
  c.lineTo(hx - 9, hy);
  c.closePath();
  c.stroke();
  leaf(c, hx, hy, 0, 2.4, 2.4);
  c.lineWidth = 1.1;
  spiral(c, hx - 12, hy - 16, 6, 0, 1.3, -1);
  spiral(c, hx + 12, hy - 16, 6, Math.PI, 1.3, 1);
  spiral(c, hx - 12, hy + 16, 6, 0, 1.3, 1);
  spiral(c, hx + 12, hy + 16, 6, Math.PI, 1.3, -1);
  for (let i = 0; i < 4; i++) leaf(c, hx + (i < 2 ? -1 : 1) * 15, hy - 6 + (i % 2) * 12, i < 2 ? 1.2 : -1.2, 3.4, 1.2);
  // the pillar: a tall scroll
  c.lineWidth = 1.3;
  c.beginPath();
  for (let i = 0; i <= 30; i++) {
    const t = i / 30;
    const py = 146 + t * 46;
    const px = 410 + Math.sin(t * TAU * 1.5) * 6;
    if (i) c.lineTo(px, py);
    else c.moveTo(px, py);
  }
  c.stroke();
  for (let i = 1; i < 7; i++) {
    const t = i / 7;
    const py = 146 + t * 46;
    const px = 410 + Math.sin(t * TAU * 1.5) * 6;
    const side = Math.cos(t * TAU * 1.5) > 0 ? 1 : -1;
    leaf(c, px + side * 4, py, side * 0.6 + Math.PI / 2, 3.6, 1.3);
  }
  c.lineWidth = 1.2;
  spiral(c, 416, 142, 6, Math.PI, 1.4, -1);
  spiral(c, 404, 194, 6, 0, 1.4, -1);
}

function decal(x: number, y: number): number {
  if (!decalMask) {
    const w = W * MS;
    const h = H * MS;
    const [cv, c] = makeCanvas(w, h);
    c.scale(MS, MS);
    paintDecals(c);
    const id = c.getImageData(0, 0, w, h).data;
    const a = new Uint8ClampedArray(w * h);
    for (let i = 0; i < w * h; i++) a[i] = id[i * 4 + 3];
    decalMask = { w, h, a };
    cv.width = cv.height = 0;
  }
  const fx = x * MS - 0.5;
  const fy = y * MS - 0.5;
  const i = Math.floor(fx);
  const j = Math.floor(fy);
  if (i < 0 || j < 0 || i >= decalMask.w - 1 || j >= decalMask.h - 1) return 0;
  const u = fx - i;
  const v = fy - j;
  const A = decalMask.a;
  const q = j * decalMask.w + i;
  return ((A[q] * (1 - u) + A[q + 1] * u) * (1 - v) + (A[q + decalMask.w] * (1 - u) + A[q + decalMask.w + 1] * u) * v) / 255;
}

/** A metal's colour lit: enamel, gold or chrome. Writes rgb (0…1) into o. */
function shadeMetal(x: number, y: number, nx: number, ny: number, nz: number, gold: number, chrome: number, o: Float32Array): void {
  const [dif, spec, sheen, fill] = light(x, y, nx, ny, nz);
  const fres = (1 - nz) ** 2;
  // black japanning: a deep blue-black, the lamp's warm sheen and a sharp highlight, the night's cool rim
  let r = 0.028 + dif * 0.1 * LC[0] + sheen * 0.45 * LC[0] + spec * 1.1 * LC[0] + fill * fres * 0.26 * FILL[0] + fill * 0.012;
  let g = 0.03 + dif * 0.1 * LC[1] + sheen * 0.45 * LC[1] + spec * 1.05 * LC[1] + fill * fres * 0.26 * FILL[1] + fill * 0.014;
  let b = 0.042 + dif * 0.1 * LC[2] + sheen * 0.45 * LC[2] + spec * 0.95 * LC[2] + fill * fres * 0.26 * FILL[2] + fill * 0.022;
  // the dim shop above mirrored in the rounded tops: a long glossy streak, warm near the lamp, cool away from it
  const streak = smooth(0.35, 0.6, -ny) * (1 - smooth(0.82, 0.95, -ny)) * nz;
  const nearL = 1 / (1 + (Math.hypot(x - LAMP[0], y - LAMP[1]) / 160) ** 2);
  // and the lamp-lit room in its flat faces, faint, a soft sheen across the casting near the lamp
  const flat = nz ** 6 * nearL * (0.7 + 0.3 * vnoise(x * 0.02, y * 0.05));
  r += flat * 0.09;
  g += flat * 0.055;
  b += flat * 0.03;
  r += streak * (0.1 + 0.16 * nearL);
  g += streak * (0.1 + 0.1 * nearL);
  b += streak * (0.13 + 0.04 * nearL);
  // wear: fine scratches in the japanning
  const scr = smooth(0.9, 0.96, vnoise(x * 0.06 + y * 0.02, y * 1.1)) * 0.05;
  r += scr;
  g += scr;
  b += scr * 1.1;
  if (gold > 0) {
    // gold leaf: worn a little, the lamp's light strong in it, its own warm highlight
    const wear = 0.75 + 0.25 * vnoise(x * 0.5, y * 0.5);
    const gr = (0.1 + dif * 2.0 + sheen * 0.7 + fill * 0.12) * 0.95 * wear + spec * 1.2;
    const gg = (0.07 + dif * 2.0 + sheen * 0.7 + fill * 0.12) * 0.66 * wear + spec * 1.0;
    const gb = (0.03 + dif * 2.0 + sheen * 0.7 + fill * 0.14) * 0.24 * wear + spec * 0.6;
    r = r * (1 - gold) + gr * gold;
    g = g * (1 - gold) + gg * gold;
    b = b * (1 - gold) + gb * gold;
  }
  if (chrome > 0) {
    // nickel plate: the dark shop mirrored in it, the lamp's warmth on the side towards it, a hot highlight
    const env = 0.12 + 0.14 * smooth(0.2, -0.8, ny) + 0.08 * vnoise(x * 0.2, y * 0.05);
    const cr = env * 0.9 + dif * 1.4 * LC[0] + spec * 1.4 + fill * 0.12 * FILL[0];
    const cg = env * 0.9 + dif * 1.4 * LC[1] + spec * 1.3 + fill * 0.12 * FILL[1];
    const cb = env * 1.0 + dif * 1.4 * LC[2] + spec * 1.2 + fill * 0.12 * FILL[2];
    r = r * (1 - chrome) + cr * chrome;
    g = g * (1 - chrome) + cg * chrome;
    b = b * (1 - chrome) + cb * chrome;
  }
  o[0] = r;
  o[1] = g;
  o[2] = b;
}

/** The casting pixel by pixel: bevelled round from its silhouette, enamel with gold decals and pinstripes, the
 *  faceplate chrome, a seam where the head is bolted to the arm. */
function castPx(x: number, y: number, o: Float32Array): void {
  const d = castD(x, y);
  if (d > 1) return;
  const B = 19;
  const hAt = (px: number, py: number) => {
    const e = Math.min(B, Math.max(0, -castD(px, py)));
    return B * Math.sqrt(1 - (1 - e / B) * (1 - e / B));
  };
  const s = 0.7;
  let nx = -(hAt(x + s, y) - hAt(x - s, y)) / (2 * s);
  let ny = -(hAt(x, y + s) - hAt(x, y - s)) / (2 * s);
  let nz = 1;
  const nl = Math.hypot(nx, ny, nz);
  nx /= nl;
  ny /= nl;
  nz /= nl;
  // the gold: the decals, and a pinstripe inset from the edge (not on the faceplate)
  const face = x < 160 ? smooth(160, 156, x) : 0;
  const pin = (1 - smooth(0.4, 1.1, Math.abs(d + 7))) * (1 - face);
  const pin2 = (1 - smooth(0.2, 0.6, Math.abs(d + 10))) * (1 - face) * 0.8;
  const gold = Math.min(1, decal(x, y) + pin + pin2);
  shadeMetal(x, y, nx, ny, nz, gold, face, o);
  // the faceplate's engraving: fine scrolls cut into the nickel
  if (face > 0) {
    const eng = smooth(0.48, 0.52, fbm(x * 0.35, y * 0.22, 3)) * 0.4 * face;
    o[0] *= 1 - eng;
    o[1] *= 1 - eng;
    o[2] *= 1 - eng;
    // its screw
    const sd = Math.hypot(x - 152, y - 128);
    if (sd < 3) {
      const k = 1 - sd / 3;
      o[0] = 0.25 + k * 0.7;
      o[1] = 0.22 + k * 0.6;
      o[2] = 0.2 + k * 0.45;
    }
  }
  // the seam where the head meets the arm, and the arm's oil holes
  const seam = (1 - smooth(0.3, 0.9, Math.abs(x - 221))) * (y > 98 && y < 138 ? 1 : 0) * 0.7;
  let hole = 0;
  for (const hx of [258, 362]) {
    const hd = Math.hypot(x - hx, (y - 100) * 1.6);
    hole = Math.max(hole, 1 - smooth(1.2, 2, hd));
  }
  const dk = Math.max(seam, hole);
  o[0] *= 1 - dk * 0.85;
  o[1] *= 1 - dk * 0.85;
  o[2] *= 1 - dk * 0.85;
  // the ink line round it
  const ink = smooth(-1.6, -0.3, d);
  o[0] = Math.min(255, o[0] * (1 - ink * 0.9) * 255);
  o[1] = Math.min(255, o[1] * (1 - ink * 0.9) * 255);
  o[2] = Math.min(255, o[2] * (1 - ink * 0.9) * 255);
  o[3] = sat(0.5 - d);
}

const CAST_BOX: Box = { x: 144, y: 92, w: 252, h: 112 };

// ——— the bed ———

/** The bed's edges at height y on its top face (it widens towards us). */
const bedX = (y: number): [number, number] => {
  const t = sat((y - BED.y0) / (BED.y1 - BED.y0));
  return [BED.xb0 + (BED.xf0 - BED.xb0) * t, BED.xb1 + (BED.xf1 - BED.xb1) * t];
};

/** The bed pixel by pixel: its top face (enamel, a gold edge line, the steel slide plate by the needle) rounding over
 *  its nose into the front face (a gold band of lozenges between two lines); its ends round. */
function bedPx(x: number, y: number, o: Float32Array): void {
  if (y < BED.y0 - 1 || y > BED.y2 + 1) return;
  let nx = 0;
  let ny: number;
  let nz: number;
  let gold = 0;
  let chrome = 0;
  let x0: number;
  let x1: number;
  if (y < BED.y1) {
    [x0, x1] = bedX(y);
    // the top face, tipped towards us; rounding over the nose near its front edge
    const nose = smooth(BED.y1 - 6, BED.y1 + 1, y);
    ny = -0.86 * (1 - nose) - 0.2 * nose;
    nz = 0.5 + 0.48 * nose;
    // its gold edge line, inset
    const ein = Math.min(x - x0, x1 - x, y - BED.y0 + 1);
    gold = 1 - smooth(0.3, 0.9, Math.abs(ein - 5));
    // the slide plate: steel, ribbed, round the needle
    if (x > 160 && x < 236 && y > BED.y0 + 2 && y < BED.y1 - 3) {
      // (ribbed, and in the cloth's shade behind it)
      chrome = 0.55 + 0.2 * (0.5 + 0.5 * Math.sin(x * 2.1));
    }
  } else {
    x0 = BED.xf0;
    x1 = BED.xf1;
    // the front face, with its nose at the top and a little roundness at its foot
    const nose = 1 - smooth(BED.y1, BED.y1 + 5, y);
    ny = -0.5 * nose + 0.35 * smooth(BED.y2 - 5, BED.y2, y);
    nz = Math.sqrt(Math.max(0, 1 - ny * ny));
    const ly = y - BED.y1;
    const band = (1 - smooth(0.3, 0.8, Math.abs(ly - 4))) + (1 - smooth(0.3, 0.8, Math.abs(ly - 19)));
    // lozenges between the lines, each with a dot
    const u = (((x - 130) % 14) + 14) % 14 - 7;
    const v = ly - 11.5;
    const loz = 1 - smooth(-0.5, 0.5, Math.abs(Math.abs(u) / 7 + Math.abs(v) / 4.5 - 1) * 7 - 1.2);
    const dot = 1 - smooth(1, 1.8, Math.hypot(u, v));
    gold = Math.min(1, band + (x > 136 && x < 462 ? Math.max(loz, dot) : 0));
  }
  // the ends: round, the edges turning away
  const R = 8;
  const ex = Math.min(x - x0, x1 - x);
  if (ex < -0.5) return;
  if (ex < R) {
    const t = 1 - ex / R;
    const side = x - x0 < x1 - x ? -1 : 1;
    nx = side * t * 0.9;
    const k = Math.sqrt(Math.max(0, 1 - nx * nx));
    ny *= k;
    nz *= k;
  }
  shadeMetal(x, y, nx, ny, nz, gold * (1 - chrome), chrome, o);
  // the bed's foot falls into shadow
  const foot = smooth(BED.y2 - 10, BED.y2, y) * 0.5;
  const ink = smooth(1.2, 0, ex) * 0.85 + smooth(BED.y2 - 1.2, BED.y2, y) * 0.8;
  const k = (1 - foot) * (1 - Math.min(1, ink));
  o[0] = Math.min(255, o[0] * k * 255);
  o[1] = Math.min(255, o[1] * k * 255);
  o[2] = Math.min(255, o[2] * k * 255);
  o[3] = sat(ex + 0.5) * sat(BED.y2 + 0.5 - y);
}

const BED_BOX: Box = { x: BED.xf0 - 2, y: BED.y0 - 2, w: BED.xf1 - BED.xf0 + 4, h: BED.y2 - BED.y0 + 4 };

// ——— the shop ———

/** The back wall: a dark plum damask, warmed round the lamp. */
function wallPx(x: number, y: number, o: Float32Array): void {
  const dam = 0.5 + 0.5 * Math.sin(x * 0.21 + 1.4 * Math.sin(y * 0.09));
  const stripe = smooth(0.6, 0.9, dam) * 0.25;
  const n = fbm(x * 0.03, y * 0.03, 3);
  const glow = 1 / (1 + (Math.hypot(x - LAMP_C[0], (y - LAMP_C[1]) * 1.1) / 90) ** 2);
  const base = 0.75 + 0.35 * n;
  // the lamp's spill up the wall behind the arm, so the black casting stands off it
  const back = 1 / (1 + (Math.hypot((x - 430) * 0.7, y - 170) / 150) ** 2);
  o[0] = Math.min(255, (28 + 17 * stripe) * base + 76 * glow + 50 * back);
  o[1] = Math.min(255, (15 + 9 * stripe) * base + 37 * glow + 23 * back);
  o[2] = Math.min(255, (24 + 12 * stripe) * base + 18 * glow + 16 * back);
  o[3] = 1;
}

/** A bolt of cloth on end (a roll): a cylinder of colour with the cloth's wrap lines and its rolled top. */
function roll(ctx: Ctx, x: number, y0: number, y1: number, r: number, col: string, dark: string): void {
  const g = ctx.createLinearGradient(x - r, 0, x + r, 0);
  g.addColorStop(0, dark);
  g.addColorStop(0.35, col);
  g.addColorStop(0.55, col);
  g.addColorStop(1, dark);
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y0, r * 2, y1 - y0);
  ctx.strokeStyle = rgba('#000000', 0.25);
  ctx.lineWidth = 0.7;
  for (let i = 0; i < 4; i++) {
    const yy = y0 + 10 + i * ((y1 - y0 - 12) / 4);
    ctx.beginPath();
    ctx.moveTo(x - r, yy);
    ctx.quadraticCurveTo(x, yy + 3, x + r, yy);
    ctx.stroke();
  }
  ctx.fillStyle = col;
  ctx.beginPath();
  ctx.ellipse(x, y0, r, r * 0.35, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = rgba(dark, 0.9);
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.ellipse(x, y0, r * 0.55, r * 0.2, 0, 0, TAU);
  ctx.stroke();
}

/** A bolt lying flat on a shelf (a board wrapped in cloth), seen end-on: a rounded slab with its folds. */
function slab(ctx: Ctx, x: number, y: number, w: number, h: number, col: string, dark: string): void {
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, col);
  g.addColorStop(1, dark);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 3);
  ctx.fill();
  ctx.strokeStyle = rgba('#000000', 0.3);
  ctx.lineWidth = 0.6;
  for (let i = 1; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(x + 2, y + (h * i) / 3);
    ctx.lineTo(x + w - 2, y + (h * i) / 3);
    ctx.stroke();
  }
  // the twill: fine diagonals, and a paper ticket on the fold's end
  ctx.strokeStyle = rgba('#ffffff', 0.07);
  ctx.lineWidth = 0.5;
  for (let i = 0; i < w; i += 3) {
    ctx.beginPath();
    ctx.moveTo(x + i, y + h);
    ctx.lineTo(x + i + h * 0.6, y);
    ctx.stroke();
  }
  if (hash(Math.floor(x + y), 3) > 0.45) {
    ctx.fillStyle = rgba('#d8ccb0', 0.7);
    ctx.fillRect(x + w - 18, y + h / 2 - 3, 11, 6);
  }
}

/** The shop: the damask wall, the shelves of bolts at the left, bolts on end at the right, a rack of thread cones
 *  along the back; all dim, falling into the dark away from the lamp. */
function shop(ctx: Ctx): void {
  pixels(ctx, { x: 0, y: 0, w: W, h: H }, wallPx);
  // the thread rack along the back: a rail and cones on pegs
  ctx.fillStyle = '#2a1a14';
  ctx.fillRect(90, 30, 400, 4);
  const cones = ['#c8a040', '#7a2a3a', '#2a5a6a', '#d8d0c0', '#3a6a3a', '#a04a2a', '#5a3a7a', '#c0703a'];
  for (let i = 0; i < 17; i++) {
    const cx = 102 + i * 23;
    if (cx > 378 && cx < 432) continue;
    const col = cones[i % cones.length];
    const g = ctx.createLinearGradient(cx - 6, 0, cx + 6, 0);
    g.addColorStop(0, rgba('#000000', 1));
    g.addColorStop(0.4, col);
    g.addColorStop(1, rgba('#000000', 1));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(cx - 6, 30);
    ctx.lineTo(cx - 2.5, 12);
    ctx.lineTo(cx + 2.5, 12);
    ctx.lineTo(cx + 6, 30);
    ctx.closePath();
    ctx.fill();
  }
  // the left shelves of flat bolts
  ctx.fillStyle = '#1e120e';
  ctx.fillRect(0, 0, 96, H);
  const left = [['#3a6a7a', '#10242a'], ['#c09040', '#3a2810'], ['#7a2a32', '#2a0c10'], ['#3a4a7a', '#121830'], ['#8a7a5a', '#2a2418'], ['#2a5a3a', '#0c2014']];
  for (let s = 0; s < 3; s++) {
    const sy = 40 + s * 78;
    ctx.fillStyle = '#3a2418';
    ctx.fillRect(0, sy + 60, 96, 5);
    for (let i = 0; i < 4; i++) {
      const [c, d] = left[(s * 2 + i) % left.length];
      slab(ctx, 4, sy + i * 15, 86, 13, c, d);
    }
  }
  // the right: bolts on end, leaning in a bin
  const right = [['#2a4a6a', '#0c1626'], ['#b0703a', '#301a0c'], ['#6a2a4a', '#200c16'], ['#5a6a3a', '#1a2010']];
  for (let i = 0; i < 4; i++) {
    const [c, d] = right[i];
    roll(ctx, 508 + i * 17, 40 + (i % 2) * 12, H, 9, c, d);
  }
  ctx.fillStyle = '#24160e';
  ctx.fillRect(494, 232, 66, 68);
  ctx.strokeStyle = rgba('#6a4a2a', 0.6);
  ctx.lineWidth = 1;
  ctx.strokeRect(494, 232, 66, 68);
  // the shelves at both edges fall away into the dark
  ctx.save();
  ctx.globalCompositeOperation = 'multiply';
  for (const [x0, x1] of [[0, 130], [W, 470]]) {
    const g = ctx.createLinearGradient(x0, 0, x1, 0);
    g.addColorStop(0, '#54465a');
    g.addColorStop(1, '#ffffff');
    ctx.fillStyle = g;
    ctx.fillRect(Math.min(x0, x1), 0, Math.abs(x1 - x0), H);
  }
  ctx.restore();
}

// ——— the machine's fittings ———

/** The spool on its pin on top of the arm: wood ends, gold thread wound on it, blurred with its spin. */
function spool(ctx: Ctx): void {
  const { x, y, r, h } = SPOOL;
  // the pin
  ctx.fillStyle = '#9a9aa0';
  ctx.fillRect(x - 1, y - h / 2 - 3, 2, h + 6);
  // the thread: a cylinder of gold, its wraps blurred into streaks across
  const g = ctx.createLinearGradient(x - r, 0, x + r, 0);
  g.addColorStop(0, '#7a4a0c');
  g.addColorStop(0.3, '#f0c060');
  g.addColorStop(0.45, '#fff0b0');
  g.addColorStop(0.7, '#c08a28');
  g.addColorStop(1, '#3a2006');
  ctx.fillStyle = g;
  ctx.fillRect(x - r + 2, y - h / 2 + 3, r * 2 - 4, h - 6);
  ctx.strokeStyle = rgba('#fff4c8', 0.45);
  ctx.lineWidth = 0.5;
  for (let i = 0; i < 9; i++) {
    const yy = y - h / 2 + 4 + i * 2.2;
    ctx.beginPath();
    ctx.moveTo(x - r + 3, yy);
    ctx.lineTo(x + r - 3, yy + 0.6);
    ctx.stroke();
  }
  // the spin: bright streaks smeared across the wraps
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 4; i++) {
    const yy = y - h / 2 + 6 + i * 4.5;
    const sg = ctx.createLinearGradient(x - r, 0, x + r, 0);
    sg.addColorStop(0, rgba('#ffd890', 0));
    sg.addColorStop(0.5, rgba('#ffe8b0', 0.5));
    sg.addColorStop(1, rgba('#ffd890', 0));
    ctx.fillStyle = sg;
    ctx.fillRect(x - r + 2, yy, r * 2 - 4, 1.2);
  }
  ctx.restore();
  // the wood ends: discs seen a little from above
  for (const [ey, top] of [[y + h / 2 - 2, false], [y - h / 2 + 2, true]] as const) {
    ctx.fillStyle = top ? '#c89458' : '#6a3e18';
    ctx.beginPath();
    ctx.ellipse(x, ey, r + 2, 4, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = '#2a1404';
    ctx.lineWidth = 0.8;
    ctx.stroke();
    if (top) {
      ctx.fillStyle = '#2a1404';
      ctx.beginPath();
      ctx.ellipse(x, ey, 2.4, 1, 0, 0, TAU);
      ctx.fill();
    }
  }
  // the spin's arcs round it
  ctx.strokeStyle = rgba('#ffe0a0', 0.7);
  ctx.lineWidth = 1.2;
  ctx.lineCap = 'round';
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(x, y + 2, r + 8, 7, 0, s > 0 ? 0.15 : Math.PI + 0.15, s > 0 ? 1.1 : Math.PI + 1.1);
    ctx.stroke();
  }
  // its contact on the arm
  ctx.fillStyle = rgba('#000000', 0.5);
  ctx.beginPath();
  ctx.ellipse(x, y + h / 2 + 3, r + 3, 2.5, 0, 0, TAU);
  ctx.fill();
}

/** The lamp: a small brass shade clamped under the arm, its bulb blazing at its mouth. */
function lamp(ctx: Ctx): void {
  // the clamp up into the arm's underside
  ctx.fillStyle = '#3a2a1a';
  ctx.fillRect(244, 136, 6, 10);
  // the shade: a brass bell tipped down-left
  ctx.save();
  ctx.translate(247, 149);
  ctx.scale(0.8, 0.8);
  ctx.rotate(0.55);
  const g = ctx.createLinearGradient(-12, 0, 12, 0);
  g.addColorStop(0, '#6a4410');
  g.addColorStop(0.35, '#e8b858');
  g.addColorStop(0.55, '#fff0b8');
  g.addColorStop(1, '#5a3a0c');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(-6, -10);
  ctx.lineTo(6, -10);
  ctx.quadraticCurveTo(8, 2, 13, 10);
  ctx.lineTo(-13, 10);
  ctx.quadraticCurveTo(-8, 2, -6, -10);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#2a1804';
  ctx.lineWidth = 0.9;
  ctx.stroke();
  // its mouth: the bulb's glow inside
  ctx.fillStyle = '#fff4d0';
  ctx.beginPath();
  ctx.ellipse(0, 10, 12.5, 3.4, 0, 0, TAU);
  ctx.fill();
  ctx.restore();
}

/** The take-up lever, the tension discs and the thread's path from the spool to the needle (gold, glinting). */
function threadPath(ctx: Ctx): void {
  // tension discs on the head's front
  for (const [dx, dy] of [[206, 122]]) {
    ctx.fillStyle = '#8a8480';
    ctx.beginPath();
    ctx.ellipse(dx, dy, 6, 6, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#e8dccc';
    ctx.beginPath();
    ctx.ellipse(dx - 1, dy - 1, 4, 4, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#4a4448';
    ctx.beginPath();
    ctx.arc(dx, dy, 1.4, 0, TAU);
    ctx.fill();
  }
  // the take-up lever, out of a slot in the head's face
  ctx.fillStyle = '#0a0a0c';
  ctx.fillRect(169, 104, 4, 26);
  ctx.fillStyle = '#c8bcb0';
  ctx.beginPath();
  ctx.moveTo(170, 114);
  ctx.lineTo(158, 110);
  ctx.lineTo(156, 113);
  ctx.lineTo(170, 118);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#c8bcb0';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.arc(156, 111, 2.2, 0, TAU);
  ctx.stroke();
  // the thread
  ctx.strokeStyle = '#f2c454';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(SPOOL.x - 6, SPOOL.y + 4);
  ctx.quadraticCurveTo(266, 90, 244, 93);
  ctx.lineTo(214, 96);
  ctx.quadraticCurveTo(206, 106, 208, 116);
  ctx.quadraticCurveTo(200, 126, 182, 116);
  ctx.lineTo(157, 111);
  ctx.quadraticCurveTo(168, 140, 188, 160);
  ctx.lineTo(194, 166);
  ctx.stroke();
  // the run from the spool humming taut: a ghost of it either side
  ctx.strokeStyle = rgba('#ffd870', 0.35);
  ctx.lineWidth = 0.6;
  for (const o of [-1.6, 1.6]) {
    ctx.beginPath();
    ctx.moveTo(SPOOL.x - 6, SPOOL.y + 4);
    for (let i = 1; i <= 12; i++) {
      const t = i / 12;
      const px = SPOOL.x - 6 + (244 - SPOOL.x + 6) * t;
      const py = SPOOL.y + 4 + (93 - SPOOL.y - 4) * t + Math.sin(t * Math.PI) * o * Math.sin(i * 2.1);
      ctx.lineTo(px, py);
    }
    ctx.stroke();
  }
}

/** The needle bar, its clamp and the needle, `dy` up its stroke (0: at the bottom, in the cloth). */
function needleAt(ctx: Ctx, dy: number): void {
  const [nx, ny] = NEEDLE;
  ctx.save();
  ctx.translate(0, -dy);
  // the bar: a thick steel rod, the lamp on its right
  const g = ctx.createLinearGradient(nx - 4.5, 0, nx + 4.5, 0);
  g.addColorStop(0, '#3a2414');
  g.addColorStop(0.4, '#a87a48');
  g.addColorStop(0.72, '#ffe2a8');
  g.addColorStop(1, '#7a4a20');
  ctx.fillStyle = g;
  ctx.fillRect(nx - 4.5, 165, 9, 32);
  ctx.strokeStyle = '#1a1210';
  ctx.lineWidth = 0.7;
  ctx.strokeRect(nx - 4.5, 165, 9, 32);
  // the clamp and its thumbscrew
  ctx.fillStyle = '#e8dccc';
  ctx.fillRect(nx - 6, 195, 12, 6);
  ctx.strokeRect(nx - 6, 195, 12, 6);
  ctx.fillStyle = '#c8b8a4';
  ctx.beginPath();
  ctx.ellipse(nx + 7, 198, 2.4, 3, 0, 0, TAU);
  ctx.fill();
  ctx.stroke();
  // the needle
  ctx.fillStyle = '#fff8ec';
  ctx.beginPath();
  ctx.moveTo(nx - 1.8, 201);
  ctx.lineTo(nx + 1.8, 201);
  ctx.lineTo(nx + 0.5, ny);
  ctx.lineTo(nx - 0.5, ny);
  ctx.closePath();
  ctx.fill();
  // a hot glint down the bar, on the lamp's side
  ctx.fillStyle = rgba('#ffffff', 0.95);
  ctx.fillRect(nx + 0.9, 167, 1.5, 27);
  ctx.restore();
}

/** The needle's blur and the strike: the bushing under the head, ghosts of the bar up its stroke, a smear, speed
 *  lines, the strike's flare and flecks of thread-lint thrown off. (The needle itself is a sprite.) */
function needleBlur(ctx: Ctx): void {
  const [nx, ny] = NEEDLE;
  // the bushing under the head
  ctx.fillStyle = '#c8bcb0';
  ctx.fillRect(nx - 6, 163, 12, 4);
  // ghosts: the bar where it was a moment ago, up the stroke
  for (const [dy, a] of [[24, 0.18], [16, 0.28], [8, 0.4]] as const) {
    ctx.save();
    ctx.globalAlpha = a;
    ctx.beginPath();
    ctx.rect(nx - 12, 166, 24, ny - 166 + 1);
    ctx.clip();
    needleAt(ctx, dy);
    ctx.restore();
  }
  // the smear down the stroke
  softly(ctx, { x: nx - 20, y: 160, w: 40, h: 60 }, (c) => {
    const g = c.createLinearGradient(0, 166, 0, ny);
    g.addColorStop(0, rgba('#ffd8a0', 0));
    g.addColorStop(0.6, rgba('#ffe0b0', 0.4));
    g.addColorStop(1, rgba('#fff4e0', 0.7));
    c.fillStyle = g;
    c.fillRect(nx - 6, 166, 12, ny - 166);
  }, 0.5, 'lighter');
  // speed lines either side of the stroke
  ctx.strokeStyle = rgba('#ffe4b0', 0.9);
  ctx.lineWidth = 1.2;
  ctx.lineCap = 'round';
  for (const [dx, y0, y1] of [[-10, 172, 200], [-15, 180, 203], [10, 172, 199], [15, 179, 202]]) {
    ctx.beginPath();
    ctx.moveTo(nx + dx, y0);
    ctx.lineTo(nx + dx, y1);
    ctx.stroke();
  }
  // the hammering: two impact ticks either side of the point, one inside the other
  ctx.strokeStyle = rgba('#fff0c8', 0.95);
  ctx.lineWidth = 1.3;
  for (const sd of [-1, 1]) {
    for (const r of [8, 13]) {
      ctx.beginPath();
      ctx.arc(nx, ny - 1, r, sd < 0 ? Math.PI - 0.45 : -0.45, sd < 0 ? Math.PI + 0.3 : 0.3);
      ctx.stroke();
    }
  }
  // lint flecks flying off the strike
  ctx.fillStyle = '#ffe8b0';
  for (let i = 0; i < 9; i++) {
    const a = -Math.PI * (0.1 + 0.8 * hash(i, 5));
    const r = 9 + 14 * hash(i, 6);
    ctx.fillRect(nx + Math.cos(a) * r, ny - 2 + Math.sin(a) * r, 1.3, 1.3);
  }
}

/** The needle at the bottom of its stroke (the sprite). */
const NEEDLE_BOX: Box = { x: NEEDLE[0] - 8, y: 162, w: 20, h: 54 };
function needle(ctx: Ctx): void {
  needleAt(ctx, 0);
}

// ——— the cloth and the stitches ———

/** The cloth's top band on the bed (its far and near edges) and where its tails leave it. */
const BAND = { y0: 202, y1: 220.5, x0: 112, x1: 472 };

/** The cloth pixel by pixel: a pizza-red band across the bed under the needle (tipped up with the bed's top, a fine
 *  weave, a ripple pushed ahead of the needle) and its two tails hanging off the bed's ends in folds; lit by the lamp,
 *  falling to a deep red away from it. */
function clothPx(x: number, y: number, o: Float32Array): void {
  let cover = 0;
  let nx = 0;
  let ny = 0;
  let nz = 1;
  let edge = 0;
  let ridge = 0;
  if (y >= BAND.y0 - 0.5 && y <= BAND.y1 + 0.5 && x >= BAND.x0 + 10 && x <= BAND.x1 - 10) {
    cover = sat(y - BAND.y0 + 0.5) * sat(BAND.y1 + 0.5 - y);
    // the top face's tilt, the near edge rolling over a little
    const roll = smooth(BAND.y1 - 3, BAND.y1, y);
    ny = -0.86 * (1 - roll) + 0.2 * roll;
    nz = 0.5 + 0.45 * roll;
    // a ripple pushed ahead of the needle (left of it)
    const rip = smooth(110, 150, x) * smooth(NEEDLE[0] - 2, NEEDLE[0] - 30, x);
    nx = 0.35 * Math.sin(x * 0.45) * rip;
    edge = Math.max(1 - smooth(0.3, 1.2, y - BAND.y0), 1 - smooth(0.3, 1.2, BAND.y1 - y)) * 0.6;
  } else {
    // the tail: hanging off the bed's left end, flaring as it falls out of the picture (its foot, VIS_BOTTOM, the
    // card's bottom edge in machine units), its folds across it
    const top = BAND.y0 + 2;
    if (y < top) return;
    const t = sat((y - top) / (VIS_BOTTOM - top));
    const xa = BAND.x0 + 12 - 26 * t - 4 * Math.sin(t * 5);
    const xb = BAND.x0 + 26 - 4 * t;
    if (x < xa - 0.5 || x > xb + 0.5) return;
    cover = sat(x - xa + 0.5) * sat(xb + 0.5 - x);
    const ph = (x - xa) / Math.max(1, xb - xa);
    // folds: the cloth swinging in and out across the tail
    const f = Math.sin(ph * TAU * 1.6 + t * 3);
    nx = 0.75 * f;
    // where it turns over the bed's end it faces up
    const over = 1 - smooth(top, top + 12, y);
    ny = -0.8 * over;
    nz = Math.sqrt(Math.max(0.05, 1 - nx * nx - ny * ny));
    edge = Math.max(1 - smooth(0.3, 1.2, x - xa), 1 - smooth(0.3, 1.2, xb - x)) * 0.7;
    // the folds' hollows in shade
    edge = Math.max(edge, smooth(0.4, 1, -f) * 0.35);
    // and their crests catching the lamp
    ridge = smooth(0.55, 1, f) * (1 - over);
  }
  if (cover <= 0) return;
  const nl = Math.hypot(nx, ny, nz);
  const [dif, , sheen, fill] = light(x, y, nx / nl, ny / nl, nz / nl, 20);
  // a tomato red with a fine weave and a little slub
  const weave = 0.8 + 0.12 * (0.5 + 0.5 * Math.sin(x * 4.6) * Math.sin(y * 4.6)) + 0.12 * smooth(0.2, 0.9, Math.sin((x + y) * 2.2)) + 0.1 * (vnoise(x * 0.4, y * 2) - 0.5);
  const ar = 0.7 * weave;
  const ag = 0.1 * weave;
  const ab = 0.07 * weave;
  let r = ar * (0.05 + dif * 2.1 * LC[0] + fill * 0.08) + sheen * 0.14;
  let g = ag * (0.05 + dif * 2.1 * LC[1] + fill * 0.1) + sheen * 0.07 + dif * 0.04;
  let b = ab * (0.07 + dif * 2.1 * LC[2] + fill * 0.16) + sheen * 0.05 + fill * 0.012;
  r += ridge * (0.08 + dif * 0.9);
  g += ridge * (0.02 + dif * 0.25);
  b += ridge * (0.03 + dif * 0.12);
  r *= 1 - edge;
  g *= 1 - edge;
  b *= 1 - edge;
  o[0] = Math.min(255, r * 255);
  o[1] = Math.min(255, g * 255);
  o[2] = Math.min(255, b * 255);
  o[3] = cover;
}

const CLOTH_BOX: Box = { x: 70, y: BAND.y0 - 1, w: 440, h: H - BAND.y0 + 1 };

/** One stitch: a slanted dash of gold thread between two holes, lit by how near it is to the lamp (the pair just
 *  made brightest). */
function stitch(ctx: Ctx, x: number, fresh = false): void {
  const near = fresh ? 1.2 : 1 / (1 + ((x - NEEDLE[0]) / 110) ** 2);
  const x0 = x;
  const y0 = SY + 6;
  const x1 = x + 5.5;
  const y1 = SY - 6;
  ctx.fillStyle = rgba('#1a0002', 0.85);
  ctx.beginPath();
  ctx.arc(x0, y0, 1.4, 0, TAU);
  ctx.arc(x1, y1, 1.4, 0, TAU);
  ctx.fill();
  ctx.lineCap = 'round';
  const line = (w: number, col: string, dx: number, dy: number, inset: number) => {
    ctx.strokeStyle = col;
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(x0 + dx + (x1 - x0) * inset, y0 + dy + (y1 - y0) * inset);
    ctx.lineTo(x1 + dx - (x1 - x0) * inset, y1 + dy - (y1 - y0) * inset);
    ctx.stroke();
  };
  line(4.4, rgba('#2a0800', 0.9), 0.7, 0.5, 0.06);
  line(3.2, fresh ? '#ffe690' : near > 0.7 ? '#ffd264' : near > 0.4 ? '#e8ac3c' : '#b07a24', 0, 0, 0.06);
  line(1, rgba('#fffae0', 0.3 + 0.6 * Math.min(1, near)), -0.7, 0, 0.2);
}

/** The stitch pairs behind the needle (to the right; the cloth runs right), the newest pair aside (sprites). */
function stitches(ctx: Ctx): void {
  for (let x = PAIR0 + PITCH; x < VIS_RIGHT + 4; x += PITCH) {
    stitch(ctx, x);
    stitch(ctx, x + TWIN);
  }
}
/** The newest pair's stitches' boxes (card units). */
const pairBox = (i: number): Box => TB({ x: PAIR0 + i * TWIN - 4, y: SY - 9, w: 13, h: 18 });

// ——— the picture ———

/** The cloth's cut end on the bed, frayed: loose threads off it. */
function fray(ctx: Ctx): void {
  ctx.strokeStyle = '#8a1a10';
  ctx.lineWidth = 0.8;
  ctx.lineCap = 'round';
  for (let i = 0; i < 9; i++) {
    const y = BAND.y0 + 1 + i * 2.1;
    const l = 3 + 5 * hash(i, 11);
    ctx.beginPath();
    ctx.moveTo(BAND.x1 - 10.5, y);
    ctx.quadraticCurveTo(BAND.x1 - 10 + l * 0.6, y + 1.5 * (hash(i, 12) - 0.5), BAND.x1 - 10 + l, y + 2 * (hash(i, 13) - 0.3));
    ctx.stroke();
  }
}

/** The machine, its fittings, the cloth and the strike (machine units). */
function machine(ctx: Ctx): void {
  // the casting's shadow on the wall above and behind, thrown up and right from the lamp below
  softly(ctx, { x: 120, y: 0, w: 420, h: 260 }, (c) => {
    c.fillStyle = rgba('#000000', 0.55);
    c.beginPath();
    c.roundRect(200, 80, 290, 46, 22);
    c.roundRect(426, 96, 64, 110, 10);
    c.fill();
  }, 0.25);
  // the head's shadow thrown left and up on the wall from the lamp at its right
  softly(ctx, { x: 60, y: 60, w: 180, h: 150 }, (c) => {
    c.fillStyle = rgba('#000000', 0.5);
    c.beginPath();
    c.roundRect(122, 86, 66, 86, 16);
    c.fill();
  }, 0.3);
  // the lamp's light on the wall round it
  glowAt(ctx, LAMP[0], LAMP[1] - 10, 100, '#ff8a30', 0.13);
  pixels(ctx, CAST_BOX, castPx);
  pixels(ctx, BED_BOX, bedPx);
  // the bed's shadow under it (on nothing we see: a dark falling away)
  softly(ctx, { x: 90, y: 240, w: 440, h: 60 }, (c) => {
    const g = c.createLinearGradient(0, BED.y2, 0, BED.y2 + 24);
    g.addColorStop(0, rgba('#000000', 0.8));
    g.addColorStop(1, rgba('#000000', 0));
    c.fillStyle = g;
    c.fillRect(110, BED.y2, 390, 24);
  }, 0.3);
  spool(ctx);
  lamp(ctx);
  threadPath(ctx);
  pixels(ctx, CLOTH_BOX, clothPx);
  fray(ctx);
  // contact: the cloth darkening where it runs under the head's shade and into the bed, the bar's shadow on it
  softly(ctx, { x: 100, y: 190, w: 300, h: 40 }, (c) => {
    c.fillStyle = rgba('#000000', 0.5);
    c.fillRect(BAND.x0 + 10, BAND.y0, 70, 3.5);
    c.fillRect(NEEDLE[0] + 24, BAND.y0, 180, 3);
    c.fillStyle = rgba('#000000', 0.45);
    c.beginPath();
    c.ellipse(NEEDLE[0] - 12, NEEDLE[1] - 1, 9, 3, 0, 0, TAU);
    c.fill();
  }, 0.35);
  // the lamp's cone landing on the cloth round the needle
  L.pool(ctx, NEEDLE[0] + 6, NEEDLE[1], 70, 12, 0.4);
  stitches(ctx);
  needleBlur(ctx);
  // the lamp's glow: small and hot
  glowAt(ctx, LAMP[0], LAMP[1], 60, '#ff9a3a', 0.2);
  glowAt(ctx, LAMP[0] - 3, LAMP[1] - 3, 10, '#fff0d0', 0.4);
  // the strike: the hottest point in the picture, white-gold, a ring of impact on the cloth, a star, sparks
  glowAt(ctx, NEEDLE[0], NEEDLE[1], 38, '#ffb040', 0.7);
  glowAt(ctx, NEEDLE[0], NEEDLE[1], 20, '#fff0b0', 1);
  glowAt(ctx, NEEDLE[0], NEEDLE[1], 9, '#ffffff', 1);
  ctx.strokeStyle = rgba('#fff0c0', 0.85);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.ellipse(NEEDLE[0], NEEDLE[1] + 1, 20, 5, 0, 0, TAU);
  ctx.stroke();
  ctx.strokeStyle = rgba('#ffd890', 0.45);
  ctx.beginPath();
  ctx.ellipse(NEEDLE[0], NEEDLE[1] + 1, 30, 7.5, 0, 0, TAU);
  ctx.stroke();
  twinkle(ctx, NEEDLE[0], NEEDLE[1], 26, 1, 0.3, '#fffaf0');
}

function world(ctx: Ctx): void {
  shop(ctx);
  L.surround(ctx, 1);
  zoomed(ctx, () => machine(ctx));
  // the decal mask is only for painting the still: let it go
  decalMask = null;
}

export const FRENZY_CARD: CardSceneSpec = {
  id: 'frenzy',
  frame: 'window',
  motion: 'idle',
  focus: { x: 264, y: 164, r: 120 },
  budget: RARE_BUDGET,
  layers: [
    { id: 'world', draw: (ctx) => world(ctx) },
    { id: 'pair0', motion: 'sprite', box: pairBox(0), draw: (ctx) => zoomed(ctx, () => stitch(ctx, PAIR0, true)) },
    { id: 'pair1', motion: 'sprite', box: pairBox(1), draw: (ctx) => zoomed(ctx, () => stitch(ctx, PAIR0 + TWIN, true)) },
    { id: 'needle', motion: 'sprite', box: TB(NEEDLE_BOX), draw: (ctx) => zoomed(ctx, () => needle(ctx)) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.22, cool: 0.3, sat: 0.12 }),
  shade: L.shade({ w: W, h: H }, 0.5, 0.4),
};

/** The beat (0…1): the needle lifts and strikes, lifts and strikes (at HITS), a stitch of the new pair at each. */
const HITS = [0.32, 0.72];

/** The loop (s), and the needle's running strokes in it between the beat's two big strikes (3 a second). */
const LOOP = 4;
const RUN_N = 12;
/** The running stroke's lift (card units; the beat's big strikes lift 34). */
const RUN_LIFT = 8;
/** How much the running stroke is held back while the beat plays (0 at rest … 1 in the beat's middle), easing in and
 *  out so the needle never snaps. */
const held = (u: number): number => (u < 0 ? 0 : rise(u, 0.14) * rise(1 - u, 0.14));

/** The ambient (all loop, under the beat): the machine never rests. The needle keeps running, a quick crank stroke up
 *  and down into the cloth (it gives way to the beat's two big strikes and comes back after), a little flare at the
 *  point each time it goes in; the spool's glint races round on its pin (a turn more through the beat, as the machine
 *  runs hardest); the thread from the spool shivers; lint and dust drift in the lamp's cone. Whole cycles a loop. */
function frenzyAmbient(k: CardLive): RareAmbient {
  const nd = k.sprite('needle');
  const [lx, ly] = LAMP_C;
  const [nx, ny] = T(NEEDLE[0], NEEDLE[1]);
  // the cone: from the lamp's mouth down-left onto the cloth round the needle
  const cone = (x: number, y: number): number => {
    const t = (y - ly) / (ny - ly);
    if (t < -0.1 || t > 1.15) return 0;
    const cx = lx + (nx - lx) * t;
    const half = 10 + 46 * Math.max(0, t);
    return Math.max(0, 1 - Math.abs(x - cx) / half) * (0.55 + 0.45 * Math.min(1, Math.max(0, t)));
  };
  const motes = ambientMotes({ box: { x: nx - 70, y: ly - 14, w: lx - nx + 110, h: ny - ly + 18 }, n: 34, cross: 1, size: [0.8, 1.8], col: '#ffe0a8', a: 1, lit: cone, calm: k.calm });
  const [sx0, sy0] = T(SPOOL.x, SPOOL.y);
  const sr = SPOOL.r * Z;
  let run = 0;
  let down = 0;
  return {
    update(p, u) {
      const w = 1 - held(u);
      // (0 at the bottom, in the cloth: a crank's stroke)
      const c = 0.5 - 0.5 * Math.cos(TAU * RUN_N * p);
      run = w;
      down = w * (1 - c) ** 6;
      nd.y += -RUN_LIFT * c * w;
    },
    draw(ctx, p, u) {
      motes.draw?.(ctx, p, u);
      // the point flaring as it goes in
      if (down > 0.01) {
        glowFast(ctx, nx, ny, 34, '#ffb040', 0.32 * down);
        glowFast(ctx, nx, ny, 12, '#fff4d8', 0.5 * down);
      }
      // the spool's glint racing round (5 turns a loop, one more through the beat)
      const a = TAU * (5 * p + (u < 0 ? 0 : u * u * (3 - 2 * u)));
      const gx = sx0 + Math.cos(a) * sr * 0.8;
      const gl = Math.max(0, Math.sin(a));
      glowFast(ctx, gx, sy0, 9, '#fff0c0', 0.75 * gl);
      // the thread shivering where it runs from the spool to the guide (a bright tremor along it)
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = rgba('#ffe08a', 0.4 + 0.2 * run);
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      for (let i = 0; i <= 12; i++) {
        const t = i / 12;
        const mx = SPOOL.x - 6 + (244 - SPOOL.x + 6) * t;
        const my = SPOOL.y + 4 + (93 - SPOOL.y - 4) * t + Math.sin(t * Math.PI) * 1.4 * Math.sin(TAU * RUN_N * p + i * 1.3);
        const [qx, qy] = T(mx, my);
        if (i === 0) ctx.moveTo(qx, qy);
        else ctx.lineTo(qx, qy);
      }
      ctx.stroke();
      ctx.restore();
    },
  };
}

registerCardScene(
  FRENZY_CARD,
  rareLive({
    loop: LOOP,
    at: 1.2,
    dur: 1.2,
    sprites: { needle: 1, pair0: 1, pair1: 1 },
    setup(k) {
      const nd = k.sprite('needle');
      const ps = [k.sprite('pair0'), k.sprite('pair1')];
      let u0 = -1;
      return {
        beat(u) {
          u0 = u;
          // up and down twice: lifted most halfway to each strike, slammed down at it
          const lift = (a: number, b: number) => (u > a && u < b ? Math.sin(((u - a) / (b - a)) * Math.PI) : 0);
          nd.y = -34 * (lift(0, HITS[0]) + lift(HITS[0], HITS[1]));
          ps[0].alpha = u < 0.05 ? 1 - u / 0.05 : u < HITS[0] ? 0 : 1;
          ps[1].alpha = u < 0.05 ? 1 - u / 0.05 : u < HITS[1] ? 0 : 1;
        },
        rest() {
          u0 = -1;
        },
        draw(ctx) {
          const u = u0;
          if (u < 0) return;
          const [nx, ny] = T(NEEDLE[0], NEEDLE[1]);
          for (const h of HITS) {
            const f = flash(u - h, 0.25);
            if (f > 0) {
              glowFast(ctx, nx, ny, 76, '#ffb040', 0.68 * f);
              glowFast(ctx, nx, ny, 26, '#ffffff', f);
            }
            // a ring thrown out across the cloth at each strike
            const g = u - h;
            if (g > 0 && g < 0.25) {
              ctx.strokeStyle = rgba('#fff0c0', 0.9 * (1 - g / 0.25));
              ctx.lineWidth = 2.4;
              ctx.beginPath();
              ctx.ellipse(nx, ny + 1, 16 + g * 280, 4 + g * 60, 0, 0, TAU);
              ctx.stroke();
            }
          }
        },
      };
    },
    ambient: frenzyAmbient,
  }),
);
