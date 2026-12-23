// Siesta's card (Rare: a still and one idle beat; pick SI2, the snail; first tried in the Rare pilot, 2026-12-14, and in
// Rare batch 32 (archive/rare-32-siesta), finished in Rare batch 40, 2026-12-18). Feet move slower, so a foot rides the
// slowest steed there is and has nodded off on the way: down at snail height on an old garden path at golden hour, a
// big glossy garden snail inches along to the left, a leather saddle strapped on its shell over a striped blanket, and
// Pedicure Patty lies back asleep along the saddle, sole towards us, her toes lifted over the pommel with her pink
// polish peeping over their tips, her heel resting against the bedroll strapped across the cantle, her ankle going
// into its side. Zzz rise off her; a wet trail glitters on the path behind.
//
// Lit with the kit's lighting pass (keyLight): the one light is the low sun off to the right, on our side of Patty and
// the snail: her sole, the snail's wet skin and its shell take it on their right, rimmed gold, with a hard terminator
// down Patty's far side; the garden behind is planned dark (a blue-green hedge in shade), so she reads against it.
// Patty is painted from the sole side, pixel by pixel as one height field (the sole's pillow, the heel's and ball's
// pads, the arch hollowed, five toes as their own pads lifted over the pommel). The snail is painted pixel by pixel as one form: an inked silhouette, a flat foot on
// the path with a pale skirt, a neck rising to the head and two eye stalks, wet glossy skin in a net of grooves with
// speculars; its shell a lit spiral with growth lines and chestnut bands.
//
// Far to near: the garden in shade and the sun's glow at the right, the path and the trail, the snail's body, its
// shell, the blanket, the saddle and its girth (still); its head and stalks (a sprite: it inches forward); Patty with
// her bedroll (a sprite: she breathes); the still's Zzz (a still-only sprite). Live, all loop (the ambient: loops never
// pause): her Zzz rising off her toes one after another, her slow sleeping breath, the snail inching its head on, gnats
// dancing in the low sun at the right, glints coming and going on the trail; the beat rides on top: a deep sigh, the
// snail stretching its head forward a little, a glint running down its trail.

import { type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { glowAt, glowFast } from '../../art/scene/kit';
import { RARE_BUDGET, type RareAmbient, bump, rareLive } from '../../art/scene/rare';
import { twinkle } from '../../art/scene/treasure';
import { type Ctx, makeCanvas, rgba } from '../../art/util';
import { type CardLive, registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
const TAU = Math.PI * 2;
const INK = '#0a1214';

/** The path's line where the snail's foot meets it. */
const G = 262;
/** The one light: the low sun, off to the right on our side, gold. */
const L = keyLight({ x: 600, y: 120, col: '#ffb45a', reach: 420, dark: '#081a1e', fill: '#3a5a6e', hot: '#fff4dc', rimCol: '#ffd890' });
/** The sun's way on the card (from any point it's much the same: low, from the right, a little in front). */
const SUN: [number, number, number] = norm3([0.78, -0.35, 0.52]);
/** The shell: its middle and radius; the spiral's centre in it. */
const SH = { x: 342, y: 204, r: 62 };
const COIL = { x: 356, y: 192 };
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

// ——— the garden and the path ———

/** The garden behind, planned dark: a blue-green hedge in shade, its leaves soft and out of focus, the low sun's gold
 *  glow through gaps at the right (bokeh), a dim band of sky over it at the top right; the path: old flagstones in
 *  perspective with moss in their joints, the sun skimming across them from the right. */
function gardenPx(x: number, y: number, o: Float32Array): void {
  let c: RGB;
  if (y < G - 14) {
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
    c = lerp3(c, hex('#081210'), smooth(G - 40, G - 14, y) * 0.6);
  } else {
    // flagstones: rows narrowing into the distance, joints with moss
    const t = (y - (G - 14)) / (H - G + 14);
    const rowH = 10 + t * 22;
    const v = (y - (G - 14)) / rowH;
    const row = Math.floor(v);
    const sw = 40 + t * 70;
    const u = (x + row * 37) / sw;
    const fu = u - Math.floor(u);
    const fv = v - row;
    const jd = Math.min(fu, 1 - fu) * sw;
    const jv = Math.min(fv, 1 - fv) * rowH;
    const joint = 1 - smooth(0.6, 2.2, Math.min(jd, jv));
    const stone = hash(Math.floor(u), row);
    c = lerp3(hex('#5a5650'), hex('#7a7068'), stone);
    c = lerp3(c, hex('#4a4438'), smooth(0.5, 0.8, fbm(x * 0.06, y * 0.1, 3)) * 0.5);
    c = lerp3(c, hex('#2a4a20'), joint * 0.9);
    c = lerp3(c, hex('#5a8a3a'), joint * smooth(0.5, 0.7, vnoise(x * 0.3, y * 0.4)) * 0.5);
    // the sun skimming across from the right: warm, long, brightest at the right
    const sk = smooth(160, 560, x) * (0.6 + 0.4 * t);
    c = lerp3(c, [c[0] * 1.7 + 20, c[1] * 1.35 + 8, c[2] * 0.9], sk * 0.7);
    // the far edge darker
    c = c.map((v2) => v2 * (0.55 + 0.45 * smooth(0, 0.5, t))) as RGB;
  }
  o[0] = tone(c[0]);
  o[1] = tone(c[1]);
  o[2] = tone(c[2]);
  o[3] = 1;
}

/** The slime trail: a wet ribbon back from the tail, curving out across the path towards us (widening as it nears),
 *  cool where it mirrors the sky, blazing gold along its middle where it catches the low sun, glints on it. */
function trail(ctx: Ctx): void {
  const N = 30;
  const mid: [number, number][] = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    mid.push([474 + 120 * t - 40 * t * t, G + 1 + 46 * t * t]);
  }
  const wAt = (t: number): number => 3 + 12 * t * t;
  const p = new Path2D();
  mid.forEach(([x, y], i) => (i ? p.lineTo(x, y - wAt(i / N) * 0.5) : p.moveTo(x, y - wAt(0) * 0.5)));
  for (let i = N; i >= 0; i--) p.lineTo(mid[i][0] - 2, mid[i][1] + wAt(i / N) * 0.5);
  p.closePath();
  ctx.save();
  ctx.fillStyle = rgba('#7a98b0', 0.5);
  ctx.fill(p);
  ctx.strokeStyle = rgba('#1a2a30', 0.5);
  ctx.lineWidth = 0.8;
  ctx.stroke(p);
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  for (const [w, a] of [
    [5, 0.3],
    [2.2, 0.6],
    [1, 1],
  ] as const) {
    ctx.strokeStyle = rgba('#ffe4b0', a);
    ctx.lineWidth = w;
    ctx.beginPath();
    mid.forEach(([x, y], i) => (i ? ctx.lineTo(x, y - wAt(i / N) * 0.15) : ctx.moveTo(x, y)));
    ctx.stroke();
  }
  ctx.restore();
  for (let i = 0; i < 9; i++) {
    const t = 0.1 + hash(i, 7) * 0.85;
    const [x, y] = mid[Math.round(t * N)];
    twinkle(ctx, x + (hash(i, 8) - 0.5) * wAt(t), y, 4 + hash(i, 9) * 6 * (0.5 + t), 0.9);
  }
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

// ——— the snail ———

/** The snail's spine, tail to head (a smooth curve: along the path, then rising into the neck), and its half-thickness
 *  along it: a thin tail, the full foot under the shell, a neck, a rounder head. Sampled once. */
const SPINE_K: [number, number][] = [
  [482, G - 5],
  [430, G - 12],
  [360, G - 18],
  [280, G - 21],
  [214, G - 24],
  [180, G - 38],
  [162, G - 62],
  [150, G - 84],
  [140, G - 94],
];
const THICK = (t: number): number => {
  // t 0 at the tail … 1 at the head's tip
  if (t < 0.55) return 4 + 20 * smooth(0, 0.55, t);
  if (t < 0.8) return 24 - 3 * smooth(0.55, 0.8, t);
  return 21 + 7 * Math.sin(smooth(0.8, 1, t) * Math.PI * 0.6);
};
/** The spine sampled along its length (Catmull-Rom through SPINE_K): points, their t, the tangent. */
const SPINE: { x: number; y: number; t: number; tx: number; ty: number }[] = (() => {
  const out: { x: number; y: number; t: number; tx: number; ty: number }[] = [];
  const n = SPINE_K.length;
  const at = (i: number): [number, number] => SPINE_K[Math.max(0, Math.min(n - 1, i))];
  const N = 160;
  for (let k = 0; k <= N; k++) {
    const f = (k / N) * (n - 1);
    const i = Math.min(n - 2, Math.floor(f));
    const u = f - i;
    const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    const cr = (a: number, b: number, c: number, d: number): number =>
      0.5 * (2 * b + (-a + c) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (-a + 3 * b - 3 * c + d) * u * u * u);
    out.push({ x: cr(p0[0], p1[0], p2[0], p3[0]), y: cr(p0[1], p1[1], p2[1], p3[1]), t: k / N, tx: 0, ty: 0 });
  }
  for (let k = 0; k <= N; k++) {
    const a = out[Math.max(0, k - 1)];
    const b = out[Math.min(N, k + 1)];
    const l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    out[k].tx = (b.x - a.x) / l;
    out[k].ty = (b.y - a.y) / l;
  }
  return out;
})();
/** Where the head's sprite takes over along the spine (its neck). */
const NECK_T = 0.62;

/** The eye stalks (base → tip) and the two short feelers low at the front. */
const STALKS: [[number, number], [number, number]][] = [
  [
    [138, G - 104],
    [108, G - 166],
  ],
  [
    [156, G - 108],
    [152, G - 174],
  ],
];
const FEELERS: [[number, number], [number, number]][] = [
  [
    [126, G - 80],
    [104, G - 66],
  ],
  [
    [132, G - 72],
    [116, G - 52],
  ],
];

/** The body's form at (x, y): its height over the page, its normal, its t along the spine and v across it (−1 its top
 *  edge … 1 its bottom), whether it's a stalk; null outside it. `t0` keeps only the spine past it (the head's sprite). */
function form(x: number, y: number, t0: number, stalks: boolean): { h: number; n: [number, number, number]; t: number; v: number; stalk: boolean } | null {
  let best: { h: number; n: [number, number, number]; t: number; v: number; stalk: boolean } | null = null;
  // the spine: the nearest sample, then the distance across it
  let bd = 1e9;
  let bk = -1;
  for (let k = 0; k < SPINE.length; k++) {
    const p = SPINE[k];
    if (p.t < t0) continue;
    const d = (x - p.x) ** 2 + (y - p.y) ** 2;
    if (d < bd) {
      bd = d;
      bk = k;
    }
  }
  if (bk >= 0) {
    const p = SPINE[bk];
    const r = THICK(p.t);
    const d = Math.sqrt(bd);
    if (d < r) {
      const h = Math.sqrt(r * r - d * d);
      // across: the side it's on (the normal to the spine)
      const nx = -p.ty;
      const ny = p.tx;
      const side = ((x - p.x) * nx + (y - p.y) * ny) / r;
      const along = ((x - p.x) * p.tx + (y - p.y) * p.ty) / r;
      // flatter on top (a snail's foot is a broad, low muscle), its normal from its round section
      const n = norm3([nx * side * 1.1 + p.tx * along, ny * side * 1.1 + p.ty * along, (h / r) * 0.9]);
      best = { h, n, t: p.t, v: side, stalk: false };
    }
  }
  if (stalks) {
    for (const [[ax, ay], [bx, by]] of [...STALKS, ...FEELERS]) {
      const dx = bx - ax;
      const dy = by - ay;
      const tt = sat(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy));
      const r = 6 - 2.6 * tt;
      const qx = x - ax - dx * tt;
      const qy = y - ay - dy * tt;
      const d = Math.hypot(qx, qy);
      if (d >= r) continue;
      const h = Math.sqrt(r * r - d * d);
      if (best && best.h >= h + 6) continue;
      best = { h, n: norm3([qx / r, qy / r, h / r]), t: tt, v: 0, stalk: true };
    }
  }
  return best;
}

/** The snail's skin pixel by pixel: its form round its spine, flat on the path, wet and glossy: soft wrinkles running
 *  along it (a few grooves, tubercles between them, low), warm grey-brown, darker along its back and up the stalks,
 *  the skirt pale; the sun's gold on the side towards it with hard wet speculars, the sky's sheen on top, the garden's
 *  teal in the shade, a dark belly line, an ink line round it. `t0` and `stalks`: the head's sprite (from its neck). */
function skinPx(t0: number, stalks: boolean): (x: number, y: number, o: Float32Array) => void {
  return (x, y, o) => {
    if (y > G + 0.5) return;
    const f = form(x, y, t0, stalks);
    if (!f) return;
    let [nx, ny] = f.n;
    const nz = f.n[2];
    // wrinkles: grooves running along it, crossed by fainter ones; low tubercles between
    const w1 = Math.sin(f.v * 9 + vnoise(x * 0.08, y * 0.08) * 2);
    const w2 = Math.sin((f.stalk ? y * 0.9 : x * 0.42 + f.v * 3) + vnoise(x * 0.1 + 5, y * 0.1) * 2.5);
    const groove = smooth(0.75, 0.98, -w1) * 0.7 + smooth(0.85, 0.99, -w2) * 0.35;
    nx += Math.cos(f.v * 9) * 0.12 * (f.stalk ? 0 : 1);
    ny += Math.sin(x * 0.42) * 0.06;
    const n = norm3([nx, ny, nz]);
    // its colours: an olive tan, blotched darker, darker along its back and up the stalks, the skirt pale
    let col = hex('#a4844e');
    col = lerp3(col, hex('#5a4426'), smooth(0.5, 0.75, fbm(x * 0.05, y * 0.08 + 2, 3)) * 0.5);
    col = lerp3(col, hex('#5a4028'), smooth(0.1, -0.8, f.v) * 0.45);
    col = lerp3(col, hex('#e0c8a0'), smooth(G - 7, G - 2, y) * (f.stalk ? 0 : 1) * 0.8);
    if (f.stalk) col = lerp3(col, hex('#4a3420'), f.t * 0.5);
    col = lerp3(col, hex('#3a2414'), groove * 0.55);
    // the sun: a clear lit side and shade side (the shade in the garden's teal), stronger towards the sun at the right
    const nd = n[0] * SUN[0] + n[1] * SUN[1] + n[2] * SUN[2];
    const toward = 0.75 + 0.5 * smooth(120, 460, x);
    const key = smooth(-0.1, 0.45, nd) * (0.5 + 0.5 * nd) * toward;
    let R = col[0] * (0.18 + key * 1.4) + 14 * (1 - key);
    let G2 = col[1] * (0.22 + key * 1.18) + 30 * (1 - key);
    let B = col[2] * (0.36 + key * 0.6) + 36 * (1 - key);
    // wet: the gold sky mirrored along its top (stronger at a slant), a broad warm sheen and hard speculars broken by
    // the wrinkles
    const fres = (1 - Math.max(0, n[2])) ** 2;
    const up = Math.max(0, -n[1]);
    R += 210 * fres * up * 0.55;
    G2 += 170 * fres * up * 0.55;
    B += 120 * fres * up * 0.55;
    const hv = norm3([SUN[0], SUN[1], SUN[2] + 1]);
    const hd = Math.max(0, n[0] * hv[0] + n[1] * hv[1] + n[2] * hv[2]);
    const broad = Math.pow(hd, 10) * 0.5 * toward;
    const sp = Math.pow(hd, 46) * (1 - groove) * smooth(0.35, 0.65, vnoise(x * 0.22, y * 0.22) + 0.25) * toward;
    R += 255 * (sp * 1.8 + broad);
    G2 += 236 * (sp * 1.8 + broad * 0.85);
    B += 200 * (sp * 1.8 + broad * 0.6);
    // the cool sky's rim on its shaded far edges (up and left)
    const coolRim = (1 - smooth(1.5, 5, f.h)) * smooth(0.1, 0.7, (-n[0] * 0.7 - n[1] * 0.7) / (Math.hypot(n[0], n[1]) || 1));
    R += 60 * coolRim;
    G2 += 110 * coolRim;
    B += 130 * coolRim;
    // the belly dark where it meets the path
    const belly = smooth(G - 4, G, y) * (f.stalk ? 0 : 1);
    R *= 1 - belly * 0.65;
    G2 *= 1 - belly * 0.65;
    B *= 1 - belly * 0.55;
    // the sun's gold rim on the edges facing it
    const edge = 1 - smooth(1.5, 5, f.h);
    const facing = (n[0] * SUN[0] + n[1] * SUN[1]) / (Math.hypot(n[0], n[1]) || 1);
    const rim = edge * smooth(0.1, 0.7, facing) * (1 - belly);
    R += 260 * rim;
    G2 += 180 * rim;
    B += 70 * rim;
    const ink = 1 - smooth(0.6, 2.6, f.h);
    o[0] = tone(R * (1 - ink) + 8 * ink);
    o[1] = tone(G2 * (1 - ink) + 12 * ink);
    o[2] = tone(B * (1 - ink) + 14 * ink);
    o[3] = smooth(0, 0.4, f.h);
  };
}

/** The shell pixel by pixel: a dome wound in a spiral (whorls swelling between their sutures), chestnut bands along the
 *  coil broken by gold flecks, growth lines across it; glossy, lit gold on its right, the garden's teal in its shade,
 *  a hot specular, a rim of sun along its right edge, the lip pale where the body comes out at its foot; an ink line. */
function shellPx(x: number, y: number, o: Float32Array): void {
  const dx = x - SH.x;
  const dy = y - SH.y;
  const d = Math.hypot(dx, dy);
  if (d > SH.r + 1) return;
  // the dome's normal
  const nzD = Math.sqrt(Math.max(0, 1 - (d / SH.r) ** 2));
  let nx = (dx / SH.r) * 0.9;
  let ny = (dy / SH.r) * 0.9;
  // the spiral: whorls growing outwards round the coil's centre
  const cx = x - COIL.x;
  const cy = y - COIL.y;
  const cd = Math.hypot(cx, cy) + 0.001;
  const th = Math.atan2(cy, cx);
  const s = Math.log(cd / 2.5) / Math.log(3.4) + th / TAU;
  const f = s - Math.floor(s);
  const whorl = Math.sin(f * Math.PI);
  // each whorl bulges: the normal tips out from its middle towards its sutures
  const bulge = Math.cos(f * Math.PI) * 0.55 * smooth(4, 14, cd);
  nx += (cx / cd) * bulge;
  ny += (cy / cd) * bulge;
  const n = norm3([nx, ny, nzD + 0.2]);
  const suture = 1 - smooth(0.04, 0.14, Math.min(f, 1 - f));
  // its colours: an amber ground, two chestnut bands along each whorl, gold flecks breaking them, growth lines
  let col = hex('#c88a3a');
  const band = 1 - smooth(0.1, 0.16, Math.abs(f - 0.55));
  const fleck = smooth(0.62, 0.72, vnoise(th * 30 + Math.floor(s) * 7, f * 6));
  col = lerp3(col, hex('#5a2a12'), band * (1 - fleck * 0.5) * 0.85);
  col = lerp3(col, hex('#e8b860'), fleck * (1 - band) * 0.4);
  const growth = Math.sin(th * 70 + cd * 0.4) * 0.5 + 0.5;
  col = lerp3(col, hex('#7a4a1c'), smooth(0.8, 0.98, growth) * 0.15 * smooth(20, 40, cd));
  col = lerp3(col, hex('#3a1a0a'), suture * 0.7);
  // lit: the sun, the sky from above, the teal shade
  const nd = n[0] * SUN[0] + n[1] * SUN[1] + n[2] * SUN[2];
  const key = smooth(-0.1, 0.4, nd) * (0.5 + 0.5 * nd);
  const sky = Math.max(0, -n[1] * 0.6 + n[2] * 0.2);
  let R = col[0] * (0.26 + key * 1.35) + 14 * sky;
  let G2 = col[1] * (0.32 + key * 1.15) + 26 * sky;
  let B = col[2] * (0.55 + key * 0.75) + 40 * sky;
  const hv = norm3([SUN[0], SUN[1], SUN[2] + 1]);
  const sp = Math.pow(Math.max(0, n[0] * hv[0] + n[1] * hv[1] + n[2] * hv[2]), 60) * (1 - suture);
  R += 255 * sp * 1.5;
  G2 += 240 * sp * 1.5;
  B += 210 * sp * 1.5;
  // a soft gloss reflecting the sky along the top of each whorl
  const gl = Math.pow(Math.max(0, -n[1]), 8) * whorl * 0.4;
  R += 80 * gl;
  G2 += 100 * gl;
  B += 120 * gl;
  // the rim of sun round its right edge
  const rim = smooth(0.86, 0.98, d / SH.r) * smooth(0.1, 0.7, (dx * SUN[0] + dy * SUN[1]) / d);
  R += 220 * rim;
  G2 += 150 * rim;
  B += 60 * rim;
  const ink = smooth(SH.r - 1.6, SH.r - 0.2, d);
  o[0] = tone(R * (1 - ink) + 10 * ink);
  o[1] = tone(G2 * (1 - ink) + 8 * ink);
  o[2] = tone(B * (1 - ink) + 6 * ink);
  o[3] = 1 - smooth(SH.r, SH.r + 1, d);
}

/** The eyes on the stalks' tips: dark wet beads, a glint, the sun's rim; a sleepy smile under the head. */
function eyes(ctx: Ctx): void {
  for (const [, [tx, ty]] of STALKS) {
    ctx.fillStyle = '#16100c';
    ctx.beginPath();
    ctx.arc(tx, ty, 7.5, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(tx + 2.4, ty - 2.4, 2.2, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = rgba('#ffd890', 0.95);
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(tx, ty, 7.5, -1.3, 0.8);
    ctx.stroke();
  }
  ctx.strokeStyle = rgba('#2a1a10', 0.85);
  ctx.lineWidth = 1.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(126, G - 84, 10, 0.5, 1.7);
  ctx.stroke();
}

const HEAD_BOX = { x: 88, y: 76, w: 130, h: G - 76 + 2 };

function head(ctx: Ctx): void {
  pixels(ctx, HEAD_BOX, skinPx(NECK_T, true), 2);
  eyes(ctx);
}

// ——— the tack ———

/** The blanket under the saddle: a striped wool blanket draped over the shell's top, hanging down its sides, its hem
 *  fringed; lit from the right, its folds shaded. */
function blanket(ctx: Ctx): void {
  const a0 = -Math.PI * 0.83;
  const a1 = -Math.PI * 0.2;
  const N = 40;
  const outer: [number, number][] = [];
  const inner: [number, number][] = [];
  for (let i = 0; i <= N; i++) {
    const a = a0 + ((a1 - a0) * i) / N;
    const r = SH.r + 3;
    outer.push([SH.x + Math.cos(a) * r, SH.y + Math.sin(a) * r]);
    // the hem: hanging lower in the middle, a wave of folds
    const hang = 32 + 2.5 * Math.sin(i * 0.7);
    inner.push([SH.x + Math.cos(a) * (r - hang), SH.y + Math.sin(a) * (r - hang)]);
  }
  const p = new Path2D();
  p.moveTo(outer[0][0], outer[0][1]);
  for (const q of outer) p.lineTo(q[0], q[1]);
  for (let i = N; i >= 0; i--) p.lineTo(inner[i][0], inner[i][1]);
  p.closePath();
  L.lit(ctx, { x: SH.x - SH.r - 10, y: SH.y - SH.r - 10, w: SH.r * 2 + 20, h: SH.r + 30 }, (c) => {
    c.fillStyle = '#1e3a5a';
    c.fill(p);
    c.save();
    c.clip(p);
    // stripes running across it (along the shell's curve), in a weaver's colours
    const cols = ['#f4e8d0', '#2a5a7a', '#f4e8d0'];
    for (let k = 0; k < 3; k++) {
      c.strokeStyle = cols[k];
      c.lineWidth = k === 1 ? 2.4 : 2;
      c.beginPath();
      for (let i = 0; i <= N; i++) {
        const t = 0.62 + k * 0.1;
        const x = outer[i][0] + (inner[i][0] - outer[i][0]) * t;
        const y = outer[i][1] + (inner[i][1] - outer[i][1]) * t;
        if (i) c.lineTo(x, y);
        else c.moveTo(x, y);
      }
      c.stroke();
    }
    // its weight: darker towards the hem, a soft fold here and there
    for (let i = 4; i < N; i += 9) {
      c.strokeStyle = rgba('#2a0a10', 0.3);
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo((outer[i][0] * 2 + inner[i][0]) / 3, (outer[i][1] * 2 + inner[i][1]) / 3);
      c.lineTo(inner[i][0], inner[i][1]);
      c.stroke();
    }
    c.restore();
    c.strokeStyle = INK;
    c.lineWidth = 1.6;
    c.stroke(p);
    // the fringe at the hem
    c.strokeStyle = '#f0e0c0';
    c.lineWidth = 1.2;
    for (let i = 0; i <= N; i += 1) {
      const [x, y] = inner[i];
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x - 0.5, y + 5);
      c.stroke();
    }
  }, { a: 1.1, rim: 1, rimW: 3 });
  // its shadow on the shell under the hem
  ctx.save();
  ctx.strokeStyle = rgba('#1a0a04', 0.35);
  ctx.lineWidth = 5;
  ctx.beginPath();
  inner.forEach(([x, y], i) => (i ? ctx.lineTo(x - 2, y + 5) : ctx.moveTo(x - 2, y + 5)));
  ctx.stroke();
  ctx.restore();
}

/** The saddle: a small leather saddle on the shell's top, its pommel at the front (left) and its cantle at the back,
 *  stitched, brass studs; its girth strap down round the shell to the body, a brass buckle. */
function saddle(ctx: Ctx): void {
  const x = SH.x - 6;
  const y = SH.y - SH.r + 2;
  L.lit(ctx, { x: x - 86, y: y - 42, w: 172, h: G - y + 30 }, (c) => {
    // the girth: from the saddle's flap down the shell's face to the body under it
    const strap = new Path2D();
    strap.moveTo(x - 40, y + 14);
    strap.quadraticCurveTo(x - 70, y + 60, x - 62, G - 28);
    strap.lineTo(x - 54, G - 28);
    strap.quadraticCurveTo(x - 62, y + 60, x - 32, y + 16);
    strap.closePath();
    c.fillStyle = '#4a2010';
    c.fill(strap);
    c.strokeStyle = INK;
    c.lineWidth = 1.3;
    c.stroke(strap);
    c.strokeStyle = rgba('#c08050', 0.7);
    c.setLineDash([2.5, 2.5]);
    c.lineWidth = 0.8;
    c.beginPath();
    c.moveTo(x - 36, y + 18);
    c.quadraticCurveTo(x - 66, y + 60, x - 58, G - 30);
    c.stroke();
    c.setLineDash([]);
    // the seat: the pommel rising at the front, the cantle at the back, the seat dipping between, the skirt below
    const seat = new Path2D();
    seat.moveTo(x - 70, y + 6);
    seat.quadraticCurveTo(x - 80, y - 26, x - 66, y - 30);
    seat.quadraticCurveTo(x - 54, y - 22, x - 50, y - 8);
    seat.quadraticCurveTo(x - 10, y - 2, x + 40, y - 10);
    seat.quadraticCurveTo(x + 50, y - 36, x + 64, y - 36);
    seat.quadraticCurveTo(x + 78, y - 30, x + 72, y + 4);
    seat.quadraticCurveTo(x + 50, y + 28, x, y + 28);
    seat.quadraticCurveTo(x - 50, y + 28, x - 70, y + 6);
    seat.closePath();
    const sg = c.createLinearGradient(x - 60, y - 30, x + 60, y + 26);
    sg.addColorStop(0, '#3a1c12');
    sg.addColorStop(0.6, '#6a3420');
    sg.addColorStop(1, '#8e4a2a');
    c.fillStyle = sg;
    c.fill(seat);
    // worn leather: scuffs, a sheen along the cantle and the seat's dip
    c.save();
    c.clip(seat);
    for (let i = 0; i < 26; i++) {
      c.strokeStyle = rgba(hash(i, 91) > 0.5 ? '#8a5030' : '#1a0806', 0.35);
      c.lineWidth = 0.8;
      const sx = x - 70 + hash(i, 92) * 140;
      const sy = y - 30 + hash(i, 93) * 56;
      c.beginPath();
      c.moveTo(sx, sy);
      c.lineTo(sx + 4 + hash(i, 94) * 6, sy + (hash(i, 95) - 0.5) * 3);
      c.stroke();
    }
    c.strokeStyle = rgba('#ffd8a0', 0.55);
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(x + 46, y - 30);
    c.quadraticCurveTo(x + 62, y - 38, x + 72, y - 24);
    c.stroke();
    c.beginPath();
    c.moveTo(x - 40, y - 4);
    c.quadraticCurveTo(x, y + 2, x + 38, y - 8);
    c.stroke();
    c.restore();
    c.strokeStyle = INK;
    c.lineWidth = 2;
    c.stroke(seat);
    // stitching round the seat, brass studs
    c.strokeStyle = rgba('#f0c890', 0.7);
    c.lineWidth = 0.9;
    c.setLineDash([2.5, 2.5]);
    c.beginPath();
    c.moveTo(x - 48, y + 6);
    c.quadraticCurveTo(x, y + 22, x + 50, y + 4);
    c.stroke();
    c.setLineDash([]);
    for (const sx of [-34, -12, 12, 34]) {
      c.fillStyle = '#f0c050';
      c.beginPath();
      c.arc(x + sx, y + 13 - Math.abs(sx) * 0.12, 2.3, 0, TAU);
      c.fill();
      c.fillStyle = '#ffffff';
      c.beginPath();
      c.arc(x + sx + 0.7, y + 12.2 - Math.abs(sx) * 0.12, 0.8, 0, TAU);
      c.fill();
    }
  }, { a: 1.15, rim: 1, rimW: 3 });
}

// ——— Patty ———

/** Her outline in her own frame (u from the heel's back along the sole to the toes, v across it, + towards her big
 *  toe), heel round to the ball, the toes left off (they're their own forms). */
const SOLE_OUT: [number, number][] = (() => {
  const k: [number, number][] = [
    [0, 0], [3, -13], [14, -20], [32, -21], [54, -21], [74, -25], [90, -28], [100, -25], [105, -12], [107, 2],
    [106, 15], [102, 26], [94, 31], [82, 31], [68, 21], [52, 14], [36, 15], [20, 18], [7, 14],
  ];
  const out: [number, number][] = [];
  const m = k.length;
  for (let i = 0; i < m; i++) {
    const p0 = k[(i - 1 + m) % m];
    const p1 = k[i];
    const p2 = k[(i + 1) % m];
    const p3 = k[(i + 2) % m];
    for (let s = 0; s < 6; s++) {
      const t = s / 6;
      const f = (a: number, b: number, c: number, d: number) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
      out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  return out;
})();
/** Her toes (u, v, half-length, half-width), big toe first: lifted and curled a little towards us over the pommel. */
const TOES: [number, number, number, number][] = [
  [114, 21.5, 15, 11.6],
  [114.5, 3.5, 10.8, 7.8],
  [111, -10, 10, 7],
  [105.5, -21.5, 9.2, 6.4],
  [98, -31, 8.4, 5.8],
];
/** Her place: the heel's back (in the bedroll's side, over the cantle), the way along her sole (heel to toes, lying
 *  back about 60° from upright so her toes reach up and over the pommel), her size (card units a foot unit). */
const HEEL: [number, number] = [372, 138];
const AXIS: [number, number] = [-0.87, -0.49];
const ACROSS: [number, number] = [AXIS[1], -AXIS[0]];
const FS = 1.06;
/** A card point in her frame. */
const toFoot = (x: number, y: number): [number, number] => {
  const dx = (x - HEEL[0]) / FS;
  const dy = (y - HEEL[1]) / FS;
  return [dx * AXIS[0] + dy * AXIS[1], dx * ACROSS[0] + dy * ACROSS[1]];
};
/** A point of her frame on the card. */
const onCard = (u: number, v: number): [number, number] => [HEEL[0] + (u * AXIS[0] + v * ACROSS[0]) * FS, HEEL[1] + (u * AXIS[1] + v * ACROSS[1]) * FS];

/** Her form's height at (u, v) and which part is there (0 none, 1 the sole, 2.. a toe): the sole a soft pillow from its
 *  outline with the heel's and the ball's pads swelling and the arch hollowed; each toe its own rounded pad standing
 *  in front of the ball. */
function soleH(u: number, v: number): [number, number] {
  let best = 0;
  let part = 0;
  const d = -polyD(SOLE_OUT, u, v);
  if (d > 0) {
    const g = (cu: number, cv: number, r: number, a: number) => a * Math.exp(-((u - cu) ** 2 + (v - cv) ** 2) / (r * r));
    best = 15 * (1 - (1 - sat(d / 22)) ** 2) + g(17, -1, 15, 3.4) + g(88, 2, 19, 4) + g(70, -18, 12, 1.5) - g(50, 12, 13, 4.5);
    part = 1;
  }
  for (let i = 0; i < TOES.length; i++) {
    const [cu, cv, ru, rv] = TOES[i];
    const q = Math.hypot((u - cu) / ru, (v - cv) / rv);
    if (q >= 1) continue;
    const h = 10 + 9 * Math.sqrt(1 - q * q) - 0.3 * i;
    if (h > best) {
      best = h;
      part = 2 + i;
    }
  }
  return [best, part];
}

/** A polygon's signed distance (negative inside). */
function polyD(pts: [number, number][], x: number, y: number): number {
  let best = 1e9;
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [ax, ay] = pts[j];
    const [bx, by] = pts[i];
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside;
    const ex = bx - ax;
    const ey = by - ay;
    const t = sat(((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey || 1));
    best = Math.min(best, (ax + ex * t - x) ** 2 + (ay + ey * t - y) ** 2);
  }
  return inside ? -Math.sqrt(best) : Math.sqrt(best);
}

/** Her skin, the pink of her pads and the paler arch. */
const SKIN: RGB = hex('#eaa07a');
const PAD: RGB = hex('#ee8682');
const ARCH: RGB = hex('#f0b890');
/** The sun on her: from the right, low, a little in front, raking so her form shows (her lit side towards us, a hard
 *  terminator down her far side, a gold rim, the dark hedge behind her). */
const FSUN: [number, number, number] = norm3([0.86, -0.32, 0.4]);
const NAIL: RGB = hex('#e8407c');
const SHADE: RGB = hex('#5a5890');

/** Patty's sole pixel by pixel: one form (the sole and five toes as height-field pads), lit warm from the low sun at
 *  the right with a hard terminator down her far side, pink on her pads, soft creases across the arch and under the
 *  toes, the ball's crease where the toes stand off it, her pink polish peeping over each toe's tip, a gold rim on
 *  her sunward edge, an ink line round her. */
function solePx(x: number, y: number, o: Float32Array): void {
  const [u, v] = toFoot(x, y);
  const [h, part] = soleH(u, v);
  if (!part) return;
  const e = 0.5;
  const hx = (soleH(...toFoot(x + e, y))[0] - soleH(...toFoot(x - e, y))[0]) / (2 * e);
  const hy = (soleH(...toFoot(x, y + e))[0] - soleH(...toFoot(x, y - e))[0]) / (2 * e);
  const n = norm3([-hx * 1.5, -hy * 1.5, 1]);
  let base: RGB;
  let nail = 0;
  if (part >= 2) {
    const [cu, cv, ru, rv] = TOES[part - 2];
    const q = Math.hypot((u - cu) / ru, (v - cv) / rv);
    // its pad pink in the middle, and the polish over its tip
    base = lerp3(SKIN, PAD, (1 - q) * 0.8);
    nail = smooth(0.3, 0.48, (u - cu) / ru) * smooth(0.98, 0.72, Math.abs(v - cv) / rv);
    base = lerp3(base, NAIL, nail);
    // the crease where it rises off the ball
    base = lerp3(base, hex('#8a4a50'), smooth(0.8, 1, q) * smooth(cu - ru * 0.3, cu - ru, u) * 0.6);
  } else {
    const pad = Math.exp(-((u - 17) ** 2 + (v + 1) ** 2) / 220) + Math.exp(-((u - 88) ** 2 + (v - 2) ** 2) / 330);
    base = lerp3(SKIN, ARCH, Math.exp(-((u - 50) ** 2 + (v - 8) ** 2) / 300));
    base = lerp3(base, PAD, pad * 0.75);
    // creases: soft lines across the arch and the ball, the deep one under the toes
    const wr = smooth(0.82, 0.95, Math.abs(Math.sin(u * 0.55 + 2.2 * vnoise(u * 0.06, v * 0.08)))) * smooth(25, 40, u) * smooth(95, 80, u);
    base = lerp3(base, hex('#b0706a'), wr * 0.08);
    let toeShade = 0;
    for (const [cu, cv, ru, rv] of TOES) {
      const q = Math.hypot((u - cu) / ru, (v - cv) / rv);
      toeShade = Math.max(toeShade, smooth(1.45, 1, q));
    }
    base = lerp3(base, hex('#7a3e44'), toeShade * 0.55);
  }
  const ndl = n[0] * FSUN[0] + n[1] * FSUN[1] + n[2] * FSUN[2];
  // the hard terminator: lit or not, with a narrow soft edge
  const key = smooth(0.2, 0.32, ndl) * (0.45 + 0.75 * ndl);
  let c = lerp3(lerp3(base, SHADE, 0.6).map((q) => q * 0.5) as RGB, base.map((q) => q * 1.02) as RGB, key);
  // a warm bounce off the saddle and blanket under her, the hedge's cool on her far side
  c = lerp3(c, hex('#ff9a60'), Math.max(0, n[1]) * 0.25 * (1 - key));
  c = lerp3(c, hex('#5a8a9a'), Math.max(0, -n[0]) * 0.18 * (1 - key));
  // the sheen of skin and the polish's gloss
  const hv = norm3([FSUN[0], FSUN[1], FSUN[2] + 1]);
  const sp = Math.max(0, n[0] * hv[0] + n[1] * hv[1] + n[2] * hv[2]);
  const gl = sp ** 14 * 0.25 + sp ** 60 * nail * 1.4;
  c = c.map((q) => q + 255 * gl) as RGB;
  // the sun's gold rim on her right-facing edges
  const ed = smooth(6, 1, h);
  const rim = ed * smooth(0.2, 0.7, n[0]) * 1.1;
  c = lerp3(c, hex('#ffe0a0'), sat(rim));
  // the ink line round her and round each toe
  const ink = smooth(1.6, 0.4, h) * (1 - sat(rim) * 0.7);
  c = lerp3(c, hex('#1a0e14'), ink * 0.9);
  put(o, c, smooth(0, 0.6, h));
}

/** The bedroll across the cantle: its rolled end's middle, its length back from it, its radius, its turn. */
const ROLL = { x: 392, y: 140, len: 26, r: 19, ang: -0.55 };

/** The bedroll across the cantle, her ankle going into its side behind her heel: a soft rolled wool blanket (cream,
 *  striped in the saddle blanket's colours) lying across the saddle so its rolled end faces us, a leather strap round
 *  it; drawn whole behind her heel. */
function bedroll(ctx: Ctx): void {
  const { x, y, len, r, ang } = ROLL;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  // its body runs back away from us; its near rolled end (at -x) faces us and a little left
  const body = new Path2D();
  body.moveTo(-len * 0.2, -r);
  body.lineTo(len, -r * 0.92);
  body.ellipse(len, 0, r * 0.5, r * 0.92, 0, -Math.PI / 2, Math.PI / 2);
  body.lineTo(-len * 0.2, r);
  body.closePath();
  const g = ctx.createLinearGradient(0, -r, 0, r);
  g.addColorStop(0, '#fff2d8');
  g.addColorStop(0.4, '#e6cca2');
  g.addColorStop(0.85, '#8a6a78');
  g.addColorStop(1, '#4a3848');
  ctx.fillStyle = g;
  ctx.fill(body);
  ctx.save();
  ctx.clip(body);
  for (const [k, col] of [
    [len * 0.25, '#c83a28'],
    [len * 0.4, '#2a5a7a'],
    [len * 0.8, '#c83a28'],
  ] as const) {
    ctx.strokeStyle = col;
    ctx.globalAlpha = 0.85;
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(k, -r * 1.2);
    ctx.quadraticCurveTo(k + 4, 0, k, r * 1.2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.restore();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.7;
  ctx.stroke(body);
  // the near rolled end: the layers spiralling in, cream and red, lit by the sun from the right
  const eg = ctx.createRadialGradient(-len * 0.2 + r * 0.2, -r * 0.3, 2, -len * 0.2, 0, r);
  eg.addColorStop(0, '#fff6e4');
  eg.addColorStop(1, '#d8bc98');
  ctx.fillStyle = eg;
  ctx.beginPath();
  ctx.ellipse(-len * 0.2, 0, r * 0.62, r, 0, 0, TAU);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = '#b83a2a';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let i = 0; i <= 44; i++) {
    const t = i / 44;
    const a = t * TAU * 2.6;
    const rr = 0.1 + 0.8 * t;
    const px = -len * 0.2 + Math.cos(a) * rr * r * 0.62;
    const py = Math.sin(a) * rr * r;
    if (i) ctx.lineTo(px, py);
    else ctx.moveTo(px, py);
  }
  ctx.stroke();
  // the strap round it, buckled to the cantle
  ctx.fillStyle = '#4a2010';
  ctx.fillRect(len * 0.55, -r * 1.02, 6, r * 2.04);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1;
  ctx.strokeRect(len * 0.55, -r * 1.02, 6, r * 2.04);
  ctx.fillStyle = '#e8b850';
  ctx.fillRect(len * 0.55 - 1, -3, 8, 6);
  ctx.restore();
}

/** Her ankle above her heel, going back into the bedroll's side: a short round of skin, lit on the right, shaded in
 *  under the roll. */
function ankle(ctx: Ctx): void {
  const [hx, hy] = onCard(12, 2);
  const tx = ROLL.x + 2;
  const ty = ROLL.y - 14;
  const ang = Math.atan2(ty - hy, tx - hx);
  const len = Math.hypot(tx - hx, ty - hy);
  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(ang);
  const g = ctx.createLinearGradient(0, -15, 0, 15);
  g.addColorStop(0, '#f8c8a4');
  g.addColorStop(0.45, '#e09a78');
  g.addColorStop(1, '#6a4a6a');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(0, -15);
  ctx.lineTo(len, -13);
  ctx.lineTo(len, 13);
  ctx.lineTo(0, 15);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(0, -15);
  ctx.lineTo(len, -13);
  ctx.moveTo(0, 15);
  ctx.lineTo(len, 13);
  ctx.stroke();
  // the ankle bone's knob catching the sun
  ctx.fillStyle = rgba('#fff0dc', 0.5);
  ctx.beginPath();
  ctx.ellipse(len * 0.55, -6, 5, 3.5, 0, 0, TAU);
  ctx.fill();
  ctx.restore();
}

/** Her sprite's box: her foot, the bedroll. */
const FOOT_BOX = { x: 236, y: 40, w: 196, h: 132 };

/** Patty asleep: her ankle and the bedroll it goes into, her shadow on the seat under her, her sole and toes, the
 *  roll's edge folded over the back of her heel. */
function patty(ctx: Ctx): void {
  ankle(ctx);
  bedroll(ctx);
  // her weight on the seat: a contact along her lower edge and under the ball where it rests on the pommel
  {
    const [ax, ay] = onCard(40, -22);
    L.contact(ctx, ax, ay + 4, 40, 6, 0.85);
    const [bx, by] = onCard(84, -30);
    L.contact(ctx, bx, by + 5, 24, 5, 0.8);
  }
  pixels(ctx, { x: 236, y: 44, w: 154, h: 120 }, solePx, 2);
  // the roll's soft edge lapping over her heel's back
  const [hx, hy] = onCard(1, 0);
  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(Math.atan2(AXIS[1], AXIS[0]));
  const fold = new Path2D();
  fold.moveTo(-6, -17);
  fold.quadraticCurveTo(5, -8, 4, 0);
  fold.quadraticCurveTo(5, 9, -6, 17);
  fold.closePath();
  const fg = ctx.createLinearGradient(-6, 0, 5, 0);
  fg.addColorStop(0, '#c8ae8c');
  fg.addColorStop(1, '#fff0d4');
  ctx.fillStyle = fg;
  ctx.fill(fold);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.4;
  ctx.stroke(fold);
  ctx.restore();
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

/** Where the Zzz rise from (over her toes) and their three: offset and size. */
const ZZ: [number, number] = [232, 96];
const ZS: [number, number, number][] = [
  [0, 0, 10],
  [-20, -18, 12],
  [-42, -36, 15],
];

/** The still's Zzz's box (a still-only sprite). */
const ZZZ_BOX = { x: 168, y: 38, w: 84, h: 76 };

// ——— live: the afternoon going on (the ambient) ———

/** A fixed hash in 0…1 (the ambient never draws crand). */
const h01 = (i: number, j: number): number => hash(i * 7 + 3, j * 13 + 5);

/** The trail's middle at t (0 at the tail … 1 near us), as the still's trail is drawn. */
const trailAt = (t: number): [number, number] => [474 + 120 * t - 40 * t * t, G + 1 + 46 * t * t];

/** The ambient, a function of the loop's phase p (whole cycles a loop): her Zzz rising off her toes one after another,
 *  up and to the left, swelling and fading; her slow sleeping breath, three a loop, and the snail inching its head on;
 *  gnats dancing in the low sun at the right, lit gold against the hedge; glints coming and going along the wet trail. */
function siestaAmbient(k: CardLive): RareAmbient {
  const pat = k.sprite('patty');
  const hd = k.sprite('head');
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
  const glints = [0.16, 0.34, 0.5, 0.67, 0.86].map((t, i) => ({ t, ph: h01(i, 20), c: 1 + (i % 2), side: h01(i, 21) - 0.5 }));
  return {
    update(p) {
      // (breathing, three a loop, slow and deep; the beat's sigh rides on top)
      const br = 0.5 - 0.5 * Math.cos(TAU * 3 * p);
      pat.scaleX += 0.014 * br;
      pat.scaleY += 0.018 * br;
      pat.rotation -= 0.008 * br;
      // (the snail inching on: its head reaching a little forward and back once a loop)
      hd.x -= 1.6 * (0.5 - 0.5 * Math.cos(TAU * p));
      hd.rotation += 0.012 * Math.sin(TAU * p);
    },
    draw(ctx, p) {
      // the Zzz: three at a time, one every second, rising off her toes up and to the left
      for (let i = 0; i < 3; i++) {
        const f = (i / 3 + 2 * p) % 1;
        const a = smooth(0, 0.14, f) * (1 - smooth(0.55, 1, f));
        if (a <= 0.004) continue;
        const x = 224 - f * 48 + Math.sin(f * TAU * 1.5 + i) * 3;
        const y = 100 - f * 62;
        oneZ(ctx, x, y, 7 + f * 10, 0.95 * a);
      }
      // gnats dancing in the sun: each zigzags round the swarm's middle, which drifts; lit by the sun at the right
      const cx = 474 + 10 * Math.sin(TAU * p) + 4 * Math.sin(TAU * 3 * p + 1);
      const cy = 112 + 6 * Math.sin(TAU * 2 * p + 0.6);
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
      // glints along the trail: each swells and fades in its own place, whole cycles a loop
      for (const g of glints) {
        const s = Math.sin(Math.PI * ((g.ph + g.c * p) % 1)) ** 4;
        if (s < 0.02) continue;
        const [x, y] = trailAt(g.t);
        twinkle(ctx, x + g.side * (3 + 12 * g.t * g.t), y, (4 + 5 * g.t) * (0.4 + 0.6 * s), s, TAU * 0.05 * s);
      }
    },
  };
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
  // the sun's light along the path round the snail, so the path reads
  L.pool(ctx, 330, G + 14, 220, 18, 0.3);
  trail(ctx);
  // the snail's shadow on the path: thrown left and towards us (the sun's on the right, a little in front)
  L.contact(ctx, 300, G + 3, 210, 8, 1);
  ctx.fillStyle = rgba('#04080a', 0.55);
  ctx.beginPath();
  ctx.ellipse(310, G + 1.5, 190, 3.5, 0, 0, TAU);
  ctx.fill();
  pixels(ctx, { x: 100, y: G - 130, w: 400, h: 132 }, skinPx(0, false), 2);
  // the shell's shadow on the body under it
  L.contact(ctx, SH.x - 10, G - 30, 70, 8, 0.9);
  L.contact(ctx, SH.x - 6, G - 28, 50, 4, 0.8);
  pixels(ctx, { x: SH.x - SH.r - 2, y: SH.y - SH.r - 2, w: SH.r * 2 + 4, h: SH.r * 2 + 4 }, shellPx, 2);
  // where the body comes out from under the shell's lip: a dark crease
  L.contact(ctx, SH.x - SH.r * 0.7, G - 26, 22, 6, 0.6);
  blanket(ctx);
  saddle(ctx);
  // the hedge's nearer leaves: a layer in front of its blur, the ones at the right in the sun
  for (let i = 0; i < 16; i++) {
    const right = i < 10;
    const x = right ? 420 + hash(i, 81) * 140 : 10 + hash(i, 81) * 80;
    const y = right ? 30 + hash(i, 82) * 180 : 100 + hash(i, 82) * 120;
    leaf(ctx, x, y, 26 + hash(i, 83) * 22, 9 + hash(i, 84) * 5, -Math.PI / 2 + (hash(i, 85) - 0.5) * 2.4, right ? 1 : 0);
  }
  // the near leaves in the corners, out of the light
  leaf(ctx, -10, 30, 120, 30, 0.35);
  leaf(ctx, 20, -10, 90, 22, 1.0);
}

export const SIESTA_CARD: CardSceneSpec = {
  id: 'siesta',
  frame: 'window',
  motion: 'idle',
  focus: { x: 270, y: 130, r: 118 },
  budget: RARE_BUDGET,
  layers: [
    { id: 'world', draw: (ctx) => world(ctx) },
    // the Zzz as they are in the still (live they rise off her all loop instead: siestaAmbient)
    { id: 'zzz', motion: 'sprite', stillOnly: true, box: ZZZ_BOX, draw: (ctx) => ZS.forEach(([dx, dy, s]) => oneZ(ctx, ZZ[0] + dx, ZZ[1] + dy, s, 1)) },
    { id: 'head', motion: 'sprite', box: HEAD_BOX, draw: (ctx) => head(ctx) },
    { id: 'patty', motion: 'sprite', box: FOOT_BOX, draw: (ctx) => patty(ctx) },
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
    sprites: { head: 1, patty: 1 },
    setup(k) {
      const p = k.sprite('patty');
      const hd = k.sprite('head');
      // she breathes about her ankle in the roll; the snail's head stretches forward from its neck
      p.pivot = [ROLL.x, ROLL.y];
      hd.pivot = [200, G];
      return {
        beat(u) {
          const b = bump(u, 0.45);
          p.scaleX = 1 + 0.035 * b;
          p.scaleY = 1 + 0.035 * b;
          p.rotation = -0.03 * b;
          const s = bump(u, 0.6);
          hd.x = -4 * s;
          hd.scaleX = 1 + 0.03 * s;
          hd.rotation = 0;
        },
        draw(ctx, u) {
          // a glint running down the trail away from the tail
          const t = u * 0.95;
          const gx = 474 + 120 * t - 40 * t * t;
          const gy = G + 1 + 46 * t * t;
          glowFast(ctx, gx, gy, 14, '#fff0c8', 0.6 * bump(u, 0.5));
          twinkle(ctx, gx, gy, 9, bump(u, 0.5));
        },
      };
    },
    ambient: siestaAmbient,
  }),
);
