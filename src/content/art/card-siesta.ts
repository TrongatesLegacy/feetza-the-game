// Siesta's card (Rare: a still and one idle beat; t2, the sloth, re-pitched 2026-12-24 for Tron's note "the toes look
// weird and not like feet in game maybe just have some other creatur sleeping like a cat or sloth not every card art
// needs to include a foot"; before it SI2, the snail with a foot asleep in its saddle). Feet move slower: the slowest
// creature there is, fast asleep in the afternoon. A three-toed sloth hangs from a low bough of an old garden tree at
// golden hour by both arms, its hooked claws over the bough, its legs hanging, knees out, long claws hooked in, its head dropped
// on its chest and lolling onto its left arm, eyes shut in their dark stripes, smiling in its sleep. Zzz rise off it.
//
// Lit with the kit's lighting pass (keyLight): the one light is the low sun off to the right, on our side of the
// sloth: its fur takes it on the right, rimmed gold, the bough gold along its top; the garden behind is planned dark
// (a blue-green hedge in shade), so the sloth reads against it. The sloth is painted pixel by pixel as ONE form: the
// smooth union of tapered strokes along a simple skeleton (head, body, arms, legs), its height and normal from that
// one distance, so it's one silhouette, shaded and inked as one, its fur lying along each stroke with a tufted edge;
// the head and legs show where they lie on the body only by the soft fold in the fur.
//
// Far to near: the hedge in shade and the sun's glow at the right, its nearer leaves, the claws' far halves, the bough
// with its twigs and leaves (still); the sloth with its face and its claws' near halves (a sprite: it breathes); the
// still's Zzz (a still-only sprite). Live, all loop (the ambient: loops never pause): its Zzz drifting off its face one
// after another, out under the bough, its slow sleeping breath, gnats dancing in the low sun at the right; the beat rides on top: a deep
// sigh, and a leaf let go by the bough drifting down past it.

import { type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { glowAt, glowFast } from '../../art/scene/kit';
import { RARE_BUDGET, type RareAmbient, bump, rareLive } from '../../art/scene/rare';
import { type Ctx, makeCanvas, rgba } from '../../art/util';
import { type CardLive, registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
const TAU = Math.PI * 2;
const INK = '#0a1214';

/** Where the hedge's foot darkens into the bed below it. */
const G = 262;
/** The one light: the low sun, off to the right on our side, gold. */
const L = keyLight({ x: 600, y: 120, col: '#ffb45a', reach: 420, dark: '#081a1e', fill: '#3a5a6e', hot: '#fff4dc', rimCol: '#ffd890' });
/** The sun's way on the card (from any point it's much the same: low, from the right, a little in front). */
const SUN: [number, number, number] = norm3([0.78, -0.35, 0.52]);
// ——— noise and colour ———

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
function norm3(v: [number, number, number]): [number, number, number] {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
}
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

// ——— the garden and the path ———

/** The garden behind, planned dark: a blue-green hedge in shade, its leaves soft and out of focus, the low sun's gold
 *  glow through gaps at the right (bokeh), a dim band of sky over it at the top right, darker low down. */
function gardenPx(x: number, y: number, o: Float32Array): void {
  let c: RGB;
  // the hedge: masses of leaves, darker low down and away from the sun
  const lf = fbm(x * 0.035, y * 0.04, 4);
  const lx = smooth(0.3, 0.75, lf);
  c = lerp3(hex('#0a1a1a'), hex('#1e3a34'), lx);
  c = lerp3(c, hex('#2a4a3a'), smooth(0.7, 0.85, fbm(x * 0.09 + 3, y * 0.1, 2)) * 0.6);
  // the sun's warmth reaching in from the right, and its gold through the gaps
  const warm = smooth(280, 560, x) * (1 - smooth(40, 220, y) * 0.5);
  c = lerp3(c, [c[0] * 1.6 + 30, c[1] * 1.3 + 16, c[2] * 0.9], warm * 0.6);
  const gap = smooth(0.66, 0.74, fbm(x * 0.02 + 9, y * 0.025 + 2, 3)) * smooth(330, 520, x) * (1 - smooth(120, 220, y));
  c = lerp3(c, hex('#ffc070'), gap * 0.7);
  // the sky over the hedge, top right: a dim gold
  const sky = (1 - smooth(10, 40 + 30 * fbm(x * 0.02, 1, 3), y)) * smooth(300, 520, x);
  c = lerp3(c, hex('#c8884a'), sky * 0.6);
  // the path's far edge: a dark bed of soil and moss
  c = lerp3(c, hex('#081210'), smooth(G - 60, H, y) * 0.45);
  o[0] = tone(c[0]);
  o[1] = tone(c[1]);
  o[2] = tone(c[2]);
  o[3] = 1;
}

/** A near leaf in the corner, out of the light: a dark lens with a midrib, its edge towards the sun rimmed gold. */
function leaf(ctx: Ctx, x: number, y: number, len: number, wd: number, ang: number, lit = 0): void {
  const tx = x + Math.cos(ang) * len;
  const ty = y + Math.sin(ang) * len;
  const nx = -Math.sin(ang) * wd;
  const ny = Math.cos(ang) * wd;
  const p = new Path2D();
  p.moveTo(x, y);
  p.quadraticCurveTo((x + tx) / 2 + nx, (y + ty) / 2 + ny, tx, ty);
  p.quadraticCurveTo((x + tx) / 2 - nx, (y + ty) / 2 - ny, x, y);
  p.closePath();
  ctx.save();
  const g = ctx.createLinearGradient(x, y, tx, ty);
  g.addColorStop(0, lit ? '#1a3a22' : '#0a1c16');
  g.addColorStop(1, lit ? '#6a8a3a' : '#1e4a34');
  ctx.fillStyle = g;
  ctx.fill(p);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.4;
  ctx.stroke(p);
  ctx.clip(p);
  ctx.strokeStyle = rgba('#5a8a5a', 0.5);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(tx, ty);
  ctx.stroke();
  ctx.strokeStyle = rgba('#ffc878', 0.75);
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo((x + tx) / 2 - nx * 0.96, (y + ty) / 2 - ny * 0.96, tx, ty);
  ctx.stroke();
  ctx.restore();
}

// ——— the bough ———

/** The bough's middle line and its half thickness at x: a low limb of an old garden tree, rising a little to the right. */
const boughY = (x: number): number => 67 - 0.035 * (x - 280) + 3 * Math.sin(x * 0.011 + 1);
const boughR = (x: number): number => 15.5 - 0.007 * x;

/** The bough pixel by pixel: a rough round limb, bark in long grooves and plates, moss along its top where the light
 *  doesn't dry it, lit gold along its top and right by the low sun, the garden's teal in its shade underneath, inked. */
function boughPx(x: number, y: number, o: Float32Array): void {
  const yc = boughY(x);
  const r = boughR(x) * (1 + 0.06 * (fbm(x * 0.05, 3, 2) - 0.5));
  const v = (y - yc) / r;
  if (Math.abs(v) > 1.04) return;
  const vv = Math.min(1, Math.abs(v));
  const groove = smooth(0.62, 0.8, fbm(x * 0.045, v * 3 + 7, 3));
  const plate = fbm(x * 0.12, v * 6, 2);
  const n = norm3([(fbm(x * 0.08 + 1, v * 2, 2) - 0.5) * 0.5, v, Math.sqrt(1 - vv * vv) + 0.05]);
  let col = lerp3(hex('#6a5640'), hex('#4a3a2a'), plate);
  col = lerp3(col, hex('#22180e'), groove * 0.7);
  // moss on its top, in patches
  const moss = smooth(-0.25, -0.6, v) * smooth(0.48, 0.62, fbm(x * 0.03 + 4, 2, 3));
  col = lerp3(col, hex('#46602c'), moss * 0.5);
  const nd = n[0] * SUN[0] + n[1] * SUN[1] + n[2] * SUN[2];
  const key = smooth(-0.15, 0.55, nd) * (0.75 + 0.5 * smooth(100, 560, x));
  let R = col[0] * (0.25 + key * 1.3) + 10 * (1 - key);
  let G2 = col[1] * (0.3 + key * 1.12) + 24 * (1 - key);
  let B = col[2] * (0.45 + key * 0.6) + 30 * (1 - key);
  // the sun's gold along its top edge
  const rim = smooth(-0.6, -0.92, v) * (1 - groove * 0.6) * (0.6 + 0.4 * smooth(100, 560, x));
  R += 200 * rim;
  G2 += 140 * rim;
  B += 50 * rim;
  const ink = smooth(0.84, 0.98, vv);
  o[0] = tone(R * (1 - ink) + 8 * ink);
  o[1] = tone(G2 * (1 - ink) + 10 * ink);
  o[2] = tone(B * (1 - ink) + 10 * ink);
  o[3] = 1 - smooth(0.98, 1.04, Math.abs(v));
}

/** A twig off the bough with its leaves, from (x, y) up and out. */
function twig(ctx: Ctx, x: number, y: number, len: number, ang: number, n: number, lit: number): void {
  const tx = x + Math.cos(ang) * len;
  const ty = y + Math.sin(ang) * len;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4.2;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo((x + tx) / 2 + 6, (y + ty) / 2 + 4, tx, ty);
  ctx.stroke();
  ctx.strokeStyle = lit ? '#7a5a3a' : '#3a2a1e';
  ctx.lineWidth = 2.2;
  ctx.stroke();
  ctx.restore();
  for (let i = 0; i < n; i++) {
    const u = 0.35 + (0.65 * i) / Math.max(1, n - 1);
    const px = x + (tx - x) * u + 3 * u;
    const py = y + (ty - y) * u + 2 * u;
    const side = i % 2 ? 1 : -1;
    leaf(ctx, px, py, 22 + hash(i, 61) * 10, 7 + hash(i, 62) * 3, ang + side * (0.7 + hash(i, 63) * 0.5), lit);
  }
}

function bough(ctx: Ctx): void {
  // twigs behind it
  twig(ctx, 470, boughY(470) - 4, 54, -1.1, 5, 1);
  twig(ctx, 90, boughY(90) - 6, 44, -2.3, 4, 0);
  pixels(ctx, { x: 0, y: boughY(560) - 16, w: W, h: boughY(0) - boughY(560) + 34 }, boughPx, 2);
  // leaves hanging off it at either end
  for (let i = 0; i < 9; i++) {
    const right = i < 5;
    const x = right ? 410 + hash(i, 71) * 150 : hash(i, 71) * 120;
    leaf(ctx, x, boughY(x) + 6, 24 + hash(i, 72) * 14, 8 + hash(i, 73) * 4, Math.PI / 2 + (hash(i, 74) - 0.5) * 1.6, right ? 1 : 0);
  }
}

// ——— the sloth ———

// A three-toed sloth asleep, hanging from the bough by both arms, its legs hanging, its head dropped on its chest and
// resting against its left arm, smiling in its sleep. Its body, head, arms and legs are ONE form: the smooth union of
// round strokes along a simple skeleton (each a tapered capsule), shaded and inked as one (Tron, 2026-12-24: a creature
// is one continuous silhouette, never parts stuck on). The head and the tucked legs show where they rest on the body
// only by the soft fold in the fur where they lie on it.

/** The skeleton's strokes: [group, ax, ay, ar, bx, by, br] (a tapered capsule, a circle where a = b). Groups: 0 the head,
 *  1 the body, 2 and 3 the arms, 4 and 5 the legs. */
const BONES: [number, number, number, number, number, number, number][] = [
  [0, 261, 124, 31, 261, 124, 31],
  [1, 283, 142, 40, 286, 184, 45],
  [1, 286, 184, 45, 285, 206, 32],
  [2, 252, 142, 18.5, 222, 114, 14],
  [2, 222, 114, 14, 213, 88, 11],
  [2, 213, 88, 11.5, 212, 84, 12],
  [3, 316, 138, 18.5, 342, 110, 14],
  [3, 342, 110, 14, 350, 84, 11],
  [3, 350, 84, 11.5, 352, 79, 12],
  [4, 271, 208, 16, 255, 229, 12.5],
  [4, 255, 229, 12.5, 265, 245, 9.5],
  [5, 299, 208, 16, 316, 228, 12.5],
  [5, 316, 228, 12.5, 305, 244, 9.5],
];
/** The head's middle, its radius and its tilt (it lolls to the left, onto the arm). */
const HD = { x: 261, y: 124, r: 31, a: -0.3 };
/** The skeleton is laid out round its hands' middle (282, 82); on the card it hangs from the bough there, at SK.k. */
const SK = { x: 282, y: 82, k: 1.15, ty: 69 };
/** A point of the skeleton's on the card. */
const onCardS = (x: number, y: number): [number, number] => [SK.x + (x - SK.x) * SK.k, SK.ty + (y - SK.y) * SK.k];

/** Distance to one tapered capsule, its t along it. */
function capsule(x: number, y: number, b: (typeof BONES)[number]): [number, number] {
  const [, ax, ay, ar, bx, by, br] = b;
  const dx = bx - ax;
  const dy = by - ay;
  const l2 = dx * dx + dy * dy;
  const t = l2 > 0 ? sat(((x - ax) * dx + (y - ay) * dy) / l2) : 0;
  return [Math.hypot(x - ax - dx * t, y - ay - dy * t) - (ar + (br - ar) * t), t];
}

/** The form's signed distance at (x, y) (negative inside): the strokes melted together (a smooth minimum, so every join
 *  is a curve, no notch), and the nearest stroke's direction (the fur's lie); the nearest distance per group. */
function slothD(x: number, y: number, per?: Float32Array): { d: number; ax: number; ay: number } {
  let d = 1e9;
  let best = 1e9;
  let ax = 0;
  let ay = 1;
  if (per) per.fill(1e9);
  for (const b of BONES) {
    const [di] = capsule(x, y, b);
    if (per && di < per[b[0]]) per[b[0]] = di;
    if (di < best) {
      best = di;
      const l = Math.hypot(b[4] - b[1], b[5] - b[2]);
      if (l > 0) {
        ax = (b[4] - b[1]) / l;
        ay = (b[5] - b[2]) / l;
      } else {
        ax = 0;
        ay = 1;
      }
    }
    // (a smooth minimum, k 9)
    const h = Math.max(9 - Math.abs(d - di), 0) / 9;
    d = Math.min(d, di) - h * h * 9 * 0.25;
  }
  return { d, ax, ay };
}

const FUR: RGB = hex('#94805e');
const FUR_DARK: RGB = hex('#5a4834');
const CHEST: RGB = hex('#b8a27c');
const MASK: RGB = hex('#e8dcbc');
const STRIPE: RGB = hex('#3a2616');
const per = new Float32Array(6);

/** The sloth pixel by pixel: its form's height from its distance in (a pillow round each stroke, fullest along its
 *  middle), its fur lying along each stroke in streaks with a ragged, tufted edge, greyish brown, paler down its chest,
 *  darker on its back and limbs' far sides; its face: the pale mask, the dark stripes through the eyes, a darker cap; lit
 *  by the low sun at the right (gold, a rim along its right edges), the garden's teal in its shade, the cool sky's rim on
 *  its left; the folds where its head and legs lie on it; one ink line round all of it. */
function slothPx(x: number, y: number, o: Float32Array): void {
  const f = slothD(x, y, per);
  // (the tufted edge: the outline broken by the fur's tips)
  const tuft = (fbm(x * 0.32, y * 0.32, 2) - 0.5) * 3.2 + (vnoise(x * 0.9, y * 0.9) - 0.5) * 1.2;
  const d = f.d + tuft;
  if (d > 0.8) return;
  // the normal: the distance's slope, tipped up into a pillow as it goes in
  const e = 0.6;
  const gx = slothD(x + e, y).d - slothD(x - e, y).d;
  const gy = slothD(x, y + e).d - slothD(x, y - e).d;
  const gl = Math.hypot(gx, gy) || 1;
  const depth = sat(-f.d / 26);
  const nz = Math.sqrt(1 - (1 - depth) ** 2);
  const side = Math.sqrt(Math.max(0, 1 - nz * nz));
  // (the fur's lie: along the nearest stroke; its streaks)
  const along = x * f.ax + y * f.ay;
  const across = -x * f.ay + y * f.ax;
  const streak = fbm(across * 0.45, along * 0.06, 3);
  const hair = vnoise(across * 1.6, along * 0.25);
  let n = norm3([(gx / gl) * side + (streak - 0.5) * 0.25, (gy / gl) * side + (hair - 0.5) * 0.15, nz]);
  // its colours
  let col = lerp3(FUR, FUR_DARK, smooth(0.35, 0.75, streak) * 0.5);
  col = lerp3(col, hex('#3a2e22'), smooth(0.55, 0.8, hair) * 0.35);
  // the chest and belly paler down the middle
  const chest = (1 - smooth(14, 34, Math.abs(x - 288))) * smooth(150, 175, y) * (1 - smooth(205, 222, y)) * (per[1] < per[0] ? 1 : 0);
  col = lerp3(col, CHEST, chest * 0.6);
  // the limbs darker towards their tips
  const limb = Math.min(per[2], per[3], per[4], per[5]) < Math.min(per[0], per[1]) - 2 ? 1 : 0;
  col = lerp3(col, FUR_DARK, limb * 0.25);
  // the face: in the head's own frame (u across, v down), where the head lies over the rest
  const onHead = per[0] <= Math.min(per[1], per[2], per[3]) + 1.5;
  let faceInk = 0;
  if (onHead) {
    const ca = Math.cos(-HD.a);
    const sa = Math.sin(-HD.a);
    const u = ((x - HD.x) * ca - (y - HD.y) * sa) / HD.r;
    const v = ((x - HD.x) * sa + (y - HD.y) * ca) / HD.r;
    // a darker cap over the crown
    col = lerp3(col, hex('#6a5640'), smooth(-0.35, -0.75, v) * 0.6);
    // the pale mask: a broad oval round the eyes and muzzle
    const mk = Math.hypot(u / 0.9, (v - 0.1) / 0.78);
    const mask = 1 - smooth(0.8, 1, mk + (fbm(u * 9, v * 9, 2) - 0.5) * 0.18);
    col = lerp3(col, MASK, mask);
    // the dark stripes through the eyes, sweeping back and up
    for (const sd of [-1, 1]) {
      const cu = u - sd * 0.36;
      const cv = v + 0.02 - sd * cu * 0.25;
      const rot = sd * 0.3;
      const pu = cu * Math.cos(rot) + cv * Math.sin(rot);
      const pv = -cu * Math.sin(rot) + cv * Math.cos(rot);
      const st = 1 - smooth(0.78, 1, Math.hypot(pu / 0.4, pv / 0.15) + (vnoise(u * 12, v * 12) - 0.5) * 0.2);
      col = lerp3(col, STRIPE, st * 0.95);
    }
    // the muzzle's soft shade round the nose
    col = lerp3(col, hex('#c8b490'), (1 - smooth(0.1, 0.32, Math.hypot(u, v - 0.34))) * 0.5);
    n = norm3([n[0] + u * 0.15, n[1] + (v - 0.2) * 0.12, n[2]]);
    faceInk = 0;
  }
  // the light
  const nd = n[0] * SUN[0] + n[1] * SUN[1] + n[2] * SUN[2];
  const toward = 0.8 + 0.4 * smooth(200, 380, x);
  const key = smooth(-0.2, 0.6, nd) * (0.55 + 0.45 * nd) * toward;
  let R = col[0] * (0.22 + key * 1.3) + 12 * (1 - key);
  let G2 = col[1] * (0.26 + key * 1.15) + 26 * (1 - key);
  let B = col[2] * (0.4 + key * 0.62) + 32 * (1 - key);
  // the sky's soft light from above on the fur's tips
  const up = Math.max(0, -n[1]) * (1 - nz) * 0.5;
  R += 40 * up;
  G2 += 50 * up;
  B += 60 * up;
  // the fold under its chin where its head lies on its chest and arm (the head's lower edge inside the rest, soft, never
  // an ink line, fading out up its sides), and the shade the head throws below it
  const rest0 = Math.min(per[1], per[2], per[3]);
  const chin = smooth(HD.y + 4, HD.y + 22, y + (x - HD.x) * Math.sin(HD.a));
  const headFold = (1 - smooth(0, 4.5, Math.abs(per[0]))) * smooth(-1, -5, rest0) * chin;
  const headShade = per[0] > 0 ? (1 - smooth(0, 12, per[0])) * smooth(-2, -6, rest0) * chin : 0;
  const fold = Math.min(1, headFold * 0.6 + headShade * 0.45);
  R *= 1 - fold * 0.6;
  G2 *= 1 - fold * 0.58;
  B *= 1 - fold * 0.5;
  // the sun's gold rim on the edges facing it, the cool sky's on the far ones
  const edge = 1 - smooth(0.5, 5, -d);
  const facing = (gx * SUN[0] + gy * SUN[1]) / gl;
  const rim = edge * smooth(0.05, 0.6, facing);
  R += 250 * rim;
  G2 += 170 * rim;
  B += 70 * rim;
  const cool = edge * smooth(0.2, 0.8, (-gx * 0.7 - gy * 0.7) / gl) * 0.6;
  R += 40 * cool;
  G2 += 80 * cool;
  B += 100 * cool;
  const ink = Math.max(1 - smooth(-0.6, -2.4, d), faceInk);
  o[0] = tone(R * (1 - ink) + 10 * ink);
  o[1] = tone(G2 * (1 - ink) + 9 * ink);
  o[2] = tone(B * (1 - ink) + 8 * ink);
  o[3] = 1 - smooth(0, 0.8, d);
}

/** A point in the head's frame (u across, v down, in head radii) on the card. */
const onFace = (u: number, v: number): [number, number] => {
  const ca = Math.cos(HD.a);
  const sa = Math.sin(HD.a);
  return [HD.x + (u * ca - v * sa) * HD.r, HD.y + (u * sa + v * ca) * HD.r];
};

/** The face's lines: the closed eyes (lids curved down, in the stripes), the nose, the sleepy smile. */
function face(ctx: Ctx): void {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const sd of [-1, 1]) {
    const [ax, ay] = onFace(sd * 0.22, 0.02);
    const [cx, cy] = onFace(sd * 0.37, 0.14);
    const [bx, by] = onFace(sd * 0.52, 0.0);
    ctx.strokeStyle = '#0c0806';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.quadraticCurveTo(cx, cy, bx, by);
    ctx.stroke();
    // (a lit edge under each lid, catching the sun)
    ctx.strokeStyle = rgba('#d8b888', sd > 0 ? 0.55 : 0.3);
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(ax + 0.6, ay + 1.6);
    ctx.quadraticCurveTo(cx + 0.6, cy + 1.6, bx + 0.6, by + 1.6);
    ctx.stroke();
  }
  // the nose: a dark rounded triangle, a glint
  const [nx, ny] = onFace(0, 0.34);
  ctx.save();
  ctx.translate(nx, ny);
  ctx.rotate(HD.a);
  ctx.fillStyle = '#1a100a';
  ctx.beginPath();
  ctx.ellipse(0, 0, 5.2, 3.6, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = rgba('#ffe0b0', 0.7);
  ctx.beginPath();
  ctx.ellipse(1.6, -1.2, 1.6, 0.9, -0.3, 0, TAU);
  ctx.fill();
  ctx.restore();
  // the smile: up at its corners, a little dip in the middle under the nose
  const [m0x, m0y] = onFace(-0.24, 0.5);
  const [mcx, mcy] = onFace(0, 0.68);
  const [m1x, m1y] = onFace(0.24, 0.5);
  const [nbx, nby] = onFace(0, 0.44);
  const [nmx, nmy] = onFace(0, 0.58);
  ctx.strokeStyle = '#1a100a';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  // (a short line down from the nose to the smile's middle)
  ctx.moveTo(nbx, nby);
  ctx.lineTo(nmx, nmy);
  ctx.moveTo(m0x, m0y);
  ctx.quadraticCurveTo(mcx, mcy, m1x, m1y);
  ctx.stroke();
  ctx.restore();
}

/** The claws: three long hooks a hand, curved over the bough (the back half, over its top and down behind it, drawn
 *  before the bough so it hides their tips; the front half, from the hand to the bough's top, after the sloth), and two
 *  shorter a foot, curled in front of its belly. */
const HANDS: [number, number][] = [onCardS(212, 84), onCardS(352, 79)];
function clawPath(x: number, y: number, k: number, from: number, to: number): [number, number, number][] {
  // (up from the hand, over the bough's top, down behind it; k: which of the three, spread across the hand)
  const top = boughY(x) - boughR(x);
  const bx = x + (k - 1) * 6.5 * SK.k;
  const by = y - 3 * SK.k;
  const apex = top - 6 + Math.abs(k - 1) * 1.5;
  const out: [number, number, number][] = [];
  for (let i = 0; i <= 14; i++) {
    const t = from + ((to - from) * i) / 14;
    const px = bx + (k - 1) * 2.5 * t + 5 * t * t;
    const py = t < 0.62 ? by + (apex - by) * Math.sin(((t / 0.62) * Math.PI) / 2) : apex + (top + 6 - apex) * ((t - 0.62) / 0.38) ** 2;
    out.push([px, py, 3.1 * SK.k * (1 - t * 0.85)]);
  }
  return out;
}
function claws(ctx: Ctx, from: number, to: number): void {
  for (const [hx, hy] of HANDS) {
    for (let k = 0; k < 3; k++) {
      const p = clawPath(hx, hy, k, from, to);
      for (const [w, col] of [
        [1.4, INK],
        [0, '#e6d6b0'],
      ] as const) {
        ctx.fillStyle = col;
        ctx.beginPath();
        p.forEach(([x, y, r], i) => (i ? ctx.lineTo(x - r - w, y) : ctx.moveTo(x - r - w, y)));
        for (let i = p.length - 1; i >= 0; i--) ctx.lineTo(p[i][0] + p[i][2] + w, p[i][1]);
        ctx.closePath();
        ctx.fill();
      }
      // (the sun along each claw's right side)
      ctx.strokeStyle = rgba('#fff0c8', 0.7);
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      p.forEach(([x, y, r], i) => (i ? ctx.lineTo(x + r * 0.5, y) : ctx.moveTo(x + r * 0.5, y)));
      ctx.stroke();
    }
  }
}

/** Its feet's long claws, hanging from them and hooked in towards each other. */
function toeClaws(ctx: Ctx): void {
  // (each foot's three long claws hang from it and hook in towards the other foot, as a sloth's do at rest)
  for (const [x, y, dir] of [
    [262, 250, 1],
    [308, 249, -1],
  ] as const) {
    for (let k = 0; k < 3; k++) {
      ctx.save();
      ctx.translate(x - dir * (k - 1) * 4.2, y + Math.abs(k - 1) * -0.8);
      ctx.lineCap = 'round';
      const hook = (c: Ctx) => {
        c.beginPath();
        c.moveTo(0, -3);
        c.quadraticCurveTo(-dir * 1, 9, dir * 7, 10.5);
      };
      hook(ctx);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3.8;
      ctx.stroke();
      hook(ctx);
      ctx.strokeStyle = '#e6d6b0';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    }
  }
}

const SLOTH_BOX = (() => {
  const [x0, y0] = onCardS(176, 60);
  const [x1, y1] = onCardS(386, 268);
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
})();

function sloth(ctx: Ctx): void {
  ctx.save();
  ctx.translate(SK.x, SK.ty);
  ctx.scale(SK.k, SK.k);
  ctx.translate(-SK.x, -SK.y);
  pixels(ctx, { x: 176, y: 60, w: 210, h: 208 }, slothPx, 2);
  face(ctx);
  toeClaws(ctx);
  ctx.restore();
  claws(ctx, 0, 0.62);
}

// ——— the Zzz ———

/** One Z at (x, y), size s: white with a dark edge. */
function oneZ(ctx: Ctx, x: number, y: number, s: number, a: number): void {
  const zp = (): void => {
    ctx.beginPath();
    ctx.moveTo(x - s * 0.5, y - s * 0.5);
    ctx.lineTo(x + s * 0.5, y - s * 0.5);
    ctx.lineTo(x - s * 0.5, y + s * 0.5);
    ctx.lineTo(x + s * 0.5, y + s * 0.5);
  };
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  zp();
  ctx.strokeStyle = rgba('#0a1a20', 0.9 * a);
  ctx.lineWidth = s * 0.3 + 3;
  ctx.stroke();
  zp();
  ctx.strokeStyle = rgba('#fff8e8', a);
  ctx.lineWidth = s * 0.3;
  ctx.stroke();
  ctx.restore();
}

/** Where the Zzz rise from (over its crown) and the still's three: offset and size. */
const ZZ: [number, number] = onCardS(238, 124);
const ZS: [number, number, number][] = [
  [0, 0, 10],
  [-28, -9, 12],
  [-58, -18, 15],
];

/** The still's Zzz's box (a still-only sprite). */
const ZZZ_BOX = { x: ZZ[0] - 80, y: ZZ[1] - 34, w: 96, h: 48 };

// ——— live: the afternoon going on (the ambient) ———

/** A fixed hash in 0…1 (the ambient never draws crand). */
const h01 = (i: number, j: number): number => hash(i * 7 + 3, j * 13 + 5);

/** The ambient, a function of the loop's phase p (whole cycles a loop): its Zzz rising off its face one after another,
 *  out past its arm into the open hedge under the bough, swelling and fading; its slow sleeping breath, three a loop (its belly filling, the whole of it
 *  lengthening a little from its hands); gnats dancing in the low sun at the right, lit gold against the hedge; the
 *  leaves at the bough's ends stirring. */
function siestaAmbient(k: CardLive): RareAmbient {
  const sl = k.sprite('sloth');
  const n = k.calm ? 6 : 16;
  const gnats = Array.from({ length: n }, (_, i) => ({
    ax: 8 + h01(i, 1) * 16,
    ay: 6 + h01(i, 2) * 12,
    fx: 9 + Math.floor(h01(i, 3) * 8),
    fy: 7 + Math.floor(h01(i, 4) * 8),
    f2: 19 + Math.floor(h01(i, 5) * 9),
    p1: h01(i, 6) * TAU,
    p2: h01(i, 7) * TAU,
    p3: h01(i, 8) * TAU,
    ox: (h01(i, 9) - 0.5) * 26,
    oy: (h01(i, 10) - 0.5) * 22,
  }));
  return {
    update(p) {
      // (breathing, three a loop, slow and deep; the beat's sigh rides on top)
      const br = 0.5 - 0.5 * Math.cos(TAU * 3 * p);
      sl.scaleX += 0.006 * br;
      sl.scaleY += 0.014 * br;
    },
    draw(ctx, p) {
      // the Zzz: three at a time, one every second, drifting off its face out to the left past its arm, under the bough
      for (let i = 0; i < 3; i++) {
        const f = (i / 3 + 2 * p) % 1;
        const a = smooth(0, 0.14, f) * (1 - smooth(0.55, 1, f));
        if (a <= 0.004) continue;
        const x = ZZ[0] - f * 88 + Math.sin(f * TAU * 1.5 + i) * 2;
        const y = ZZ[1] - f * 28 + Math.cos(f * TAU + i) * 2;
        oneZ(ctx, x, y, 7 + f * 10, 0.95 * a);
      }
      // gnats dancing in the sun: each zigzags round the swarm's middle, which drifts; lit by the sun at the right
      const cx = 474 + 10 * Math.sin(TAU * p) + 4 * Math.sin(TAU * 3 * p + 1);
      const cy = 150 + 6 * Math.sin(TAU * 2 * p + 0.6);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const q of gnats) {
        const x = cx + q.ox + q.ax * Math.sin(TAU * q.fx * p + q.p1) + q.ax * 0.35 * Math.sin(TAU * q.f2 * p + q.p3);
        const y = cy + q.oy + q.ay * Math.sin(TAU * q.fy * p + q.p2);
        const lit = 0.55 + 0.45 * smooth(420, 540, x);
        // (its wings catching the sun as it turns)
        const fl = 0.7 + 0.3 * Math.sin(TAU * q.f2 * 2 * p + q.p2);
        glowFast(ctx, x, y, 4.4, '#ffb85a', 0.4 * lit * fl);
        ctx.fillStyle = rgba('#fff2cc', 0.9 * lit * fl);
        ctx.fillRect(x - 1.1, y - 1.1, 2.2, 2.2);
      }
      ctx.restore();
    },
  };
}

/** A leaf let go by the bough in the sigh's breeze: it drifts down, rocking, and fades. */
function fallingLeaf(ctx: Ctx, u: number): void {
  const a = smooth(0, 0.12, u) * (1 - smooth(0.75, 1, u));
  if (a <= 0.01) return;
  const x = 404 - 40 * u + 16 * Math.sin(u * TAU * 1.5);
  const y = 96 + 150 * u;
  ctx.save();
  ctx.globalAlpha = a;
  leaf(ctx, x, y, 16, 5.5, 0.4 + 0.9 * Math.sin(u * TAU * 1.5 + 0.6), 1);
  ctx.restore();
}

// ——— the picture ———

function world(ctx: Ctx): void {
  pixels(ctx, { x: 0, y: 0, w: W, h: H }, gardenPx);
  L.surround(ctx, 0.3);
  // the sun's glow at the right edge, low
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  glowAt(ctx, 600, 150, 240, '#ff9a40', 0.3);
  ctx.restore();
  // the hedge's nearer leaves: a layer in front of its blur, the ones at the right in the sun
  for (let i = 0; i < 16; i++) {
    const right = i < 10;
    const x = right ? 420 + hash(i, 81) * 140 : 10 + hash(i, 81) * 80;
    const y = right ? 120 + hash(i, 82) * 160 : 130 + hash(i, 82) * 150;
    leaf(ctx, x, y, 26 + hash(i, 83) * 22, 9 + hash(i, 84) * 5, -Math.PI / 2 + (hash(i, 85) - 0.5) * 2.4, right ? 1 : 0);
  }
  // the claws' far halves (over the bough's top and down behind it: the bough hides their tips), then the bough
  claws(ctx, 0.62, 1);
  bough(ctx);
  // where its hands grip, the bough's bark in their shade
  for (const [hx, hy] of HANDS) L.contact(ctx, hx + 6, hy + 9, 18, 5, 0.5);
  // the near leaves in the corners, out of the light
  leaf(ctx, -10, 200, 120, 30, -0.35);
  leaf(ctx, 20, 310, 90, 22, -1.0);
}

export const SIESTA_CARD: CardSceneSpec = {
  id: 'siesta',
  frame: 'window',
  motion: 'idle',
  focus: { x: 282, y: 150, r: 112 },
  budget: RARE_BUDGET,
  layers: [
    { id: 'world', draw: (ctx) => world(ctx) },
    { id: 'sloth', motion: 'sprite', box: SLOTH_BOX, draw: (ctx) => sloth(ctx) },
    // the Zzz as they are in the still (live they rise off it all loop instead: siestaAmbient)
    { id: 'zzz', motion: 'sprite', stillOnly: true, box: ZZZ_BOX, draw: (ctx) => ZS.forEach(([dx, dy, s]) => oneZ(ctx, ZZ[0] + dx, ZZ[1] + dy, s, 1)) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.16, cool: 0.26, sat: 0.1 }),
  shade: L.shade({ w: W, h: H }, 0.45, 0.4),
};

registerCardScene(
  SIESTA_CARD,
  rareLive({
    loop: 6,
    at: 1,
    dur: 4,
    sprites: { sloth: 1 },
    setup(k) {
      const sl = k.sprite('sloth');
      // it breathes from its hands on the bough: they stay where they grip
      sl.pivot = [SK.x, SK.ty];
      return {
        beat(u) {
          // a deep sigh: its belly fills and it hangs a little longer, then lets it out
          const b = bump(u, 0.45);
          sl.scaleX = 1 + 0.01 * b;
          sl.scaleY = 1 + 0.03 * b;
          sl.rotation = 0;
        },
        draw(ctx, u) {
          fallingLeaf(ctx, u);
        },
      };
    },
    ambient: siestaAmbient,
  }),
);
