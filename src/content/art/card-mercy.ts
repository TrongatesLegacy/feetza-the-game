// Cutter's Mercy's card (Rare: a still and one idle beat). The card finishes off a foot that is nearly beaten (an
// execute: smacks finish feet under a little health), so: on the very lip of a sea cliff at golden hour a pepperoni
// pizza lies at the edge, and one slice has slid off it and hangs over the long drop to the sea, held only by one last
// rope of molten mozzarella; a pizza cutter, whole in clean side profile, is set on the rope where it goes over the
// lip and bites through it: a white-gold flash, the rope necked to its last strands. Hanging on by a thread, finished
// with one small cut. No foot (re-pitched in Rare batch 42 after four foot failures: the gate's CM5, the last strand).
//
// Lit with the kit's lighting pass (keyLight): the one light is the bite's flash (the brightest thing), gold on the
// wheel, the rope, the slice's tip and the cliff's corner. The low sun is off the picture at the left behind the cliff:
// it warms the sky over the land, rims the pizza, the rope and the slice's left edges gold and leaves the cliff's face,
// which looks at us, in a violet shade. The sea far below is the dark behind the slice.
//
// Far to near: the sky, the far headland, the sea and its stacks, the clifftop's grass and the pizza on it, the cliff's
// face, the rope down to the bite (still); the slice and the rope under the bite (a sprite); the cutter (a sprite); the
// bite's flash (a boxed still). Live: the cutter lifts and bites again, a flash, the slice drops and swings on the
// stretching rope, a drip of cheese falls.

import { type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { glowAt, glowFast } from '../../art/scene/kit';
import { RARE_BUDGET, type RareAmbient, bump, flash, rareLive, spring } from '../../art/scene/rare';
import { twinkle } from '../../art/scene/treasure';
import { pxPerUnit } from '../../art/style/kit';
import { type Ctx, makeCanvas, rgba } from '../../art/util';
import { type CardLive, registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
const TAU = Math.PI * 2;
const INK = '#140a12';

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
type V3 = [number, number, number];
const hex = (h: string): RGB => {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const lerp3 = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const mul3 = (a: RGB, k: number): RGB => [a[0] * k, a[1] * k, a[2] * k];
function norm3(v: V3): V3 {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
}
const dot3 = (a: readonly number[], b: readonly number[]): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** A soft shoulder for bright values (a hot light rolls off to white rather than clipping). */
const tone = (v: number): number => (v < 170 ? v : 255 - 85 * Math.exp(-(v - 170) / 85));
const put = (o: Float32Array, c: RGB, a = 1): void => {
  o[0] = tone(c[0]);
  o[1] = tone(c[1]);
  o[2] = tone(c[2]);
  o[3] = a;
};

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

// ——— the place ———

/** The horizon (we hang in the air off the cliff, a little above its top). */
const HOR = 60;
/** The clifftop's front edge (the lip over the face that looks at us), its corner at the right where it turns away
 *  along the coast, and its far edge against the sea. */
const CORNER: [number, number] = [264, 112];
const frontY = (x: number): number => 112 + 2.4 * Math.sin(x * 0.055 + 0.6) + 1.4 * Math.sin(x * 0.17 + 1) + 2 * smooth(120, 0, x);
/** The clifftop's right edge (it runs away up to the right, along the coast) at height y. */
const rightX = (y: number): number => CORNER[0] + (CORNER[1] - y) * 0.95 + 2.2 * Math.sin(y * 0.4);
/** The land's far edge (the coast running away into the haze at the left). */
const backY = (x: number): number => HOR + 3 + x * 0.055;
/** The face's right side (where the corner drops to the sea), a little undercut, at height y. */
const faceR = (y: number): number => CORNER[0] - (y - CORNER[1]) * 0.15 + 3 * Math.sin(y * 0.09) + 7 * (fbm(2, y * 0.04, 3) - 0.5) - 5 * smooth(122, 140, y) * (1 - smooth(148, 172, y));

/** The bite: where the wheel's edge meets the rope, just over the corner. The one light sits here. */
const BITE: [number, number] = [270, 121];
const L = keyLight({ x: BITE[0], y: BITE[1], col: '#ffbc54', reach: 250, dark: '#0a0a24', fill: '#3a3a72', hot: '#fffbe8', rimCol: '#ffd890' });
/** The low sun, off the picture at the left behind the cliff (its way from a point, for rims), and its place for the
 *  sky's glow. */
const SUN_IN: V3 = norm3([-0.9, -0.22, -0.25]);
const SUN_AT: [number, number] = [-40, 52];

// ——— the sky, the sea, the land ———

/** The world pixel by pixel: the evening sky warm over the land at the left, dusky violet to the right and up; the sea
 *  far below, dark and deep blue, its swell catching the sky; the clifftop's grass lit gold by the low sun in long
 *  streaks; the face under the lip in a violet shade, its beds and joints, a haze down it. */
function worldPx(x: number, y: number, o: Float32Array): void {
  let c: RGB;
  const fy = frontY(x);
  const onTop = y > backY(x) && y <= fy && x < rightX(y);
  const onFace = y > fy - 0.5 && x < faceR(y);
  if (onFace) c = facePx(x, y, fy);
  else if (onTop) c = topPx(x, y, fy);
  else if (y < HOR) c = skyPx(x, y);
  else c = (x > STACK.x - 80 && y > STACK.y - 20 && stackPx(x, y)) || seaPx(x, y);
  put(o, c);
}

function skyPx(x: number, y: number): RGB {
  const t = sat(y / HOR);
  let c = lerp3(hex('#1e1e56'), hex('#5a4890'), smooth(0, 0.7, t));
  c = lerp3(c, hex('#e88a90'), smooth(0.5, 1, t) * 0.75);
  // the sun's glow over the land at the left
  const sd = Math.hypot((x - SUN_AT[0]) * 0.6, y - SUN_AT[1]);
  c = lerp3(c, hex('#ffc070'), smooth(260, 30, sd) * 0.75);
  c = lerp3(c, hex('#fff0c0'), smooth(90, 10, sd) * 0.6);
  // long thin clouds, lit gold-pink underneath, violet on top
  const cl = smooth(0.58, 0.7, fbm(x * 0.006, y * 0.08, 4)) * smooth(0.15, 0.4, t) * (1 - smooth(0.82, 0.95, t));
  const under = smooth(0.4, 0.75, fbm(x * 0.006, y * 0.08 + 0.4, 4));
  c = lerp3(c, lerp3(hex('#7a5a98'), hex('#ffc898'), under * smooth(500, 60, sd)), cl * 0.6);
  // the far headland at the right, low on the horizon, in the haze
  const hr = HOR - 3 - 6 * smooth(410, 470, x) - 3 * fbm(x * 0.03, 3, 2);
  if (x > 410 && y > hr) c = lerp3(hex('#8a5a8e'), hex('#5a4678'), smooth(hr, HOR, y));
  return c;
}

function seaPx(x: number, y: number): RGB {
  const t = sat((y - HOR) / (H - HOR));
  let c = lerp3(hex('#a47096'), hex('#38346c'), smooth(0, 0.18, t));
  c = lerp3(c, hex('#141a44'), smooth(0.12, 0.75, t));
  c = lerp3(c, hex('#0a0e2c'), smooth(0.7, 1, t));
  // the swell: long lines foreshortened near the horizon, broader nearer, their backs catching the sky
  const k = 0.12 + t * 1.4;
  const sw = fbm(x * 0.018 / k, (y - HOR) * 0.22 / k, 4);
  const crest = smooth(0.58, 0.74, sw);
  c = lerp3(c, lerp3(hex('#8a76b8'), hex('#4a5a9a'), t), crest * (0.4 - t * 0.25));
  c = lerp3(c, hex('#06081e'), smooth(0.42, 0.25, sw) * 0.35 * t);
  // the sun's glitter near the horizon at the left, and a warm sheen on the sea under the land
  const gl = smooth(0.7, 0.85, vnoise(x * 0.25, (y - HOR) * 1.6 / k)) * smooth(320, 0, x) * (1 - smooth(0, 0.3, t));
  c = lerp3(c, hex('#ffd8a0'), gl * 0.6);
  // whitecaps: short pale streaks on the swell, nearer ones bigger
  const foam = smooth(0.78, 0.86, fbm(x * 0.03 / k + 7, (y - HOR) * 0.5 / k, 3)) * smooth(0.05, 0.4, t);
  c = lerp3(c, hex('#b8c0ec'), foam * 0.4);
  // haze where the sea meets the sky
  c = lerp3(c, hex('#b07c9c'), (1 - smooth(0, 6, y - HOR)) * 0.6);
  return c;
}

/** A near sea stack at the right, standing up out of the sea far below (its foot in the mist): a column of the cliff's
 *  rock, its flat grassy top catching the low sun at the left, its sunward edge rimmed gold, its face in violet shade. */
const STACK = { x: 506, y: 164, rx: 40 };
const stackHW = (y: number): number => STACK.rx + (y - STACK.y) * 0.12 + 5 * (fbm(y * 0.05, 4, 2) - 0.5);
/** The stack's craggy top at x: jagged, higher towards its middle. */
const stackTop = (x: number): number => STACK.y + 0.3 * Math.abs(x - STACK.x - 6) + 14 * (fbm(x * 0.07, 2, 3) - 0.5) + 4 * Math.abs(Math.sin(x * 0.21));
function stackPx(x: number, y: number): RGB | null {
  const ty = stackTop(x);
  if (y < ty) return null;
  const hw = stackHW(y);
  const ax = (x - STACK.x) / hw;
  if (Math.abs(ax) > 1) return null;
  const [h, bf, jf] = faceH(x * 1.3 + 40, y * 1.3);
  let c = lerp3(hex('#4a3050'), hex('#24162e'), smooth(-0.7, 0.6, ax));
  c = mul3(c, 0.85 + 0.03 * h);
  c = lerp3(c, hex('#100818'), smooth(0.9, 1, bf) * 0.6 + smooth(0.95, 0.99, jf) * 0.4);
  // its sunward edge rimmed gold, a little turf on its top lit by the low sun
  c = lerp3(c, hex('#ffb070'), smooth(-0.82, -0.98, ax) * 0.65);
  c = lerp3(c, lerp3(hex('#6a6a3a'), hex('#d0b060'), smooth(0.2, -0.6, ax)), smooth(3, 0.5, y - ty) * 0.9);
  c = lerp3(c, hex('#3a3674'), smooth(STACK.y + 30, H, y) * 0.6);
  return c;
}

/** The clifftop at (x, y) (fy the lip there): sea pinks and short turf, the sun raking it from the left in long
 *  gold streaks, the far part in the haze; a lit roll of turf along the lip. */
function topPx(x: number, y: number, fy: number): RGB {
  const depth = sat((fy - y) / Math.max(4, fy - backY(x)));
  const k = 0.2 + (1 - depth) * 0.8;
  const n = fbm(x * 0.05 / k, y * 0.22 / k, 4);
  const streak = smooth(0.45, 0.72, fbm(x * 0.01 / k, y * 0.3 / k, 3));
  let c = lerp3(hex('#5a6a34'), hex('#a8a048'), n);
  c = lerp3(c, hex('#e8c060'), streak * 0.6);
  c = lerp3(c, hex('#2e3a26'), smooth(0.4, 0.2, n) * 0.6);
  // sea pinks dotted in the turf
  const pink = smooth(0.88, 0.94, vnoise(x * 0.55 / k, y * 2 / k)) * (1 - depth);
  c = lerp3(c, hex('#f09ab8'), pink * 0.7);
  // the haze far back, the lip's lit roll of turf
  c = lerp3(c, hex('#b08aa8'), smooth(0.3, 1, depth) * 0.75);
  c = lerp3(c, hex('#ffd890'), smooth(fy - 4, fy - 1, y) * 0.55);
  c = lerp3(c, hex('#3a2a20'), smooth(fy - 1.2, fy, y) * 0.7);
  return c;
}

/** The face's rock as a height field towards us: beds that bulge out between their cracks, blocks between the joints
 *  (staggered per bed), weathered all over. */
function faceH(x: number, y: number): [number, number, number, number] {
  const bedF = (y + fbm(x * 0.012, y * 0.02, 3) * 34 - x * 0.05) / 26;
  const bed = Math.floor(bedF);
  const bf = bedF - bed;
  const jointF = (x + (y - CORNER[1]) * (hash(bed, 5) - 0.5) * 0.6) / (34 + hash(bed, 3) * 30) + hash(bed, 4) * 3 + fbm(x * 0.03, y * 0.05, 2) * 0.7;
  const jf = jointF - Math.floor(jointF);
  const h = 5 * Math.sin(Math.PI * bf) ** 0.5 + 3.4 * Math.sin(Math.PI * jf) ** 0.4 + 6 * fbm(x * 0.05, y * 0.05, 4) + 2 * fbm(x * 0.2, y * 0.2, 2) + 4 * hash(Math.floor(jointF), bed);
  return [h, bf, jf, hash(Math.floor(jointF), bed)];
}

/** The face under the lip: rock in bulging beds and blocks, in the violet shade (the sun is behind the cliff), lit by
 *  the bright sky past the corner from the upper right and the bite's gold at the corner; dark cracks, the undercut's
 *  shade under the lip, a haze thickening down into the drop. */
function facePx(x: number, y: number, fy: number): RGB {
  const dy = y - fy;
  const [, bf, jf, tint] = faceH(x, y);
  const e = 0.8;
  const hx = (faceH(x + e, y)[0] - faceH(x - e, y)[0]) / (2 * e);
  const hy = (faceH(x, y + e)[0] - faceH(x, y - e)[0]) / (2 * e);
  const n = norm3([-hx * 0.9, -hy * 0.9, 1]);
  let base = lerp3(hex('#6a4660'), hex('#4a3050'), tint);
  base = lerp3(base, hex('#80687a'), smooth(0.6, 0.8, fbm(x * 0.08 + 5, y * 0.08, 3)) * 0.4);
  // the sky's fill from the upper right, a little of the warm sky from the left over the top, the sea's dark below
  const sky = Math.max(0, dot3(n, norm3([0.55, -0.55, 0.6])));
  const warm = Math.max(0, dot3(n, norm3([-0.4, -0.8, 0.45])));
  let c = mul3(base, 0.32 + 0.6 * sky);
  c = lerp3(c, hex('#d08a90'), warm * 0.18 * (1 - smooth(0, 60, dy)));
  // the cracks: dark at each bed's foot and in the joints
  c = lerp3(c, hex('#120a1a'), smooth(0.9, 1, bf) * 0.75);
  c = lerp3(c, hex('#120a1a'), smooth(0.94, 0.995, jf) * 0.6);
  // the undercut's deep shade just under the lip
  c = lerp3(c, hex('#0e0818'), smooth(0, 4, dy) * (1 - smooth(8, 26, dy)) * 0.75);
  // the corner: its edge rimmed by the bright sea-sky beyond, its rock warmed gold by the bite
  const fr = faceR(y);
  c = lerp3(c, hex('#c8a8d8'), smooth(fr - 4, fr - 0.5, x) * 0.55);
  c = lerp3(c, hex('#ffc878'), smooth(fr - 5, fr - 0.5, x) * smooth(120, 0, Math.hypot(x - BITE[0], y - BITE[1])) * 0.9);
  const bx = BITE[0] - x;
  const by = BITE[1] - y;
  const bd = Math.hypot(bx, by) || 1;
  const bl = Math.max(0, (n[0] * bx + n[1] * by) / bd * 0.8 + n[2] * 0.3) * smooth(110, 0, bd);
  c = lerp3(c, lerp3(base, hex('#ffc070'), 0.6), sat(bl * 1.1));
  // rain streaks down the face (darker and paler runs)
  const run = fbm(x * 0.22, y * 0.012, 3);
  c = mul3(c, 0.86 + 0.28 * run);
  // the haze down the drop, and the dusk pooling in the face's far left
  c = lerp3(c, hex('#3a3674'), smooth(fy + 20, H, y) * 0.62);
  c = lerp3(c, hex('#1a1636'), smooth(180, 0, x) * 0.45);
  c = mul3(c, 0.88);
  return c;
}

/** Far stacks in the sea at the right, with their surf, and two far gulls (specks: nothing near is bird-shaped). */
function stacks(ctx: Ctx): void {
  for (const [sx, sy, sw, sh] of [
    [392, 96, 12, 18],
    [522, 88, 8, 11],
  ] as const) {
    ctx.fillStyle = '#2e2448';
    ctx.beginPath();
    ctx.moveTo(sx - sw / 2, sy);
    ctx.lineTo(sx - sw * 0.38, sy - sh * 0.8);
    ctx.lineTo(sx - sw * 0.05, sy - sh);
    ctx.lineTo(sx + sw * 0.4, sy - sh * 0.74);
    ctx.lineTo(sx + sw / 2, sy);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = rgba('#f0a888', 0.75);
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(sx - sw / 2, sy);
    ctx.lineTo(sx - sw * 0.38, sy - sh * 0.8);
    ctx.lineTo(sx - sw * 0.05, sy - sh);
    ctx.stroke();
    ctx.strokeStyle = rgba('#dfe6ff', 0.4);
    ctx.beginPath();
    ctx.ellipse(sx, sy + 1, sw * 0.85, 2, 0, 0, TAU);
    ctx.stroke();
  }
  ctx.strokeStyle = rgba('#fff4e4', 0.85);
  ctx.lineWidth = 1.1;
  ctx.lineCap = 'round';
  for (const [gx, gy, s] of [
    [404, 56, 4],
    [430, 66, 3],
    // two far below the lip, over the sea (the drop's depth)
    [384, 196, 3.4],
    [414, 236, 2.8],
  ] as const) {
    ctx.beginPath();
    ctx.moveTo(gx - s, gy - s * 0.4);
    ctx.quadraticCurveTo(gx - s * 0.4, gy - s * 0.7, gx, gy);
    ctx.quadraticCurveTo(gx + s * 0.4, gy - s * 0.7, gx + s, gy - s * 0.4);
    ctx.stroke();
  }
}

/** A grassy ledge across the face part way down (thrift on it, its top catching the warm sky, a shadow under it). */
const ledgeY = (x: number): number => frontY(x) + 66 + 5 * Math.sin(x * 0.028 + 1) + 3 * (fbm(x * 0.05, 9, 2) - 0.5) - x * 0.04;
function ledge(ctx: Ctx, off = 0, seed = 0): void {
  const ly = (x: number): number => ledgeY(x) + off;
  const x1 = faceR(ly(200)) - 22 - off * 0.2;
  ctx.save();
  // its shadow on the rock under it
  ctx.beginPath();
  ctx.moveTo(0, ly(0));
  for (let x = 0; x <= x1; x += 4) ctx.lineTo(x, ly(x));
  for (let x = x1; x >= 0; x -= 4) ctx.lineTo(x, ly(x) + 9 - 4 * smooth(x1 - 40, x1, x));
  ctx.closePath();
  ctx.fillStyle = rgba('#0e0818', 0.55);
  ctx.fill();
  // the ledge's top: a band of turf, lit along its upper edge
  ctx.beginPath();
  ctx.moveTo(0, ly(0) - 3);
  for (let x = 0; x <= x1; x += 3) ctx.lineTo(x, ly(x) - 3 + 1.2 * Math.sin(x * 0.9));
  for (let x = x1; x >= 0; x -= 3) ctx.lineTo(x, ly(x) + 1.5 - 3 * smooth(x1 - 30, x1, x));
  ctx.closePath();
  const g = ctx.createLinearGradient(0, ly(100) - 4, 0, ly(100) + 2);
  g.addColorStop(0, '#b8a060');
  g.addColorStop(1, '#3a3a2a');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.lineCap = 'round';
  for (let i = 0; i < 60; i++) {
    const bx = hash(i + seed, 71) * x1;
    const by = ly(bx) - 2;
    const len = 3 + hash(i + seed, 72) * 6;
    const a = -Math.PI / 2 + (hash(i + seed, 73) - 0.5) * 1.2;
    ctx.strokeStyle = hash(i + seed, 74) > 0.4 ? '#c8b070' : '#5a5a3a';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.lineTo(bx + Math.cos(a) * len, by + Math.sin(a) * len);
    ctx.stroke();
    if (hash(i + seed, 75) > 0.72) {
      ctx.fillStyle = '#f2a0c0';
      ctx.beginPath();
      ctx.arc(bx + Math.cos(a) * len, by + Math.sin(a) * len, 1.6, 0, TAU);
      ctx.fill();
    }
  }
  ctx.restore();
}

/** Sea mist rising up the face's foot from the drop, cool violet, thickest at the bottom left. */
function mist(ctx: Ctx): void {
  const g = ctx.createLinearGradient(0, H, 0, H - 90);
  g.addColorStop(0, rgba('#6a5a9a', 0.55));
  g.addColorStop(1, rgba('#6a5a9a', 0));
  ctx.fillStyle = g;
  ctx.fillRect(0, H - 90, W, 90);
  for (let i = 0; i < 5; i++) {
    const mx = 20 + i * 55 + hash(i, 81) * 20;
    const my = H - 18 - hash(i, 82) * 30;
    const mg = ctx.createRadialGradient(mx, my, 4, mx, my, 50);
    mg.addColorStop(0, rgba('#8a7ab0', 0.28));
    mg.addColorStop(1, rgba('#8a7ab0', 0));
    ctx.fillStyle = mg;
    ctx.fillRect(mx - 50, my - 50, 100, 100);
  }
}

/** Tufts of thrift and grass along the lip either side of the pizza, dark at the root, their tips lit gold. */
function tufts(ctx: Ctx): void {
  ctx.save();
  ctx.lineCap = 'round';
  // the turf's ragged overhang: roots and grass hanging over the lip, dark, their ends catching the sky
  for (let i = 0; i < 120; i++) {
    const bx = 2 + hash(i, 61) * (CORNER[0] - 6);
    const by = frontY(bx) + 0.5;
    const len = 3 + hash(i, 62) ** 2 * 12;
    const a = Math.PI / 2 + (hash(i, 63) - 0.5) * 0.5;
    ctx.strokeStyle = rgba(hash(i, 64) > 0.5 ? '#2a1e20' : '#4a3a2a', 0.9);
    ctx.lineWidth = 0.8 + hash(i, 65) * 0.9;
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.quadraticCurveTo(bx + Math.cos(a) * len * 0.5 + 1.5, by + Math.sin(a) * len * 0.5, bx + Math.cos(a) * len, by + Math.sin(a) * len);
    ctx.stroke();
  }
  for (let i = 0; i < 90; i++) {
    const bx = 4 + hash(i, 41) * 262;
    if (bx > 112 && bx < 262) continue;
    const by = frontY(bx) - 0.5;
    const a = -Math.PI / 2 + (hash(i, 43) - 0.5) * 1.1;
    const len = 5 + hash(i, 42) * 9;
    const g = ctx.createLinearGradient(bx, by, bx + Math.cos(a) * len, by + Math.sin(a) * len);
    g.addColorStop(0, '#1e1a1c');
    g.addColorStop(1, hash(i, 44) > 0.3 ? '#f0c870' : '#8a8a4a');
    ctx.strokeStyle = g;
    ctx.lineWidth = 1.1 + hash(i, 45);
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.quadraticCurveTo(bx + Math.cos(a - 0.3) * len * 0.5, by + Math.sin(a - 0.3) * len * 0.5, bx + Math.cos(a) * len, by + Math.sin(a) * len);
    ctx.stroke();
  }
  ctx.restore();
}

// ——— the pizza on the lip ———

/** The pizza lying on the clifftop: its middle, radius (card units across), how much its depth is squashed (we look
 *  down at it a little), and how high its height field stands up on the card a unit. */
const PC: [number, number] = [190, 94];
const PR = 68;
const FS = 0.33;
const PK = 0.95;
/** The gap where the slice was: its middle's way (mostly towards us and to the right, at the corner) and half its angle. */
const GAP = 0.85;
const GAP_HALF = 0.42;
/** Pepperoni on the pizza (plane units from its middle). */
const PPEP: [number, number, number][] = [
  [-30.8, -17.6, 10.5],
  [-4.4, -37.4, 9.9],
  [-44, 15.4, 10.5],
  [22, -41.8, 8.8],
  [-11, 37.4, 9.9],
  [-52.8, -33, 8.2],
  [4.4, 4.4, 8.8],
];

/** The pizza's height at a plane point (px across, pz towards us) and which part is there (0 none, 1 cheese, 2 crust,
 *  3 pepperoni, 4 a cut side). */
function pizzaH(px: number, pz: number): [number, number] {
  const r = Math.hypot(px, pz);
  if (r > PR + 1) return [0, 0];
  // the gap: the cut sides' distance from the wedge
  const a = Math.atan2(pz, px) - GAP;
  const aw = Math.abs(Math.atan2(Math.sin(a), Math.cos(a)));
  const cut = (aw - GAP_HALF) * r;
  if (cut < 0 && r > 3) return [0, 0];
  const edge = Math.min(PR - r, r > 3 ? cut : 9);
  const wall = smooth(0, 1.6, edge);
  const cr = (r - (PR - 9)) / 9;
  if (cr > -1) {
    const roll = Math.sqrt(Math.max(0, 1 - cr * cr));
    const ch = (4 + 8 * roll) * smooth(0, 4, PR - r) * smooth(-0.5, 2, cut) + 1.2 * (fbm(px * 0.3, pz * 0.3, 2) - 0.5);
    if (cr > -0.3 || ch > 6.5) return [Math.max(ch, 3.4 * wall), 2];
  }
  let h = 3.6 + 1.1 * (fbm(px * 0.12, pz * 0.12, 3) - 0.5) + 1 * smooth(0.62, 0.8, vnoise(px * 0.3, pz * 0.3));
  for (const [qx, qz, rad] of PPEP) {
    const d = Math.hypot(px - qx, pz - qz) / rad;
    if (d < 1) return [(h + 1 + 0.8 * d * d) * wall, 3];
  }
  return [h * wall, cut < 1.6 && r > 3 ? 4 : 1];
}

/** The colour of the pizza's parts (shared with the slice): crust, pepperoni, a cut side, cheese; and how shiny. */
function pizzaBase(part: number, u: number, v: number, h: number, nz: number): [RGB, number, number] {
  if (part === 2) {
    const bake = smooth(0.3, 0.9, nz) * 0.5 + 0.5 * fbm(u * 0.25, v * 0.25, 3);
    let b = lerp3(hex('#eaa850'), hex('#9a5220'), bake);
    b = lerp3(b, hex('#5a2c10'), smooth(0.72, 0.85, vnoise(u * 0.6, v * 0.5)) * 0.6);
    b = lerp3(b, hex('#f8e8c8'), smooth(0.72, 0.86, vnoise(u * 1.4 + 9, v * 1.4)) * 0.35);
    return [b, 12, 0.15];
  }
  if (part === 3) {
    const n = vnoise(u * 0.9, v * 0.9);
    let b = lerp3(hex('#d0341e'), hex('#8a160a'), n * 0.6);
    b = lerp3(b, hex('#e86040'), smooth(0.7, 0.85, vnoise(u * 1.8, v * 1.8)) * 0.3);
    return [b, 60, 1.1];
  }
  if (part === 4) return [lerp3(hex('#e0c08a'), hex('#c03018'), smooth(2, 3.6, h)), 20, 0.3];
  const sp = smooth(0.66, 0.8, fbm(u * 0.16 + 4, v * 0.16, 3));
  let b = lerp3(hex('#ffd060'), hex('#f4a030'), fbm(u * 0.08, v * 0.08, 3));
  b = lerp3(b, hex('#c07a2a'), sp * 0.7);
  b = lerp3(b, hex('#c83a1a'), smooth(0.74, 0.88, vnoise(u * 0.22 + 20, v * 0.22)) * 0.35);
  return [b, 40, 0.6];
}

/** The pizza pixel by pixel: its height field ray-cast down the card (we look down at it a little), lit by the low sun
 *  from the left behind it (a gold rim on its crust and pepperoni), the bite's gold on its right side, the warm sky's
 *  fill on its tops; the cut sides of the gap. */
function pizzaPx(x: number, y: number, o: Float32Array): void {
  let hit = -1;
  let part = 0;
  let pz = 0;
  const px = x - PC[0];
  for (let h = 14; h >= 0; h -= 0.3) {
    const z = (y - PC[1] + h * PK) / FS;
    const [sh, p] = pizzaH(px, z);
    if (p && sh >= h) {
      hit = h;
      part = p;
      pz = z;
      break;
    }
  }
  if (hit < 0) return;
  const e = 0.6;
  const hx = (pizzaH(px + e, pz)[0] - pizzaH(px - e, pz)[0]) / (2 * e);
  const hz = (pizzaH(px, pz + e)[0] - pizzaH(px, pz - e)[0]) / (2 * e);
  // the plane normal (x across, z towards us, up) turned to the screen (x right, y down, z towards us): the plane
  // tilts back about 72° from facing us
  const np = norm3([-hx, -hz, 1]);
  const sn = Math.sqrt(1 - FS * FS);
  const ns: V3 = norm3([np[0], np[1] * FS - np[2] * sn, np[1] * sn + np[2] * FS]);
  const [base, shine, spk] = pizzaBase(part, px, pz, hit, np[2]);
  // the sky's warm fill on the tops, the sun's rim from behind at the left, the bite's gold on the right side
  const top = Math.max(0, -ns[1]) * 0.8 + 0.25;
  let c = mul3(base, (0.3 + 0.55 * top) * (1 - 0.45 * smooth(0.05, 0.55, ns[1])));
  const rim = smooth(0.05, 0.5, dot3(ns, SUN_IN)) * 1.1;
  c = lerp3(c, hex('#ffd890'), sat(rim) * 0.75);
  const bx = BITE[0] - x;
  const by = BITE[1] - y;
  const bd = Math.hypot(bx, by) || 1;
  const toBite = Math.max(0, (ns[0] * bx + ns[1] * by) / bd * 0.7 + ns[2] * 0.4);
  c = lerp3(c, lerp3(base, hex('#fff0c0'), 0.3), sat(toBite * smooth(140, 20, bd) * 1.2));
  const hv = norm3([SUN_IN[0] * 0.5, -0.8, 0.6]);
  const sp = Math.max(0, dot3(ns, hv)) ** shine;
  c = [c[0] + 255 * sp * spk, c[1] + 230 * sp * spk, c[2] + 180 * sp * spk];
  // the outline: where the next unit down the card leaves it
  const below = pizzaH(px, (y + 1.2 - PC[1] + hit * PK) / FS)[1] === 0 && hit < 2;
  if (below) c = lerp3(c, hex(INK), 0.5);
  put(o, c);
}
const PIZZA_BOX = { x: PC[0] - PR - 4, y: PC[1] - PR * FS - 16, w: PR * 2 + 8, h: PR * FS * 2 + 22 };

/** The pizza's shadow on the turf: thrown long to the right (the sun is low at the left), a tight contact under it. */
function pizzaShadow(ctx: Ctx): void {
  ctx.save();
  ctx.beginPath();
  for (let x = 0; x < W; x += 4) ctx.lineTo(x, frontY(x) - 0.5);
  ctx.lineTo(W, 0);
  ctx.lineTo(0, 0);
  ctx.closePath();
  ctx.clip();
  const g = ctx.createRadialGradient(PC[0] + 24, PC[1] + 4, 10, PC[0] + 24, PC[1] + 4, PR + 26);
  g.addColorStop(0, rgba('#1a1024', 0.55));
  g.addColorStop(0.7, rgba('#1a1024', 0.35));
  g.addColorStop(1, rgba('#1a1024', 0));
  ctx.translate(PC[0] + 24, PC[1] + 4);
  ctx.scale(1, FS * 1.1);
  ctx.translate(-PC[0] - 24, -PC[1] - 4);
  ctx.fillStyle = g;
  ctx.fillRect(PC[0] - PR - 40, PC[1] - PR - 40, PR * 2 + 120, PR * 2 + 80);
  ctx.restore();
  L.contact(ctx, PC[0] + 6, PC[1] + PR * FS - 2, PR * 0.9, 4, 0.7);
}

// ——— the rope ———

type Pt = [number, number];
function catmull(p: Pt[], n: number): Pt[] {
  const out: Pt[] = [];
  for (let i = 0; i < p.length - 1; i++) {
    const p0 = p[Math.max(0, i - 1)];
    const p1 = p[i];
    const p2 = p[i + 1];
    const p3 = p[Math.min(p.length - 1, i + 2)];
    for (let s = 0; s < n; s++) {
      const t = s / n;
      const f = (a: number, b: number, c: number, d: number) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
      out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  out.push(p[p.length - 1]);
  return out;
}

/** The slice's tip, where the rope melts into it; the slice hangs from it, swung a little to the right. */
const TIP: [number, number] = [294, 166];
/** The rope's line: out of the gap's cheese a little way from the pizza's middle, over the turf to the corner, over the lip, past the bite,
 *  down to the slice's tip. */
const ROPE = catmull(
  [
    [PC[0] + 26, PC[1] + 8],
    [236, 107],
    [253, 109],
    [264, 113],
    BITE,
    [276, 134],
    [283, 146],
    [289, 157],
    TIP,
  ],
  10,
);
/** Arclength along the rope at each point, and the bite's. */
const ROPE_S = ROPE.reduce<number[]>((a, p, i) => (a.push(i ? a[i - 1] + Math.hypot(p[0] - ROPE[i - 1][0], p[1] - ROPE[i - 1][1]) : 0), a), []);
const BITE_S = ROPE_S[ROPE.findIndex((p) => p[0] === BITE[0] && p[1] === BITE[1])];
const ROPE_LEN = ROPE_S[ROPE_S.length - 1];
/** The neck: just under the bite, where the wheel's edge has pressed the rope against the rock (along the rope). */
const NECK = 4;
/** The rope's radius at arclength s: a flat ribbon in the gap, a thick cord over the lip, necked hard at the bite, a
 *  stretched cord below, swelling as it melts into the tip. */
function ropeR(s: number): number {
  const d = s - BITE_S - NECK;
  let r = 7 + 4.8 * smooth(4, 26, s) + 0.9 * Math.sin(s * 0.45) * smooth(0, 10, s) - 1.6 * smooth(BITE_S + 14, ROPE_LEN - 10, s) * (1 - smooth(ROPE_LEN - 10, ROPE_LEN - 2, s));
  r = r * (1 - 0.8 * Math.exp(-((d / 4.2) ** 2)));
  r *= 1 - 0.12 * smooth(4, 14, d) * (1 - smooth(14, 30, d));
  r += 3.6 * smooth(ROPE_LEN - 14, ROPE_LEN, s);
  return r;
}
/** The nearest point of the rope to (x, y): its arclength, its distance and which side (signed), and its way there. */
function ropeNear(x: number, y: number, s0 = 0, s1 = Infinity): [number, number, number, number] {
  let best = 1e9;
  let bs = 0;
  let side = 0;
  let tx = 1;
  let ty = 0;
  for (let i = 0; i < ROPE.length - 1; i++) {
    if (ROPE_S[i + 1] < s0 || ROPE_S[i] > s1) continue;
    const [ax, ay] = ROPE[i];
    const [bx, by] = ROPE[i + 1];
    const ex = bx - ax;
    const ey = by - ay;
    const l2 = ex * ex + ey * ey || 1;
    const t = sat(((x - ax) * ex + (y - ay) * ey) / l2);
    const qx = ax + ex * t - x;
    const qy = ay + ey * t - y;
    const d = qx * qx + qy * qy;
    if (d < best) {
      best = d;
      bs = ROPE_S[i] + t * Math.sqrt(l2);
      const l = Math.sqrt(l2);
      tx = ex / l;
      ty = ey / l;
      side = Math.sign(ex * -qy - ey * -qx);
    }
  }
  return [bs, Math.sqrt(best), side || 1, Math.atan2(ty, tx)];
}

/** The rope pixel by pixel (from s0 to s1 along it): molten mozzarella as a tube, pale cream glowing gold where the bite
 *  lights it, a warm orange shade (light goes into cheese), long wet highlights running along it, the sun's gold on its
 *  left edges; lying flat and glossy in the gap; fine strands pulled out at the neck. */
function ropePx(s0: number, s1: number) {
  return (x: number, y: number, o: Float32Array): void => {
    const [s, d, side, ang] = ropeNear(x, y, s0, s1);
    if (s < s0 || s > s1) return;
    const r = ropeR(s);
    const q = d / r;
    // the neck's strands: three fine threads either side of the core across the bite
    const nd = s - BITE_S - NECK;
    let strand = 0;
    if (Math.abs(nd) < 9) {
      for (const off of [-3.6, 3.2, 5.4]) {
        const sd = Math.abs(d * side - off * (1 - Math.abs(nd) / 9) * (0.6 + 0.4 * Math.cos(nd * 0.5)));
        strand = Math.max(strand, smooth(0.75, 0.2, sd) * (1 - Math.abs(nd) / 9));
      }
    }
    if (q > 1 && strand <= 0) return;
    const nx = -Math.sin(ang);
    const ny = Math.cos(ang);
    const u = Math.min(1, q) * side;
    const nz = Math.sqrt(Math.max(0, 1 - u * u));
    const n: V3 = norm3([nx * u, ny * u, nz + 0.05]);
    // the bite's light (a point a little in front of the card), the sun's rim, the sky's fill from above
    const lx = BITE[0] - x;
    const ly = BITE[1] - 10 - y;
    const ld = Math.hypot(lx, ly, 18);
    const bl: V3 = [lx / ld, ly / ld, 18 / ld];
    const near = 1 / (1 + (Math.hypot(x - BITE[0], y - BITE[1]) / 46) ** 2);
    const dif = Math.max(0, dot3(n, bl));
    let base = lerp3(hex('#fff4d4'), hex('#f8dc90'), fbm(s * 0.08, u * 2, 2) * 0.8);
    base = lerp3(base, hex('#e8a848'), smooth(0.3, 0.95, Math.abs(u)) * 0.45);
    // its fibres: pale and darker lines running along it (stretched cheese)
    const fib = Math.sin(u * 9 + s * 0.06 + 2 * vnoise(s * 0.05, 1));
    base = lerp3(base, hex('#fffaf0'), smooth(0.6, 0.95, fib) * 0.35);
    base = lerp3(base, hex('#d89040'), smooth(-0.6, -0.95, fib) * 0.3);
    // light going into the cheese: the shade side warm, not grey
    let c = lerp3(lerp3(base, hex('#c0602a'), 0.5), base, 0.28 + 0.55 * dif * (0.45 + 0.75 * near));
    c = mul3(c, 0.95 + 0.4 * near);
    c = lerp3(c, hex('#fff6dc'), near * 0.5 * dif);
    // the wet highlights along it (towards the bite's light and the sky above)
    const hv = norm3([bl[0], bl[1], bl[2] + 1]);
    const sp = Math.max(0, dot3(n, hv)) ** 30;
    const streak = 0.6 + 0.4 * vnoise(s * 0.4, 3);
    c = [c[0] + 255 * sp * streak, c[1] + 245 * sp * streak, c[2] + 220 * sp * streak];
    const rim = smooth(0.2, 0.7, dot3(n, SUN_IN)) * (1 - nz * 0.5);
    c = lerp3(c, hex('#ffe0a0'), sat(rim));
    // the ink round it (lighter where it's lit)
    c = lerp3(c, hex('#5a2410'), smooth(0.78, 1, q) * 0.7 * (1 - near * 0.6));
    if (q > 1) {
      put(o, lerp3(hex('#fff0c8'), hex('#ffd890'), 0.4), strand * 0.95);
      return;
    }
    put(o, c, smooth(1, 0.9, q));
  };
}
/** The rope's own warm glow (molten cheese lit by the bite), a soft halo along it so it holds at strip size: added in
 *  the still, plain alpha in the slice's sprite. */
function ropeGlow(ctx: Ctx, s0: number, s1: number, add: boolean): void {
  ctx.save();
  if (add) ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const [w, a] of [
    [26, 0.07],
    [14, 0.1],
  ] as const) {
    ctx.strokeStyle = rgba('#ffb848', add ? a : a * 0.8);
    ctx.lineWidth = w;
    ctx.beginPath();
    let first = true;
    for (let i = 0; i < ROPE.length; i++) {
      if (ROPE_S[i] < s0 || ROPE_S[i] > s1) continue;
      if (first) ctx.moveTo(ROPE[i][0], ROPE[i][1]);
      else ctx.lineTo(ROPE[i][0], ROPE[i][1]);
      first = false;
    }
    ctx.stroke();
  }
  ctx.restore();
}
const ROPE_TOP_BOX = { x: PC[0] - 2, y: PC[1] - 12, w: BITE[0] - PC[0] + 14, h: BITE[1] - PC[1] + 20 };

// ——— the slice ———

/** The slice: hanging from its tip, its crust down and swung a little right; its way down from the tip and across. */
const AX: [number, number] = [0.2, 0.98];
const PX: [number, number] = [-AX[1], AX[0]];
/** Its length: longer than the pizza's radius on purpose (it hangs nearer us than the pizza, and it's the hero). */
const SL = 116;
const SHALF = 0.44;
/** Pepperoni on the slice: along it from the tip, across it, radius. */
const SPEP: [number, number, number][] = [
  [38, 2, 12],
  [73, -21, 14.5],
  [79, 20, 14],
];
const sliceLocal = (x: number, y: number): [number, number] => {
  const dx = x - TIP[0];
  const dy = y - TIP[1];
  return [dx * AX[0] + dy * AX[1], dx * PX[0] + dy * PX[1]];
};
/** The slice's height towards us at (r along, w across) and its part (as the pizza's). It hangs, so its cheese has
 *  sagged a little down towards the crust and bulges over the cut sides. */
function sliceH(r: number, w: number): [number, number] {
  if (r < 0) return [0, 0];
  const hw = Math.tan(SHALF) * r + 1.5;
  const edge = hw - Math.abs(w);
  // the crust's rim curves with the pizza's edge
  const rr = Math.hypot(r, w);
  if (edge < 0 || rr > SL + 1) return [0, 0];
  const wall = smooth(0, 1.8, Math.min(edge, SL + 1 - rr));
  const crr = (rr - (SL - 10)) / 10;
  if (crr > -1) {
    const roll = Math.sqrt(Math.max(0, 1 - crr * crr));
    const ch = (4 + 9 * roll) * smooth(0, 4, edge) + 1.3 * (fbm(r * 0.3, w * 0.3, 2) - 0.5);
    if (crr > -0.3 || ch > 7) return [Math.max(ch, 3.6 * wall), 2];
  }
  let h = 3.8 + 1.2 * smooth(0, 5, edge) + 1.1 * (fbm(r * 0.12, w * 0.12, 3) - 0.5) + 0.9 * smooth(0.62, 0.8, vnoise(r * 0.3, w * 0.3));
  h += 1.2 * smooth(10, 50, r) * smooth(0.6, 1, Math.abs(w) / hw);
  for (const [pr, pw, rad] of SPEP) {
    const d = Math.hypot(r - pr, w - pw) / rad;
    if (d < 1) return [(h + 1.1 + 0.9 * d * d) * wall, 3];
  }
  return [h * wall, edge < 1.8 ? 4 : 1];
}

/** The slice pixel by pixel, facing us: cheese, pepperoni and the rolled crust as a height field, lit by the bite
 *  above its tip (gold falling off down it), the sun's gold rim on its left edges, the sea's cool from below, the sky's
 *  violet on its right; an ink line round it. */
function slicePx(x: number, y: number, o: Float32Array): void {
  const [r, w] = sliceLocal(x, y);
  const [h, part] = sliceH(r, w);
  if (!part) return;
  const e = 0.6;
  const g = (xx: number, yy: number) => sliceH(...sliceLocal(xx, yy))[0];
  const hx = (g(x + e, y) - g(x - e, y)) / (2 * e);
  const hy = (g(x, y + e) - g(x, y - e)) / (2 * e);
  const n = norm3([-hx * 1.2, -hy * 1.2, 1]);
  const [base, shine, spk] = pizzaBase(part, r, w, h, n[2]);
  const lx = BITE[0] - x;
  const ly = BITE[1] - y;
  const ld = Math.hypot(lx, ly, 24);
  const bl: V3 = [lx / ld, ly / ld, 24 / ld];
  const near = 1 / (1 + (Math.hypot(lx, ly) / 95) ** 2);
  const dif = Math.max(0, dot3(n, bl));
  // the bite's gold (hard terminator, falling off with distance), a dim violet fill from the sky, the sea's cool below
  const key = smooth(0.05, 0.2, dif) * (0.35 + 0.8 * dif);
  let c = mul3(base, 0.22 + 0.08 * Math.max(0, -n[1]) + key * (0.45 + 0.95 * near));
  c = [c[0] + 8 + 14 * Math.max(0, n[1]), c[1] + 8 + 14 * Math.max(0, n[1]), c[2] + 22 + 30 * Math.max(0, n[1])];
  c = lerp3(c, hex('#ffe8b0'), near * 0.22 * key);
  const hv = norm3([bl[0], bl[1], bl[2] + 1]);
  const sp = Math.max(0, dot3(n, hv)) ** shine * (0.4 + 0.8 * near);
  c = [c[0] + 255 * sp * spk, c[1] + 235 * sp * spk, c[2] + 190 * sp * spk];
  // the sun's gold on the edges turned to it (left), the sky's violet on the others
  const ed = smooth(6, 0.5, h);
  const rim = sat(ed * smooth(0, 0.5, -n[0]) * 1.5 + smooth(0.1, 0.6, dot3(n, SUN_IN)) * 0.5);
  c = lerp3(c, hex('#ffd890'), rim * 0.85);
  c = lerp3(c, hex('#9a90e0'), sat(ed * n[0] * 1.4) * 0.5 * (1 - rim));
  c = lerp3(c, hex('#ffd890'), sat(ed * -n[1] * 1.6) * 0.6 * (0.4 + near));
  c = lerp3(c, hex('#7a80d8'), sat(ed * n[1] * 1.5) * 0.45);
  c = lerp3(c, hex(INK), smooth(2.2, 0.4, h) * 0.85 * (1 - rim * 0.6));
  put(o, c, smooth(0, 0.6, h));
}

/** Cheese drooping off the slice's cut sides (it hangs): a few drips, lit gold on their tops. */
function sliceDrips(ctx: Ctx): void {
  for (const [r, sd, len] of [
    [26, 1, 9],
    [46, -1, 12],
    [64, 1, 7],
  ] as const) {
    const hw = Math.tan(SHALF) * r + 1;
    const bx = TIP[0] + AX[0] * r + PX[0] * hw * sd;
    const by = TIP[1] + AX[1] * r + PX[1] * hw * sd;
    const g = ctx.createLinearGradient(bx, by, bx, by + len);
    g.addColorStop(0, '#ffd870');
    g.addColorStop(1, '#e89a3a');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(bx - 3.2, by - 1);
    ctx.quadraticCurveTo(bx - 2, by + len * 0.6, bx - 1.6, by + len - 2);
    ctx.arc(bx, by + len - 2, 2.2, Math.PI, 0, true);
    ctx.quadraticCurveTo(bx + 2, by + len * 0.6, bx + 3.2, by - 1);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = rgba(INK, 0.6);
    ctx.lineWidth = 0.8;
    ctx.stroke();
    ctx.fillStyle = rgba('#fff8e0', 0.9);
    ctx.fillRect(bx - 1.4, by + 1, 1, len * 0.5);
  }
}
const SLICE_BOX = { x: 228, y: BITE[1] + 1, w: 142, h: 298 - BITE[1] - 1 };
function slice(ctx: Ctx): void {
  ropeGlow(ctx, BITE_S + 10, ROPE_LEN, false);
  pixels(ctx, SLICE_BOX, slicePx, 2);
  sliceDrips(ctx);
  pixels(ctx, { x: BITE[0] - 16, y: BITE[1] + 1, w: 58, h: TIP[1] - BITE[1] + 18 }, ropePx(BITE_S + 0.6, ROPE_LEN), 2);
}

// ——— the cutter ———

/** The cutter: its wheel's middle and radius (its edge on the bite), and the way its handle points (up and right). */
const WR = 46;
const BITE_DIR: [number, number] = [-0.72, 0.694];
const C = { x: BITE[0] - WR * BITE_DIR[0], y: BITE[1] - WR * BITE_DIR[1], r: WR };
const TH = -0.47;
const DIR: [number, number] = [Math.cos(TH), Math.sin(TH)];
const NRM: [number, number] = [-Math.sin(TH), Math.cos(TH)];
type Part = 'hub' | 'tang' | 'rivet' | 'ferrule' | 'handle' | 'hole' | 'disc' | '';
const HUB_R = 0.19;
const TANG_END = 1.1;
const FER = [1.06, 1.24];
const HANDLE = [1.24, 2.16];
function handleHW(s: number): number {
  const t = (s - HANDLE[0]) / (HANDLE[1] - HANDLE[0]);
  let hw = 0.13 + 0.045 * Math.sin(Math.PI * Math.min(1, t * 1.05)) - 0.02 * smooth(0, 0.12, 0.12 - t);
  if (t > 0.9) hw *= Math.sqrt(Math.max(0, 1 - ((t - 0.9) / 0.1) ** 2));
  return hw;
}

/** The cutter pixel by pixel (x, y in card units), in clean profile: a steel wheel seen flat on, brushed in rings, its
 *  ground bevel bright; a domed chrome hub on a steel tang with two rivets; a chrome ferrule; a red lacquered handle with
 *  a hanging hole. The steel mirrors the warm sky above and the dark sea below; the sun rims its left edges gold; the
 *  bite's flash blazes on the wheel's edge where it meets the rope and warms its lower left. */
function cutterPx(x: number, y: number, o: Float32Array): void {
  const R = C.r;
  const dx = (x - C.x) / R;
  const dy = (y - C.y) / R;
  const rr = Math.hypot(dx, dy);
  const s = dx * DIR[0] + dy * DIR[1];
  const q = dx * NRM[0] + dy * NRM[1];
  let part: Part = '';
  let u = 0;
  if (rr < HUB_R) part = 'hub';
  else if (s > 0 && s < TANG_END && Math.abs(q) < 0.16 - 0.05 * (s / TANG_END)) {
    part = 'tang';
    u = q / (0.16 - 0.05 * (s / TANG_END));
    for (const rs of [0.5, 0.88]) if (Math.hypot(s - rs, q) < 0.045) part = 'rivet';
  } else if (s > FER[0] && s < FER[1] && Math.abs(q) < 0.15) {
    part = 'ferrule';
    u = q / 0.15;
  } else if (s >= FER[1] && s < HANDLE[1] && Math.abs(q) < handleHW(s)) {
    part = 'handle';
    u = q / handleHW(s);
    if (Math.hypot(s - 2.03, q) < 0.045) part = 'hole';
  } else if (rr < 1) part = 'disc';
  if (!part) return;

  let col: RGB;
  let n: V3;
  let edgeInk = 0;
  const env = (rv: V3): RGB => {
    // up: the evening sky (gold at the left where the sun is, violet higher); down: the dark sea; back at us: dusk
    const up = -rv[1];
    const sky = lerp3(hex('#ffd0a0'), hex('#7a6aaa'), sat(up * 1.2 + rv[0] * 0.6));
    const sea = lerp3(hex('#2a2c5c'), hex('#0e1030'), sat(-up * 2));
    let e = lerp3(sea, sky, smooth(-0.35, 0.35, up));
    e = lerp3(e, hex('#3a3260'), smooth(0.7, 0.97, rv[2]));
    const toSun = Math.max(0, -rv[0] * 0.9 - rv[1] * 0.2);
    e = lerp3(e, hex('#fff0c0'), toSun ** 5);
    return e;
  };
  const toBite = (nn: V3): number => {
    const lx = BITE[0] - x;
    const ly = BITE[1] - y;
    const ld = Math.hypot(lx, ly, 20);
    return Math.max(0, (nn[0] * lx + nn[1] * ly + nn[2] * 20) / ld) / (1 + (Math.hypot(lx, ly) / 52) ** 2);
  };
  const shadeMetal = (nn: V3, base: RGB, refl: number): RGB => {
    const rv: V3 = [2 * nn[2] * nn[0], 2 * nn[2] * nn[1], 2 * nn[2] * nn[2] - 1];
    const e = env(rv);
    const diff = 0.28 + 0.45 * Math.max(0, -nn[1]) + 0.2 * nn[2];
    let c = lerp3(mul3(base, diff), e, refl);
    const rim = smooth(0.15, 0.6, dot3(nn, SUN_IN)) * (1 - nn[2] * 0.6);
    c = lerp3(c, hex('#ffdc90'), sat(rim * 1.3));
    const tb = toBite(nn);
    c = [c[0] + 260 * tb, c[1] + 190 * tb, c[2] + 90 * tb];
    return c;
  };

  if (part === 'disc') {
    const ang = Math.atan2(dy, dx);
    const bev = smooth(0.86, 1, rr);
    const tilt = bev * 1.3 + 0.22 * rr;
    n = norm3([(dx / rr) * tilt, (dy / rr) * tilt, 1]);
    const brush = vnoise(rr * 90, ang * 2.5) * 0.6 + vnoise(rr * 220, ang * 6) * 0.4;
    const aniso = Math.abs(Math.cos(ang - Math.atan2(-0.3, -0.9))) ** 4;
    col = shadeMetal(n, hex('#6a707c'), 0.52);
    col = lerp3(col, mul3(col, 0.82 + brush * 0.36), 1 - bev * 0.5);
    col = lerp3(col, [col[0] * 0.6, col[1] * 0.64, col[2] * 0.76], (1 - aniso) * (1 - bev) * 0.6);
    col = lerp3(col, hex('#fff0c8'), aniso * 0.95 * (1 - bev) * (0.3 + 0.7 * rr));
    // the evening sky mirrored across its upper half, the dark sea across its lower
    col = lerp3(col, hex('#f8c8a0'), smooth(0.1, -0.7, dy) * 0.35 * (1 - bev));
    col = lerp3(col, hex('#1a1c3a'), smooth(0.2, 0.9, dy) * 0.35 * (1 - bev));
    // the plate's core shade away from the sun (lower right), so it reads as a dished plate
    const away = sat((dy + dx) * 0.707 * 0.9 + 0.1);
    col = lerp3(col, [col[0] * 0.5, col[1] * 0.55, col[2] * 0.7], away ** 1.5 * 0.5 * (1 - bev));
    // the bevel's ground line and the keen edge, bright all round
    col = lerp3(col, hex('#1a1e22'), smooth(0.012, 0, Math.abs(rr - 0.86)) * 0.6);
    col = lerp3(col, hex('#f4f6ff'), smooth(0.95, 0.99, rr) * 0.6);
    // the plate lit from the upper left (the warm sky), dark to the lower right (the sea); the bevel a crisp ring, bright
    // on its upper left, dark on its lower right
    const ul = -(dx + dy) * 0.707 / Math.max(rr, 0.01);
    const ring = smooth(0.83, 0.87, rr);
    col = mul3(col, 0.74 + 0.6 * ul * rr * (1 - ring));
    col = lerp3(col, hex('#fff2dc'), smooth(-0.2, 0.8, ul) * ring * 0.9);
    col = lerp3(col, hex('#181630'), smooth(0.1, 0.9, -ul) * ring * 0.8);
    col = lerp3(col, hex('#9a8ad8'), smooth(0.3, 0.9, dx - dy) * ring * 0.45);
    col = lerp3(col, hex('#ffd078'), smooth(60, 8, Math.hypot(x - BITE[0], y - BITE[1])) * ring * 0.9);
    // the hub's shadow on the plate (thrown right, away from the sun)
    col = lerp3(col, mul3(col, 0.55), smooth(HUB_R + 0.08, HUB_R, Math.hypot(dx - 0.05, dy - 0.02)));
  } else if (part === 'hub') {
    const hr = rr / HUB_R;
    const nz = Math.sqrt(Math.max(0, 1 - hr * hr));
    n = norm3([(dx / HUB_R) * 0.9, (dy / HUB_R) * 0.9, nz + 0.15]);
    col = shadeMetal(n, hex('#a0a6ae'), 0.8);
    if (Math.abs(dx * 0.6 + dy * 0.8) < 0.012 && hr < 0.45) col = lerp3(col, hex('#101418'), 0.8);
    col = lerp3(col, hex('#fffaf0'), smooth(0.04, 0.0, Math.hypot(dx / HUB_R + 0.4, dy / HUB_R + 0.3) - 0.12) * 0.9);
    edgeInk = smooth(0.88, 1, hr);
  } else if (part === 'tang' || part === 'rivet') {
    n = norm3([NRM[0] * u * u * u * 0.9, NRM[1] * u * u * u * 0.9, 1]);
    col = shadeMetal(n, hex('#b0b8c4'), 0.42);
    const gr = vnoise(s * 30, q * 260);
    col = mul3(col, 0.9 + gr * 0.2);
    edgeInk = smooth(0.82, 1, Math.abs(u));
    if (part === 'rivet') {
      const rv = Math.min(Math.hypot(s - 0.5, q), Math.hypot(s - 0.88, q)) / 0.045;
      col = lerp3(shadeMetal([0, 0, 1], hex('#b0b6bc'), 0.7), hex('#fff4d8'), smooth(0.5, 0.1, rv) * 0.7);
      col = lerp3(col, hex('#20242a'), smooth(0.75, 1, rv) * 0.8);
    }
  } else if (part === 'ferrule') {
    const nz = Math.sqrt(Math.max(0, 1 - u * u));
    n = norm3([NRM[0] * u, NRM[1] * u, nz]);
    col = shadeMetal(n, hex('#b8bcc2'), 0.85);
    const fr = (s - FER[0]) / (FER[1] - FER[0]);
    col = lerp3(col, hex('#202428'), (smooth(0.1, 0.0, Math.abs(fr - 0.33)) + smooth(0.1, 0.0, Math.abs(fr - 0.66))) * 0.6);
    edgeInk = smooth(0.85, 1, Math.abs(u));
  } else {
    // the handle: red lacquer over turned wood, glossy
    const nz = Math.sqrt(Math.max(0, 1 - u * u));
    n = norm3([NRM[0] * u, NRM[1] * u, nz]);
    const t = (s - HANDLE[0]) / (HANDLE[1] - HANDLE[0]);
    let base = lerp3(hex('#dc2c1c'), hex('#9a140c'), vnoise(s * 18, q * 40) * 0.5);
    base = lerp3(base, hex('#6a120c'), smooth(0.2, 0.0, t) * 0.4);
    const diff = 0.3 + 0.6 * Math.max(0, dot3(n, norm3([-0.2, -0.9, 0.4])));
    col = mul3(base, diff);
    const hv = norm3([-0.1, -0.55, 1]);
    const sp = Math.max(0, dot3(n, hv)) ** 28;
    col = lerp3(col, hex('#fff0e0'), sp * 0.85);
    // the sky's warm gold along its top edge (the sun's side), the sea's dark under it
    const rim = smooth(0.1, 0.55, dot3(n, norm3([-0.5, -0.8, -0.2]))) * (1 - nz * 0.5);
    col = lerp3(col, hex('#ffb880'), sat(rim * 0.8));
    edgeInk = smooth(0.84, 1, Math.abs(u)) * (1 - rim);
    if (part === 'hole') {
      const hd = Math.hypot(s - 2.03, q) / 0.045;
      col = lerp3(hex('#1a0806'), hex('#ffb070'), smooth(0.6, 1, hd) * 0.5);
      edgeInk = 0;
    }
  }
  col = lerp3(col, hex('#120a08'), edgeInk * 0.85);
  // the wheel's outline (a thin ink, burnt away where the bite lights it)
  if (part === 'disc') col = lerp3(col, hex('#120a10'), smooth(0.975, 1, rr) * 0.8 * (1 - smooth(40, 10, Math.hypot(x - BITE[0], y - BITE[1]))));
  put(o, col);
}
const CUT_BOX = {
  x: C.x - C.r - 18,
  y: Math.floor(C.y + DIR[1] * C.r * HANDLE[1] - C.r * 0.25),
  w: Math.ceil(DIR[0] * C.r * HANDLE[1] + C.r * 1.3 + 21),
  h: 0,
};
CUT_BOX.h = Math.ceil(C.y + C.r + 3 - CUT_BOX.y);

function cutter(ctx: Ctx): void {
  pixels(ctx, CUT_BOX, cutterPx, pxPerUnit(ctx) < 1.5 ? 3 : 2);
  // the glint where the sun catches the edge (up and left), a four-point star
  const ga = Math.atan2(-0.35, -0.94);
  const gx = C.x + Math.cos(ga) * C.r;
  const gy = C.y + Math.sin(ga) * C.r;
  ctx.save();
  ctx.fillStyle = rgba('#fffef4', 0.9);
  for (const [a, l, w] of [
    [0.25, 20, 1.3],
    [0.25 + Math.PI / 2, 11, 1.1],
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
  ctx.restore();
}

// ——— the bite ———

/** The bite: the flash where the wheel's edge meets the rope, the brightest thing (a white-gold core, a star), and short
 *  "snip" lines round it. A still: the still is the contact moment, so it stays lit while the beat lifts the cutter, and
 *  the beat ramps its own flash in on top as the wheel comes back down. */
function bite(ctx: Ctx): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  glowAt(ctx, BITE[0], BITE[1], 48, '#ffb848', 0.55);
  glowAt(ctx, BITE[0], BITE[1], 12, '#fffbe8', 1);
  twinkle(ctx, BITE[0], BITE[1], 34, 1, 0.3, '#fff8e0');
  ctx.restore();
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < 5; i++) {
    const a = 1.5 + i * 0.42;
    ctx.strokeStyle = rgba('#fffaf0', 0.95);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(BITE[0] + Math.cos(a) * 20, BITE[1] + Math.sin(a) * 18);
    ctx.lineTo(BITE[0] + Math.cos(a) * 31, BITE[1] + Math.sin(a) * 28);
    ctx.stroke();
  }
  ctx.restore();
}
const BITE_BOX = { x: Math.floor(BITE[0] - 62), y: Math.floor(BITE[1] - 62), w: 124, h: 124 };

/** Crumbs of rock knocked off the corner by the bite, falling down the face (crisp grains lit on top), placed once. */
const GRIT = Array.from({ length: 13 }, (_, i) => {
  const t = hash(i, 22);
  return { x: 262 + hash(i, 21) * 14 - t * 6, y: 186 + t * 92, r: 1.1 + hash(i, 23) * 1.8 * (1 - t * 0.5) };
});
const GRIT_INK = rgba(INK, 0.75);
const DRIP_INK = rgba(INK, 0.7);
const GRIT_LIT = rgba('#ffd8a0', 0.85);
/** A crumb of rock (lit on top). */
function crumb(ctx: Ctx, x: number, y: number, r: number): void {
  ctx.fillStyle = '#9a7890';
  ctx.strokeStyle = GRIT_INK;
  ctx.lineWidth = 0.6;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = GRIT_LIT;
  ctx.fillRect(x - r * 0.4, y - r * 0.6, r * 0.6, r * 0.45);
}
function grit(ctx: Ctx): void {
  for (const { x, y, r } of GRIT) crumb(ctx, x, y, r);
}
/** Fresh crumbs knocked off the corner by the bite (the beat's own, at q 0…1 of their fall). */
function freshGrit(ctx: Ctx, q: number): void {
  for (let i = 0; i < 6; i++) {
    const { r } = GRIT[i];
    crumb(ctx, BITE[0] - 6 + i * 2.2 - q * (4 + i * 1.5), BITE[1] + 12 + i * 3 + 150 * q * q, r);
  }
}

function world(ctx: Ctx): void {
  pixels(ctx, { x: 0, y: 0, w: W, h: H }, worldPx);
  stacks(ctx);
  ledge(ctx);
  ledge(ctx, 72, 300);
  mist(ctx);
  L.surround(ctx, 0.42);
  pizzaShadow(ctx);
  tufts(ctx);
  pixels(ctx, PIZZA_BOX, pizzaPx, 2);
  ropeGlow(ctx, 0, BITE_S, true);
  pixels(ctx, ROPE_TOP_BOX, ropePx(0, BITE_S - 0.6), 2);
  // the bite's gold on the turf at the corner and down the face
  glowAt(ctx, BITE[0] - 8, BITE[1] - 6, 110, '#ffa848', 0.35, 0.5);
}
/** The still's crumbs, falling down past the face (a still-only sprite: live, the ambient keeps them falling). */
const GRIT_BOX = { x: 246, y: 180, w: 38, h: 104 };

// ——— the ambient: what keeps moving between the bites (loops never pause) ———

/** Whitecaps on the swell far below at the right: each forms, catches the sky and breaks up, drifting in towards the
 *  cliff; foreshortened near the horizon (`t` 0 there … 1 at the card's foot). Kept off the stack and the slice. */
const CAPS = (() => {
  const out: { x: number; y: number; t: number; n: number; ph: number }[] = [];
  for (let i = 0; out.length < 34 && i < 500; i++) {
    const t = hash(i, 301) ** 1.3;
    const y = HOR + 5 + t * (H - HOR - 12);
    const x = rightX(Math.min(y, CORNER[1])) + 14 + hash(i, 302) * (W - rightX(Math.min(y, CORNER[1])) - 20);
    if (y > STACK.y - 30 && x > STACK.x - stackHW(Math.max(y, STACK.y)) - 14) continue;
    if (y > BITE[1] - 6 && x < 384) continue;
    out.push({ x, y, t, n: 1 + (i % 2), ph: hash(i, 303) });
  }
  return out;
})();
/** Sea mist rising off the drop at the card's foot and blowing right on the sea wind: soft violet puffs, each rising
 *  once a loop, kept off the slice (it hangs in front of the drop) and fading as it climbs. */
const PUFFS = Array.from({ length: 12 }, (_, i) => {
  const x = i < 7 ? 6 + (i / 7) * 200 + hash(i, 311) * 18 : 410 + ((i - 7) / 5) * 140 + hash(i, 311) * 16;
  return { x, ph: hash(i, 312), r: 18 + hash(i, 313) * 14, rise: 70 + hash(i, 314) * 50 };
});

/** Crumbs of rock still trickling off the corner the bite has cracked, falling down past the face's edge into the
 *  drop: each falls two or three times a loop, quickening. */
const CRUMBS = Array.from({ length: 16 }, (_, i) => ({ x: 254 + hash(i, 321) * 18, n: 2 + (i % 4 === 0 ? 1 : 0), ph: (i + hash(i, 322) * 0.6) / 16, r: 1 + GRIT[i % GRIT.length].r * 0.7, dx: (hash(i, 323) - 0.6) * 10 }));
/** How clear (x, y), r round, is of the slice (its left edge, as it hangs turned by `rot` about the bite and dropped by
 *  `dy`): 1 well clear, fading to 0 at its edge, so a crumb falling behind it goes behind it. */
function clearOfSlice(x: number, y: number, r: number, rot: number, dy: number): number {
  const c = Math.cos(-rot);
  const s = Math.sin(-rot);
  const ux = x - BITE[0];
  const uy = y - dy - BITE[1];
  const lx = BITE[0] + ux * c - uy * s;
  const ly = BITE[1] + ux * s + uy * c;
  const edge = ly < TIP[1] - 4 ? TIP[0] - 12 : TIP[0] - 0.26 * ((ly - TIP[1]) / 1.07) - 2;
  return Math.max(0, Math.min(1, (edge - r - lx) / 4));
}

/** The ambient: the slice keeps swinging a little on its last rope in the sea wind; the cut cheese at the neck simmers;
 *  crumbs keep trickling off the cracked corner into the drop; whitecaps form and break up on the swell far below; and
 *  sea mist keeps rising off the drop and blowing right. The bite rides on top. */
function mercyAmbient(k: CardLive): RareAmbient {
  const sl = k.sprite('slice');
  const caps = k.calm ? CAPS.slice(0, 8) : CAPS;
  const puffs = k.calm ? PUFFS.slice(0, 5) : PUFFS;
  const crumbs = k.calm ? CRUMBS.slice(0, 4) : CRUMBS;
  return {
    update(p) {
      // (added to the beat's own swing: the beat sets the rotation outright every frame, the rest puts it back to 0)
      sl.rotation += 0.022 * Math.sin(TAU * p) + 0.009 * Math.sin(TAU * 2 * p + 0.7);
    },
    draw(ctx, p) {
      ctx.save();
      // the bite's heat: the cut cheese still glowing at the neck, simmering
      const sim = 0.5 + 0.3 * Math.sin(TAU * 3 * p) + 0.2 * Math.sin(TAU * 7 * p + 1.3);
      glowFast(ctx, BITE[0] + 2, BITE[1] + 6, 30, '#ffb848', 0.12 + 0.22 * sim);
      glowFast(ctx, BITE[0] + 1, BITE[1] + 3, 9, '#fff4d0', 0.2 + 0.3 * sim);
      // the whitecaps
      ctx.lineCap = 'round';
      for (const c of caps) {
        const q = (((c.n * p + c.ph) % 1) + 1) % 1;
        const a = Math.sin(Math.PI * q) ** 2 * (0.3 + 0.35 * c.t);
        if (a < 0.01) continue;
        const len = (3 + c.t * 16) * (0.6 + 0.6 * q);
        const x = c.x - 8 * c.t * q;
        ctx.strokeStyle = rgba('#c8ccf4', a);
        ctx.lineWidth = 0.7 + c.t * 1.6;
        ctx.beginPath();
        ctx.moveTo(x - len * 0.5, c.y + 0.4 * c.t);
        ctx.quadraticCurveTo(x, c.y - 0.8 - c.t, x + len * 0.5, c.y + 0.4 * c.t);
        ctx.stroke();
        // its sparkle as it breaks
        if (q > 0.3 && q < 0.6) glowFast(ctx, x + len * 0.2, c.y - 0.5, 2 + 3 * c.t, '#e8e4ff', 0.5 * Math.sin(Math.PI * (q - 0.3) / 0.3));
      }
      // the crumbs trickling off the corner, behind the slice
      for (const g of crumbs) {
        const q = (((g.n * p + g.ph) % 1) + 1) % 1;
        const f = q;
        const x = g.x + g.dx * f;
        const y = 168 + 140 * f * f;
        const clear = clearOfSlice(x, y, g.r, sl.rotation, sl.y);
        if (clear <= 0) continue;
        ctx.save();
        ctx.globalAlpha = clear * Math.min(1, f / 0.08) * (1 - Math.max(0, (f - 0.85) / 0.15));
        crumb(ctx, x, y, g.r);
        ctx.restore();
      }
      // the mist
      for (const m of puffs) {
        const q = (p + m.ph) % 1;
        const x = m.x + q * 30 + 6 * Math.sin(TAU * (p * 2 + m.ph));
        const y = H + 10 - q * m.rise;
        glowFast(ctx, x, y, m.r * (0.8 + 0.6 * q), '#a092d0', 0.5 * Math.sin(Math.PI * q) * (1 - 0.4 * q));
      }
      ctx.restore();
    },
  };
}

export const MERCY_CARD: CardSceneSpec = {
  id: 'mercy',
  frame: 'window',
  motion: 'idle',
  focus: { x: 292, y: 170, r: 108 },
  budget: RARE_BUDGET,
  layers: [
    { id: 'world', draw: (ctx) => world(ctx) },
    { id: 'grit', motion: 'sprite', stillOnly: true, box: GRIT_BOX, draw: (ctx) => grit(ctx) },
    { id: 'slice', motion: 'sprite', box: SLICE_BOX, draw: (ctx) => slice(ctx) },
    { id: 'cutter', motion: 'sprite', box: CUT_BOX, draw: (ctx) => cutter(ctx) },
    { id: 'bite', box: BITE_BOX, draw: (ctx) => bite(ctx) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.16, cool: 0.3, sat: 0.1 }),
  shade: L.shade({ w: W, h: H }, 0.55, 0.38),
};

/** The beat (0…1): the cutter lifts off the rope and bites again (at HIT): a flash, the slice drops a hand's width on
 *  the stretching rope and swings, a drip of cheese falls from the neck; then it all hangs on as it was. */
const HIT = 0.3;
/** The two strands left across the neck while the slice drops: their offset across and width. */
const STRANDS: readonly (readonly [number, number])[] = [
  [-1.4, 1.6],
  [1.2, 1.1],
];
const HANDLE_END: [number, number] = [C.x + DIR[0] * C.r * HANDLE[1], C.y + DIR[1] * C.r * HANDLE[1]];

registerCardScene(
  MERCY_CARD,
  rareLive({
    loop: 5,
    at: 1.4,
    dur: 2.2,
    sprites: { slice: 1, cutter: 1 },
    ambient: mercyAmbient,
    setup(k) {
      const sl = k.sprite('slice');
      const cu = k.sprite('cutter');
      sl.pivot = [BITE[0], BITE[1]];
      cu.pivot = HANDLE_END;
      /** How far the slice has dropped (set by the beat, read by its draw: draw only runs while the beat plays). */
      let drop = 0;
      return {
        beat(u) {
          // the cutter swings up off the rope, then bites back down at HIT and rests there
          cu.rotation = u < HIT ? 0.12 * Math.sin((u / HIT) * Math.PI) : 0;
          // the slice drops on the stretching rope at the bite and swings, then creeps back up to where it hangs
          const v = (u - HIT) / (1 - HIT);
          drop = u > HIT ? 9 * bump(v, 0.12) : 0;
          sl.y = drop;
          sl.rotation = u > HIT ? 0.07 * spring(v, 3) : 0;
        },
        draw(ctx, u) {
          const f = u < HIT ? smooth(HIT - 0.05, HIT, u) : flash(u - HIT, 0.25);
          if (f > 0) {
            glowFast(ctx, BITE[0], BITE[1], 90, '#ffb848', 0.6 * f);
            glowFast(ctx, BITE[0], BITE[1], 26, '#fffbe8', 0.9 * f);
          }
          // the strands stretched across the gap the drop opens at the neck
          if (drop > 0.05) {
            ctx.save();
            ctx.strokeStyle = '#ffe8a8';
            ctx.globalAlpha = 0.95 * smooth(0.05, 2, drop);
            ctx.lineCap = 'round';
            for (let i = 0; i < STRANDS.length; i++) {
              const off = STRANDS[i][0];
              ctx.lineWidth = STRANDS[i][1];
              ctx.beginPath();
              ctx.moveTo(BITE[0] + off, BITE[1] - 1);
              ctx.lineTo(BITE[0] + off * 0.6, BITE[1] + drop + 2);
              ctx.stroke();
            }
            ctx.restore();
          }
          // a drip of cheese falling from the neck
          const dq = (u - HIT - 0.05) / 0.5;
          if (dq > 0 && dq < 1) {
            const dx = BITE[0] + 2 - 12 * dq;
            const dy = BITE[1] + 10 + 120 * dq * dq;
            ctx.save();
            ctx.globalAlpha = smooth(0, 0.15, dq) * (1 - smooth(0.7, 1, dq));
            ctx.fillStyle = '#ffd468';
            ctx.strokeStyle = DRIP_INK;
            ctx.lineWidth = 0.8;
            ctx.beginPath();
            ctx.ellipse(dx, dy, 2.4, 3.4 + 2 * dq, 0, 0, TAU);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = '#fff8e0';
            ctx.fillRect(dx - 1, dy - 2, 1, 1.6);
            ctx.restore();
          }
          if (u > HIT) {
            const q = (u - HIT) / (1 - HIT);
            ctx.save();
            ctx.globalAlpha = smooth(0, 0.06, q) * (1 - smooth(0.6, 0.95, q));
            freshGrit(ctx, q);
            ctx.restore();
          }
        },
      };
    },
  }),
);
