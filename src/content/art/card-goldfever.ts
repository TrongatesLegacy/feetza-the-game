// Gold Fever's card (Rare: a still and one idle beat). The card turns more of the feet you finish to gold (5× tips) but
// every hit lands softer (×0.85 damage), so: on a frozen Klondike creek bank at sunset a prospector's pickaxe, whole in
// clean side profile, has just struck a big quartz boulder, and the strike has turned it to gold. Its head is solid
// blazing gold, the gilding still running up the hickory haft as a sparkling front; and because gold is soft, the
// point that hit has folded back like warm toffee and lies squashed flat on the quartz (the blow didn't bite), while
// nuggets and flakes of gold spray out of the strike from a small white-gold core. Both halves of the card in one
// picture. No foot (re-pitched in Rare batch 43 after the gilded trail of prints failed as a snow floor: the gate's GV4,
// the soft pick; repainted in Rare batch 44: the boulder, the fold, the strike's core and the snow).
//
// Lit with the kit's lighting pass (keyLight): the one light is the gold at the strike (the brightest thing), warm on
// the quartz, the snow, the haft and the head; the sun is down behind the far spruce ridge at the right, a rose band
// under a navy sky, a pink rim along the pick's and the rock's right edges. The snow is blue in the shade.
//
// Far to near: the sky, the far ridge and its spruces, the frozen creek, the snow bank with its wind ripples and crust
// (pixel by pixel); the quartz boulder (big flat faces under one outline, hard edges, veins, gold on the strike's side,
// cold blue and a rose rim on the other), its crystal points and the drift banked against it; the pick (two tubes shaded from their centrelines: the haft, gilded from the eye down
// to the front, and the head, folded at the point), the near bank over the haft's butt; the spray of nuggets and flakes and the strike's flash (still). Live:
// the strike flares again, a sparkle runs down the gilded haft from the eye to the front, which flares, a fresh spray of flakes leaps
// off the bend and a bead of molten gold drips from the bent point onto the quartz.

import { type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { glowAt, glowFast } from '../../art/scene/kit';
import { RARE_BUDGET, type RareAmbient, bump, flash, rareLive, rise } from '../../art/scene/rare';
import { twinkle } from '../../art/scene/treasure';
import { type Ctx, makeCanvas, rgba } from '../../art/util';
import { type CardLive, registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
const TAU = Math.PI * 2;
const INK = '#120c1e';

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
type Pt = [number, number];
const hex = (h: string): RGB => {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const lerp3 = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const mul3 = (a: RGB, k: number): RGB => [a[0] * k, a[1] * k, a[2] * k];
const add3 = (a: RGB, b: RGB, k = 1): RGB => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
/** Each channel of a times b's (0…255 as 0…1): a colour lit by a light. */
const tint3 = (a: RGB, b: RGB, k = 1): RGB => [(a[0] * b[0] * k) / 255, (a[1] * b[1] * k) / 255, (a[2] * b[2] * k) / 255];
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

/** A smooth path through points (Catmull-Rom), `n` steps a span. */
function catmull(p: Pt[], n: number): Pt[] {
  const out: Pt[] = [];
  for (let i = 0; i < p.length - 1; i++) {
    const p0 = p[Math.max(0, i - 1)];
    const p1 = p[i];
    const p2 = p[i + 1];
    const p3 = p[Math.min(p.length - 1, i + 2)];
    for (let s = 0; s < n; s++) {
      const t = s / n;
      const t2 = t * t;
      const t3 = t2 * t;
      const f = (a: number, b: number, c: number, d: number): number => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  out.push(p[p.length - 1]);
  return out;
}

// ——— the light and the scene's lay-out ———

/** Where the bent point meets the quartz: the strike, the card's light. */
const STRIKE: Pt = [316, 196];
const L = keyLight({ x: STRIKE[0], y: STRIKE[1], col: '#ffbc48', reach: 260, dark: '#0a0c2a', fill: '#3a4080', hot: '#fffbe6', rimCol: '#ffe2a0' });
/** The strike's light on a point (0…1, falling off with distance). */
const strikeAt = (x: number, y: number, r = 120): number => 1 / (1 + ((x - STRIKE[0]) ** 2 + (y - STRIKE[1]) ** 2) / (r * r));
const GOLD_LIGHT: RGB = hex('#ffc860');
/** The sun, down behind the ridge at the right: its rose rim. */
const SUN: Pt = [520, 160];
const ROSE: RGB = hex('#ff9a8a');

/** The far ridge's crest and the spruce line's foot, the creek's near edge (screen y). */
const ridgeY = (x: number): number => 150 + 10 * Math.sin(x * 0.012 + 1.3) + 7 * Math.sin(x * 0.031 + 0.4) + 6 * (fbm(x * 0.02, 3, 3) - 0.5) + 0.04 * x;
const BANK_Y = 190;
const creekNearY = (x: number): number => 204 + 3 * Math.sin(x * 0.03 + 0.6) + 2 * Math.sin(x * 0.11);

// ——— the background, pixel by pixel ———

const SKY_TOP: RGB = hex('#141a46');
const SKY_MID: RGB = hex('#3a2e6e');
const SKY_LOW: RGB = hex('#b26c96');
const SKY_SUN: RGB = hex('#ffb08a');
function skyPx(x: number, y: number): RGB {
  const t = sat(y / 165);
  let c = t < 0.55 ? lerp3(SKY_TOP, SKY_MID, t / 0.55) : lerp3(SKY_MID, SKY_LOW, (t - 0.55) / 0.45);
  const g = Math.exp(-((x - SUN[0]) ** 2) / (2 * 120 * 120)) * smooth(40, 160, y);
  c = lerp3(c, SKY_SUN, 0.75 * g);
  // thin cloud streaks lit rose from below
  const cl = smooth(0.58, 0.8, fbm(x * 0.008 + 3, y * 0.05, 4)) * smooth(30, 70, y) * (1 - smooth(110, 140, y));
  c = lerp3(c, lerp3(hex('#5a3e7e'), hex('#ffa890'), 0.25 + 0.6 * g), 0.55 * cl);
  return c;
}

/** The far ridge: snowfields lit rose on the slopes that face the sun, violet in the shade, darker towards its foot. */
function ridgePx(x: number, y: number): RGB {
  const top = ridgeY(x);
  const slope = ridgeY(x + 1) - ridgeY(x - 1);
  const face = sat(0.5 - slope * 0.9 + 0.5 * (fbm(x * 0.05, y * 0.08, 3) - 0.5));
  const depth = sat((y - top) / 40);
  let c = lerp3(hex('#5a4a8a'), hex('#d89aa8'), face * (1 - depth * 0.6));
  c = lerp3(c, hex('#2a2a5a'), depth * 0.7);
  // rock bands showing through the snow
  const rock = smooth(0.62, 0.7, fbm(x * 0.06, y * 0.15, 3));
  c = lerp3(c, hex('#2c2648'), rock * 0.6);
  // haze at its foot
  return lerp3(c, hex('#7a5c96'), 0.3 * smooth(0, 1, depth));
}

/** The frozen creek: dark ice mirroring the sunset, white cracks, snow blown over it in streaks. */
function creekPx(x: number, y: number): RGB {
  const t = sat((y - BANK_Y) / (creekNearY(x) - BANK_Y));
  const g = Math.exp(-((x - SUN[0]) ** 2) / (2 * 90 * 90));
  let c = lerp3(hex('#2a2458'), hex('#c8809a'), 0.6 * g * (1 - t));
  c = lerp3(c, hex('#1a1c44'), t * 0.6);
  const streak = smooth(0.55, 0.75, fbm(x * 0.03, y * 0.6, 3));
  c = lerp3(c, hex('#8a90c8'), streak * 0.45);
  const crack = 1 - smooth(0, 0.03, Math.abs(fbm(x * 0.05, y * 0.2 + 7, 3) - 0.5));
  return lerp3(c, hex('#d0d8f8'), crack * 0.5);
}

/** The near snow bank: blue snow with wind ripples and sparkle, the strike's gold falling on it near the boulder. */
function snowPx(x: number, y: number): RGB {
  const d = sat((y - 204) / 96);
  // soft drifts: big swells, their slopes towards the sky lit, away in blue shade
  const h0 = fbm(x * 0.006, y * 0.02, 3);
  const slope = fbm(x * 0.006, (y - 3) * 0.02, 3) - h0;
  const lit = sat(0.6 + slope * 9 + 0.08 * (fbm(x * 0.05, y * 0.1, 2) - 0.5));
  let c = lerp3(hex('#5868ac'), hex('#c4d0f4'), lit * (1 - d * 0.45));
  // the rose of the sky on the far snow
  c = lerp3(c, hex('#e0b0c8'), 0.3 * (1 - d) * Math.exp(-((x - SUN[0]) ** 2) / (2 * 140 * 140)));
  c = lerp3(c, hex('#1e2460'), d * 0.65);
  // a drift's crest across the bank: lit along its lip, blue shade under it
  const crest = 246 + 12 * Math.sin(x * 0.011 + 0.8) + 6 * (fbm(x * 0.02, 4, 3) - 0.5);
  const dc = y - crest;
  if (dc > -1 && dc < 12) c = lerp3(c, hex('#34408a'), 0.45 * smooth(-1, 1.5, dc) * (1 - smooth(3, 12, dc)));
  if (Math.abs(dc + 1) < 1.2) c = lerp3(c, hex('#e8eeff'), 0.7 * (1 - Math.abs(dc + 1) / 1.2));
  const k = strikeAt(x, y, 80);
  c = add3(c, hex('#ffb060'), 0.35 * k * k);
  // the strike's gold mirrored in the snow's crust round the boulder's foot
  c = add3(c, hex('#ffa848'), 0.22 * strikeAt(x, y - 60, 110) * smooth(250, 290, y));
  // wind ripples (sastrugi): long low ridges across the bank, lit on their sky side, a blue shadow behind, closer
  // together into the distance
  const rq = 900 / (y - 186) + 0.9 * Math.sin(x * 0.021 + 1) + 4 * fbm(x * 0.016, y * 0.03, 3);
  const rf = rq - Math.floor(rq);
  // in patches, as the wind leaves them, and broken along their length
  const near = smooth(206, 240, y) * smooth(0.38, 0.62, fbm(x * 0.012 + 20, y * 0.03, 3)) * (0.6 + 0.4 * vnoise(x * 0.08, rq));
  c = add3(c, [215, 222, 255], 0.24 * near * Math.exp(-(((rf - 0.12) / 0.06) ** 2)));
  c = mul3(c, 1 - 0.28 * near * smooth(0.16, 0.3, rf) * (1 - smooth(0.3, 0.75, rf)));
  // the crust: a fine, hard grain
  c = mul3(c, 1 + 0.09 * (vnoise(x * 0.8, y * 1.2) - 0.5) + 0.05 * (vnoise(x * 2.1, y * 2.6) - 0.5));
  // glitter, thicker in the strike's light (gold there)
  if (hash(Math.floor(x * 1.7), Math.floor(y * 1.7)) > 0.992 - 0.03 * k) c = lerp3(c, k > 0.2 ? [255, 236, 170] : [255, 250, 235], 0.9);
  return c;
}

function worldPx(x: number, y: number, o: Float32Array): void {
  let c: RGB;
  const top = ridgeY(x);
  if (y < top) c = skyPx(x, y);
  else if (y < BANK_Y) c = ridgePx(x, y);
  else if (y < creekNearY(x)) c = creekPx(x, y);
  else c = snowPx(x, y);
  // the creek's near lip: a snow edge lit along its top
  const lip = Math.abs(y - creekNearY(x));
  if (lip < 1.6) c = lerp3(c, hex('#dfe6ff'), 0.6 * (1 - lip / 1.6));
  put(o, c);
}

/** The spruce line along the creek's far bank: narrow dark spires, a rose rim on their sunward side. */
const SPRUCES = Array.from({ length: 70 }, (_, i) => {
  const far = i >= 34;
  const k = far ? i - 34 : i;
  const x = -10 + k * (far ? 16.5 : 17.5) + (far ? 8 : 0) + (hash(i, 5) - 0.5) * 10;
  return { x, far, h: (far ? 12 : 18) + hash(i, 6) * (far ? 12 : 24) + (x < 200 && !far ? 8 : 0), w: (far ? 3.5 : 5) + hash(i, 7) * 3 };
}).sort((p, q) => Number(q.far) - Number(p.far));
function spruces(ctx: Ctx): void {
  ctx.save();
  for (const s of SPRUCES) {
    const base = BANK_Y + (s.far ? -3 : 2);
    const tip = base - s.h;
    const tiers = s.far ? 5 : 7;
    ctx.fillStyle = s.far ? '#3a3468' : '#121434';
    ctx.beginPath();
    ctx.moveTo(s.x, tip);
    for (let k = 1; k <= tiers; k++) {
      const y = tip + (s.h * k) / tiers;
      const w = (s.w * k) / tiers + 1;
      ctx.lineTo(s.x + w, y);
      ctx.lineTo(s.x + w * 0.45, y - 1);
    }
    for (let k = tiers; k >= 1; k--) {
      const y = tip + (s.h * k) / tiers;
      const w = (s.w * k) / tiers + 1;
      ctx.lineTo(s.x - w * 0.45, y - 1);
      ctx.lineTo(s.x - w, y);
    }
    ctx.closePath();
    ctx.fill();
    // snow on the near trees' boughs, and the sun's rose rim along their right edges
    const g = Math.exp(-((s.x - SUN[0]) ** 2) / (2 * 140 * 140));
    if (!s.far) {
      ctx.fillStyle = rgba('#8a90c8', 0.55);
      for (let k = 2; k <= tiers; k += 2) ctx.fillRect(s.x - (s.w * k) / tiers, tip + (s.h * k) / tiers - 1.2, ((s.w * k) / tiers) * 1.3, 1);
    }
    ctx.strokeStyle = rgba('#ffa49a', (s.far ? 0.2 : 0.42) + 0.55 * g);
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(s.x, tip);
    for (let k = 1; k <= tiers; k++) ctx.lineTo(s.x + (s.w * k) / tiers + 1, tip + (s.h * k) / tiers);
    ctx.stroke();
  }
  // snow along the far bank's foot
  ctx.fillStyle = rgba('#8a8ec8', 0.8);
  ctx.fillRect(0, BANK_Y, W, 1.5);
  ctx.restore();
}

// ——— the quartz boulder: big flat crystal faces under one outline ———

/** The boulder's outline (a chunky lump, flat-topped where the point struck, sat down in the snow). */
const ROCK_POLY: Pt[] = [
  [294, 232],
  [305, 203],
  [354, 186],
  [414, 179],
  [446, 199],
  [456, 257],
  [442, 292],
  [307, 294],
];
/** Signed distance to the outline (+ inside), its edge chipped a little. */
function rockEdge(x: number, y: number): number {
  let best = 1e9;
  let inside = false;
  for (let i = 0, j = ROCK_POLY.length - 1; i < ROCK_POLY.length; j = i++) {
    const [ax, ay] = ROCK_POLY[j];
    const [bx, by] = ROCK_POLY[i];
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside;
    const ex = bx - ax;
    const ey = by - ay;
    const t = sat(((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey));
    best = Math.min(best, Math.hypot(x - ax - ex * t, y - ay - ey * t));
  }
  return (inside ? best : -best) + 0.9 * (vnoise(x * 0.3, y * 0.3) - 0.5);
}
/** Its faces: a seed each (the nearest seed owns a point, so the faces meet in straight, hard edges) and the face's
 *  normal (x right, y down, z at us): a flat-topped crown, a face turned to the strike at the left, a front, a shade
 *  side at the right towards the sunset, and its foot. */
const FACES = (
  [
    [379, 190, 0.05, -0.95, 0.32],
    [316, 210, -0.8, -0.4, 0.45],
    [302, 258, -0.88, 0.02, 0.48],
    [344, 246, -0.28, -0.12, 0.95],
    [399, 238, 0.18, -0.22, 0.96],
    [440, 232, 0.86, -0.2, 0.47],
    [426, 280, 0.45, 0.35, 0.82],
    [366, 290, -0.05, 0.55, 0.83],
  ] as const
).map(([x, y, nx, ny, nz]) => ({ x, y, n: norm3([nx, ny, nz]) }));
/** The face a point is on, the next nearest, and how far the point is from the edge between them. */
function faceAt(x: number, y: number): [number, number, number] {
  let a = 0;
  let b = 0;
  let da = 1e9;
  let db = 1e9;
  for (let i = 0; i < FACES.length; i++) {
    const d = (x - FACES[i].x) ** 2 + (y - FACES[i].y) ** 2;
    if (d < da) {
      db = da;
      b = a;
      da = d;
      a = i;
    } else if (d < db) {
      db = d;
      b = i;
    }
  }
  const sep = Math.hypot(FACES[a].x - FACES[b].x, FACES[a].y - FACES[b].y) || 1;
  return [a, b, (db - da) / (2 * sep)];
}

/** The sky's light on the boulder: from up and to the left. */
const ROCK_SKY: V3 = norm3([-0.3, -0.9, 0.3]);
const QUARTZ: RGB = hex('#e2e6f4');
const QUARTZ_CLOUD: RGB = hex('#c4c8e2');
const SHADE_BLUE: RGB = hex('#122a66');

/** A face's light at a point: the sky's cold light, the strike's gold, the snow's gold bounce, the sunset's rose rim. */
function quartzLit(N: V3, alb: RGB, x: number, y: number, edge: number): RGB {
  const sky = Math.max(0, dot3(N, ROCK_SKY));
  let c = lerp3(tint3(alb, SHADE_BLUE, 1.1), tint3(alb, hex('#d4e0ff')), sky ** 0.8);
  // (the flash stands up off the contact, so it lights the crown and the left faces, not just grazes them)
  const toS = norm3([STRIKE[0] - 6 - x, STRIKE[1] - 24 - y, 55]);
  const ks = strikeAt(x, y, 58);
  // near the strike its gold drowns the sky's blue
  c = mul3(c, 1 - 0.6 * ks);
  c = add3(c, tint3(alb, hex('#ffa840'), 1.3 * ks * Math.max(0, dot3(N, toS))));
  // the gold-lit snow round its foot bounces up into the faces that look down and left
  c = add3(c, hex('#ff9a40'), 0.45 * strikeAt(x, y, 130) * Math.max(0, -N[0] * 0.7 + N[1] * 0.5 + 0.2));
  // the rose of the sunset on the faces turned right, strongest at the outline
  c = add3(c, ROSE, Math.max(0, N[0]) * (0.15 + 0.75 * (1 - smooth(0, 7, edge))));
  return c;
}

function rockPx(x: number, y: number, o: Float32Array): void {
  const edge = rockEdge(x, y);
  if (edge < -1) return;
  const [fa, fb, seam] = faceAt(x, y);
  const N = FACES[fa].n;
  // milky quartz: clouds in it, smoky veins and a thin rusty one, a few hairline cracks
  let alb = lerp3(QUARTZ, QUARTZ_CLOUD, 0.6 * smooth(0.4, 0.8, fbm(x * 0.03 + fa * 3, y * 0.05, 3)));
  const vein = 1 - smooth(0, 0.03, Math.abs(fbm(x * 0.025 + y * 0.01, y * 0.035, 4) - 0.5));
  const vein2 = 1 - smooth(0, 0.018, Math.abs(fbm(x * 0.04 + 11, y * 0.02 - x * 0.012, 3) - 0.48));
  alb = lerp3(alb, hex('#8a8cb8'), vein * 0.6);
  alb = lerp3(alb, hex('#e8a49a'), vein2 * 0.4);
  let c = quartzLit(N, alb, x, y, edge);
  // a face's own sheen: lighter towards its top (each flat face reads as a plane)
  c = mul3(c, 1.08 - 0.16 * sat((y - FACES[fa].y + 20) / 50));
  // the crown mirrors the pale sky: a cold sheen on the faces that look up
  c = add3(c, hex('#c8d6ff'), 0.3 * Math.max(0, -N[1]) ** 4 * (1 - strikeAt(x, y, 70)));
  // each face darkens a touch just inside its edges (the stone's depth under a chiselled edge)
  c = mul3(c, 0.92 + 0.08 * smooth(0.8, 5, seam));
  // translucent: the strike's gold bounced round inside the stone, deeper than the faces' edges
  c = add3(c, hex('#ffa848'), 0.3 * smooth(1.5, 10, seam) * strikeAt(x, y, 70));
  // white veins of purer quartz
  const v3 = 1 - smooth(0, 0.014, Math.abs(fbm(x * 0.03 - y * 0.02 + 5, y * 0.04 + 3, 3) - 0.52));
  c = lerp3(c, [248, 250, 255], 0.35 * v3);
  // quartz lets the strike in: a warm glow inside, under the point
  c = add3(c, hex('#ffb060'), 0.2 * strikeAt(x, y, 30));
  // hard edges between faces: a bright line where the edge turns towards a light, a dark crease where it turns away
  const Nb = FACES[fb].n;
  const ridge = 1 - smooth(0.2, 1, seam);
  if (ridge > 0) {
    const turned = dot3(norm3([N[0] + Nb[0], N[1] + Nb[1], N[2] + Nb[2]]), ROCK_SKY) + 0.8 * strikeAt(x, y, 50);
    const lit = sat((turned - 0.5) * 3);
    const lineC = lerp3(mul3(c, 0.45), lerp3([240, 244, 255], [255, 228, 160], sat(strikeAt(x, y, 60) * 1.5)), lit);
    c = lerp3(c, lineC, ridge * (0.55 + 0.35 * lit));
  }
  // milky banding inside each face, at the face's own slant
  const ang = fa * 1.7;
  c = mul3(c, 1 + 0.08 * (fbm((x * Math.cos(ang) + y * Math.sin(ang)) * 0.15, fa * 5, 2) - 0.5));
  // glints: specks on the faces near the strike
  if (hash(Math.floor(x * 1.3), Math.floor(y * 1.3)) > 1.02 - 0.06 * strikeAt(x, y, 50)) c = lerp3(c, [255, 248, 225], 0.7);
  // sat down in the snow: dark where the drift banks against it and at its foot
  const dt = driftTop(x);
  c = mul3(c, 1 - 0.65 * smooth(dt - 10, dt + 1, y) - 0.35 * smooth(276, 294, y));
  // its outline: an ink line
  c = lerp3(c, hex(INK), 0.9 * (1 - smooth(0.4, 1.8, edge)));
  put(o, c, smooth(-1, 0.6, edge));
}
const ROCK_BOX = { x: 284, y: 176, w: 180, h: 124 };

// ——— quartz points: a few hexagonal crystals breaking out of the boulder's crown ———

/** Where each crystal grows from, its lean (radians from straight up, + to the right), its length and half-width. */
const CRYSTALS = [
  { x: 426, y: 189, lean: 0.62, len: 30, w: 8.5 },
  { x: 410, y: 186, lean: 0.12, len: 54, w: 10 },
  { x: 442, y: 202, lean: 0.95, len: 20, w: 6 },
] as const;
function crystals(ctx: Ctx): void {
  ctx.save();
  ctx.lineJoin = 'round';
  for (const k of CRYSTALS) {
    const u: Pt = [Math.sin(k.lean), -Math.cos(k.lean)];
    const v: Pt = [-u[1], u[0]];
    const at = (along: number, across: number): Pt => [k.x + u[0] * along + v[0] * across, k.y + u[1] * along + v[1] * across];
    const sh = k.len * 0.74;
    const tip = at(k.len, k.w * 0.1);
    // three faces seen of the hexagonal prism, each with its point's facet: left (towards the strike: gold), the
    // middle (the sky: pale), right (towards the sunset, away from the strike: cold blue with a rose edge)
    const cuts = [-1, -0.32, 0.36, 1];
    const fills: [string, string][] = [
      ['#e8b070', '#fff0d0'],
      ['#b6c4ec', '#eef2ff'],
      ['#2e3c84', '#6a70b8'],
    ];
    for (let f = 0; f < 3; f++) {
      const a0 = cuts[f] * k.w;
      const a1 = cuts[f + 1] * k.w;
      const g = ctx.createLinearGradient(...at(0, 0), ...at(k.len, 0));
      g.addColorStop(0, fills[f][0]);
      g.addColorStop(1, fills[f][1]);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(...at(-4, a0));
      ctx.lineTo(...at(sh + (f === 1 ? 2 : 0) - Math.abs(a0) * 0.2, a0));
      ctx.lineTo(...tip);
      ctx.lineTo(...at(sh + (f === 1 ? 2 : 0) - Math.abs(a1) * 0.2, a1));
      ctx.lineTo(...at(-4, a1));
      ctx.closePath();
      ctx.fill();
    }
    // milky streaks along it
    ctx.strokeStyle = rgba('#ffffff', 0.25);
    ctx.lineWidth = 0.8;
    for (const q of [-0.6, 0.1, 0.55]) {
      ctx.beginPath();
      ctx.moveTo(...at(2, q * k.w));
      ctx.lineTo(...at(sh * 0.8, q * k.w * 0.9));
      ctx.stroke();
    }
    // the edges between the faces: hard lit lines; the point's ridges
    ctx.strokeStyle = rgba('#fffaf0', 0.9);
    ctx.lineWidth = 0.9;
    for (const c of [cuts[1], cuts[2]]) {
      ctx.beginPath();
      ctx.moveTo(...at(-2, c * k.w));
      ctx.lineTo(...at(sh + 2 - Math.abs(c * k.w) * 0.2, c * k.w));
      ctx.lineTo(...tip);
      ctx.stroke();
    }
    // the rose rim on its right edge, an ink outline
    ctx.strokeStyle = rgba('#ff9a8a', 0.8);
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(...at(-2, k.w - 1));
    ctx.lineTo(...at(sh - k.w * 0.2, k.w - 1));
    ctx.stroke();
    ctx.strokeStyle = rgba(INK, 0.9);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(...at(-4, -k.w));
    ctx.lineTo(...at(sh - k.w * 0.2, -k.w));
    ctx.lineTo(...tip);
    ctx.lineTo(...at(sh - k.w * 0.2, k.w));
    ctx.lineTo(...at(-4, k.w));
    ctx.stroke();
    // a glint at the point from the strike
    twinkle(ctx, ...at(k.len * 0.86, -k.w * 0.3), 7, 0.8, k.lean, '#fff8e0');
  }
  ctx.restore();
  // its foot sunk in the crown: a dark seat
  ctx.save();
  ctx.globalCompositeOperation = 'multiply';
  for (const k of CRYSTALS) glowAt(ctx, k.x, k.y + 2, k.w * 1.3, '#4a4a80', 0.5);
  ctx.restore();
}
const CRYSTAL_BOX = { x: 394, y: 126, w: 80, h: 84 };

// ——— the drift banked against the boulder ———

/** The drift's top along the boulder's foot (screen y): high against its left side, low at the front. */
const driftTop = (x: number): number =>
  300 - 6 - 26 * Math.exp(-(((x - 306) / 24) ** 2)) - 15 * Math.exp(-(((x - 358) / 34) ** 2)) - 10 * Math.exp(-(((x - 436) / 20) ** 2)) - 3 * (fbm(x * 0.04, 9, 3) - 0.5);
/** How far along the boulder's foot the drift runs (0 off it … 1 on it). */
const driftOn = (x: number): number => smooth(268, 292, x) * (1 - smooth(452, 476, x));

function driftPx(x: number, y: number, o: Float32Array): void {
  const on = driftOn(x);
  const top = driftTop(x);
  if (on <= 0 || y < top - 1) return;
  const d = y - top;
  // its rounded top lit by the sky and the strike, its face to us blue, darker down to the snow
  const slope = (driftTop(x + 2) - driftTop(x - 2)) / 4;
  const lit = sat(1 - d / 7) * (0.7 + 0.3 * sat(0.5 + slope * 2));
  let c = lerp3(lerp3(hex('#7280c4'), hex('#3c4894'), sat(d / 22)), hex('#dde4ff'), lit);
  c = add3(c, hex('#ffb060'), 0.55 * strikeAt(x, y, 70) * (0.4 + 0.6 * lit));
  // the crest: a crisp lit lip
  c = lerp3(c, [246, 248, 255], 0.75 * Math.exp(-(((d - 0.6) / 0.9) ** 2)));
  // wind ripples and the crust
  const rp = Math.sin(x * 0.18 + d * 0.9 + 4 * fbm(x * 0.02, y * 0.05, 2));
  c = mul3(c, 1 - 0.1 * smooth(0.5, 1, rp) + 0.06 * (vnoise(x * 0.9, y * 1.3) - 0.5));
  if (hash(Math.floor(x * 1.6) + 7, Math.floor(y * 1.6)) > 0.975) c = lerp3(c, [255, 252, 238], 0.8);
  put(o, c, on * smooth(-1, 0.6, d));
}
/** The near bank: a nearer swell of snow across the bottom left, in front of the haft's butt (a second layer of
 *  snow, so the foreground isn't one plane). Its top (screen y). */
const nearTop = (x: number): number => 270 + 0.06 * x + 7 * Math.sin(x * 0.03 + 0.4) + 4 * (fbm(x * 0.03, 17, 3) - 0.5);
function nearPx(x: number, y: number, o: Float32Array): void {
  const top = nearTop(x);
  const fade = 1 - smooth(220, 262, x);
  if (fade <= 0 || y < top - 1) return;
  const d = y - top;
  const lit = sat(1 - d / 9);
  let c = lerp3(lerp3(hex('#5a68b0'), hex('#232c6c'), sat(d / 24)), hex('#cfd8fa'), lit);
  c = add3(c, hex('#ff9a8a'), 0.12 * lit);
  c = lerp3(c, [240, 244, 255], 0.7 * Math.exp(-(((d - 0.6) / 0.9) ** 2)));
  const rp = Math.sin(x * 0.12 + d * 0.7 + 4 * fbm(x * 0.02, y * 0.05, 2));
  c = mul3(c, 1 - 0.12 * smooth(0.5, 1, rp) + 0.08 * (vnoise(x * 0.9, y * 1.3) - 0.5));
  if (hash(Math.floor(x * 1.6) + 3, Math.floor(y * 1.6) + 5) > 0.978) c = lerp3(c, [255, 252, 238], 0.85);
  put(o, c, fade * smooth(-1, 0.6, d));
}
const NEAR_BOX = { x: 0, y: 262, w: 264, h: 38 };

const DRIFT_BOX = { x: 268, y: 262, w: 206, h: 38 };

/** Gold smeared on the quartz where the soft point scraped and slid (the quartz unmarked under it). */
function smear(ctx: Ctx): void {
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < 4; i++) {
    const y0 = STRIKE[1] + 3 + i * 2.4;
    ctx.strokeStyle = rgba(i % 2 ? '#ffd870' : '#e8a030', 0.85 - i * 0.14);
    ctx.lineWidth = 2 - i * 0.3;
    ctx.beginPath();
    ctx.moveTo(STRIKE[0] + 2 + i * 4, y0);
    ctx.quadraticCurveTo(STRIKE[0] + 24, y0 - 4, STRIKE[0] + 44 - i * 6, y0 - 7);
    ctx.stroke();
  }
  ctx.restore();
}

// ——— the pickaxe: two tubes shaded from their centrelines ———

/** The haft: from its butt (lower left) to the eye (where the head sits). */
const BUTT: Pt = [30, 290];
const EYE: Pt = [230, 96];
const HAFT_LEN = Math.hypot(EYE[0] - BUTT[0], EYE[1] - BUTT[1]);
const HU: Pt = [(EYE[0] - BUTT[0]) / HAFT_LEN, (EYE[1] - BUTT[1]) / HAFT_LEN];
/** Across the haft, towards its lower right. */
const HN: Pt = [-HU[1], HU[0]];
/** How far up the haft (0 butt … 1 eye) the gilding has run: gold above, hickory below. */
const FRONT = 0.66;
/** The haft's half-width along it: a swell at the butt, slimmer in the middle, fuller under the eye. */
const haftR = (a: number): number => 8.8 + 1.8 * Math.exp(-((a / 0.05) ** 2)) - 0.9 * Math.sin(Math.PI * sat(a)) + 1.4 * smooth(0.85, 1, a);
/** The gilding's front at a point across the haft (a ragged, molten edge). */
const frontAt = (w: number): number => FRONT + 0.018 * Math.sin(w * 1.7 + 1) + 0.025 * (fbm(w * 0.4, 3, 2) - 0.5);

/** The head's centreline: the chisel end up at the left, through the eye, curving down to the point, which has struck
 *  the quartz's crown and folded flat along it like toffee (a knee at the strike, the squashed point lying on the stone). */
const BEND: Pt = [STRIKE[0] - 4, STRIKE[1] - 8];
const HEAD_PTS: Pt[] = [
  [169, 55],
  [196, 72],
  EYE,
  [259, 125],
  [283, 158],
  BEND,
  [STRIKE[0] + 10, STRIKE[1] - 13],
  [STRIKE[0] + 28, STRIKE[1] - 18],
  [STRIKE[0] + 47, STRIKE[1] - 17],
  [STRIKE[0] + 64, STRIKE[1] - 11],
];
/** Steps a span of the head's centreline (control point k is at HEAD[k * SPAN]). */
const SPAN = 10;
const HEAD = catmull(HEAD_PTS, SPAN);
const HEAD_S = HEAD.reduce<number[]>((a, p, i) => (a.push(i ? a[i - 1] + Math.hypot(p[0] - HEAD[i - 1][0], p[1] - HEAD[i - 1][1]) : 0), a), []);
const HEAD_LEN = HEAD_S[HEAD_S.length - 1];
/** Where along the head the eye and the bend are. */
const EYE_S = HEAD_S[HEAD_PTS.indexOf(EYE) * SPAN];
const BEND_S = HEAD_S[HEAD_PTS.indexOf(BEND) * SPAN];
/** The head's half-width along it: a flared chisel at the back, full at the eye, tapering towards the point; the knee
 *  swells where it squashed, and the folded point lies flattened and fat, mushroomed at its tip (pressed into the
 *  crown a little). */
function headR(s: number): number {
  if (s < EYE_S) {
    const t = s / EYE_S;
    return 7.2 + 3 * smooth(0.18, 0, t) + 6.6 * smooth(0.55, 1, t);
  }
  if (s < BEND_S) {
    const t = (s - EYE_S) / (BEND_S - EYE_S);
    return 13.8 - 4.6 * smooth(0, 1, t) + 1.6 * smooth(0.8, 1, t);
  }
  const t = (s - BEND_S) / (HEAD_LEN - BEND_S);
  return (10.8 + 2 * smooth(0, 0.08, t) - 5.6 * smooth(0.05, 0.8, t) + 2.6 * smooth(0.82, 0.97, t)) * Math.sqrt(Math.max(0, 1 - t ** 12));
}

/** The nearest point on a polyline: [s along it, signed distance across (+ to its right as it runs), tangent x, y]. */
function nearest(path: Pt[], S: number[], x: number, y: number): [number, number, number, number] {
  let best = 1e9;
  let bs = 0;
  let bd = 0;
  let tx = 1;
  let ty = 0;
  for (let i = 0; i < path.length - 1; i++) {
    const [ax, ay] = path[i];
    const [bx, by] = path[i + 1];
    const ex = bx - ax;
    const ey = by - ay;
    const l2 = ex * ex + ey * ey || 1;
    const t = sat(((x - ax) * ex + (y - ay) * ey) / l2);
    const px = ax + ex * t;
    const py = ay + ey * t;
    const d = Math.hypot(x - px, y - py);
    if (d < best) {
      best = d;
      const l = Math.sqrt(l2);
      tx = ex / l;
      ty = ey / l;
      bs = S[i] + t * l;
      bd = (x - px) * -ty + (y - py) * tx;
    }
  }
  return [bs, bd, tx, ty];
}

/** Gold: the sky and the snow mirrored in it (navy above, rose at the horizon, blue-white below), the strike's light
 *  on it hot and near, and a molten glow of its own that grows towards the strike. */
const GOLD: RGB = hex('#ffc848');
function goldPx(N: V3, x: number, y: number, hammer: number): RGB {
  const R: V3 = [2 * N[2] * N[0], 2 * N[2] * N[1], 2 * N[2] * N[2] - 1];
  // the environment along the reflection: the dusk behind us dark straight back, the sky navy above, the rose
  // horizon, the blue snow below
  const up = -R[1];
  let env: RGB = up > 0 ? lerp3(hex('#ff9c86'), hex('#2a2c6e'), smooth(0, 0.6, up)) : lerp3(hex('#ff9c86'), hex('#9aa8e0'), smooth(0, 0.5, -up));
  if (R[0] > 0.3 && up > -0.1 && up < 0.35) env = lerp3(env, hex('#ffc8a0'), 0.6 * smooth(0.3, 0.8, R[0]));
  env = lerp3(env, hex('#6a4258'), smooth(0.55, 0.95, R[2]));
  let c = tint3(env, GOLD, 1.3);
  // gold blazes: a warm light of its own all over
  c = add3(c, hex('#c87820'), 0.3);
  // the strike: diffuse and a hot specular
  const ks = strikeAt(x, y, 42);
  const L3 = norm3([STRIKE[0] - x, STRIKE[1] - y, 30]);
  const diff = Math.max(0, dot3(N, L3));
  c = add3(c, tint3(GOLD_LIGHT, GOLD, 1.1 * ks * diff));
  const Hh = norm3([L3[0], L3[1], L3[2] + 1]);
  const sp = Math.max(0, dot3(N, Hh));
  c = add3(c, [255, 246, 220], 1.6 * Math.min(1, ks * 2) * sp ** 30);
  // a long sheen along the upper edge (the sky)
  c = add3(c, [255, 226, 170], 0.7 * Math.max(0, -N[1] * 0.8 - N[0] * 0.3) ** 3);
  // its own molten glow, hotter towards the strike
  c = add3(c, hex('#ff8a1a'), 0.2 * ks);
  // beaten: the hammer's dents dim and brighten it
  return mul3(c, 0.93 + 0.14 * hammer);
}

/** Hickory: a pale wood with long grain, varnished; lit warm from the strike and cool from the sky. */
function woodPx(N: V3, x: number, y: number, along: number, across: number): RGB {
  const grain = fbm(along * 0.06, across * 0.9, 4);
  const streak = smooth(0.55, 0.7, fbm(along * 0.02 + 5, across * 0.5, 3));
  let alb = lerp3(hex('#b88e64'), hex('#6a4830'), grain * 0.85);
  alb = lerp3(alb, hex('#5a3820'), streak * 0.55);
  // fine dark grain lines along it
  alb = mul3(alb, 1 - 0.45 * smooth(0.55, 0.72, vnoise(along * 0.04, across * 2.2)));
  const ks = strikeAt(x, y, 140);
  const L3 = norm3([STRIKE[0] - x, STRIKE[1] - y, 50]);
  const diff = Math.max(0, dot3(N, L3));
  let c = mul3(tint3(alb, hex('#a0a8d8')), 0.62 + 0.4 * Math.max(0, -N[1]));
  c = add3(c, tint3(alb, GOLD_LIGHT, 1.9 * ks * diff));
  // varnish: a long highlight down the top
  const Hh = norm3([L3[0], L3[1] - 0.5, L3[2] + 1]);
  c = add3(c, [255, 230, 190], 0.55 * (ks + 0.2) * Math.max(0, dot3(N, Hh)) ** 18);
  // the strike's gold along its right edge, the rose rim on its lower right
  c = add3(c, hex('#ffb850'), (0.25 + 0.8 * ks) * Math.max(0, N[0] * 0.75 + N[1] * 0.5) ** 4);
  c = add3(c, ROSE, 0.3 * Math.max(0, N[0] * 0.6 + N[1] * 0.6) ** 3);
  // the sky's warm afterglow along its upper edge
  c = add3(c, hex('#ff9a8a'), 0.5 * Math.max(0, -N[0] * 0.6 - N[1] * 0.75) ** 3);
  return c;
}

/** A tube's normal at a point `t` across it (-1…1; + towards the side `side` points to): rounder for the haft, a
 *  flatter bar for the head. */
function tubeN(t: number, side: Pt, flat: number): V3 {
  const a = Math.abs(t);
  const h = flat > 0 ? Math.pow(Math.max(0, 1 - a ** (2 + flat)), 1 / (2 + flat)) : Math.sqrt(Math.max(0, 1 - a * a));
  const k = t / Math.max(0.05, h + 0.02);
  return norm3([side[0] * k * 0.9, side[1] * k * 0.9, 1]);
}

function haftPx(x: number, y: number, o: Float32Array): void {
  const rx = x - BUTT[0];
  const ry = y - BUTT[1];
  const along = rx * HU[0] + ry * HU[1];
  const across = rx * HN[0] + ry * HN[1];
  const a = along / HAFT_LEN;
  // the haft runs up into the eye (hidden there by the head) and ends round at the butt
  if (a < -0.03 || a > 1.02) return;
  const r = haftR(a) * (a < 0 ? Math.sqrt(Math.max(0, 1 - (a / 0.03) ** 2)) : 1);
  const t = across / r;
  if (Math.abs(t) > 1) return;
  const N = tubeN(t, HN, 0);
  const f = frontAt(across);
  let c: RGB;
  // below the front, gold flecks spread into the wood, thicker nearer the front
  const fleck = f - a < 0.16 && fbm(along * 0.35, across * 0.7, 3) > 0.4 + 2.6 * (f - a);
  if (a > f || fleck) {
    const ham = fbm(along * 0.25, across * 0.5, 2);
    c = goldPx(N, x, y, ham);
    // just above the front the gold is still molten: hotter, with a white-hot lip
    const m = 1 - smooth(0, 0.22, Math.max(0, a - f));
    c = add3(c, lerp3(hex('#ff7a20'), hex('#ffc050'), m), 0.9 * m * m + 0.25 * m);
    c = lerp3(c, [255, 250, 225], 0.7 * (1 - smooth(0, 0.012, Math.abs(a - f))));
  } else {
    c = woodPx(N, x, y, along, across);
    // just below the front the wood is scorched and glowing
    const s = 1 - smooth(0, 0.08, f - a);
    c = lerp3(c, hex('#2a120a'), 0.6 * s);
    c = add3(c, hex('#ff6a10'), 0.5 * s ** 3);
  }
  // an ink edge
  c = lerp3(c, hex(INK), smooth(0.8, 0.96, Math.abs(t)) * 0.9);
  put(o, c, smooth(1, 0.93, Math.abs(t)));
}

function headPx(x: number, y: number, o: Float32Array): void {
  const [s, d, tx, ty] = nearest(HEAD, HEAD_S, x, y);
  // the ends: the chisel cut square, the point rounded
  if (s <= 0.01 || s >= HEAD_LEN - 0.01) {
    const p = s <= 0.01 ? HEAD[0] : HEAD[HEAD.length - 1];
    const ex = x - p[0];
    const ey = y - p[1];
    const out = s <= 0.01 ? -(ex * tx + ey * ty) : ex * tx + ey * ty;
    if (out > (s <= 0.01 ? 0.6 : 0.01)) return;
  }
  const r = headR(s);
  if (r <= 0) return;
  const t = d / r;
  if (Math.abs(t) > 1) return;
  const side: Pt = [-ty, tx];
  const N = tubeN(t, side, 2.5);
  const ham = fbm(x * 0.35, y * 0.35, 2);
  let c = goldPx(N, x, y, ham);
  // a bevel along both edges catching the light (a sharpened, then softened, edge)
  const bev = smooth(0.6, 0.8, Math.abs(t)) * (1 - smooth(0.88, 0.98, Math.abs(t)));
  c = add3(c, [255, 238, 180], 0.4 * bev);
  // polished metal: a dark core down the middle and a hard white streak along the upper side
  c = lerp3(c, mul3(tint3(c, hex('#ffb060')), 0.55), 0.6 * Math.exp(-(((t - 0.25) / 0.25) ** 2)));
  c = add3(c, ROSE, 0.5 * smooth(0.55, 0.85, -t) * (1 - smooth(0.85, 0.95, -t)) * Math.max(0, -N[1]));
  c = add3(c, [255, 250, 230], 1.0 * Math.exp(-(((t + 0.5) / 0.09) ** 2)));
  // the snow's blue-white caught along the lower side
  c = add3(c, [150, 170, 230], 0.35 * Math.exp(-(((t - 0.68) / 0.08) ** 2)));
  // the folded point, squashed flat on the stone: a lit top with a wet highlight along its crest, its pressed
  // underside dark where it meets the quartz, so it reads as soft metal against rock
  const fold = smooth(BEND_S - 6, BEND_S + 6, s);
  c = add3(c, hex('#ffaa3a'), 0.12 * fold);
  c = add3(c, [255, 252, 232], 0.7 * fold * Math.exp(-(((t + 0.45) / 0.16) ** 2)));
  c = lerp3(c, mul3(tint3(c, hex('#a05018')), 0.38), 0.85 * fold * smooth(0.05, 0.7, t));
  // the knee: a hard crease where the point folded back on itself (dark in the fold, a lit lip on its outside)
  const kn = Math.abs(s - BEND_S - 2);
  c = lerp3(c, mul3(c, 0.35), 0.85 * Math.exp(-((kn / 2.2) ** 2)) * smooth(-0.6, 0.4, t));
  c = add3(c, [255, 246, 210], 0.6 * Math.exp(-(((kn - 4) / 1.6) ** 2)) * smooth(0.2, -0.5, t));
  // the eye's collar round the haft: two raised rings either side of it
  const ce = Math.abs(s - EYE_S);
  const ring = Math.exp(-(((ce - 15) / 2.4) ** 2));
  c = lerp3(c, mul3(c, 0.4), 0.8 * Math.exp(-(((ce - 18.5) / 1.4) ** 2)));
  c = add3(c, [255, 240, 200], 0.6 * ring);
  // the bend's soft folds: creases across its inside, where the gold squashed
  const cb = s - BEND_S;
  if (Math.abs(cb) < 16) c = lerp3(c, mul3(c, 0.5), 0.7 * (1 - smooth(10, 16, Math.abs(cb))) * Math.max(0, Math.sin(cb * 0.75)) ** 4);
  c = lerp3(c, hex(INK), smooth(0.84 - 0.08 * fold, 0.97, Math.abs(t)) * 0.92);
  put(o, c, smooth(1, 0.92, Math.abs(t)));
}

const HAFT_BOX = { x: BUTT[0] - 14, y: EYE[1] - 14, w: EYE[0] - BUTT[0] + 30, h: BUTT[1] - EYE[1] + 26 };
const HEAD_BOX = { x: 150, y: 36, w: 258, h: 180 };

/** The pick's shadow thrown on the quartz and the snow, away from the strike (soft, short); multiplied over the
 *  boulder (the still's flat layers share one canvas, so it darkens what's under it). */
function pickShadow(ctx: Ctx): void {
  ctx.save();
  ctx.globalCompositeOperation = 'multiply';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const from = HEAD_PTS.indexOf(BEND) * SPAN;
  for (const [w, a, o] of [
    [15, 0.3, 7],
    [9, 0.5, 5],
    [4, 0.7, 3],
  ] as const) {
    ctx.strokeStyle = rgba('#2a2a60', a);
    ctx.lineWidth = w;
    ctx.beginPath();
    for (let i = from; i < HEAD.length; i++) {
      const [x, y] = HEAD[i];
      if (i === from) ctx.moveTo(x + o, y + o * 0.6);
      else ctx.lineTo(x + o, y + o * 0.6);
    }
    ctx.stroke();
  }
  ctx.restore();
}

// ——— the strike: nuggets, flakes, the flash ———

/** Nuggets and flakes thrown up and out of the strike (placed once): where, how big, which (a nugget or a flake). */
const SPRAY = Array.from({ length: 30 }, (_, i) => {
  const a = -Math.PI * (0.15 + 0.85 * hash(i, 31)) - 0.1;
  const dist = 14 + 70 * hash(i, 32) ** 0.8;
  const big = i < 9;
  return {
    x: STRIKE[0] + Math.cos(a) * dist * 1.2,
    y: STRIKE[1] - 4 + Math.sin(a) * dist * 0.85 + 0.004 * dist * dist,
    r: big ? 4 + hash(i, 33) * 3 : 1 + hash(i, 34) * 1.4,
    big,
    rot: hash(i, 35) * TAU,
  };
});

/** A nugget: a lumpy gold pebble lit from the strike, a hot glint, an ink edge. `seed` keeps its shape as it flies
 *  (live); the still's are shaped by where they lie. */
function nugget(ctx: Ctx, x: number, y: number, r: number, rot: number, seed?: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.beginPath();
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * TAU;
    const rr = r * (0.8 + 0.3 * (seed === undefined ? hash(Math.floor(x * 7 + k), Math.floor(y * 3)) : hash(seed * 7 + k, seed)));
    if (k === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr * 0.8);
    else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr * 0.8);
  }
  ctx.closePath();
  ctx.fillStyle = '#e8a030';
  ctx.fill();
  ctx.strokeStyle = rgba(INK, 0.85);
  ctx.lineWidth = 0.8;
  ctx.stroke();
  ctx.restore();
  // lit on the side towards the strike
  const [ux, uy] = [STRIKE[0] - x, STRIKE[1] - y];
  const l = Math.hypot(ux, uy) || 1;
  ctx.fillStyle = rgba('#fff0b0', 0.9);
  ctx.beginPath();
  ctx.ellipse(x + (ux / l) * r * 0.35, y + (uy / l) * r * 0.35, r * 0.4, r * 0.3, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#fffdf0';
  ctx.fillRect(x + (ux / l) * r * 0.4 - 0.5, y + (uy / l) * r * 0.4 - 0.5, 1, 1);
}

/** The still's flakes (light that adds) and its nuggets over them: still-only sprites, the ambient keeps them flying. */
function flakes(ctx: Ctx): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const p of SPRAY) if (!p.big) twinkle(ctx, p.x, p.y, p.r * 4, 0.9, p.rot, '#ffe8a0');
  ctx.restore();
}
function nuggets(ctx: Ctx): void {
  for (const p of SPRAY) if (p.big) nugget(ctx, p.x, p.y, p.r, p.rot);
}
const SPRAY_BOX = { x: STRIKE[0] - 124, y: STRIKE[1] - 90, w: 234, h: 124 };

/** The strike's hot core: at the contact under the knee's left, kept small so the fold stays clear. */
const STAR: Pt = [STRIKE[0] - 9, STRIKE[1] + 1];
/** The strike's warm halo, under the pick: a soft glow left of the knee, off the fold. */
function strike(ctx: Ctx): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  glowAt(ctx, STAR[0] - 6, STAR[1] + 4, 40, '#ffa030', 0.2);
  ctx.restore();
}
/** The strike's star, over the pick: a small white core and a thin twinkle. */
function star(ctx: Ctx): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  glowAt(ctx, STAR[0], STAR[1], 7, '#fff3c8', 0.95);
  glowAt(ctx, STAR[0], STAR[1], 3, '#ffffff', 1);
  twinkle(ctx, STAR[0], STAR[1], 24, 1, 0.3, '#fff8e0');
  ctx.restore();
}
/** Where the gilding's front crosses the haft (its middle). */
const FRONT_AT: Pt = [BUTT[0] + HU[0] * HAFT_LEN * FRONT, BUTT[1] + HU[1] * HAFT_LEN * FRONT];
/** The gilding's front: a molten ring of light round the haft, sparkling as it creeps on. */
function front(ctx: Ctx): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  glowAt(ctx, FRONT_AT[0], FRONT_AT[1], 30, '#ffa030', 0.45);
  glowAt(ctx, FRONT_AT[0], FRONT_AT[1], 9, '#fff0c0', 0.7);
  for (let i = 0; i < 6; i++) {
    const w = (i - 2.5) * 3.6;
    twinkle(ctx, FRONT_AT[0] + HN[0] * w + HU[0] * 6 * (hash(i, 51) - 0.3), FRONT_AT[1] + HN[1] * w + HU[1] * 6 * (hash(i, 51) - 0.3), 6 + 6 * hash(i, 52), 0.9, hash(i, 53), '#fff4c8');
  }
  ctx.restore();
}
const STRIKE_BOX = { x: STRIKE[0] - 80, y: STRIKE[1] - 80, w: 160, h: 160 };

function world(ctx: Ctx): void {
  pixels(ctx, { x: 0, y: 0, w: W, h: H }, worldPx);
  spruces(ctx);
  L.surround(ctx, 0.6);
  // the strike's gold over the snow and the creek
  glowAt(ctx, STRIKE[0] - 10, STRIKE[1] + 20, 150, '#ffa848', 0.08, 0.6);
  L.pool(ctx, STRIKE[0] - 50, STRIKE[1] + 30, 90, 22, 0.2);
  // the boulder's seat in the snow
  L.contact(ctx, 380, 294, 90, 10, 1);
  // the haft's butt rests in the snow: its seat
  L.contact(ctx, BUTT[0] + 2, BUTT[1] + 4, 16, 4, 0.8);
}

export const GOLDFEVER_CARD: CardSceneSpec = {
  id: 'goldfever',
  frame: 'window',
  motion: 'idle',
  focus: { x: 318, y: 150, r: 108 },
  budget: RARE_BUDGET,
  layers: [
    { id: 'world', draw: (ctx) => world(ctx) },
    { id: 'rock', box: ROCK_BOX, draw: (ctx) => pixels(ctx, ROCK_BOX, rockPx, 2) },
    { id: 'crystals', box: CRYSTAL_BOX, draw: (ctx) => crystals(ctx) },
    { id: 'drift', box: DRIFT_BOX, draw: (ctx) => pixels(ctx, DRIFT_BOX, driftPx, 2) },
    { id: 'smear', box: { x: STRIKE[0] - 2, y: STRIKE[1] - 8, w: 52, h: 20 }, draw: (ctx) => smear(ctx) },
    { id: 'strike', box: STRIKE_BOX, draw: (ctx) => strike(ctx) },
    { id: 'shadow', box: { x: STRIKE[0] - 12, y: STRIKE[1] - 30, w: 100, h: 50 }, draw: (ctx) => pickShadow(ctx) },
    { id: 'haft', box: HAFT_BOX, draw: (ctx) => pixels(ctx, HAFT_BOX, haftPx, 2) },
    { id: 'near', box: NEAR_BOX, draw: (ctx) => pixels(ctx, NEAR_BOX, nearPx, 2) },
    { id: 'head', box: HEAD_BOX, draw: (ctx) => pixels(ctx, HEAD_BOX, headPx, 2) },
    { id: 'front', box: { x: FRONT_AT[0] - 36, y: FRONT_AT[1] - 36, w: 72, h: 72 }, draw: (ctx) => front(ctx) },
    // the spray in the air (still-only: live, the ambient keeps it flying)
    { id: 'flakes', motion: 'sprite', stillOnly: true, blend: 'lighter', box: SPRAY_BOX, draw: (ctx) => flakes(ctx) },
    { id: 'nuggets', motion: 'sprite', stillOnly: true, box: SPRAY_BOX, draw: (ctx) => nuggets(ctx) },
    // the strike's star over it: light that adds, a sprite that never moves (so it keeps its 'lighter' after the spray)
    { id: 'star', motion: 'sprite', blend: 'lighter', box: { x: STRIKE[0] - 50, y: STRIKE[1] - 40, w: 90, h: 86 }, draw: (ctx) => star(ctx) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.18, cool: 0.3, sat: 0.1 }),
  shade: L.shade({ w: W, h: H }, 0.68, 0.34),
};

// ——— the ambient: what keeps moving between the strikes (loops never pause) ———

/** The spray live: each nugget and flake of the still keeps flying out of the strike along its own way and falling,
 *  once a loop, passing through where the still has it about halfway; how far it goes, and when. */
const FLY = SPRAY.map((p, i) => {
  const dx = p.x - STRIKE[0];
  const dy = p.y - (STRIKE[1] - 4);
  return { ...p, dx, dy, ph: hash(i, 61), spin: (hash(i, 62) - 0.5) * 6, seed: 40 + i };
});
/** Snow blown off the near bank's crest and the drift's in the wind (left to right, skimming and settling). */
const GRAINS = Array.from({ length: 56 }, (_, i) => ({ x0: hash(i, 71) * 520 - 40, n: 1 + Math.floor(hash(i, 72) * 2), ph: hash(i, 73), run: 70 + hash(i, 74) * 90, lift: 4 + hash(i, 75) * 12, r: 0.9 + hash(i, 76) * 0.9 }));
/** The snow's crest at x: the near bank's at the left, the drift's along the boulder's foot, the snow's beyond (blended,
 *  so a grain blowing along follows the crest under it without a step). */
const crestAt = (x: number): number => {
  const nb = 1 - smooth(236, 262, x);
  const on = driftOn(x);
  return nb * nearTop(x) + (1 - nb) * (on * driftTop(x) + (1 - on) * 282);
};

/** The ambient: gold keeps spraying out of the strike, nuggets tumbling and flakes glittering as they fly and fall;
 *  sparkles creep round the gilding's front; the strike's core breathes; and spindrift blows off the crests of the
 *  near bank and the drift. The strike's flare rides on top. */
function goldfeverAmbient(k: CardLive): RareAmbient {
  const fly = k.calm ? FLY.filter((_, i) => i % 3 === 0) : FLY;
  const grains = k.calm ? GRAINS.slice(0, 18) : GRAINS;
  return {
    draw(ctx, p) {
      ctx.save();
      // the strike's core breathing
      const br = 0.5 + 0.5 * Math.sin(TAU * 3 * p);
      glowFast(ctx, STAR[0], STAR[1], 26, '#ffb040', 0.12 + 0.14 * br);
      // the gold flying: flakes glittering (light), then the nuggets over them
      for (let pass = 0; pass < 2; pass++) {
        for (const g of fly) {
          if (g.big !== (pass === 1)) continue;
          const q = (p + g.ph) % 1;
          // out from the strike, rising then falling; at q 0.5 it's where the still has it
          const t = q * 2;
          const x = STRIKE[0] + g.dx * t;
          const y = STRIKE[1] - 4 + g.dy * t + 26 * (t * t - t);
          const a = Math.min(1, q / 0.08) * (1 - Math.max(0, (q - 0.8) / 0.2));
          if (a <= 0.01) continue;
          if (pass === 0) {
            twinkle(ctx, x, y, g.r * 4 * (0.7 + 0.5 * Math.abs(Math.sin(TAU * 2 * q + g.rot))), 0.9 * a, g.rot + g.spin * q, '#ffe8a0');
          } else {
            ctx.globalAlpha = a;
            nugget(ctx, x, y, g.r, g.rot + g.spin * q, g.seed);
            ctx.globalAlpha = 1;
          }
        }
      }
      // sparkles creeping round the gilding's front
      for (let i = 0; i < 5; i++) {
        const q = (((3 * p + i / 5) % 1) + 1) % 1;
        const w = (q - 0.5) * 22;
        const sx = FRONT_AT[0] + HN[0] * w + HU[0] * 4 * Math.sin(TAU * (q + i * 0.3));
        const sy = FRONT_AT[1] + HN[1] * w + HU[1] * 4 * Math.sin(TAU * (q + i * 0.3));
        twinkle(ctx, sx, sy, 7, Math.sin(Math.PI * q) * 0.9, q * 2, '#fff4c8');
      }
      // spindrift off the crests
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      for (const g of grains) {
        const q = (((g.n * p + g.ph) % 1) + 1) % 1;
        const x = g.x0 + q * g.run;
        if (x < 0 || x > W) continue;
        const y = crestAt(x) - 1 - g.lift * Math.sin(Math.PI * q) + q * 3;
        const a = 0.95 * Math.sin(Math.PI * q);
        const col = strikeAt(x, y, 90) > 0.35 ? '#ffe4c0' : '#e4ecff';
        // a grain and its streak of finer snow trailing back along the wind, fading
        const len = 5 + g.r * 5;
        const tg = ctx.createLinearGradient(x - len, 0, x, 0);
        tg.addColorStop(0, rgba(col, 0));
        tg.addColorStop(1, rgba(col, 0.65 * a));
        ctx.strokeStyle = tg;
        ctx.lineWidth = g.r * 0.9;
        ctx.beginPath();
        ctx.moveTo(x - len, y + 1.2);
        ctx.quadraticCurveTo(x - len * 0.4, y + 0.6, x, y);
        ctx.stroke();
        ctx.fillStyle = rgba(col, a);
        ctx.beginPath();
        ctx.arc(x, y, g.r * 0.6, 0, TAU);
        ctx.fill();
        // a gust's veil of finer snow round the bigger grains
        if (g.r > 1.4) glowFast(ctx, x - len * 0.5, y + 0.5, 8, '#c8d4ff', 0.2 * a);
      }
      ctx.restore();
    },
  };
}

// ——— the beat ———

/** The beat's length (s). */
const DUR = 2.4;
/** Fresh flakes leaping off the bend: their heading and speed. */
const FRESH = Array.from({ length: 9 }, (_, i) => ({ a: -Math.PI * (0.2 + 0.7 * hash(i, 41)), v: 40 + 50 * hash(i, 42), r: 1 + hash(i, 43) * 1.4 }));
/** Where the bead swells: under the folded point's mushroomed end. */
const DRIP_FROM: Pt = [HEAD_PTS[HEAD_PTS.length - 1][0] - 4, HEAD_PTS[HEAD_PTS.length - 1][1] + 5];
const DRIP_INK = rgba(INK, 0.7);

/** A point on the haft from the eye down to the gilding's front (q 0 at the eye … 1 at the front), x and y apart
 *  (nothing allocated a frame). */
const hx = (q: number): number => BUTT[0] + HU[0] * HAFT_LEN * (1 - (1 - FRONT) * q);
const hy = (q: number): number => BUTT[1] + HU[1] * HAFT_LEN * (1 - (1 - FRONT) * q);

registerCardScene(
  GOLDFEVER_CARD,
  rareLive({
    loop: 5,
    at: 1.2,
    dur: DUR,
    ambient: goldfeverAmbient,
    setup() {
      return {
        beat() {},
        draw(ctx, u) {
          // the strike flares again (ramping in over 0.1 s)
          const f = flash(u, 0.3, 0.1 / DUR);
          if (f > 0) {
            glowFast(ctx, STAR[0], STAR[1], 70, '#ffb040', 0.3 * f);
            glowFast(ctx, STAR[0], STAR[1], 14, '#fffbe6', 0.7 * f);
          }
          // a sparkle runs down the gilded haft from the eye to the front, which flares
          const run = (u - 0.12) / 0.45;
          if (run > 0 && run < 1) {
            const sx = hx(run);
            const sy = hy(run);
            const a = rise(run, 0.15) * (1 - smooth(0.85, 1, run));
            glowFast(ctx, sx, sy, 16, '#ffd060', 0.7 * a);
            twinkle(ctx, sx, sy, 14, a, run * 3, '#fffbe6');
          }
          const fr = bump((u - 0.5) / 0.4, 0.3);
          if (fr > 0) {
            const [fx, fy] = FRONT_AT;
            glowFast(ctx, fx, fy, 26, '#ffa030', 0.6 * fr);
            twinkle(ctx, fx + HN[0] * 3, fy + HN[1] * 3, 12, fr, 0.6, '#fff4d0');
          }
          // fresh flakes leap off the bend and fall
          const q = u / 0.6;
          if (q > 0 && q < 1) {
            ctx.save();
            ctx.globalAlpha = rise(q, 0.1) * (1 - smooth(0.6, 1, q));
            for (let i = 0; i < FRESH.length; i++) {
              const p = FRESH[i];
              const x = STRIKE[0] + Math.cos(p.a) * p.v * q;
              const y = STRIKE[1] - 4 + Math.sin(p.a) * p.v * q + 70 * q * q;
              twinkle(ctx, x, y, p.r * 5, 1, q * 4 + i, '#ffe8a0');
            }
            ctx.restore();
          }
          // a bead of molten gold swells at the bent point and drips onto the quartz
          const dq = (u - 0.35) / 0.6;
          if (dq > 0 && dq < 1) {
            const sw = Math.min(1, dq / 0.5);
            const fall = Math.max(0, (dq - 0.5) / 0.5);
            const x = DRIP_FROM[0];
            const y = DRIP_FROM[1] + 30 * fall * fall;
            ctx.save();
            ctx.globalAlpha = rise(dq, 0.15) * (1 - smooth(0.85, 1, dq));
            ctx.fillStyle = '#ffb83a';
            ctx.strokeStyle = DRIP_INK;
            ctx.lineWidth = 0.7;
            ctx.beginPath();
            ctx.ellipse(x, y, 1.2 + 1.2 * sw, 1.4 + 1.8 * sw, 0, 0, TAU);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = '#fffbe6';
            ctx.fillRect(x - 0.8, y - 1.4, 1, 1.2);
            ctx.restore();
          }
        },
      };
    },
  }),
);
