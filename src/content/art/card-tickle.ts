// Tickle Feather's card (Rare: a still and one idle beat; the re-pitch gate's TF4, the stocks, Rare re-pitch run 2,
// 2026-12-22). The card gives smacks a chance to stun, so: a foot that can't get away. On a village green at late
// afternoon Barefoot Bob's foot is locked in the old oak stocks, sole to us and toes up; a big white goose feather
// sweeps across the arch of his sole, his toes are curled hard, and three stun stars circle over them. The stocks'
// second hole is empty. The one foot of the re-pitch's ten.
//
// Lit by one key: the low sun from the left, a little in front. Bob's sole takes it on its left, with a crisp
// terminator down the hollow of his arch and a cool rim from the sky on his far edge; the stocks' faces and the
// feather take it from the left, and the foot and the feather throw their shadows right across the board. The green
// behind is soft and out of focus, darker than the foot.
//
// Bob's sole is painted the way Siesta's was: one height field (the heel's and the ball's pads, the arch hollowed, five
// toe pads with the big toe the biggest on the inside), the toes curled over so the tips of their tops show.
//
// Far to near: the green, the trees and a cottage (soft, per pixel); the stocks (per pixel: oak planks, the holes, the
// posts, the iron hasp and padlock; the foot's and the feather's shadows on them); Bob's sole (a sprite, and a
// tighter-curled one live only); the feather (a sprite); the stars (a sprite). The beat: the feather strokes along
// the arch, the toes curl tighter with a shiver, the stars spin up round them and settle.

import { type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { glowFast } from '../../art/scene/kit';
import { type Pt, type RGB, catmull, fbm, hash, hex, lengths, lerp3, nearest, pixels, put, sat, smooth, vnoise } from '../../art/scene/pixels';
import { RARE_BUDGET, bump, rareLive } from '../../art/scene/rare';
import { type Ctx, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
const TAU = Math.PI * 2;
const INK = '#1a1010';
const HEX: Record<string, RGB> = {};
const hx = (h: string): RGB => (HEX[h] ??= hex(h));
type V3 = [number, number, number];
const norm3 = (v: V3): V3 => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
const mul = (c: RGB, k: number): RGB => [c[0] * k, c[1] * k, c[2] * k];

/** The sun: from the left, low, a little in front (towards it). */
const SUN: V3 = norm3([-0.9, -0.28, 0.32]);
/** Its shadows fall this way on the board (card units across, down). */
const FALL: [number, number] = [24, 5];

// ——— the stocks ———

/** The board: its two planks meet at SEAM; the holes are cut half in each. */
const BOARD = { x0: 72, x1: 490, y0: 170, y1: 256 };
const SEAM = 213;
const HOLE_R = 31;
/** The two holes: Bob's (left) and the empty one. */
const HOLE_BOB: Pt = [246, SEAM];
const HOLE_EMPTY: Pt = [404, SEAM];
/** The posts: their x span, their tops. */
const POSTS: [number, number][] = [
  [50, 76],
  [486, 512],
];
const POST_TOP = 146;
/** The grass's line behind the stocks (the far edge of the lawn under the trees) and the near lawn under the board. */
const LAWN = 160;

// ——— Bob's sole (Siesta's method) ———

/** His outline in his own frame (u from the heel's back along the sole to the ball, v across it, + towards his big
 *  toe), the toes left off (they're their own forms). */
const SOLE_OUT: Pt[] = (() => {
  const k: Pt[] = [
    [0, 0], [3, -14], [14, -21], [32, -22], [54, -22], [74, -26], [90, -29], [100, -26], [105, -13], [107, 2],
    [106, 15], [102, 26], [94, 32], [82, 32], [68, 23], [52, 16], [36, 16], [20, 18], [7, 14],
  ];
  return catmull([...k, k[0]], 6);
})();

/** His toes (u, v, half-length, half-width) at a curl c (0 flat … 1 curled hard): big toe first. Curling pulls them
 *  down onto the ball and shortens them (we see more of their tips' tops). */
function toes(c: number): [number, number, number, number][] {
  const base: [number, number, number, number][] = [
    [117, 20, 16.5, 13.2],
    [117.5, 2.5, 11.5, 7.6],
    [113.5, -10.5, 10.2, 6.8],
    [107.5, -21.5, 9, 6.1],
    [99.5, -30.5, 7.8, 5.4],
  ];
  return base.map(([u, v, ru, rv]) => [u - 11 * c - (u - 100) * 0.15 * c, v * (1 - 0.08 * c), ru * (1 - 0.38 * c), rv * (1 + 0.05 * c)]);
}

/** His place: the heel's back (just above the hole's middle, the ankle going into it behind), the way along his sole
 *  (heel to toes: up, leaning a touch right), his size (card units a foot unit). */
const HEEL: Pt = [244, 226];
const AXIS: Pt = (() => {
  const a: Pt = [0.05, -1];
  const l = Math.hypot(a[0], a[1]);
  return [a[0] / l, a[1] / l];
})();
const ACROSS: Pt = [-AXIS[1], AXIS[0]];
const FS = 1.24;
/** (wider across than Siesta's: a man's broad foot) */
const WIDE = 1.14;
const toFoot = (x: number, y: number): Pt => {
  const dx = (x - HEEL[0]) / FS;
  const dy = (y - HEEL[1]) / FS;
  return [dx * AXIS[0] + dy * AXIS[1], (dx * ACROSS[0] + dy * ACROSS[1]) / WIDE];
};

/** A polygon's signed distance (negative inside). */
function polyD(pts: Pt[], x: number, y: number): number {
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

/** His form's height at (u, v) and which part is there (0 none, 1 the sole, 2.. a toe): the sole a soft pillow from
 *  its outline with the heel's and the ball's pads swelling and the arch hollowed; each toe its own rounded pad. */
function soleH(u: number, v: number, T: [number, number, number, number][]): [number, number] {
  let best = 0;
  let part = 0;
  if (u > -4 && u < 112 && v > -34 && v < 36) {
    const d = -polyD(SOLE_OUT, u, v);
    if (d > 0) {
      const g = (cu: number, cv: number, r: number, a: number): number => a * Math.exp(-((u - cu) ** 2 + (v - cv) ** 2) / (r * r));
      best = 15 * (1 - (1 - sat(d / 22)) ** 2) + g(17, -1, 15, 6) + g(88, 4, 20, 7) + g(74, -20, 12, 2.6) - g(52, 17, 16, 11);
      part = 1;
    }
  }
  for (let i = 0; i < T.length; i++) {
    const [cu, cv, ru, rv] = T[i];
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

/** Bob's skin: his plain light skin, the pink of his pads, the paler arch; the cool shade. */
const SKIN = hx('#efc0a0');
const PAD = hx('#ec9a88');
const ARCH = hx('#f6d2b6');
const SHADE = hx('#6e5884');
const NAILC = hx('#fadcd0');

/** Bob's sole pixel by pixel at curl c: one form, lit from the low sun on the left with a crisp terminator, pink pads,
 *  creases across the arch and under the toes, his nails peeping over the tips of his curled toes, a warm rim on his
 *  sunward edge and a cool one on his far edge, an ink line round him and round each toe. */
function solePx(c: number): (x: number, y: number, o: Float32Array) => void {
  const T = toes(c);
  const H0 = (x: number, y: number): number => soleH(...toFoot(x, y), T)[0];
  return (x, y, o) => {
    const [u, v] = toFoot(x, y);
    const [h, part] = soleH(u, v, T);
    if (!part) return;
    const e = 0.5;
    const gx = (H0(x + e, y) - H0(x - e, y)) / (2 * e);
    const gy = (H0(x, y + e) - H0(x, y - e)) / (2 * e);
    const n = norm3([-gx * 1.5, -gy * 1.5, 1]);
    let base: RGB;
    let nail = 0;
    if (part >= 2) {
      const [cu, cv, ru, rv] = T[part - 2];
      const q = Math.hypot((u - cu) / ru, (v - cv) / rv);
      base = lerp3(SKIN, PAD, (1 - q) * 0.75);
      // the nail over its tip (curled over towards us), and the toe's knuckle crease
      const z = (u - cu) / ru;
      const zn = 0.58 - 0.1 * c;
      nail = smooth(zn, zn + 0.08, z) * smooth(0.7, 0.5, Math.abs(v - cv) / rv);
      base = lerp3(base, lerp3(NAILC, hx('#f0a898'), smooth(zn + 0.3, zn + 0.05, z) * 0.55), nail);
      // the nail's free edge: a fine dark line where it rises over the pad
      base = lerp3(base, hx('#7a4040'), smooth(0.05, 0.0, Math.abs(z - zn)) * smooth(0.85, 0.6, Math.abs(v - cv) / rv) * 0.8);
      base = lerp3(base, hx('#9a5a5a'), smooth(0.05, 0.0, Math.abs((u - cu) / ru + 0.25)) * smooth(0.9, 0.5, Math.abs(v - cv) / rv) * 0.35);
      base = lerp3(base, hx('#8a4a50'), smooth(0.8, 1, q) * smooth(cu - ru * 0.3, cu - ru, u) * 0.6);
    } else {
      const pad = Math.exp(-((u - 17) ** 2 + (v + 1) ** 2) / 220) + Math.exp(-((u - 88) ** 2 + (v - 2) ** 2) / 330);
      base = lerp3(SKIN, ARCH, Math.exp(-((u - 52) ** 2 + (v - 12) ** 2) / 260));
      base = lerp3(base, PAD, pad * 0.7);
      // skin texture: fine lines along the sole, creases across the arch and the ball
      const wr = smooth(0.86, 0.97, Math.abs(Math.sin(u * 0.42 + v * 0.08 + 3.5 * vnoise(u * 0.05, v * 0.12)))) * smooth(25, 40, u) * smooth(95, 80, u) * smooth(0.3, 0.6, vnoise(v * 0.15, u * 0.05));
      base = lerp3(base, hx('#b87a70'), wr * 0.1);
      base = lerp3(base, hx('#c08a78'), 0.1 * smooth(0.55, 0.8, vnoise(u * 0.9, v * 0.25)));
      // the deep crease under the toes, deeper as they curl
      let toeShade = 0;
      for (const [cu, cv, ru, rv] of T) toeShade = Math.max(toeShade, smooth(1.5, 1, Math.hypot((u - cu) / ru, (v - cv) / rv)));
      base = lerp3(base, hx('#7a3e44'), toeShade * (0.45 + 0.25 * c));
      // the heel's pad a little drier and paler at its back
      base = lerp3(base, hx('#f2d0b8'), smooth(10, 0, u) * 0.4);
    }
    const ndl = n[0] * SUN[0] + n[1] * SUN[1] + n[2] * SUN[2];
    // the hard terminator: lit or not, with a narrow soft edge; the feather's shadow on him
    const fsh = onFeather(x - 7, y - 2) ? 0.75 : 0;
    const key = smooth(0.13, 0.21, ndl) * (0.62 + 0.4 * ndl) * (1 - fsh);
    let col = lerp3(mul(lerp3(base, SHADE, 0.38), 0.66), mul(base, 1.0), key);
    // the green's bounce on his lower faces, the sky's cool on his far (right) side
    col = lerp3(col, hx('#8aa070'), Math.max(0, n[1]) * 0.2 * (1 - key));
    col = lerp3(col, hx('#7a90c0'), Math.max(0, n[0]) * 0.25 * (1 - key));
    // the sheen of skin, the nails' gloss
    const hv = norm3([SUN[0], SUN[1], SUN[2] + 1]);
    const sp = Math.max(0, n[0] * hv[0] + n[1] * hv[1] + n[2] * hv[2]);
    const gl = sp ** 16 * 0.12 + sp ** 50 * nail * 0.9;
    col = [col[0] + 255 * gl, col[1] + 255 * gl, col[2] + 255 * gl];
    // rims: warm on the sunward (left) edges, cool on the far edges
    const ed = smooth(3.6, 1, h);
    const rimW = ed * smooth(0.2, 0.7, -n[0]) * 1.1;
    const rimC = ed * smooth(0.3, 0.8, n[0]) * 0.9;
    col = lerp3(col, hx('#ffe2b0'), sat(rimW));
    col = lerp3(col, hx('#a8c4f4'), sat(rimC));
    // the ink line round him and round each toe
    const ink = smooth(1.7, 0.4, h) * (1 - sat(rimW) * 0.6);
    col = lerp3(col, hx(INK), ink * 0.92);
    put(o, col, smooth(0, 0.6, h));
  };
}

/** Is (x, y) on Bob's sole (at rest)? For his shadow on the board. */
const T0 = toes(0.3);
const onSole = (x: number, y: number): boolean => soleH(...toFoot(x, y), T0)[1] > 0;

// ——— the feather ———

/** Its shaft: from the quill's end (up on the right, against the trees) sweeping down and left to its tip on the arch. */
const SPINE: Pt[] = catmull(
  [
    [482, 112],
    [440, 120],
    [388, 136],
    [338, 154],
    [300, 166],
    [278, 172],
    [262, 180],
    [254, 192],
  ],
  10,
);
const SPINE_S = lengths(SPINE);
const SPINE_L = SPINE_S[SPINE_S.length - 1];

/** The feather's vanes' half widths at t (0 the quill end … 1 the tip): the wide trailing vane (below the shaft, + d)
 *  and the narrow leading one; the bare quill first; a rounded, fluffed tip. */
function vaneW(t: number, wide: boolean): number {
  if (t < 0.14) return 0;
  const k = sat((t - 0.14) / 0.12);
  const body = Math.sqrt(Math.max(0, 1 - ((t - 0.58) / 0.44) ** 2));
  return (wide ? 23 : 12) * Math.min(k ** 0.6, 1) * Math.max(body, 0) * (t > 0.9 ? 1 + 0.4 * (t - 0.9) / 0.1 : 1);
}

/** The feather pixel by pixel: soft white vanes with fine barbs angled to the tip, a few splits where the barbs have
 *  parted, a downy tuft at the vane's foot, the shaft an ivory line lit on its upper side; cupped a little, lit from
 *  the left, cool in its shade; inked round. */
/** The nearest point on the shaft, with the true distance past either end (nearest() gives only the part across). */
function onSpine(x: number, y: number): [number, number, number, number] {
  const r = nearest(SPINE, SPINE_S, x, y);
  if (r[0] >= SPINE_L - 0.01 || r[0] <= 0.01) {
    const e = r[0] <= 0.01 ? SPINE[0] : SPINE[SPINE.length - 1];
    r[1] = Math.sign(r[1] || 1) * Math.hypot(x - e[0], y - e[1]);
  }
  return r;
}

function featherPx(x: number, y: number, o: Float32Array): void {
  const [s, d, tx, ty] = onSpine(x, y);
  const t = s / SPINE_L;
  const wide = d > 0;
  const ad = Math.abs(d);
  // the shaft (rachis) and the bare quill
  const shaftW = 2.4 * (1 - t * 0.65) + (t < 0.14 ? 0.6 : 0);
  // the vanes, their edge frayed a little and split in places
  let w = vaneW(t, wide);
  // past the tip: the rounded end (nearest clamps to the last point)
  if (s >= SPINE_L - 0.01) w = 13;
  const barbPh = s * 0.95 - ad * 0.75;
  const fray = 1.6 * (vnoise(barbPh * 0.25, wide ? 3 : 9) - 0.5) + 0.8 * Math.sin(barbPh * 0.5);
  const edge = w + fray;
  // the down at the vane's foot: soft wisps both sides
  const downT = smooth(0.12, 0.16, t) * smooth(0.27, 0.19, t);
  const downW = downT * (13 + 7 * vnoise(s * 0.3, d * 0.2) + 5 * Math.sin(s * 0.6 + d * 0.4));
  const split = (wide ? smooth(0.86, 0.92, vnoise(barbPh * 0.09 + 7, 1)) : smooth(0.9, 0.95, vnoise(barbPh * 0.09 + 2, 4))) * smooth(0.35, 0.7, ad / Math.max(1, w));
  const inVane = ad < edge && split < 0.5;
  const inDown = ad < downW;
  const inShaft = ad < shaftW && t > -0.01 && s < SPINE_L - 2;
  if (!inVane && !inDown && !inShaft) {
    // ink just outside the vane's edge
    const out = Math.min(ad - edge, inDown ? 99 : ad - downW);
    if (out < 1.3 && (w > 0 || downW > 0) && split < 0.5) put(o, hx(INK), 0.85 * smooth(1.3, 0.4, out));
    return;
  }
  let col: RGB;
  if (inShaft) {
    // the shaft: ivory, lit on its upper side, darker on its lower
    const side = d / shaftW;
    col = lerp3(hx('#fffaf0'), hx('#b8ae9c'), smooth(-0.6, 0.8, side));
    if (t < 0.14) col = lerp3(col, hx('#e8dcc0'), 0.5);
    col = lerp3(col, hx(INK), smooth(0.75, 1, Math.abs(side)) * 0.7);
    put(o, col);
    return;
  }
  // the vane: cupped (its normal tilts across), barbs as fine ridges
  const across = wide ? 1 : -1;
  const f = ad / Math.max(1, edge);
  const nx = -ty * across * (f - 0.3) * 0.7;
  const ny = tx * across * (f - 0.3) * 0.7;
  const barb = Math.sin(barbPh * 1.7 + 0.6 * vnoise(s * 0.2, ad * 0.3));
  const n = norm3([nx + 0.12 * barb * -ty, ny + 0.12 * barb * tx, 1]);
  const ndl = n[0] * SUN[0] + n[1] * SUN[1] + n[2] * SUN[2];
  const key = smooth(0.1, 0.35, ndl);
  col = lerp3(hx('#c2cae6'), hx('#ffffff'), 0.4 + 0.6 * key);
  // the barbs: fine grooves between them, softer towards the edge
  col = mul(col, 0.95 + 0.05 * barb * (1 - f * 0.5));
  if (inDown && !inVane) {
    // down: fluffier, a touch greyer and warmer, soft
    col = lerp3(col, hx('#e8e0d4'), 0.4);
    col = mul(col, 0.9 + 0.1 * vnoise(x * 0.8, y * 0.8));
  }
  // a faint warm sheen near the shaft, the sun's glow on the lit vane
  col = lerp3(col, hx('#fff0d8'), smooth(5, 0, ad) * 0.4 * key);
  // ink round the vane's edge (just inside), and the sun's warm rim along its upper edge
  const inEdge = edge - ad;
  if (!wide) col = lerp3(col, hx('#ffe2b0'), smooth(4, 1.2, inEdge) * 0.7);
  col = lerp3(col, hx(INK), smooth(1.2, 0.2, inEdge) * 0.7 * (inDown && !inVane ? 0.3 : 1));
  put(o, col, smooth(0, 0.7, inEdge) * (inDown && !inVane ? 0.95 : 1) + (inDown ? 0.4 : 0));
}

/** Is (x, y) on the feather? For its shadow on the board. */
function onFeather(x: number, y: number): boolean {
  const [s, d] = onSpine(x, y);
  const t = s / SPINE_L;
  return Math.abs(d) < (s >= SPINE_L - 0.01 ? 13 : Math.max(vaneW(t, d > 0), 1.5));
}

// ——— the green behind: soft, out of focus ———

function greenPx(x: number, y: number, o: Float32Array): void {
  // the sky: warm gold low on the left where the sun is, cooler blue up and right
  const sunD = Math.hypot((x + 40) / 300, (y - 70) / 160);
  let c: RGB = lerp3(hx('#fff0c8'), hx('#a8c0d8'), sat(sunD * 0.9));
  // the tree line: big soft oak canopies (lobed crowns, not a hill's line), dark in their shade, gold on their sunward
  // (left) sides, their trunks dark under them
  const lobes = 18 * Math.abs(Math.sin(x * 0.045 + 1.3 * fbm(x * 0.01, 2, 2))) + 10 * Math.abs(Math.sin(x * 0.11 + 2));
  const tl = 44 + 24 * fbm(x * 0.006 + 3, 1, 2) - lobes;
  const can = fbm(x * 0.03, y * 0.03, 4);
  const inTree = smooth(tl, tl + 6, y + 10 * (can - 0.5));
  if (inTree > 0) {
    const lit = smooth(0.42, 0.62, fbm(x * 0.035 + 5, y * 0.035, 3) + (0.45 - x / W) * 0.4);
    let tc = lerp3(hx('#1c3424'), hx('#4e6e34'), lit);
    tc = lerp3(tc, hx('#b8a850'), lit * smooth(0.55, 0.75, can) * 0.4 * sat(1.2 - x / W));
    // trunks: dark verticals under the crowns
    const tr = Math.abs(((x + 40) % 150) - 75);
    if (y > 118 && tr < 5 + (y - 118) * 0.04) tc = lerp3(hx('#2a2420'), hx('#4a3e30'), smooth(5, 0, tr) * 0.4);
    // depth: hazed by the warm air on the left
    tc = lerp3(tc, hx('#e8d8a8'), 0.2 * sat(1 - x / 280));
    c = lerp3(c, tc, inTree);
  }
  // a row of cottages far off on the left, in the trees' shade: whitewash and thatch, soft
  if (x > 24 && x < 186 && y > 92) {
    const k = Math.floor((x - 24) / 54);
    const cx0 = 24 + k * 54;
    const rx = x - cx0;
    const ridge = 100 + 4 * k - Math.min(rx, 54 - rx) * 0.45;
    const eave = 122 + 2 * k;
    let hc: RGB | null = null;
    if (y > ridge && y < eave) hc = lerp3(hx('#6a5a38'), hx('#9a8450'), 0.5 * fbm(x * 0.08, y * 0.2, 2));
    else if (y >= eave && y < LAWN) {
      hc = lerp3(hx('#a8a498'), hx('#c8c0ac'), 0.4 + 0.2 * fbm(x * 0.05, y * 0.05, 2));
      if ((rx > 10 && rx < 20 && y > 130 && y < 142) || (rx > 32 && rx < 40 && y > 134)) hc = hx('#3a3a40');
    }
    if (hc) c = lerp3(c, lerp3(hc, hx('#e8d8a8'), 0.18), 0.85);
  }
  // the lawn: sunlit far grass, gold-green, darker under the trees
  if (y > LAWN) {
    const g = fbm(x * 0.05, y * 0.2, 3);
    c = lerp3(hx('#6a8a38'), hx('#b8c058'), 0.4 + 0.4 * g);
    c = lerp3(c, hx('#3a5a2a'), 0.35 * smooth(0.5, 0.7, fbm(x * 0.01 + 9, y * 0.05, 2)));
  }
  put(o, c);
}

/** The near lawn under the stocks: grass lit from the left, the stocks' shadow thrown right across it. */
function lawnPx(x: number, y: number, o: Float32Array): void {
  const g = fbm(x * 0.06, y * 0.12, 3);
  let c: RGB = lerp3(hx('#3a5620'), hx('#7a9038'), 0.35 + 0.45 * g);
  // blades: short strokes leaning right
  const blade = Math.sin((x + y * 0.35) * 0.9 + 4 * vnoise(x * 0.1, y * 0.3));
  c = mul(c, 0.86 + 0.18 * smooth(0.4, 1, blade));
  if (hash(Math.floor(x * 0.7), Math.floor(y * 0.5)) > 0.97) c = lerp3(c, hx('#e8e0a0'), 0.5);
  // the board's shadow on it, thrown right and a little down: under and right of the board
  const sx = x - FALL[0] * 0.6;
  const shadow = sx > BOARD.x0 && sx < BOARD.x1 + 10 ? smooth(BOARD.y1 + 22, BOARD.y1 + 10, y) : 0;
  let post = 0;
  for (const [a, b] of POSTS) if (sx > a && sx < b + 6) post = 1;
  c = lerp3(c, mul(lerp3(c, hx('#2a3a50'), 0.5), 0.6), Math.max(shadow, post) * 0.8);
  put(o, c);
}

// ——— the stocks, per pixel ———

/** Oak: weathered and silvered, warm in the sun; grain along the plank, checks, a knot or two. */
function oak(x: number, y: number, seed: number): RGB {
  const g = fbm(x * 0.012 + seed, y * 0.22, 4);
  let c: RGB = lerp3(hx('#6a5038'), hx('#a8885e'), 0.3 + 0.6 * g);
  // grain lines
  const gl = Math.abs(Math.sin(y * 0.85 + 5 * fbm(x * 0.01 + seed, y * 0.06, 3)));
  c = mul(c, 0.84 + 0.18 * smooth(0.05, 0.35, gl));
  // silvered weathering
  c = lerp3(c, hx('#a8a092'), 0.3 * smooth(0.5, 0.7, fbm(x * 0.02 + 9, y * 0.05 + seed, 3)));
  // checks: thin dark splits along it
  const ck = Math.abs(y - (seed * 7 + 12 * Math.sin(x * 0.01 + seed)) % 37 - 18);
  if (ck < 0.6 && vnoise(x * 0.03, seed) > 0.55) c = mul(c, 0.55);
  return c;
}

/** Shade a stocks face: its oak colour, its normal facing; lit from the left with a crisp edge. */
function lightWood(c: RGB, n: V3, k = 1): RGB {
  const ndl = n[0] * SUN[0] + n[1] * SUN[1] + n[2] * SUN[2];
  const key = smooth(0.0, 0.12, ndl) * (0.55 + 0.6 * ndl) * k;
  const lit = mul([c[0] * 1.12, c[1] * 1.02, c[2] * 0.86], 0.35 + 0.95 * key);
  // the shade's cool fill
  return lerp3(lit, [lit[0] * 0.8, lit[1] * 0.88, lit[2] * 1.2], 1 - key);
}

/** The stocks: the posts, the two planks with their holes, the iron hasp and padlock, the shadows on the board. */
function stocksPx(x: number, y: number, o: Float32Array): void {
  // the posts (behind the board's ends): square oak, lit on their left faces, capped
  for (let i = 0; i < POSTS.length; i++) {
    const [a, b] = POSTS[i];
    if (x >= a && x <= b && y >= POST_TOP) {
      const cap = y < POST_TOP + 8;
      let n: V3 = [0, 0, 1];
      if (x < a + 4) n = norm3([-1, -0.1, 0.4]);
      else if (x > b - 4) n = norm3([1, 0, 0.6]);
      if (cap) n = norm3([n[0] * 0.5, -1, 0.7]);
      let c = lightWood(oak(y * 0.6, x * 3, 30 + i * 5), n);
      // the ground's damp darkening at its foot, a contact shadow
      c = mul(c, 1 - 0.35 * smooth(270, 300, y));
      if (Math.abs(x - a) < 0.8 || Math.abs(x - b) < 0.8 || Math.abs(y - POST_TOP) < 0.8) c = hx(INK);
      put(o, c);
    }
  }
  const { x0, x1, y0, y1 } = BOARD;
  if (x < x0 || x > x1 || y < y0 || y > y1) return;
  // the holes: Bob's ankle in one (deep shade), the green seen through the other
  for (const [hx0, hy0] of [HOLE_BOB, HOLE_EMPTY]) {
    const d = Math.hypot(x - hx0, y - hy0);
    if (d < HOLE_R) {
      const bob = hx0 === HOLE_BOB[0];
      let c: RGB;
      // the inner wall: end grain, seen on the lower side (lit from above-left), its top side lost in shade
      const wall = y > hy0 && d > HOLE_R - 6 - 4 * sat((y - hy0) / HOLE_R);
      if (wall) c = lightWood(lerp3(hx('#8a6a48'), hx('#5a4030'), sat((d - HOLE_R + 8) / 8)), norm3([-(x - hx0) / d, -1, 0.3]), 0.9);
      else if (bob) {
        // his leg going in behind his heel: his jeans (Bob's), rolled to the calf, the cuff's fold catching the sun on
        // its left, the leg in the hole's shade
        const lx = (x - hx0) / 26;
        const cuff = y > hy0 + 6 && y < hy0 + 16;
        c = lerp3(hx('#4a6a9c'), hx('#16203a'), sat(0.3 + 0.55 * smooth(-0.6, 0.9, lx) + 0.3 * smooth(hy0 + 10, hy0 + 30, y)));
        if (cuff) c = lerp3(c, hx('#7a96c4'), 0.45 * smooth(0.5, -0.6, lx));
        // denim twill
        c = lerp3(c, hx('#6a88b8'), 0.18 * smooth(0.6, 0.9, Math.abs(Math.sin((x + y) * 1.1))));
        if (Math.abs(y - hy0 - 6) < 0.8 || Math.abs(y - hy0 - 16) < 0.8) c = lerp3(c, hx(INK), 0.7);
        // the leg's outline either side, and the hole's dark round it
        const leg = Math.abs(x - hx0) < 26 - 2 * smooth(hy0, hy0 + 30, y);
        if (!leg) c = hx('#120c10');
      } else {
        // the green behind, out of focus and darker for the hole's shade
        c = lerp3(hx('#3a5030'), hx('#6a8040'), fbm(x * 0.05, y * 0.05, 2) * 0.8);
        c = mul(c, 0.75);
      }
      if (Math.abs(d - HOLE_R) < 0.9) c = hx(INK);
      put(o, c);
      return;
    }
  }
  // the planks: the upper and the lower meeting at the seam; their top edges catch the sun, their faces take it from
  // the left; bevels round each plank
  const upper = y < SEAM;
  const top = upper ? y0 : SEAM + 1;
  const bot = upper ? SEAM - 1 : y1;
  let n: V3 = [0, 0, 1];
  if (y < top + 4) n = norm3([0, -1, 0.5]);
  else if (y > bot - 3) n = norm3([0, 1, 0.6]);
  if (x < x0 + 4) n = norm3([-1, 0, 0.7]);
  else if (x > x1 - 4) n = norm3([1, 0, 0.7]);
  let c = lightWood(oak(x, y, upper ? 1 : 4), n);
  if (x < x0 + 4) c = lerp3(c, hx('#ffd890'), 0.35);
  // the board's own top face: a lit strip along its top
  if (y < y0 + 3) c = lerp3(c, hx('#f0d8a8'), 0.55);
  // ambient occlusion along the seam and the ends, rounded off at the holes' lips
  c = mul(c, 1 - 0.25 * smooth(4, 0, Math.abs(y - SEAM)));
  // bolts: iron heads in a row near each end
  for (const bx of [x0 + 16, x1 - 52]) for (const by of [y0 + 14, y1 - 14]) {
    const d = Math.hypot(x - bx, y - by);
    if (d < 4) {
      c = lerp3(hx('#2a2a30'), hx('#8a8a94'), sat(-(x - bx + (y - by)) / 6 + 0.4));
      if (d > 3.2) c = hx(INK);
    }
  }
  // the iron hinge strap across the seam at the left end
  if (x > x0 + 26 && x < x0 + 70 && Math.abs(y - SEAM) < 8) {
    c = lerp3(hx('#3a3a42'), hx('#6a6670'), 0.4 + 0.3 * fbm(x * 0.2, y * 0.2, 2));
    c = lerp3(c, hx('#8a5a3a'), 0.3 * smooth(0.55, 0.75, fbm(x * 0.3, y * 0.3, 2)));
    if (y < SEAM - 6) c = lerp3(c, hx('#d8d4dc'), 0.5);
    if (Math.abs(Math.abs(y - SEAM) - 8) < 0.9 || Math.abs(x - x0 - 26) < 0.9 || Math.abs(x - x0 - 70) < 0.9) c = hx(INK);
  }
  // the hasp at the right end: an iron strap down over the seam to a staple
  if (x > x1 - 34 && x < x1 - 16 && y > SEAM - 22 && y < SEAM + 10) {
    c = lerp3(hx('#34343c'), hx('#6a6672'), 0.4 + 0.3 * fbm(x * 0.2, y * 0.2, 2));
    if (x < x1 - 31) c = lerp3(c, hx('#e0dce4'), 0.45);
    if (Math.abs(x - (x1 - 34)) < 0.9 || Math.abs(x - (x1 - 16)) < 0.9 || Math.abs(y - (SEAM - 22)) < 0.9 || Math.abs(y - (SEAM + 10)) < 0.9) c = hx(INK);
  }
  // the shadows on the board: Bob's sole's and the feather's, thrown right and a little down by the sun; a dark
  // contact round his heel where it goes into the board
  const sx = x - FALL[0];
  const sy = y - FALL[1];
  let sh = 0;
  if (y > SEAM - 20) {
    const [fu, fv] = toFoot(x, y);
    const dd = polyD(SOLE_OUT, fu, fv);
    if (dd > 0 && dd < 7 && fu < 40) sh = Math.max(sh, 0.9 * smooth(7, 0, dd));
  }
  if (onSole(sx, sy)) sh = Math.max(sh, 1);
  else if (onFeather(x - FALL[0] * 0.5, y - FALL[1] * 0.5)) sh = 0.85;
  if (sh > 0) c = lerp3(c, mul([c[0] * 0.55, c[1] * 0.6, c[2] * 0.85], 0.62), sh * 0.85);
  // ink round the planks
  if (Math.abs(y - y0) < 0.9 || Math.abs(y - y1) < 0.9 || Math.abs(x - x0) < 0.9 || Math.abs(x - x1) < 0.9 || Math.abs(y - SEAM) < 0.8) c = hx(INK);
  put(o, c);
}

/** The padlock hanging from the hasp's staple: a squat iron body with a shackle, lit from the left. */
function padlock(ctx: Ctx): void {
  const x = BOARD.x1 - 25;
  const y = SEAM + 14;
  ctx.save();
  ctx.lineWidth = 3.4;
  ctx.strokeStyle = INK;
  ctx.beginPath();
  ctx.arc(x, y, 6.5, Math.PI, 0);
  ctx.stroke();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#8a8690';
  ctx.beginPath();
  ctx.arc(x, y, 6.5, Math.PI, 0);
  ctx.stroke();
  const g = ctx.createLinearGradient(x - 9, 0, x + 9, 0);
  g.addColorStop(0, '#9a9098');
  g.addColorStop(0.35, '#5a545e');
  g.addColorStop(1, '#2a262e');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.roundRect(x - 9, y, 18, 15, 3);
  ctx.fill();
  ctx.lineWidth = 1.4;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(x, y + 6, 1.8, 0, TAU);
  ctx.fill();
  ctx.fillRect(x - 0.7, y + 6, 1.4, 5);
  // its shadow on the board
  ctx.fillStyle = rgba('#1a1420', 0.35);
  ctx.beginPath();
  ctx.ellipse(x + 10, y + 9, 9, 7, 0, 0, TAU);
  ctx.fill();
  ctx.restore();
}

// ——— the stars ———

/** The ring the stars go round (over his toes, seen at a slant) and where each sits at rest. */
const RING = { x: 254, y: 56, rx: 60, ry: 12 };
const STAR_PH = [0.35, 0.35 + TAU / 3, 0.35 + (2 * TAU) / 3];

/** One stun star: fat, five-pointed, gold with an orange shade side, inked, a white glint. */
function star(ctx: Ctx, x: number, y: number, s: number, rot: number, a = 1): void {
  if (a <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = a;
  glowFast(ctx, x, y, s * 1.6, '#ffe070', 0.2);
  ctx.translate(x, y);
  ctx.rotate(rot);
  const path = new Path2D();
  for (let j = 0; j < 10; j++) {
    const t = -Math.PI / 2 + (j * Math.PI) / 5;
    const rr = j % 2 ? s * 0.5 : s;
    if (j) path.lineTo(Math.cos(t) * rr, Math.sin(t) * rr);
    else path.moveTo(Math.cos(t) * rr, Math.sin(t) * rr);
  }
  path.closePath();
  ctx.lineJoin = 'round';
  ctx.lineWidth = Math.max(2, s * 0.24);
  ctx.strokeStyle = INK;
  ctx.stroke(path);
  const g = ctx.createLinearGradient(-s, -s, s, s);
  g.addColorStop(0, '#fff6b0');
  g.addColorStop(0.45, '#ffd23a');
  g.addColorStop(1, '#e8841a');
  ctx.fillStyle = g;
  ctx.fill(path);
  // a bright core
  const cg = ctx.createRadialGradient(0, 0, 0, 0, 0, s * 0.5);
  cg.addColorStop(0, rgba('#fffbe0', 0.95));
  cg.addColorStop(1, rgba('#fffbe0', 0));
  ctx.fillStyle = cg;
  ctx.fill(path);
  ctx.fillStyle = rgba('#ffffff', 0.85);
  ctx.beginPath();
  ctx.ellipse(-s * 0.22, -s * 0.3, s * 0.16, s * 0.1, -0.6, 0, TAU);
  ctx.fill();
  ctx.restore();
}

/** The three stars on their ring at phase `ph` (each at its own place round it), with the ring's faint trail. */
function stars(ctx: Ctx, ph: number, a = 1, big = 1): void {
  ctx.save();
  ctx.strokeStyle = rgba('#fff0a0', 0.55 * a);
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 3; i++) {
    const a0 = STAR_PH[i] + ph;
    ctx.beginPath();
    ctx.ellipse(RING.x, RING.y, RING.rx, RING.ry, 0, a0 - 0.9, a0 - 0.15);
    ctx.stroke();
  }
  ctx.restore();
  const order = [0, 1, 2].sort((p, q) => Math.sin(STAR_PH[p] + ph) - Math.sin(STAR_PH[q] + ph));
  for (const i of order) {
    const ang = STAR_PH[i] + ph;
    const sx = RING.x + Math.cos(ang) * RING.rx;
    const sy = RING.y + Math.sin(ang) * RING.ry;
    // (each turns 0.6 of its way round the ring: a third of a lap brings it to the next one's place and turn)
    star(ctx, sx, sy, 17 * big * (0.85 + 0.2 * Math.sin(ang)), 0.6 * ang, a);
  }
}

// ——— the layers ———

const L = keyLight({ x: -60, y: 90, col: '#ffc070', reach: 520, dark: '#1a2418', fill: '#4a5a78', hot: '#fff4dc' });

const FOOT_BOX = { x: 196, y: 56, w: 120, h: 190 };
const FEATHER_BOX = { x: 236, y: 76, w: 262, h: 130 };
const STARS_BOX = { x: RING.x - RING.rx - 30, y: RING.y - RING.ry - 30, w: RING.rx * 2 + 60, h: RING.ry * 2 + 60 };

export const TICKLE_CARD: CardSceneSpec = {
  id: 'tickle',
  frame: 'window',
  motion: 'idle',
  focus: { x: 270, y: 150, r: 115 },
  budget: RARE_BUDGET,
  layers: [
    {
      id: 'world',
      draw: (ctx) => {
        pixels(ctx, { x: 0, y: 0, w: W, h: H }, greenPx);
        pixels(ctx, { x: 0, y: BOARD.y1 - 2, w: W, h: H - BOARD.y1 + 2 }, lawnPx);
        L.surround(ctx, 0.4);
        pixels(ctx, { x: 40, y: POST_TOP - 2, w: 480, h: H - POST_TOP + 2 }, stocksPx, 2);
        padlock(ctx);
        L.pool(ctx, 150, 214, 220, 60, 0.18);
      },
    },
    { id: 'foot', motion: 'sprite', box: FOOT_BOX, draw: (ctx) => pixels(ctx, FOOT_BOX, solePx(0.3), 2) },
    { id: 'foot2', motion: 'sprite', box: FOOT_BOX, draw: (ctx) => pixels(ctx, FOOT_BOX, solePx(1), 2) },
    { id: 'feather', motion: 'sprite', box: FEATHER_BOX, draw: (ctx) => pixels(ctx, FEATHER_BOX, featherPx, 2) },
    { id: 'stars', motion: 'sprite', box: STARS_BOX, draw: (ctx) => stars(ctx, 0) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.08, cool: 0.08, sat: 0.06 }),
  shade: L.shade({ w: W, h: H }, 0.22, 0.6),
};

/** The feather's stroke pivots round its quill end. */
const QUILL: Pt = SPINE[0];

registerCardScene(
  TICKLE_CARD,
  rareLive({
    loop: 5,
    at: 1.4,
    dur: 2.4,
    sprites: { foot: 1, foot2: 0, feather: 1, stars: 1 },
    setup(k) {
      const ft = k.sprite('foot');
      const ft2 = k.sprite('foot2');
      const fe = k.sprite('feather');
      const st = k.sprite('stars');
      fe.pivot = [QUILL[0], QUILL[1]];
      return {
        beat(u) {
          // the feather strokes along the arch: up and back twice, and home
          const sw = Math.sin(u * TAU * 2) * bump(u, 0.15);
          fe.rotation = -0.12 * sw;
          fe.x = -6 * sw;
          fe.y = -4 * sw;
          // his toes curl tighter with a shiver
          const c = bump(sat((u - 0.06) / 0.86), 0.2);
          ft2.alpha = smooth(0.05, 0.35, c);
          ft.alpha = 1 - smooth(0.5, 0.9, c);
          const shiver = Math.sin(u * 140) * 2.6 * c;
          ft.x = ft2.x = shiver;
          ft.pivot = ft2.pivot = [HEEL[0], HEEL[1]];
          ft.rotation = ft2.rotation = 0.02 * Math.sin(u * 90) * c;
          ft.scaleY = ft2.scaleY = 1 - 0.035 * c;
          // the stars hand over to the spinning ones in the top layer
          st.alpha = 1 - smooth(0.0, 0.08, u) * smooth(1.0, 0.92, u);
        },
        draw(ctx, u) {
          // the shiver: little shake marks either side of his toes
          const tk = bump(sat((u - 0.08) / 0.84), 0.2);
          if (tk > 0.01) {
            ctx.save();
            ctx.strokeStyle = rgba(INK, 0.9 * tk);
            ctx.lineWidth = 2;
            ctx.lineCap = 'round';
            const j = Math.sin(u * 140) * 1.5;
            for (const [cx, cy, dir] of [
              [212, 98, -1],
              [306, 92, 1],
            ] as const) {
              for (let i = 0; i < 2; i++) {
                const r = 9 + i * 6;
                ctx.beginPath();
                ctx.arc(cx - dir * 10 + j, cy, r, dir > 0 ? -0.6 : Math.PI - 0.6, dir > 0 ? 0.6 : Math.PI + 0.6);
                ctx.stroke();
              }
            }
            ctx.restore();
          }
          // the stars spin up round his toes (one lap and a third: they come back to where they started) and settle
          const a = smooth(0.0, 0.08, u) * smooth(1.0, 0.92, u);
          const e = u < 0.5 ? 2 * u * u : 1 - (-2 * u + 2) ** 2 / 2;
          stars(ctx, e * (TAU + TAU / 3), a, 1 + 0.28 * bump(u, 0.35));
        },
      };
    },
  }),
);
