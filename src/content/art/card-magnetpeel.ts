// Magnet Peel's card (Rare: a still and one idle beat; the feet budget re-gate's MG5, the field lines; painted in Rare
// batch 24, 2026-12-17). The card gives the smack more reach and more knockback, so: on a black lab bench a big red
// horseshoe magnet stands with its poles capped by two steel pizza-peel blades; its field glows blue-white between
// and around them, iron filings bristling along the field lines; nails and paper clips leap in to it from the edges of
// the picture (the reach), and a steel ball bearing is flung away off the far pole (the knockback). No foot.
//
// Lit with the kit's lighting pass (keyLight): the field's glow over the poles is the one light. The field lines are
// traced from the two poles as a dipole's (nested loops from cap to cap picked by how high each rises, and wide ones running out of the picture);
// the filings are laid along them, short dark needles lit on their edges, standing up in tufts on the caps. The magnet
// is painted pixel by pixel (a cast bar with bevelled edges, red lacquer lit from the field above: its inner faces
// blue-white, its outer ones falling into the dark, the lacquer's highlight), and so are the steel caps and the bearing
// (a mirror ball: the field's glow in it). The bench is a black epoxy top, seen only in what it reflects.
//
// Far to near: the dark lab, the bench, the field and its filings, the magnet and what's stuck to it (still); four
// things flying in (sprites that snap in) and the bearing (a sprite flung out). Live: the field's pulse (top); all loop
// light flows along the field lines, the caps breathe, filings glint and the flyers strain at the pull (the ambient:
// loops never pause).

import { type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { glowAt, glowFast } from '../../art/scene/kit';
import { RARE_BUDGET, type RareAmbient, rareLive, rise } from '../../art/scene/rare';
import { twinkle } from '../../art/scene/treasure';
import { type Ctx, makeCanvas, rgba } from '../../art/util';
import { type CardLive, registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
const TAU = Math.PI * 2;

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

const sat = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);
const smooth = (a: number, b: number, x: number): number => {
  const t = sat((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

type Box = { x: number; y: number; w: number; h: number };
type P = [number, number];

const tone = (v: number): number => (v < 0.8 ? Math.max(0, v) : 1 - 0.2 * Math.exp(-(v - 0.8) / 0.2));

/** Paint a box pixel by pixel in the context's own resolution: `px(x, y, out)` (card units) fills out[0..3] (rgb
 *  0…1, a soft shoulder above 1; alpha 0…1); the result is laid over what's painted. */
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
      d[q] = 255 * tone(out[0]);
      d[q + 1] = 255 * tone(out[1]);
      d[q + 2] = 255 * tone(out[2]);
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

// ——— the layout (card units) ———

/** The horseshoe: the bend's middle, its outer and inner radii, and where its arms end (the pole faces). */
const U = { x: 280, y: 194, R: 84, r: 34, top: 132 };
const ARM = (U.R + U.r) / 2;
/** The caps: steel peel blades on the poles (their middles, half-width, top and how far down the arm they reach). */
const CAP = { hw: 38, top: 92, shoulder: 116, bot: U.top + 10 };
/** An arm's half-width (the blade's neck narrows to it). */
const ARM_HW = (U.R - U.r) / 2;
const POLES: [P, P] = [
  [U.x - ARM, CAP.top + 2],
  [U.x + ARM, CAP.top + 2],
];
/** The bench's top: black epoxy; the magnet's bend stands on it. */
const BENCH = U.y + U.R - 2;

/** The one light: the field's glow over the poles, blue-white. */
const L = keyLight({ x: U.x, y: CAP.top - 6, col: '#8cc0ff', reach: 240, dark: '#020309', fill: '#141c36', hot: '#f0f8ff', rimCol: '#c8e0ff' });

// ——— the field: a dipole's lines from pole to pole ———

/** The field at (x, y): the north pole on the left pushes out, the south on the right pulls in (1/r² each). */
function field(x: number, y: number): [number, number, number] {
  let fx = 0;
  let fy = 0;
  for (const [i, [px, py]] of POLES.entries()) {
    const dx = x - px;
    const dy = y - py;
    const r2 = dx * dx + dy * dy + 30;
    const s = (i === 0 ? 1 : -1) / (r2 * Math.sqrt(r2));
    fx += dx * s;
    fy += dy * s;
  }
  const m = Math.hypot(fx, fy);
  return [fx / (m || 1), fy / (m || 1), m];
}

/** Inside the magnet's body (or its caps)? */
function inMagnet(x: number, y: number): boolean {
  return sdU(x, y) < 0 || capD(x, y) < 0;
}

/** One field line traced from a start off the north cap, along the field, to the south cap or out of the picture. */
function trace(a: number): P[] {
  const [n] = POLES;
  let x = n[0] + Math.cos(a) * (CAP.hw + 3);
  let y = n[1] + 10 + Math.sin(a) * 16;
  if (inMagnet(x, y)) return [];
  const pts: P[] = [[x, y]];
  for (let s = 0; s < 900; s++) {
    const [fx, fy] = field(x, y);
    x += fx * 2;
    y += fy * 2;
    if (x < -60 || x > W + 60 || y < -80 || y > BENCH) break;
    if (inMagnet(x, y)) break;
    pts.push([x, y]);
  }
  return pts;
}

/** The field lines: nested loops from the north cap over to the south cap, the outer ones running out of the picture
 *  (the reach). Picked from a fan of traced lines by how high each loop rises. */
const LINES: P[][] = (() => {
  const fan: { pts: P[]; top: number }[] = [];
  for (let i = 0; i < 90; i++) {
    const pts = trace(Math.PI * 0.08 - (i / 89) * Math.PI * 1.25);
    if (pts.length > 4) fan.push({ pts, top: Math.min(...pts.map((q) => q[1])) });
  }
  const out: P[][] = [];
  const used = new Set<number>();
  for (const want of [CAP.top - 12, CAP.top - 26, CAP.top - 42, CAP.top - 58, CAP.top - 74, 2, -40]) {
    let best = -1;
    for (const [i, f] of fan.entries()) if (!used.has(i) && (best < 0 || Math.abs(f.top - want) < Math.abs(fan[best].top - want))) best = i;
    if (best < 0) continue;
    used.add(best);
    const pts = fan[best].pts;
    out.push(pts);
    // a line that runs out of the picture comes back in to the south cap: its mirror (a dipole's lines are
    // symmetric about the middle)
    if (pts[pts.length - 1][0] < U.x) out.push(pts.map(([px, py]) => [2 * U.x - px, py] as P).reverse());
  }
  // and the wide ones round the sides, out past the left and right edges (where the nails and clips come from)
  for (const a of [Math.PI * 0.92, Math.PI * 0.8, Math.PI * 1.1]) {
    const pts = trace(a);
    if (pts.length > 4) {
      out.push(pts);
      out.push(pts.map(([px, py]) => [2 * U.x - px, py] as P).reverse());
    }
  }
  return out;
})();

/** How near (x, y) is to the poles (1 at a cap, falling off): the field's strength, for brightness. */
function nearPoles(x: number, y: number): number {
  let k = 0;
  for (const [px, py] of POLES) k = Math.max(k, 1 / (1 + (Math.hypot(x - px, y - py) / 55) ** 2));
  return k;
}

function fieldLines(ctx: Ctx): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const [li, pts] of LINES.entries()) {
    // drawn in short runs, each as bright as the field is strong there
    for (let s = 0; s + 1 < pts.length; s += 3) {
      const e = Math.min(pts.length - 1, s + 3);
      const [x, y] = pts[s];
      const k = nearPoles(x, y);
      const a = 0.07 + 0.7 * k;
      ctx.beginPath();
      ctx.moveTo(x, y);
      for (let q = s + 1; q <= e; q++) ctx.lineTo(pts[q][0], pts[q][1]);
      ctx.strokeStyle = rgba('#5a90ff', a * 0.45);
      ctx.lineWidth = 4 + 8 * k;
      ctx.stroke();
      ctx.strokeStyle = rgba('#d8ecff', a * (li % 3 === 0 ? 1 : 0.75));
      ctx.lineWidth = 1.4 + 1 * k;
      ctx.stroke();
    }
  }
  ctx.restore();
}

/** The filings: short iron needles laid along the field, thick near the poles, lit on their edges by the glow;
 *  a few sparkling. On the caps they stand up in tufts (see `tufts`). */
function filings(ctx: Ctx): void {
  ctx.save();
  ctx.lineCap = 'round';
  const step = 4.5;
  for (let gy = -10; gy < BENCH; gy += step) {
    for (let gx = -10; gx < W + 10; gx += step) {
      const i = Math.round(gx / step);
      const j = Math.round(gy / step);
      const x = gx + (hash(i, j) - 0.5) * step;
      const y = gy + (hash(j, i + 77) - 0.5) * step;
      if (inMagnet(x, y)) continue;
      const k = nearPoles(x, y);
      // thinning out with distance, but carried along the field's lines further (a filing sits where the field is)
      if (k < 0.12 || hash(i + 13, j) > 0.97 * k ** 2.4) continue;
      const [fx, fy] = field(x, y);
      const len = 2.4 + 3.2 * k + hash(i, j + 5) * 1.4;
      const x0 = x - (fx * len) / 2;
      const y0 = y - (fy * len) / 2;
      const x1 = x + (fx * len) / 2;
      const y1 = y + (fy * len) / 2;
      ctx.strokeStyle = rgba('#0a0c12', 0.7 + 0.3 * k);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();
      // the glow catching its edge
      ctx.strokeStyle = rgba('#b8d6ff', 0.15 + 0.65 * k);
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      ctx.moveTo(x0 + 0.3, y0 - 0.5);
      ctx.lineTo(x1 + 0.3, y1 - 0.5);
      ctx.stroke();
      if (hash(i + 3, j + 9) > 0.985 - k * 0.03) twinkle(ctx, x, y, 3 + 5 * k, 0.5 + 0.5 * k, 0, '#e8f4ff');
    }
  }
  ctx.restore();
}

/** The filings standing up on the caps' rims: tufts of needles bristling out along the field. */
function tufts(ctx: Ctx): void {
  ctx.save();
  ctx.lineCap = 'round';
  for (const [pi, [cx]] of POLES.entries()) {
    for (let i = 0; i < 90; i++) {
      // along the cap's top edge and round its top corners
      const t = hash(i, pi + 40);
      const ang = Math.PI * (1.08 + t * 0.84);
      const x = cx + Math.cos(ang) * (CAP.hw - 1);
      const y = CAP.top + 13 + Math.sin(ang) * 15;
      const [fx, fy] = field(x + Math.cos(ang) * 3, y + Math.sin(ang) * 3);
      const len = 4 + hash(i, pi + 41) * 7;
      ctx.strokeStyle = '#0a0c12';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + fx * len, y + fy * len);
      ctx.stroke();
      ctx.strokeStyle = rgba('#d8ecff', 0.8);
      ctx.lineWidth = 0.6;
      ctx.beginPath();
      ctx.moveTo(x + 0.4, y - 0.4);
      ctx.lineTo(x + fx * len + 0.4, y + fy * len - 0.4);
      ctx.stroke();
    }
  }
  ctx.restore();
}

// ——— the magnet ———

/** The horseshoe's signed distance (card units; negative inside). */
function sdU(x: number, y: number): number {
  const dx = x - U.x;
  if (y > U.y) {
    const rr = Math.hypot(dx, y - U.y);
    return Math.max(rr - U.R, U.r - rr);
  }
  const ax = Math.abs(dx);
  return Math.max(ax - U.R, U.r - ax, U.top - y);
}

/** A cap's half-width at y: the peel's blade full width down to its shoulders, then narrowing into the arm. */
function capHW(y: number): number {
  if (y < CAP.shoulder) return CAP.hw;
  const t = sat((y - CAP.shoulder) / (CAP.bot - 6 - CAP.shoulder));
  return CAP.hw + (ARM_HW + 2 - CAP.hw) * (1 - (1 - t) * (1 - t));
}

/** A cap's signed distance (near enough for its bevel): a peel's blade, its front (top) edge gently bowed, its top
 *  corners round, its shoulders narrowing into the arm. */
function capD(x: number, y: number): number {
  const cx = x < U.x ? POLES[0][0] : POLES[1][0];
  const dx = Math.abs(x - cx);
  const rc = 13;
  const hw = capHW(y);
  const top = CAP.top - 3 * (1 - Math.min(1, (dx / CAP.hw) ** 2));
  if (y < top + rc && dx > hw - rc) return Math.hypot(dx - (hw - rc), top + rc - y) - rc;
  return Math.max(dx - hw, top - y, y - CAP.bot);
}

/** The light on a point of the magnet with normal n: the field's glow over the poles (a point light, blue-white) and
 *  a fainter glow at each cap. */
function fieldLight(x: number, y: number, n: [number, number, number]): [number, number] {
  let dif = 0;
  let spec = 0;
  const lights: [number, number, number, number][] = [
    [L.x, L.y, 60, 1.6],
    [POLES[0][0] + 26, POLES[0][1] + 8, 26, 0.7],
    [POLES[1][0] - 26, POLES[1][1] + 8, 26, 0.7],
  ];
  for (const [lx, ly, lz, s] of lights) {
    const dx = lx - x;
    const dy = ly - y;
    const dz = lz;
    const d = Math.hypot(dx, dy, dz);
    const att = s / (1 + (d / 110) ** 2);
    const l0 = dx / d;
    const l1 = dy / d;
    const l2 = dz / d;
    dif += Math.max(0, n[0] * l0 + n[1] * l1 + n[2] * l2) * att;
    const hx = l0;
    const hy = l1;
    const hz = l2 + 1;
    const hl = Math.hypot(hx, hy, hz);
    spec += Math.max(0, (n[0] * hx + n[1] * hy + n[2] * hz) / hl) ** 50 * att;
  }
  return [dif, spec];
}

/** The magnet pixel by pixel: red lacquer on a cast bar, bevelled edges, lit from the field above. */
function magnetPx(x: number, y: number, o: Float32Array): void {
  const d = sdU(x, y);
  if (d > 1) return;
  const cover = sat(0.5 - d);
  const B = 10;
  const hAt = (px: number, py: number) => {
    const e = Math.min(B, Math.max(0, -sdU(px, py)));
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
  const n: [number, number, number] = [nx, ny, nz];
  const [dif, spec] = fieldLight(x, y, n);
  // the lacquer: a deep red, a little worn to the metal on the edges, a casting's faint texture
  const wear = smooth(0.62, 0.8, vnoise(x * 0.15, y * 0.15)) * smooth(0.6, 0.95, 1 - nz) * 0.8;
  // the casting under the lacquer: a fine orange-peel and a few pits, the paint a little uneven
  const tex = (0.86 + 0.16 * vnoise(x * 0.7, y * 0.7) + 0.08 * vnoise(x * 2.3, y * 2.3)) * (hash(Math.floor(x * 0.8), Math.floor(y * 0.8)) > 0.992 ? 0.6 : 1);
  let ar = 0.78 * tex;
  let ag = 0.06 * tex;
  let ab = 0.05 * tex;
  ar = ar * (1 - wear) + 0.6 * wear;
  ag = ag * (1 - wear) + 0.62 * wear;
  ab = ab * (1 - wear) + 0.68 * wear;
  // lit by the blue-white glow: the light's colour times the paint, a cool fill in the shade, the lacquer's highlight
  const amb = 0.06;
  let r = ar * (amb + dif * 0.75);
  let g = ag * (amb + dif * 0.9) + dif * 0.02;
  let b = ab * (amb + dif * 1.1) + dif * 0.03;
  // the dark lab mirrored in the lacquer: a faint blue sheen on its upper faces
  const env = smooth(0.1, 0.6, -ny) * 0.06;
  r += spec * 0.85 + env * 0.4;
  g += spec * 0.95 + env * 0.6;
  b += spec * 1.1 + env;
  // the bend's underside turning away into a cool shade, the bench's faint bounce along its very foot
  const low = smooth(U.y, U.y + U.R, y) * Math.max(0, ny);
  r *= 1 - low * 0.45;
  g *= 1 - low * 0.3;
  b = b * (1 - low * 0.1) + low * 0.03;
  const foot = smooth(BENCH - 14, BENCH - 2, y) * Math.max(0, ny) * 0.4;
  r += foot * 0.2;
  g += foot * 0.3;
  b += foot * 0.55;
  // the front face: lit a little more on its upper left, where it faces the field's middle most squarely
  const face = nz > 0.98 ? 0.1 * (1 - smooth(U.top, U.y + U.R * 0.6, y)) : 0;
  r += face * 0.6;
  g += face * 0.08;
  b += face * 0.1;
  // the glow's rim on its edges that face up towards it (the arms' tops, the bend's inner curve)
  const up = Math.max(0, -ny) * (1 - nz) * 2.2 * (1 - smooth(U.top, U.y + U.R, y) * 0.6);
  r += up * 0.35;
  g += up * 0.55;
  b += up * 0.9;
  // a rim of the glow along its inner edges (facing across the gap), a little red bounce at its foot from the bench
  const inner = smooth(-4, -0.5, d) * (Math.abs(x - U.x) < U.r + 6 && y < U.y + 10 ? 1 : 0);
  r += inner * 0.3;
  g += inner * 0.45;
  b += inner * 0.7;
  // a dark ink line round it
  const ink = smooth(-1.8, -0.4, d);
  r *= 1 - ink * 0.85;
  g *= 1 - ink * 0.85;
  b *= 1 - ink * 0.85;
  o[0] = r;
  o[1] = g;
  o[2] = b;
  o[3] = cover;
}

/** The caps: brushed steel peel blades, bevelled, their rims blazing where the field leaves them. */
function capPx(x: number, y: number, o: Float32Array): void {
  const d = capD(x, y);
  if (d > 1) return;
  const cover = sat(0.5 - d);
  const B = 6;
  const hAt = (px: number, py: number) => {
    const e = Math.min(B, Math.max(0, -capD(px, py)));
    return B * Math.sqrt(1 - (1 - e / B) * (1 - e / B));
  };
  const s = 0.6;
  let nx = -(hAt(x + s, y) - hAt(x - s, y)) / (2 * s);
  let ny = -(hAt(x, y + s) - hAt(x, y - s)) / (2 * s);
  let nz = 1;
  const nl = Math.hypot(nx, ny, nz);
  nx /= nl;
  ny /= nl;
  nz /= nl;
  const [dif, spec] = fieldLight(x, y, [nx, ny, nz]);
  // brushed steel: fine horizontal streaks, the glow's colour in it, the blue-white reflected on the flat
  const brush = 0.9 + 0.2 * vnoise(x * 1.2, y * 0.06);
  const flat = nz > 0.97 ? 1 : 0;
  const refl = flat * (0.1 + 0.25 * smooth(CAP.bot, CAP.top, y)) * brush;
  let r = 0.05 + dif * 0.26 * brush + refl * 0.42 + spec * 0.5;
  let g = 0.06 + dif * 0.3 * brush + refl * 0.5 + spec * 0.55;
  let b = 0.08 + dif * 0.38 * brush + refl * 0.62 + spec * 0.62;
  // the rim: the field leaving the top edge, white-hot
  const rim = smooth(-3, -0.5, d) * (0.45 + 0.55 * smooth(CAP.top + 14, CAP.top, y));
  r += rim * 0.8;
  g += rim * 0.9;
  b += rim;
  // rivets: two, holding the blade to the pole
  const cx = x < U.x ? POLES[0][0] : POLES[1][0];
  for (const rx of [-13, 13]) {
    const rd = Math.hypot(x - cx - rx, y - (CAP.bot - 12));
    if (rd < 3.8) {
      const k = 1 - rd / 3.8;
      r = 0.1 + k * 1;
      g = 0.11 + k * 1.1;
      b = 0.14 + k * 1.25;
    }
  }
  const ink = smooth(-1.4, -0.3, d);
  r *= 1 - ink * 0.8;
  g *= 1 - ink * 0.8;
  b *= 1 - ink * 0.8;
  o[0] = r;
  o[1] = g;
  o[2] = b;
  o[3] = cover;
}

const MAG_BOX: Box = { x: U.x - U.R - 2, y: U.top - 2, w: U.R * 2 + 4, h: U.y + U.R - U.top + 4 };
const CAP_BOX = (i: number): Box => ({ x: POLES[i][0] - CAP.hw - 2, y: CAP.top - 6, w: CAP.hw * 2 + 4, h: CAP.bot - CAP.top + 8 });

function magnet(ctx: Ctx): void {
  pixels(ctx, MAG_BOX, magnetPx);
  pixels(ctx, CAP_BOX(0), capPx);
  pixels(ctx, CAP_BOX(1), capPx);
}

// ——— the bench and the lab ———

/** The magnet's colour where the bench mirrors it (reused a pixel at a time). */
const MIR = new Float32Array(4);

/** The dark lab behind (near black, the glow's haze over it, the faint shapes of a retort stand and flasks along the
 *  back, rimmed blue) and the bench's black epoxy top (only what it reflects: the glow and the magnet's foot). */
function lab(ctx: Ctx): void {
  pixels(ctx, { x: 0, y: 0, w: W, h: H }, (x, y, o) => {
    const k = nearPoles(x, y);
    const glow = 1 / (1 + (Math.hypot(x - L.x, (y - L.y) * 1.2) / 140) ** 2);
    let r = 0.012 + glow * 0.05;
    let g = 0.016 + glow * 0.08;
    let b = 0.04 + glow * 0.16;
    if (y > BENCH) {
      // the bench: black, glossy; the glow mirrored in it as a soft band, streaked by the epoxy's ripples
      const v = (y - BENCH) / (H - BENCH);
      const refl = 1 / (1 + ((x - L.x) / 120) ** 2) * (1 - v) * 0.22;
      const rip = 0.8 + 0.4 * vnoise(x * 0.05, y * 0.6);
      r = 0.008 + refl * 0.4 * rip;
      g = 0.01 + refl * 0.6 * rip;
      b = 0.02 + refl * rip;
      // the magnet mirrored in the epoxy, faint, fading away from its foot, broken by the ripples
      MIR[3] = 0;
      magnetPx(x + (rip - 1) * 3, 2 * BENCH - y, MIR);
      const mk = MIR[3] * 0.5 * (1 - smooth(0, 22, y - BENCH));
      r = r * (1 - mk) + MIR[0] * mk;
      g = g * (1 - mk) + MIR[1] * mk;
      b = b * (1 - mk) + MIR[2] * mk;
      // its front edge catching a line of the glow
      if (Math.abs(y - (BENCH + 1)) < 1.2) {
        const e = 1 / (1 + ((x - L.x) / 200) ** 2);
        r += 0.04 + 0.08 * e;
        g += 0.06 + 0.14 * e;
        b += 0.12 + 0.26 * e;
      }
    }
    r += k * 0.02;
    g += k * 0.03;
    b += k * 0.06;
    o[0] = r;
    o[1] = g;
    o[2] = b;
    o[3] = 1;
  });
  // the back of the lab: a retort stand and flasks on a shelf, nearly lost in the dark, rimmed by the glow
  L.lit(ctx, { x: 0, y: 60, w: 130, h: BENCH - 60 }, (c) => {
    c.fillStyle = '#262c3a';
    c.fillRect(0, 150, 120, 5);
    c.beginPath();
    c.arc(36, 128, 20, 0, TAU);
    c.rect(31, 92, 10, 20);
    c.fill();
    c.beginPath();
    c.moveTo(70, 150);
    c.lineTo(102, 150);
    c.lineTo(92, 112);
    c.lineTo(92, 96);
    c.lineTo(80, 96);
    c.lineTo(80, 112);
    c.closePath();
    c.fill();
  }, { rim: 1, shadeK: 0.9, a: 1 });
  L.lit(ctx, { x: 450, y: 50, w: 110, h: BENCH - 50 }, (c) => {
    c.fillStyle = '#262c3a';
    // a retort stand: its base, rod and a clamp ring
    c.fillRect(470, BENCH - 6, 60, 6);
    c.fillRect(512, 60, 5, BENCH - 66);
    c.fillRect(480, 120, 36, 4);
    c.strokeStyle = '#1a1e28';
    c.lineWidth = 3;
    c.beginPath();
    c.ellipse(478, 122, 12, 4, 0, 0, TAU);
    c.stroke();
  }, { rim: 1, shadeK: 0.8, a: 1 });
}

/** The magnet's own reflection in the black bench (faint, broken by the ripples) and its contact shadow. */
function benchUnder(ctx: Ctx): void {
  L.contact(ctx, U.x, BENCH + 1, 66, 5, 1);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createRadialGradient(U.x, BENCH + 6, 0, U.x, BENCH + 6, 90);
  g.addColorStop(0, rgba('#ff3a30', 0.16));
  g.addColorStop(1, rgba('#ff3a30', 0));
  ctx.fillStyle = g;
  ctx.fillRect(U.x - 90, BENCH, 180, 20);
  ctx.restore();
}

// ——— what's flying: nails, clips and the bearing ———

/** A paper clip at (x, y), turned to `a`, `s` long. */
function paperClip(ctx: Ctx, x: number, y: number, a: number, s: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(a);
  const w = s * 0.32;
  const path = () => {
    ctx.beginPath();
    ctx.moveTo(-s * 0.3, w * 0.35);
    ctx.lineTo(s * 0.32, w * 0.35);
    ctx.arc(s * 0.32, 0, w * 0.35, Math.PI / 2, -Math.PI / 2, true);
    ctx.lineTo(-s * 0.42, -w * 0.35);
    ctx.arc(-s * 0.42, 0.05 * w, w * 0.4, -Math.PI / 2, Math.PI / 2, true);
    ctx.lineTo(s * 0.45, w * 0.45);
    ctx.arc(s * 0.45, 0, w * 0.45 * 0.9, Math.PI / 2, -Math.PI / 2, true);
    ctx.lineTo(-s * 0.15, -w * 0.4);
  };
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  path();
  ctx.strokeStyle = '#1a1e26';
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.strokeStyle = '#c0ccde';
  ctx.lineWidth = 2.4;
  ctx.stroke();
  ctx.strokeStyle = rgba('#f0f8ff', 0.85);
  ctx.lineWidth = 0.6;
  ctx.stroke();
  ctx.restore();
}

/** A nail at (x, y), its point towards `a`, `s` long. */
function nail(ctx: Ctx, x: number, y: number, a: number, s: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(a);
  const g = ctx.createLinearGradient(0, -2, 0, 2);
  g.addColorStop(0, '#e8f0ff');
  g.addColorStop(0.4, '#8a94a4');
  g.addColorStop(1, '#2a2e36');
  ctx.fillStyle = g;
  ctx.strokeStyle = '#0c0e12';
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.moveTo(s / 2, 0);
  ctx.lineTo(s / 2 - 6, -1.8);
  ctx.lineTo(-s / 2, -1.8);
  ctx.lineTo(-s / 2, 1.8);
  ctx.lineTo(s / 2 - 6, 1.8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // the head
  ctx.beginPath();
  ctx.roundRect(-s / 2 - 2.4, -4.6, 3, 9.2, 1);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

/** Speed lines behind something flying along (dx, dy) from (x, y). */
function streak(ctx: Ctx, x: number, y: number, dx: number, dy: number, len: number, w: number): void {
  const l = Math.hypot(dx, dy) || 1;
  const ux = dx / l;
  const uy = dy / l;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  for (const off of [-w, 0, w]) {
    const ox = -uy * off;
    const oy = ux * off;
    const g = ctx.createLinearGradient(x, y, x - ux * len, y - uy * len);
    g.addColorStop(0, rgba('#c8e0ff', off === 0 ? 0.6 : 0.35));
    g.addColorStop(1, rgba('#c8e0ff', 0));
    ctx.strokeStyle = g;
    ctx.lineWidth = off === 0 ? 1.6 : 1;
    ctx.beginPath();
    ctx.moveTo(x + ox - ux * 4, y + oy - uy * 4);
    ctx.lineTo(x + ox - ux * len * (off === 0 ? 1 : 0.7), y + oy - uy * len * (off === 0 ? 1 : 0.7));
    ctx.stroke();
  }
  ctx.restore();
}

/** The things leaping in: where each is in the still, what it is, its size and the pole it's flying to. */
type Flyer = { id: string; at: P; kind: 'nail' | 'clip'; s: number; to: 0 | 1 };
const FLYERS: Flyer[] = [
  { id: 'nail1', at: [118, 128], kind: 'nail', s: 50, to: 0 },
  { id: 'clip1', at: [178, 56], kind: 'clip', s: 40, to: 0 },
  { id: 'clip2', at: [396, 58], kind: 'clip', s: 40, to: 1 },
  { id: 'nail2', at: [104, 222], kind: 'nail', s: 46, to: 0 },
];
/** Where a flyer is heading: its pole's cap rim, the side facing it. */
function aim(f: Flyer): P {
  const [px, py] = POLES[f.to];
  const dx = f.at[0] - px;
  const dy = f.at[1] - py;
  const l = Math.hypot(dx, dy);
  return [px + (dx / l) * CAP.hw * 0.8, py + 10 + (dy / l) * 14];
}
const flyBox = (f: Flyer): Box => {
  const [tx, ty] = aim(f);
  const dx = tx - f.at[0];
  const dy = ty - f.at[1];
  const l = Math.hypot(dx, dy);
  const back = 40;
  const x0 = Math.min(f.at[0] - (dx / l) * back, f.at[0]) - f.s;
  const y0 = Math.min(f.at[1] - (dy / l) * back, f.at[1]) - f.s;
  const x1 = Math.max(f.at[0] - (dx / l) * back, f.at[0]) + f.s;
  const y1 = Math.max(f.at[1] - (dy / l) * back, f.at[1]) + f.s;
  return { x: Math.floor(x0), y: Math.floor(y0), w: Math.ceil(x1) - Math.floor(x0), h: Math.ceil(y1) - Math.floor(y0) };
};

function flyer(ctx: Ctx, f: Flyer): void {
  const [tx, ty] = aim(f);
  const dx = tx - f.at[0];
  const dy = ty - f.at[1];
  const a = Math.atan2(dy, dx);
  streak(ctx, f.at[0], f.at[1], dx, dy, 38, 3.5);
  glowAt(ctx, f.at[0], f.at[1], f.s * 0.9, '#8cc0ff', 0.25);
  if (f.kind === 'nail') nail(ctx, f.at[0], f.at[1], a, f.s);
  else paperClip(ctx, f.at[0], f.at[1], a + 0.2, f.s);
}

/** What's already stuck: a chain of clips hanging off the north cap, two nails clinging to the south cap. */
function stuck(ctx: Ctx): void {
  const [nx] = POLES[0];
  glowAt(ctx, nx - CAP.hw, CAP.top + 30, 26, '#8cc0ff', 0.35);
  paperClip(ctx, nx - CAP.hw + 3, CAP.top + 18, 1.9, 24);
  paperClip(ctx, nx - CAP.hw - 2, CAP.top + 38, 1.6, 24);
  nail(ctx, nx + 16, CAP.top - 10, -1.25, 28);
  const [sx] = POLES[1];
  nail(ctx, sx - 18, CAP.top - 10, -1.9, 28);
  // one just arriving at the south cap's top corner, a glint where it touches
  paperClip(ctx, sx + 10, CAP.top - 12, -1.3, 26);
  twinkle(ctx, sx + 8, CAP.top - 1, 12, 1, 0.3, '#f0f8ff');
}

/** The bearing: flung off the south pole to the right, a mirror ball, the field's glow in it. */
const BALL = { x: 446, y: 178, r: 21 };
/** Where it left the cap (the bump on the south cap's outer edge). */
const KICK: P = [POLES[1][0] + CAP.hw - 2, CAP.top + 14];

function bearingPx(x: number, y: number, o: Float32Array): void {
  const dx = (x - BALL.x) / BALL.r;
  const dy = (y - BALL.y) / BALL.r;
  const r2 = dx * dx + dy * dy;
  if (r2 > 1.08) return;
  const cover = sat((1 - Math.sqrt(r2)) * BALL.r + 0.5);
  const nz = Math.sqrt(Math.max(0, 1 - r2));
  // the reflected ray (looking along -z): r = (2 nx nz, 2 ny nz, 2 nz² - 1)
  const rx = 2 * dx * nz;
  const ry = 2 * dy * nz;
  const rz = 2 * nz * nz - 1;
  // what it sees: the glow to the upper left (towards the magnet), a black lab, the bench's dark below its middle
  const toGlow = Math.max(0, -rx * 0.8 - ry * 0.45 + rz * 0.4);
  const glow = toGlow ** 6 * 2.2 + toGlow ** 40 * 3;
  const horizon = smooth(0.05, -0.05, ry) * 0.05;
  const fres = 0.5 + 0.5 * (1 - nz) ** 2;
  let r = (0.03 + glow * 0.75 + horizon) * fres;
  let g = (0.035 + glow * 0.88 + horizon) * fres;
  let b = (0.05 + glow + horizon * 1.4) * fres;
  // a red flicker of the magnet on its left edge
  const red = smooth(0.4, 0.9, -dx) * smooth(0.6, 0, Math.abs(dy)) * 0.3;
  r += red;
  g += red * 0.08;
  b += red * 0.06;
  const ink = smooth(0.82, 0.98, r2);
  r *= 1 - ink * 0.7;
  g *= 1 - ink * 0.7;
  b *= 1 - ink * 0.7;
  o[0] = r;
  o[1] = g;
  o[2] = b;
  o[3] = cover;
}

function bearing(ctx: Ctx): void {
  streak(ctx, BALL.x - BALL.r * 0.7, BALL.y - 3, BALL.x - KICK[0], BALL.y - KICK[1], 95, 9);
  glowAt(ctx, BALL.x, BALL.y, BALL.r * 2.2, '#8cc0ff', 0.25);
  pixels(ctx, { x: BALL.x - BALL.r - 1, y: BALL.y - BALL.r - 1, w: BALL.r * 2 + 2, h: BALL.r * 2 + 2 }, bearingPx);
  twinkle(ctx, BALL.x - BALL.r * 0.42, BALL.y - BALL.r * 0.45, 14, 1, 0.2, '#f0f8ff');
}
const BALL_BOX: Box = { x: BALL.x - 110, y: BALL.y - 74, w: 110 + BALL.r * 2.2 + 4, h: 74 + BALL.r * 2.2 + 4 };

/** The kick: where the bearing left the south cap, a white star and a ring. */
function kick(ctx: Ctx): void {
  glowAt(ctx, KICK[0], KICK[1], 40, '#bcd8ff', 0.6);
  twinkle(ctx, KICK[0], KICK[1], 26, 1, 0.3, '#f4faff');
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = rgba('#d8ecff', 0.6);
  ctx.lineWidth = 2.4;
  for (const rr of [14, 24, 34]) {
    ctx.beginPath();
    ctx.arc(KICK[0], KICK[1], rr, -0.8, 0.8);
    ctx.stroke();
  }
  ctx.restore();
}

function world(ctx: Ctx): void {
  lab(ctx);
  benchUnder(ctx);
  L.surround(ctx, 0.5);
  L.bloom(ctx, 0.55, 70);
  fieldLines(ctx);
  filings(ctx);
  magnet(ctx);
  tufts(ctx);
  stuck(ctx);
  // the field's hot heart between the caps, over everything
  glowAt(ctx, L.x, L.y + 2, 50, '#d8ecff', 0.32);
  kick(ctx);
}

export const MAGNETPEEL_CARD: CardSceneSpec = {
  id: 'magnetpeel',
  frame: 'window',
  motion: 'idle',
  focus: { x: 285, y: 150, r: 135 },
  budget: RARE_BUDGET,
  layers: [
    { id: 'world', draw: (ctx) => world(ctx) },
    ...FLYERS.map((f) => ({ id: f.id, motion: 'sprite' as const, box: flyBox(f), draw: (ctx: Ctx) => flyer(ctx, f) })),
    { id: 'ball', motion: 'sprite', box: BALL_BOX, draw: (ctx) => bearing(ctx) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.1, cool: 0.2, sat: 0.12 }),
  shade: L.shade({ w: W, h: H }, 0.45, 0.34),
};

/** The beat (0…1): the field pulses out from the poles along its lines; the flyers snap in to the caps (each a
 *  little later) and are back in flight by the beat's end; the bearing is flung off the south cap again. */
const SNAP = [0.22, 0.3, 0.27, 0.36];
/** Field lines the pulse runs along (every few). */
const PULSE = LINES.filter((_, i) => i % 3 === 1);

/** The beat's length (s): its ramps at the edges are 0.1 s of it. */
const DUR = 2.2;

/** A field line measured along: its points and the length run to each. */
const RUNS = LINES.map((pts) => {
  const at = [0];
  for (let i = 1; i < pts.length; i++) at.push(at[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  return { pts, at, len: at[at.length - 1] };
});
/** The point `d` along a run (by its points' index, found by halving). */
function along(r: (typeof RUNS)[number], d: number): number {
  let lo = 0;
  let hi = r.at.length - 1;
  while (hi - lo > 1) {
    const m = (lo + hi) >> 1;
    if (r.at[m] < d) lo = m;
    else hi = m;
  }
  return lo;
}
/** Filings that glint in turn: the still's own filings (the same grid as `filings`) near the poles. */
const GLINTS = (() => {
  const out: { x: number; y: number; k: number; n: number; ph: number }[] = [];
  const step = 4.5;
  for (let gy = -10; gy < BENCH; gy += step) {
    for (let gx = -10; gx < W + 10; gx += step) {
      const i = Math.round(gx / step);
      const j = Math.round(gy / step);
      const x = gx + (hash(i, j) - 0.5) * step;
      const y = gy + (hash(j, i + 77) - 0.5) * step;
      if (inMagnet(x, y)) continue;
      const k = nearPoles(x, y);
      if (k < 0.12 || hash(i + 13, j) > 0.97 * k ** 2.4) continue;
      if (k < 0.32 || hash(i, j + 301) > 0.09) continue;
      out.push({ x, y, k, n: 2 + Math.floor(hash(i, j + 302) * 3), ph: hash(i, j + 303) });
    }
  }
  return out;
})();

/** The ambient (all loop, under the beat): the field is alive. Light flows along every field line from the north cap
 *  round to the south (dashes running the lines, brighter where the field is strong), the caps' glow breathes, filings
 *  glint in turn, and the things in flight strain at the pull, trembling along their way in. Whole cycles a loop. */
function magnetAmbient(k: CardLive): RareAmbient {
  const fl = FLYERS.map((f, i) => {
    const [tx, ty] = aim(f);
    const l = Math.hypot(tx - f.at[0], ty - f.at[1]);
    return { s: k.sprite(f.id), ux: (tx - f.at[0]) / l, uy: (ty - f.at[1]) / l, n: 3 + (i % 3), ph: hash(i, 211) };
  });
  const ball = k.sprite('ball');
  const per = k.calm ? 1 : 3;
  // what the flow runs behind: the things in flight (where they are now), the clips hanging off the north cap
  const [nx] = POLES[0];
  const stuckAt: [number, number, number][] = [
    [nx - CAP.hw + 3, CAP.top + 18, 13],
    [nx - CAP.hw - 2, CAP.top + 38, 13],
  ];
  const clear = (x: number, y: number): number => {
    let c = 1;
    for (const [cx, cy, r] of stuckAt) c = Math.min(c, smooth(r, r + 6, Math.hypot(x - cx, y - cy)));
    for (const [i, f] of fl.entries()) {
      const fx = FLYERS[i].at[0] + f.s.x;
      const fy = FLYERS[i].at[1] + f.s.y;
      const r = FLYERS[i].s * 0.42;
      c = Math.min(c, smooth(r, r + 8, Math.hypot(x - fx, y - fy)) + (1 - f.s.alpha));
    }
    // and the bearing, where it is now
    c = Math.min(c, smooth(BALL.r + 4, BALL.r + 12, Math.hypot(x - BALL.x - ball.x, y - BALL.y - ball.y)) + (1 - ball.alpha));
    return Math.min(1, c);
  };
  return {
    update(p) {
      for (const f of fl) {
        const w = Math.sin(TAU * (f.n * p + f.ph));
        f.s.x += f.ux * 2.2 * w;
        f.s.y += f.uy * 2.2 * w;
        f.s.rotation += 0.035 * Math.sin(TAU * ((f.n + 1) * p + f.ph * 1.7));
      }
      ball.y += 1.6 * Math.sin(TAU * 2 * p + 0.6);
    },
    draw(ctx, p) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      // the flow: dashes running each line north to south (2 laps a loop; the long lines slower, by length)
      for (const [li, r] of RUNS.entries()) {
        const laps = r.len > 500 ? 1 : 2;
        for (let j = 0; j < per; j++) {
          const f = (j / per + laps * p + hash(li, 221) * 0.3) % 1;
          const d = f * r.len;
          const i0 = along(r, d - 22);
          const i1 = along(r, d);
          const [hx, hy] = r.pts[i1];
          const kk = nearPoles(hx, hy);
          const im = (i0 + i1) >> 1;
          const a = (0.25 + 0.65 * kk) * Math.sin(Math.PI * f) ** 0.5 * clear(hx, hy) * clear(r.pts[i0][0], r.pts[i0][1]) * clear(r.pts[im][0], r.pts[im][1]);
          if (a < 0.03) continue;
          ctx.strokeStyle = rgba('#cfe6ff', 0.8 * a);
          ctx.lineWidth = 2.4 + 1.4 * kk;
          ctx.beginPath();
          ctx.moveTo(r.pts[i0][0], r.pts[i0][1]);
          for (let q = i0 + 1; q <= i1; q++) ctx.lineTo(r.pts[q][0], r.pts[q][1]);
          ctx.stroke();
          glowFast(ctx, hx, hy, 6 + 6 * kk, '#e8f4ff', 0.6 * a);
        }
      }
      ctx.restore();
      // the caps' glow breathing, and the hot heart between them
      const br = 0.5 + 0.5 * Math.sin(TAU * 2 * p);
      for (const [i, [px, py]] of POLES.entries()) glowFast(ctx, px, py - 8, 58, '#8cc0ff', 0.08 + 0.1 * (i ? 1 - br : br));
      glowFast(ctx, L.x, L.y + 2, 40, '#d8ecff', 0.06 + 0.08 * Math.sin(TAU * 3 * p) ** 2);
      // filings glinting in turn
      for (const g of GLINTS) {
        const a = Math.max(0, Math.sin(TAU * (g.n * p + g.ph))) ** 8;
        if (a > 0.05) twinkle(ctx, g.x, g.y, 3 + 6 * g.k * a, a, 0, '#e8f4ff');
      }
    },
  };
}

registerCardScene(
  MAGNETPEEL_CARD,
  rareLive({
    loop: 5,
    at: 1.2,
    dur: DUR,
    sprites: { nail1: 1, clip1: 1, clip2: 1, nail2: 1, ball: 1 },
    setup(k) {
      const fl = FLYERS.map((f) => ({ f, s: k.sprite(f.id), to: aim(f) }));
      const ball = k.sprite('ball');
      const back: P = [KICK[0] + 8 - BALL.x, KICK[1] + 4 - BALL.y];
      let u0 = -1;
      return {
        beat(u) {
          u0 = u;
          for (const [i, { f, s, to }] of fl.entries()) {
            const at = SNAP[i];
            // (every placing set each frame: the ambient's strain adds to it)
            s.rotation = 0;
            if (u < at) {
              // pulled in, faster and faster
              const w = (u / at) ** 2.2;
              s.x = (to[0] - f.at[0]) * w;
              s.y = (to[1] - f.at[1]) * w;
              s.alpha = 1;
            } else if (u < 0.75) {
              s.x = s.y = 0;
              s.alpha = 0;
            } else {
              // back in flight: faded in where the still has it
              s.x = s.y = 0;
              s.alpha = smooth(0.75, 0.95, u);
            }
          }
          // the bearing: gone, then at the cap, then flung out to the still's place
          if (u < 0.12) {
            ball.alpha = 1 - u / 0.12;
            ball.x = ball.y = 0;
          } else if (u < 0.4) {
            ball.x = ball.y = 0;
            ball.alpha = 0;
          } else {
            const w = 1 - (1 - smooth(0.4, 0.62, u)) ** 2;
            ball.alpha = Math.min(1, (u - 0.4) / 0.04);
            ball.x = back[0] * (1 - w);
            ball.y = back[1] * (1 - w);
          }
        },
        rest() {
          u0 = -1;
        },
        draw(ctx) {
          const u = u0;
          if (u < 0) return;
          // the pulse: the caps flare, bright beads run out along the field
          const f = Math.sin(Math.min(1, u / 0.5) * Math.PI);
          if (f > 0) {
            glowFast(ctx, POLES[0][0], POLES[0][1] - 10, 70, '#8cc0ff', 0.22 * f);
            glowFast(ctx, POLES[1][0], POLES[1][1] - 10, 70, '#8cc0ff', 0.22 * f);
            glowFast(ctx, L.x, L.y - 4, 50, '#e8f4ff', 0.2 * f);
          }
          if (u < 0.6) {
            const t = u / 0.6;
            for (const pts of PULSE) {
              const q = Math.min(pts.length - 1, Math.floor(t * Math.min(pts.length - 1, 260)));
              const [x, y] = pts[q];
              glowFast(ctx, x, y, 14, '#c8e0ff', 0.7 * (1 - t) * rise(u, 0.1 / DUR));
            }
          }
          // each flyer's snap: a glint where it lands
          for (const [i, { to }] of fl.entries()) {
            const v = u - SNAP[i];
            if (v > 0 && v < 0.12) twinkle(ctx, to[0], to[1], 14 * (1 - v / 0.12), 1, 0.3, '#f0f8ff');
          }
          // the kick as the bearing leaves
          const v = u - 0.4;
          if (v > 0 && v < 0.15) {
            glowFast(ctx, KICK[0], KICK[1], 40, '#d8ecff', 0.6 * (1 - v / 0.15));
            twinkle(ctx, KICK[0], KICK[1], 20 * (1 - v / 0.15), 1, 0.3, '#ffffff');
          }
        },
      };
    },
    ambient: magnetAmbient,
  }),
);
