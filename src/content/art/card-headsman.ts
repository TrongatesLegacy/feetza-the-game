// Headsman's card (Rare: a still and one idle beat; pick HS4 from the feet budget re-gate, the raven and the block;
// first painted in Rare batch 34, finished in Rare batch 38, 2026-12-18). The card finishes weak feet sooner and costs
// tips, so: a tower's yard at dawn, a headsman's axe bitten into an oak block (its neck notch in the front edge), and a
// raven on the block's far corner pecking at a dropped gold coin (the tips it costs), flicking it up spinning. No foot.
//
// The axe is drawn whole and in profile so it reads as an axe at strip size (batch 34's flat pale blade, lying almost
// level, read as a scoop or a boot): a dark blued head with a square poll, the eye's collar with the haft's end and its
// wedge poking out past it, a narrow bevel and a thin white edge, the beard hooking back; the long ash haft rising at
// a strong diagonal to a leather grip and a knob; the edge bitten into the block at a slant. The raven stands clear of
// the axe, painted from one outline, its heavy beak growing out of the head in it (the arched ridge running up into the
// forehead in one curve, the chin running out along the lower mandible: a zone of the outline with one gape line, near
// side only, never a wedge laid on the face).
//
// Lit with the kit's lighting pass (keyLight): the one light is the low dawn sun in a crenel of the far parapet, just
// behind the axe's head and under its haft, so the edge and the beard flare white-gold and the haft is rimmed; the
// parapet is backlit and dark, the yard cold blue; the raven is glossy black with a blue-violet sheen from the cold sky
// and a gold rim from the sun.
//
// Far to near: the dawn sky, the far parapet and the sun, the round tower at the left, the yard's wet setts with the
// block's long shadow, the block (its end grain on the right), the haft, the head, the bite, the raven's legs (still);
// the raven (a sprite: it pecks by tipping forward on its feet); the still's coin in the air and its flick (still-only).
// Live, the coin lies on the block under the beak: the raven rocks back, pecks, a flash, the coin flips up spinning
// and glinting as high as the still holds it, falls back, bounces and wobbles flat. All loop (the ambient, so it never
// pauses) the keep's banner flies from its pole on the parapet (a still-only sprite holds its still moment), dust
// drifts in the dawn light, the raven shifts its weight and breathes on its feet and the sun catches the lying coin's rim.

import { type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { glowAt, glowFast } from '../../art/scene/kit';
import { softly } from '../../art/scene/paint';
import { RARE_BUDGET, ambientMotes, flash, rareLive } from '../../art/scene/rare';
import { coin, twinkle } from '../../art/scene/treasure';
import { type Ctx, makeCanvas, rgba } from '../../art/util';
import { type CardLive, registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
const TAU = Math.PI * 2;
const INK = '#080c14';

/** The sun: low, in a crenel of the far parapet, just behind the axe's head and under its haft. */
const SUN = { x: 300, y: 88, r: 15 };
/** The light: the sun (a little in front of its disc, so the head and the block's top catch it). */
const L = keyLight({ x: SUN.x, y: SUN.y + 6, col: '#ffbe6a', reach: 250, dark: '#0a1424', fill: '#3a5272', hot: '#fff6dc', rimCol: '#ffe2a8' });

/** The far parapet: its walk (the merlons stand above it, `MERLON` tall, a crenel every `CREN`). */
const WALL_TOP = 94;
const MERLON = 16;
const CREN = 28;
/** Where the far wall meets the yard; the eye's level (the yard's perspective). */
const YARD = 214;
const EYE_Y = 120;
/** The round tower at the left: its axis and radius. */
const TWX = -24;
const TWR = 96;

/** The block: its front face, how far its top's back edge is shifted right and up (its depth on screen). */
const BF = { x0: 140, x1: 404, y0: 216, y1: 274 };
const BKX = 34;
const BKY = 30;
/** Where the blade's plane (half way back) meets the block's top. */
const CUT_Y = BF.y0 - BKY / 2;
/** The neck notch: a half-round scoop across the top at the front edge. */
const NOTCH = { x: 184, r: 26 };

/** The axe, whole and in profile: the eye's middle, the haft's direction (up and right, a strong diagonal), the
 *  blade's (down and a little right, its edge bitten into the block at a slant). */
const E: [number, number] = [205, 110];
const HD: [number, number] = [0.891, -0.454];
const BD: [number, number] = [0.454, 0.891];
/** The haft's radius at the eye and its length from the eye to the end of its knob. */
const HAFT_R = 7.4;
const HAFT_L = 164;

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
/** A hex colour as RGB, parsed once per colour (the painters call it per pixel; the arrays are shared, never changed). */
const HEX = new Map<string, RGB>();
const hex = (h: string): RGB => {
  let c = HEX.get(h);
  if (!c) {
    const n = parseInt(h.slice(1), 16);
    c = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    HEX.set(h, c);
  }
  return c;
};
const lerp3 = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const norm3 = (v: [number, number, number]): [number, number, number] => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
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

/** A polygon's signed distance (negative inside) and the outward normal of its nearest edge. */
function polyDist(pts: [number, number][], x: number, y: number): { d: number; nx: number; ny: number } {
  let best = 1e9;
  let nx = 0;
  let ny = 0;
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [ax, ay] = pts[j];
    const [bx, by] = pts[i];
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside;
    const ex = bx - ax;
    const ey = by - ay;
    const t = sat(((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey || 1));
    const px = ax + ex * t - x;
    const py = ay + ey * t - y;
    const dd = px * px + py * py;
    if (dd < best) {
      best = dd;
      const l = Math.hypot(ex, ey) || 1;
      nx = ey / l;
      ny = -ex / l;
    }
  }
  return { d: inside ? -Math.sqrt(best) : Math.sqrt(best), nx, ny };
}

// ——— the yard ———

/** The sky, the far parapet, the round tower and the yard, pixel by pixel: a cold dawn sky warming to the sun in its
 *  crenel, thin cloud lit gold from below near it; the parapet's backlit face in cold blue with a gold lip on its walk and
 *  merlons; the tower's ashlar in the sky's cold fill with the sun's rim down its right limb and an arrow slit; the wet
 *  setts of the yard in perspective, the sun's streak down them and the block's long shadow thrown towards us. */
function yardPx(x: number, y: number, o: Float32Array): void {
  // the tower first (it's nearest of these)
  const tw = (x - TWX) / TWR;
  const towerBase = 240 + 3 * Math.sin(x * 0.05);
  if (tw < 1 && y < towerBase) {
    tower(y, tw, towerBase, o);
    return;
  }
  if (y < WALL_TOP) {
    // a merlon?
    const m = (((x - SUN.x - 7) % CREN) + CREN) % CREN;
    if (y > WALL_TOP - MERLON && m < CREN - 13) {
      wall(x, y, m, o);
      return;
    }
    sky(x, y, o);
    return;
  }
  if (y < YARD) {
    wall(x, y, -1, o);
    return;
  }
  setts(x, y, o);
}

function sky(x: number, y: number, o: Float32Array): void {
  const t = y / WALL_TOP;
  let c = lerp3(hex('#121e34'), hex('#3a5276'), smooth(0, 0.75, t));
  c = lerp3(c, hex('#8a96aa'), smooth(0.55, 1, t) * 0.8);
  const ds = Math.hypot((x - SUN.x) * 0.7, y - SUN.y);
  // the dawn glow: a wide rose-amber band along the parapet, a hot core round the sun
  c = lerp3(c, hex('#d8906a'), Math.exp(-ds / 200) * smooth(0.2, 1, t) * 0.6);
  c = lerp3(c, hex('#ffcc88'), Math.exp(-ds / 70) * 0.85);
  // thin cloud streaks, lit gold from below near the sun, grey-violet away from it
  const band = fbm(x * 0.006, y * 0.05, 4);
  const cl = smooth(0.55, 0.75, band) * smooth(20, 60, y) * (1 - smooth(120, 150, y));
  const lit = Math.exp(-Math.hypot(x - SUN.x, y - SUN.y) / 140);
  const under = smooth(0.62, 0.85, fbm(x * 0.006, (y + 2.5) * 0.05, 4)) < cl ? 1 : 0.4;
  c = lerp3(c, lerp3(hex('#4a4a66'), hex('#ffb070'), lit * under), cl * 0.8);
  // the sun's disc
  const sd = Math.hypot(x - SUN.x, y - SUN.y);
  c = lerp3(c, hex('#fff8e4'), 1 - smooth(SUN.r - 1, SUN.r + 1, sd));
  put(o, c);
}

/** The far parapet's face (m < 0) or a merlon (m: across it): backlit stone, cold, the walk's lip and the merlons'
 *  tops and sun-side edges lit gold. */
function wall(x: number, y: number, m: number, o: Float32Array): void {
  const gy = (y - WALL_TOP + 40) / 12;
  const row = Math.floor(gy);
  const cu = (x + hash(row, 1) * 30) / (24 + 10 * hash(row, 2));
  const mortar = Math.max(smooth(0.8, 1, Math.abs((gy % 1) - 0.5) * 2), smooth(0.88, 1, Math.abs((cu % 1) - 0.5) * 2));
  let c = lerp3(hex('#2c3a54'), hex('#364460'), hash(Math.floor(cu), row));
  c = lerp3(c, hex('#1e2a40'), mortar * 0.35);
  c = c.map((v) => v * (0.88 + 0.24 * fbm(x * 0.05, y * 0.07, 3))) as RGB;
  // the dawn haze over the far wall: paler and cooler high up, along the walk
  c = lerp3(c, hex('#5a6a88'), (1 - smooth(WALL_TOP, WALL_TOP + 50, y)) * 0.3);
  const ds = Math.hypot(x - SUN.x, y - SUN.y);
  const near = Math.exp(-ds / 90);
  // backlit: the face is in its own shadow, only a little warm haze near the sun, cold away
  c = c.map((v) => v * 0.72) as RGB;
  c = lerp3(c, hex('#5a4a4e'), near * 0.3);
  if (m >= 0) {
    // the merlon: its top and the edge towards the sun lit
    const top = 1 - smooth(0, 2.2, y - (WALL_TOP - MERLON));
    const side = x < SUN.x ? 1 - smooth(0, 2, CREN - 13 - m) : 1 - smooth(0, 2, m);
    c = lerp3(c, hex('#ffd59a'), Math.max(top * 0.5, side * 0.9) * (0.3 + near * 1.4));
  } else {
    // the walk's lip
    const lip = 1 - smooth(0, 2.5, y - WALL_TOP);
    c = lerp3(c, hex('#ffd59a'), lip * (0.25 + near * 1.3));
    // the face darkens down to the yard, a band of the sun's haze along its foot
    c = c.map((v) => v * (1 - 0.25 * smooth(WALL_TOP, YARD, y))) as RGB;
  }
  put(o, c);
}

/** The round tower: ashlar courses round a cylinder, the cold sky on its front, the sun's rim down its right limb, an
 *  arrow slit with its splay. */
function tower(y: number, tw: number, base: number, o: Float32Array): void {
  const wc = Math.max(-1, Math.min(1, tw));
  const nz = Math.sqrt(1 - wc * wc);
  const a = Math.asin(wc) * TWR;
  const row = Math.floor(y / 17);
  const cu = (a + (row & 1) * 16 + hash(row, 3) * 10) / 32;
  const fy = (y / 17) % 1;
  const fx = cu - Math.floor(cu);
  const joint = Math.max(smooth(0.84, 0.97, Math.abs(fy - 0.5) * 2), smooth(0.9, 0.99, Math.abs(fx - 0.5) * 2));
  const stone = hash(Math.floor(cu), row);
  let c = lerp3(hex('#353e54'), hex('#4a5268'), stone);
  c = lerp3(c, hex('#4a5a4a'), smooth(0.6, 0.85, fbm(a * 0.05, y * 0.04, 3)) * 0.35);
  c = c.map((v) => v * (0.85 + 0.3 * fbm(a * 0.15, y * 0.15, 3))) as RGB;
  // each stone a little pillowed: its top edge catches the sky, its lower edge darker
  const pillow = (fy < 0.5 ? 1 : -1) * smooth(0.25, 0.45, Math.abs(fy - 0.5));
  c = c.map((v) => v * (1 + 0.12 * pillow)) as RGB;
  c = lerp3(c, hex('#1a2030'), joint * 0.75);
  // the cylinder: lit by the cold sky from the front left, falling off to the right; the sun's warm rim on its limb
  const skyK = 0.42 + 0.38 * Math.max(0, nz * 0.8 - wc * 0.4);
  c = c.map((v) => v * skyK) as RGB;
  const rim = smooth(0.8, 0.985, wc) * (1 - joint * 0.5);
  c = lerp3(c, hex('#ffcf90'), rim * 0.85);
  c = lerp3(c, hex('#8a6a5a'), smooth(0.4, 0.8, wc) * 0.25);
  // the arrow slit and its splay
  const sx = Math.abs(a + 22);
  if (y > 58 && y < 128 && sx < 10) {
    const k = 1 - smooth(8, 10, sx);
    const slit = 1 - smooth(1.5, 2.8, sx);
    c = lerp3(c, lerp3(hex('#2a3044'), hex('#06080c'), slit), k * (0.6 + 0.4 * slit));
    if (y < 64 || y > 122) c = lerp3(c, hex('#1a2030'), k * 0.5);
  }
  // the yard's damp at its foot
  c = c.map((v) => v * (1 - 0.35 * smooth(base - 26, base, y))) as RGB;
  // its silhouette's ink
  const ink = smooth(0.985, 1.0, wc);
  c = lerp3(c, hex('#0a0e16'), ink * 0.8);
  put(o, c);
}

/** The block's long shadow on the yard (towards us, away from the sun): 1 inside it. */
function blockShadow(x: number, y: number): number {
  if (y < BF.y1 - 4) return 0;
  const k = (y - SUN.y) / (BF.y1 - SUN.y);
  const xl = SUN.x + (BF.x0 + 6 - SUN.x) * k;
  const xr = SUN.x + (BF.x1 + BKX - 2 - SUN.x) * k;
  const soft = 2 + (y - BF.y1) * 0.25;
  return smooth(xl - soft, xl + soft, x) * (1 - smooth(xr - soft, xr + soft, x));
}

/** The yard's wet setts in perspective: rows of granite blocks, dark joints holding water, each block domed, the sun's
 *  glare streaking down the wet stones towards us, the block's shadow. */
function setts(x: number, y: number, o: Float32Array): void {
  const z = y - EYE_Y;
  const gy = 820 / z;
  const gx = ((x - 300) / z) * 6.2;
  const row = Math.floor(gy);
  const fy = gy - row;
  const cu = gx + (row & 1) * 0.5 + hash(row, 9) * 0.3;
  const col = Math.floor(cu);
  const fx = cu - col;
  const st = hash(col, row);
  const jw = 0.08;
  const jx = 1 - smooth(0, jw, Math.min(fx, 1 - fx));
  const jy = 1 - smooth(0, jw * 1.4, Math.min(fy, 1 - fy));
  const joint = Math.max(jx, jy);
  let c = lerp3(hex('#2e3a4e'), hex('#46526a'), st);
  c = c.map((v) => v * (0.85 + 0.3 * fbm(x * 0.1, y * 0.2, 2))) as RGB;
  // the dome: the far edge of each block (towards the sun) catches light
  const domeY = (0.5 - fy) * 2;
  const domeX = (fx - 0.5) * 2;
  const facing = smooth(0.1, 0.9, domeY) * (1 - joint);
  // the sun's glare streak on the wet stone below it, widening towards us
  const spread = 14 + (y - YARD) * 0.55;
  const streak = Math.exp(-(((x - SUN.x + (y - YARD) * 0.12) / spread) ** 2)) * (1 - smooth(YARD, 300, y) * 0.4);
  const wet = 0.6 + 0.4 * smooth(0.3, 0.7, fbm(x * 0.04, y * 0.08, 2));
  const sh = blockShadow(x, y);
  c = c.map((v) => v * (0.75 + 0.25 * facing)) as RGB;
  c = lerp3(c, hex('#ffcf8a'), streak * wet * (0.25 + 0.75 * facing) * 0.9 * (1 - sh));
  c = lerp3(c, hex('#ffe8c0'), streak * wet * facing * smooth(0.6, 0.95, 1 - Math.abs(domeX)) * 0.5 * (1 - sh));
  // the cold sky's sheen on the wet tops elsewhere
  c = lerp3(c, hex('#7a8aa8'), facing * 0.18 * (1 - streak));
  // water in the joints: dark, with the sky in it
  c = lerp3(c, lerp3(hex('#121a28'), hex('#ffcf8a'), streak * 0.5 * (1 - sh)), joint * 0.85);
  // the block's shadow and the far yard's haze
  c = c.map((v) => v * (1 - 0.6 * sh)) as RGB;
  c = lerp3(c, hex('#5a6a86'), (1 - smooth(YARD, YARD + 22, y)) * 0.35);
  put(o, c);
}

// ——— the block ———

/** The oak block pixel by pixel: its front face (long grain, checks, two iron straps, in the cold shade), its top (lit
 *  gold by the low sun grazing it, old cuts across it), its right end (end grain, rings, radial checks), the neck notch scooped across
 *  the top at the front edge; worn rounded arrises catching the light; an ink line round it. */
function blockPx(x: number, y: number, o: Float32Array): void {
  const { x0, x1, y0, y1 } = BF;
  // which face: the top's depth fraction s (0 at the front edge … 1 at the back)
  const s = (y0 - y) / BKY;
  let face: 'front' | 'top' | 'end' | '' = '';
  if (y >= y0 && y <= y1 && x >= x0 && x <= x1) face = 'front';
  if (s > 0 && s <= 1) {
    const xa = x0 + s * BKX;
    const xb = x1 + s * BKX;
    if (x >= xa && x <= xb) face = 'top';
  }
  // the right end (the box is seen from a little right of it): between the front's right edge and the back's
  if (!face && x > x1 && x <= x1 + BKX) {
    const se = (x - x1) / BKX;
    if (y <= y1 - se * BKY && y >= y0 - se * BKY) face = 'end';
  }
  if (!face) return;
  // the notch: a half round across the top (its axis running back), open at the front edge
  const nx = NOTCH.x + Math.max(0, Math.min(1, s)) * BKX;
  const inNotchTop = face === 'top' && Math.abs(x - nx) < NOTCH.r;
  const fr = Math.hypot(x - NOTCH.x, y - y0);
  const inNotchFront = face === 'front' && fr < NOTCH.r && y >= y0;
  let c: RGB;
  if (inNotchTop || inNotchFront) {
    // inside the scoop: its left wall faces the sun (lit warm), its bottom and right wall in shade, polished by use
    const lx = inNotchTop ? (x - nx) / NOTCH.r : (x - NOTCH.x) / NOTCH.r;
    const depth = inNotchFront ? Math.sqrt(Math.max(0, 1 - lx * lx)) * NOTCH.r - (y - y0) : 0;
    c = lerp3(hex('#120a06'), hex('#2e1e12'), smooth(-1, 0.3, -lx));
    const lit = smooth(-0.9, -0.2, -lx) * (inNotchTop ? 0.9 : 0.5);
    c = lerp3(c, hex('#a86a3a'), lit * 0.35);
    c = c.map((v) => v * (0.55 + 0.45 * (inNotchTop ? 1 - s * 0.3 : 0.5))) as RGB;
    // its far rim (where it meets the back of the top) catches the sun
    if (inNotchTop) {
      const rimB = smooth(0.78, 0.98, s) * smooth(-0.8, 0.3, -lx);
      c = lerp3(c, hex('#ffd59a'), rimB * 0.8);
      // the scoop's own edge on the top's surface (its lip, worn round and lit)
      const lip = smooth(0.9, 0.99, Math.abs(lx));
      c = lerp3(c, hex('#ffc890'), lip * (lx < 0 ? 0.25 : 0.85));
    } else {
      // through the front opening: the scoop's floor running back, dark at its bottom
      c = c.map((v) => v * (0.6 + 0.4 * smooth(0, NOTCH.r, depth))) as RGB;
      const lip = smooth(NOTCH.r - 2.2, NOTCH.r - 0.3, fr);
      c = lerp3(c, hex('#d8965a'), lip * 0.75);
    }
    c = c.map((v) => v * (1 + (fbm(x * 0.3, y * 0.6, 2) - 0.5) * 0.2)) as RGB;
    put(o, c);
    return;
  }
  if (face === 'front') {
    // long grain along the block, warped, checks (dark splits), straps
    const warp = fbm(x * 0.02, y * 0.05, 3) * 8;
    const grain = Math.sin((y + warp) * 1.6 + fbm(x * 0.01, y * 0.2, 2) * 6);
    c = lerp3(hex('#1e140c'), hex('#44301e'), 0.5 + 0.5 * grain);
    c = lerp3(c, hex('#5e3e26'), smooth(0.6, 0.8, fbm(x * 0.05, y * 0.4, 3)) * 0.5);
    // medullary flecks (oak's silver figure)
    c = lerp3(c, hex('#7a5a3e'), smooth(0.82, 0.92, vnoise(x * 0.5, y * 2.2)) * 0.4);
    // checks: a few long dark splits
    for (const [cy, cx0, cx1, w] of [
      [232, 250, 340, 1.2],
      [254, 140, 230, 0.9],
      [220, 350, 410, 0.8],
    ] as const) {
      if (x > cx0 && x < cx1) {
        const yy = cy + 3 * Math.sin(x * 0.07) + (x - cx0) * 0.03;
        const tap = Math.sin(((x - cx0) / (cx1 - cx0)) * Math.PI);
        const d = Math.abs(y - yy);
        c = lerp3(c, hex('#0c0604'), (1 - smooth(w * tap * 0.6, w * tap + 0.4, d)) * 0.9);
        if (y < yy && d < w * tap + 1.6) c = lerp3(c, hex('#7a5232'), 0.4 * tap);
      }
    }
    // lit only by the cold sky and a little warm bounce off the yard's streak at its right
    const fall = 0.36 + 0.16 * smooth(y1, y0, y);
    c = c.map((v, i) => v * fall * [0.9, 0.97, 1.15][i]) as RGB;
    c = lerp3(c, hex('#6a4a34'), smooth(330, 404, x) * smooth(y0 + 20, y1, y) * 0.25);
    // the worn top arris: rounded, catching the sun
    const arr = 1 - smooth(0, 4, y - y0);
    c = lerp3(c, hex('#e0a060'), arr * arr * (0.35 + 0.5 * smooth(200, 404, x)));
    // darker towards the ground (occlusion)
    c = c.map((v) => v * (1 - 0.45 * smooth(y1 - 14, y1, y))) as RGB;
  } else if (face === 'top') {
    // long grain on the top too, the low sun grazing it: warm, brighter towards the back and the sun, a sheen
    const u = x - s * BKX;
    const warp = fbm(u * 0.02, s * 3, 3) * 0.12;
    const grain = Math.sin((s + warp) * 38 + fbm(u * 0.015, s * 4, 2) * 5);
    c = lerp3(hex('#30201a'), hex('#46301e'), 0.5 + 0.5 * grain);
    c = lerp3(c, hex('#24160e'), smooth(0.55, 0.85, fbm(u * 0.04, s * 6, 3)) * 0.6);
    // the grain's open pores catching the grazing light in fine streaks
    c = lerp3(c, hex('#c88a50'), smooth(0.75, 0.95, vnoise(u * 0.12, s * 70)) * (0.15 + 0.4 * s));
    const ds = Math.hypot(x - SUN.x, y - SUN.y);
    const sunK = Math.exp(-ds / 160);
    const lit = 0.3 + 0.55 * s * s + 0.9 * sunK;
    c = c.map((v, i) => v * lit * [1.05, 1.0, 0.95][i]) as RGB;
    // the glare off the worn top towards the sun
    c = lerp3(c, hex('#ffd8a0'), Math.pow(sunK, 1.8) * 0.5 * (0.6 + 0.4 * grain));
    // old cuts across the top: short dark slits with a lit lip
    for (let i = 0; i < 7; i++) {
      const cs = 0.15 + hash(i, 4) * 0.75;
      const cx = BF.x0 + 70 + hash(i, 5) * 180 + cs * BKX;
      const half = 10 + hash(i, 6) * 18;
      if (Math.abs(x - cx) < half) {
        const yy = y0 - cs * BKY + (x - cx) * 0.04;
        const d = y - yy;
        const tap = 1 - ((x - cx) / half) ** 2;
        if (Math.abs(d) < 0.9 * tap) c = lerp3(c, hex('#1a0c06'), 0.85 * tap);
        else if (d > 0 && d < 2 * tap) c = lerp3(c, hex('#ffd08a'), 0.35 * tap);
      }
    }
    // the back arris: the sun's rim
    c = lerp3(c, hex('#ffe2b0'), smooth(0.88, 1, s) * (0.35 + 0.8 * sunK));
  } else {
    // the right end: end grain, rings round a pith a little low of its middle, a pale band of sapwood near the faces,
    // radial checks splitting out from the pith; in the cold fill, its top arris lit by the sun
    const se = (x - x1) / BKX;
    const ey = y + se * BKY;
    const ux = (se - 0.55) * 62;
    const uy = ey - (y0 + y1) / 2 - 6;
    const r = Math.hypot(ux, uy) + (fbm(ux * 0.08, uy * 0.08, 2) - 0.5) * 4;
    const ring = Math.sin(r * 1.25);
    c = lerp3(hex('#6a4c30'), hex('#9a7248'), 0.5 + 0.5 * ring);
    c = lerp3(c, hex('#3a2616'), smooth(0.75, 1, ring) * 0.5);
    // the pith and the heart's darker core
    c = lerp3(c, hex('#4a3020'), (1 - smooth(4, 16, r)) * 0.5);
    // radial checks: dark splits running out from the pith, widening outwards
    const ang = Math.atan2(uy, ux);
    for (const ca of [-2.3, -0.6, 1.1, 2.6]) {
      const da = Math.abs(((ang - ca + Math.PI * 3) % TAU) - Math.PI);
      const wdt = 0.02 + r * 0.0025;
      c = lerp3(c, hex('#120804'), (1 - smooth(wdt, wdt * 2.2, da)) * smooth(3, 10, r) * 0.9);
    }
    // the cold fill, a little warm bounce from the sunlit yard low down, a lit top arris, darker into its corners
    c = c.map((v, i) => v * (0.62 + 0.12 * (1 - se)) * [0.9, 0.96, 1.1][i]) as RGB;
    c = lerp3(c, hex('#8a6440'), smooth(y0 + 20, y1, ey) * 0.15);
    c = lerp3(c, hex('#ffcf90'), (1 - smooth(0, 3, ey - y0)) * 0.7);
    c = lerp3(c, hex('#1a1008'), smooth(0.8, 1, se) * 0.4);
  }
  // the ink line round the block's outline
  const inkFront = face === 'front' ? Math.max(1 - smooth(0.6, 1.3, x - x0), 1 - smooth(0.6, 1.3, y1 - y)) * 1 + (1 - smooth(0.3, 0.9, x1 - x)) * 0.5 : 0;
  const inkTop = face === 'top' ? Math.max(1 - smooth(0.6, 1.3, x1 + s * BKX - x), 1 - smooth(0.04, 0.07, 1 - s)) : 0;
  const inkEnd = face === 'end' ? Math.max(1 - smooth(0.6, 1.3, x1 + BKX - x), 1 - smooth(0.6, 1.3, y1 - (x - x1) / BKX * BKY - y)) : 0;
  c = lerp3(c, hex(INK), Math.max(inkFront, inkTop, inkEnd) * 0.85);
  put(o, c);
}

// ——— the axe ———

/** The cutting edge: a convex arc from the toe (-q, sunk in the wood) round to the beard's tip (+q, standing out). */
const EDGE_A: [number, number] = [98, -23];
const EDGE_C: [number, number] = [119, 18];
const EDGE_B: [number, number] = [87, 62];
const EDGE_PTS: [number, number][] = Array.from({ length: 61 }, (_, i) => {
  const t = i / 60;
  const a = (1 - t) * (1 - t);
  const b = 2 * t * (1 - t);
  const c = t * t;
  return [a * EDGE_A[0] + b * EDGE_C[0] + c * EDGE_B[0], a * EDGE_A[1] + b * EDGE_C[1] + c * EDGE_B[1]] as [number, number];
});
/** The axe head's outline in its own frame (p along BD from the eye towards the edge, q along HD towards the haft's
 *  end), seen flat in profile: a square poll behind the eye, the eye's thick collar with its ears, a narrow neck, the
 *  straight top line out to the toe, the crescent edge, and the long beard hooking back towards the haft. */
const HEAD_PTS: [number, number][] = [
  [-22, -11],
  [-12, -11.5],
  [-10, -15],
  [10, -15],
  [13, -10],
  [36, -9],
  [60, -12],
  [80, -16.5],
  ...EDGE_PTS,
  [80, 57],
  [70, 45],
  [58, 30],
  [46, 18.5],
  [36, 12],
  [14, 10.5],
  [10, 15],
  [-10, 15],
  [-12, 11.5],
  [-22, 11],
  [-24, 8],
  [-24, -8],
];
/** Distance to the edge's curve. */
function edgeDist(p: number, q: number): number {
  let best = 1e9;
  for (let i = 1; i < EDGE_PTS.length; i++) {
    const [ax, ay] = EDGE_PTS[i - 1];
    const [bx, by] = EDGE_PTS[i];
    const ex = bx - ax;
    const ey = by - ay;
    const t = sat(((p - ax) * ex + (q - ay) * ey) / (ex * ex + ey * ey));
    best = Math.min(best, Math.hypot(ax + ex * t - p, ay + ey * t - q));
  }
  return best;
}
const toLocal = (x: number, y: number): [number, number] => {
  const dx = x - E[0];
  const dy = y - E[1];
  return [dx * BD[0] + dy * BD[1], dx * HD[0] + dy * HD[1]];
};
const toCard = (p: number, q: number): [number, number] => [E[0] + BD[0] * p + HD[0] * q, E[1] + BD[1] * p + HD[1] * q];
/** The sun's direction in the axe's own frame (for the rims). */
const SUN_L = ((): [number, number] => {
  const [p, q] = toLocal(SUN.x, SUN.y);
  const l = Math.hypot(p, q);
  return [p / l, q / l];
})();
/** The eye's collar: the thick boss round the haft (p from -10 to 12; its ears reach |q| 15). */
const inCollar = (p: number): number => (1 - smooth(10.5, 12.5, p)) * (1 - smooth(-11.5, -9.5, -p));

/** The axe head pixel by pixel, in profile: dark forged steel (the collar and poll forge-black with scale, the cheek a
 *  darker blued grey with the cold sky's soft sweep across it and hammer dimples), a narrow polished bevel along the
 *  edge, the edge itself a thin white-gold line, the sun's rim round the outline facing it, the ink line elsewhere;
 *  only what stands above the wood. */
function headPx(x: number, y: number, o: Float32Array): void {
  if (y > CUT_Y + 0.8) return;
  const [p, q] = toLocal(x, y);
  if (p < -26 || p > 122 || q < -18 || q > 66) return;
  const { d, nx, ny } = polyDist(HEAD_PTS, p, q);
  if (d > 0.7) return;
  const a = (1 - smooth(-0.7, 0.7, d)) * (1 - smooth(CUT_Y - 0.6, CUT_Y + 0.6, y));
  const ed = edgeDist(p, q);
  const BEV = 8;
  const bevel = 1 - smooth(BEV - 1, BEV + 0.6, ed);
  // the cheek: a flat plate facing us; it shows the dark yard in front and, high up, a soft sweep of the cold sky
  // (smooth, no horizon), a little warmer towards the beard on the sun's side
  const sweep = Math.exp(-(((p * 0.55 - q * 0.85 - 30) / 26) ** 2));
  let c = lerp3(hex('#0b0e15'), hex('#1c2432'), smooth(70, 10, q) * 0.6 + 0.2);
  c = lerp3(c, hex('#3e5070'), sweep * 0.4);
  c = lerp3(c, hex('#6a5a4e'), smooth(25, 60, q) * smooth(40, 85, p) * 0.3);
  // forge texture and grinding streaks running towards the edge
  c = c.map((v) => v * (0.86 + 0.26 * fbm(p * 0.25, q * 0.06, 3))) as RGB;
  // hammer dimples: small dents, a dark side and a lit side
  {
    const gu = p * 0.16;
    const gv = q * 0.16;
    const iu = Math.floor(gu);
    const iv = Math.floor(gv);
    let dm = 9;
    let ox = 0;
    let oy = 0;
    for (let j = -1; j <= 1; j++)
      for (let i = -1; i <= 1; i++) {
        const cx = iu + i + hash(iu + i, iv + j);
        const cy = iv + j + hash(iv + j + 7, iu + i);
        const dd = Math.hypot(gu - cx, gv - cy);
        if (dd < dm) {
          dm = dd;
          ox = gu - cx;
          oy = gv - cy;
        }
      }
    const dent = (1 - smooth(0.15, 0.4, dm)) * (1 - bevel) * 0.6;
    const sideK = (ox * SUN_L[0] + oy * SUN_L[1]) / (dm || 1);
    c = c.map((v) => v * (1 - dent * 0.16 * sideK)) as RGB;
  }
  // the neck's swage: the thick collar steps down into the cheek (a curved lip, lit on its sky side, a shadow beyond)
  const sw = 30 + 0.012 * q * q;
  c = c.map((v) => v * (1 - 0.35 * (1 - smooth(0, 5, p - sw)) * smooth(-2, 0, p - sw))) as RGB;
  c = lerp3(c, hex('#8a9ab4'), (1 - smooth(0, 1.4, Math.abs(p - sw + 1.2))) * 0.45);
  // the collar and poll: forge-black, scaled, rounded over the haft (a cylinder round the q axis: its upper face catches
  // the sky, its lower face dark), its ears and its rim lit
  const coll = Math.max(inCollar(p), 1 - smooth(-12, -9.5, p));
  if (coll > 0) {
    const th = Math.max(-1, Math.min(1, q / 15));
    let k = lerp3(hex('#0b0e13'), hex('#3a4558'), sat(0.45 - th * 0.55));
    k = lerp3(k, hex('#1c1410'), smooth(0.55, 0.8, fbm(p * 0.18, q * 0.18, 3)) * 0.5);
    k = k.map((v) => v * (0.85 + 0.3 * fbm(p * 0.6, q * 0.6, 2))) as RGB;
    // the collar's edge: a bevelled ring, bright on the sky side, dark on the far side
    const ringD = Math.min(Math.abs(p - 11.5), Math.abs(p + 10.5));
    const ring = (1 - smooth(0.4, 1.6, ringD)) * inCollar(p);
    k = lerp3(k, p > 0 ? hex('#c8d4e8') : hex('#020305'), ring * 0.85);
    c = lerp3(c, k, coll);
  }
  // the bevel: polished, bright, fine grind lines along the edge, rising to white-gold at the edge itself
  if (bevel > 0) {
    const grind = 0.9 + 0.1 * fbm(q * 0.7, ed * 0.4, 2);
    let bc = lerp3(hex('#5a6880'), hex('#dfe6f0'), smooth(BEV, 2, ed)).map((v) => v * grind) as RGB;
    const warm = 0.35 + 0.65 * smooth(0, 60, q);
    bc = lerp3(bc, hex('#ffd890'), warm * smooth(4, 1, ed) * 0.6);
    c = lerp3(c, bc, bevel);
    // the bevel's shoulder: a crisp dark line where it meets the cheek
    c = lerp3(c, hex('#07090d'), (1 - smooth(0, 0.9, Math.abs(ed - BEV))) * 0.75);
    // the edge: a thin white-gold line
    c = lerp3(c, hex('#fffaea'), 1 - smooth(0.7, 2.1, ed));
  }
  // the sun's rim round the outline facing it (strongest along the beard's hook and the edge's upper run)
  const facing = sat(nx * SUN_L[0] + ny * SUN_L[1]);
  const rimW = 1 - smooth(0.2, 2.2, -d);
  const rimK = rimW * facing * (0.7 + 0.5 * smooth(0, 50, q));
  c = lerp3(c, hex('#ffe8bc'), Math.min(1, rimK * 1.3));
  // the ink line round it (none on the edge, where it burns)
  c = lerp3(c, hex(INK), (1 - smooth(0.2, 1.1, -d)) * (1 - Math.min(1, rimK)) * (1 - smooth(3, 1, ed)) * 0.95);
  put(o, c, a);
}

/** The haft's radius along it (q from the eye): it swells a little into the eye, runs slim, and ends in a knob. */
const haftR = (q: number): number => HAFT_R - 1.2 * smooth(16, 70, q) + 2.4 * smooth(HAFT_L - 16, HAFT_L - 5, q) * (1 - smooth(HAFT_L - 4, HAFT_L, q) * 0.25);

/** The haft pixel by pixel, in profile: a long ash haft from the eye up to the top right, straight grain, the cold
 *  fill on our side and the sun's gold rim down its upper edge; a leather grip wound near its end and a turned knob;
 *  its end standing out past the head's top line, a black iron wedge driven down it; a shadow where it enters the
 *  collar. */
function haftPx(x: number, y: number, o: Float32Array): void {
  const [p, q] = toLocal(x, y);
  if (q < -25 || q > HAFT_L + 1) return;
  const r = haftR(q);
  const w = p / r;
  // the end of the haft, rounded
  const endD = q > HAFT_L - 6 ? Math.hypot(p / r, (q - (HAFT_L - 6)) / 7) : 0;
  const topD = q < -18 ? Math.hypot(p / r, (q + 18) / 6) : 0;
  if (Math.abs(w) > 1.05 || endD > 1.05 || topD > 1.05) return;
  const wc = Math.max(-1, Math.min(1, w));
  const nz = Math.sqrt(1 - wc * wc);
  // ash: pale straight grain, a little figure
  const grain = Math.sin(q * 0.06 + wc * 5 + fbm(q * 0.02, wc * 2, 2) * 4);
  let c = lerp3(hex('#8a6a46'), hex('#b08a5c'), 0.5 + 0.5 * grain);
  c = c.map((v) => v * (0.9 + 0.2 * fbm(q * 0.3, wc * 3, 2))) as RGB;
  // the grip: dark leather wound round, near the end
  if (q > HAFT_L - 58 && q < HAFT_L - 16) {
    const wind = Math.sin((q - p * 0.8) * 0.8);
    let lc = lerp3(hex('#2e1a10'), hex('#5a3422'), 0.5 + 0.5 * wind);
    lc = lerp3(lc, hex('#0c0604'), smooth(0.7, 0.95, Math.abs(wind)) * 0.6);
    c = lc;
  }
  // the knob: a darker turned end
  if (q > HAFT_L - 16) c = lerp3(c, hex('#5a3c24'), 0.6);
  // the light: our side in the cold fill, the sun's side (towards the sun in the haft's own frame) rimmed gold
  const sunSide = SUN_L[0] > 0 ? 1 : -1;
  const fill = 0.42 + 0.3 * nz;
  c = c.map((v, i) => v * fill * [0.92, 0.97, 1.12][i]) as RGB;
  const lit = smooth(0.45, 0.95, wc * sunSide);
  const nearSun = 0.6 + 0.7 * Math.exp(-Math.hypot(x - SUN.x, y - SUN.y) / 140);
  c = lerp3(c, hex('#ffd89a'), lit * nearSun * 0.9);
  // a soft varnish streak down it
  c = lerp3(c, hex('#d8c8b0'), Math.exp(-(((wc - 0.2 * sunSide) / 0.14) ** 2)) * 0.18);
  // the end standing out past the head: end grain, the wedge's black iron down its middle
  if (q < -14.5) {
    let e = lerp3(hex('#7a5a3a'), hex('#a8845a'), 0.5 + 0.5 * Math.sin(Math.abs(p) * 1.4));
    e = e.map((v, i) => v * 0.7 * [0.92, 0.97, 1.12][i]) as RGB;
    e = lerp3(e, hex('#14161c'), 1 - smooth(0.9, 1.8, Math.abs(p)));
    c = lerp3(c, e, 0.85);
  }
  // the sun's rim brightest where the haft leaves the collar (the junction reads)
  c = lerp3(c, hex('#ffe6b8'), lit * (1 - smooth(22, 48, q)) * smooth(14, 18, q) * 0.6);
  // the shadow where it goes into the collar
  c = c.map((v) => v * (1 - 0.6 * (1 - smooth(15, 21, q)) * smooth(13, 15, q))) as RGB;
  // ink at its sides and round its ends (less on the lit side)
  const edgeK = Math.max(smooth(0.82, 1.0, Math.abs(w)), smooth(0.8, 1, endD), smooth(0.75, 1, topD));
  c = lerp3(c, hex(INK), edgeK * 0.95 * (1 - lit * 0.6));
  const al = 1 - Math.max(smooth(1.0, 1.05, Math.abs(w)), smooth(1.0, 1.05, endD), smooth(1.0, 1.05, topD));
  put(o, c, al);
}

/** Where the blade bites the wood: a dark slit along the cut, the wood's lips raised and splintered, lit gold on the
 *  side facing the sun; a few splinters standing up. */
function bite(ctx: Ctx): void {
  // the blade's span along the cut line
  let xa = 1e9;
  let xb = -1e9;
  for (let x = E[0]; x < E[0] + 140; x += 0.5) {
    const [p, q] = toLocal(x, CUT_Y);
    if (polyDist(HEAD_PTS, p, q).d < 0) {
      xa = Math.min(xa, x);
      xb = Math.max(xb, x);
    }
  }
  if (xa > xb) return;
  ctx.save();
  ctx.lineCap = 'round';
  // the slit, a little longer than the blade (the wood opened round it)
  ctx.strokeStyle = rgba('#060302', 0.95);
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(xa - 7, CUT_Y + 0.6);
  ctx.lineTo(xb + 7, CUT_Y + 0.6);
  ctx.stroke();
  // the near lip, raised: a lit ridge just in front of the slit
  ctx.strokeStyle = rgba('#e0a462', 0.8);
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(xa - 6, CUT_Y + 2.8);
  ctx.quadraticCurveTo((xa + xb) / 2, CUT_Y + 4.2, xb + 6, CUT_Y + 2.6);
  ctx.stroke();
  // splinters standing up off the far lip
  ctx.fillStyle = '#c88a4e';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.7;
  for (const [sx, h, lean] of [
    [xa - 4, 7, -0.5],
    [xa + 7, 5, -0.2],
    [xb - 5, 6, 0.3],
    [xb + 4, 8, 0.6],
  ] as const) {
    ctx.beginPath();
    ctx.moveTo(sx - 1.6, CUT_Y);
    ctx.lineTo(sx + lean * h, CUT_Y - h);
    ctx.lineTo(sx + 1.6, CUT_Y);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

// ——— the raven ———

/** Where it stands: its feet on the block's top at the far right corner, clear of the axe. */
const PERCH: [number, number] = [408, 198];
/** The raven's size (its own units to card units). */
const RS = 0.92;
/** A closed Catmull-Rom spline through `k`, `n` points a span. */
function spline(k: [number, number][], n = 8): [number, number][] {
  const out: [number, number][] = [];
  const m = k.length;
  for (let i = 0; i < m; i++) {
    const p0 = k[(i - 1 + m) % m];
    const p1 = k[i];
    const p2 = k[(i + 1) % m];
    const p3 = k[(i + 2) % m];
    for (let j = 0; j < n; j++) {
      const t = j / n;
      const t2 = t * t;
      const t3 = t2 * t;
      const f = (a: number, b: number, c: number, d: number): number =>
        0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  return out;
}
/** The raven's silhouette in its own units (origin at its feet, facing left, leaning in to peck), one outline (Tron's
 *  drawing rule, 2026-12-22): the beak's arched ridge running up into the forehead in one curve, the crown, a thick
 *  neck, the back running up to the cocked tail, the belly, the breast, the shaggy throat (its hackles as points) and
 *  the chin running on out along the lower mandible to the tip. The beak is a zone of it, not a piece laid on it. */
const RAVEN = spline([
  [-61, -29.5],
  [-55.5, -34],
  [-49.5, -38],
  [-43, -42.5],
  [-36, -46],
  [-27, -47],
  [-15, -47],
  [0, -54],
  [18, -58],
  [36, -58],
  [52, -56],
  [64, -58],
  [74, -61],
  [77, -55],
  [66, -48],
  [52, -40],
  [38, -28],
  [22, -18],
  [6, -14],
  [-10, -14],
  [-22, -16],
  [-30, -14],
  [-35, -11],
  [-40, -13],
  [-45, -11],
  [-50, -13.5],
  [-57, -13.2],
  [-63.5, -10.8],
  [-70, -8.6],
  [-75, -7],
  [-78, -6.4],
  [-76.2, -11.2],
  [-71.6, -17.8],
  [-66.2, -24.8],
]);
/** The beak's frame: its root (the middle of where the feathers meet it), its line to the tip (BA), and its gape (the
 *  mouth's one line, near side only: from the corner of the mouth to the tip). */
const BEAK_ROOT: [number, number] = [-51.5, -24];
const BA: [number, number] = (() => {
  const dx = -78 - BEAK_ROOT[0];
  const dy = -6.4 - BEAK_ROOT[1];
  const l = Math.hypot(dx, dy);
  return [dx / l, dy / l];
})();
const GAPE = spline(
  [
    [-49.5, -20.5],
    [-57, -17.4],
    [-65, -13.6],
    [-71.5, -10.2],
    [-77, -7],
  ],
  6,
).slice(0, 25);
/** How far along the beak a point is from its root (units; < 0 in the feathers) and across it (+ up over the ridge). */
const beakAt = (lx: number, ly: number): [number, number] => {
  const dx = lx - BEAK_ROOT[0];
  const dy = ly - BEAK_ROOT[1];
  return [dx * BA[0] + dy * BA[1], -dx * BA[1] + dy * BA[0]];
};
/** The folded wing over the body: from the shoulder along the back to the primaries' tips over the tail. */
const WING = spline([
  [-14, -42],
  [4, -50],
  [24, -54],
  [46, -54],
  [68, -57],
  [60, -50],
  [44, -42],
  [24, -32],
  [6, -26],
  [-10, -30],
]);
/** The head (for the beak and eye), the beak's tip just over the block's top, the eye. */
const HEAD_L = { x: -40, y: -31, r: 15 };
const BEAK_L: [number, number] = [-77.5, -6.5];
const toR = (lx: number, ly: number): [number, number] => [PERCH[0] + lx * RS, PERCH[1] + ly * RS];
const HEAD = (() => {
  const [x, y] = toR(HEAD_L.x, HEAD_L.y);
  return { x, y, r: HEAD_L.r * RS };
})();
const BEAK_TIP = toR(BEAK_L[0], BEAK_L[1]);
/** The sun's direction from the raven (for its rim). */
const SUN_R = ((): [number, number] => {
  const dx = SUN.x - PERCH[0];
  const dy = SUN.y - (PERCH[1] - 30);
  const l = Math.hypot(dx, dy);
  return [dx / l, dy / l];
})();

/** The raven pixel by pixel, one form from one outline: its depth from the distance to the outline (a pillow, rounding
 *  over at the edge), glossy black: the cold sky's blue-violet sheen across its back and the folded wing, tight
 *  highlights, fine feather scallops, the wing's lower edge a crease with a lit lip and its primaries as long dark
 *  blades with a sheen; the sun's gold-white rim round the edges facing it, the ink line elsewhere. */
function ravenPx(x: number, y: number, o: Float32Array): void {
  const lx = (x - PERCH[0]) / RS;
  const ly = (y - PERCH[1]) / RS;
  if (lx < -86 || lx > 82 || ly < -66 || ly > -2) return;
  const B = polyDist(RAVEN, lx, ly);
  if (B.d > 0.9 / RS) return;
  const a = 1 - smooth(-0.6 / RS, 0.6 / RS, B.d);
  // the pillow: deeper inside, rounding over at the outline (the normal turns out towards the outline's)
  const R = 13;
  const k = 1 - sat(-B.d / R);
  const tilt = Math.sqrt(Math.max(0, 1 - (1 - k) ** 2)) * k;
  let n = norm3([B.nx * tilt * 1.4, B.ny * tilt * 1.4, 1]);
  // the body's own roundness top to bottom: its back faces up, its belly down
  const along = sat((ly + 58) / 44);
  n = norm3([n[0], n[1] + (along - 0.55) * 0.9, n[2]]);
  // the wing: its own pillow over the body, its lower edge a crease
  const Wd = polyDist(WING, lx, ly);
  const inWing = 1 - smooth(-0.5, 0.5, Wd.d);
  let crease = 0;
  if (Wd.d < 6 && Wd.d > -4) crease = 1 - smooth(0, 2.2, Math.abs(Wd.d));
  if (inWing > 0) {
    const kw = 1 - sat(-Wd.d / 9);
    const tw = Math.sqrt(Math.max(0, 1 - (1 - kw) ** 2)) * kw;
    const nw = norm3([Wd.nx * tw * 1.2, Wd.ny * tw * 1.2 - 0.25, 1]);
    n = norm3([n[0] + (nw[0] - n[0]) * inWing, n[1] + (nw[1] - n[1]) * inWing, n[2] + (nw[2] - n[2]) * inWing]);
  }
  // feathers: small scallops on the head, neck and breast; long blades on the wing's primaries and the tail
  let fea = 0;
  if (inWing > 0.5 && lx > 30) {
    // primaries: long blades along the wing's run
    const run = (ly + 0.33 * lx) * 0.55;
    const f = run - Math.floor(run);
    fea = smooth(0.0, 0.25, f) * (1 - smooth(0.8, 1, f)) - 0.5;
  } else if (lx > 66 && inWing < 0.5) {
    const run = (ly + 0.34 * lx) * 0.45;
    const f = run - Math.floor(run);
    fea = smooth(0, 0.3, f) * (1 - smooth(0.8, 1, f)) - 0.5;
  } else {
    const sx = inWing > 0.5 ? 0.42 : 0.6;
    const row = Math.floor(lx * sx * 0.55);
    const cu = ly * sx * 0.65 + (row & 1) * 0.5;
    const c = cu - Math.floor(cu) - 0.5;
    const v = lx * sx * 0.55 + 0.5 * Math.sqrt(Math.max(0, 1 - 4 * c * c));
    fea = v - Math.floor(v) - 0.5;
  }
  // the beak: where the feathers end (the root's line bowed forward over the ridge, where the nasal bristles lie along
  // it), smooth horn: no feathers, a broad gloss down its ridge
  const [ba, bc] = beakAt(lx, ly);
  const beak = smooth(-0.5, 1.2, ba - 3.2 * smooth(2, 9, bc));
  fea *= 1 - beak;
  // black, the wing a touch lighter (its coverts)
  let R0 = 13 + 4 * inWing;
  let G0 = 13 + 4 * inWing;
  let B0 = 18 + 6 * inWing;
  // the cold sky's sheen: blue-violet on what faces up and towards us, broad and soft
  const skyK = Math.max(0, -n[1] * 0.75 + n[2] * 0.35 - n[0] * 0.15);
  const irid = 0.5 + 0.5 * Math.sin(n[0] * 3 + n[1] * 4 + lx * 0.04);
  const sk = skyK * skyK * (0.9 + 0.25 * fea) * (1 - 0.72 * beak);
  R0 += (26 + 16 * irid) * sk;
  G0 += (30 + 4 * irid) * sk;
  B0 += (62 + 14 * (1 - irid)) * sk;
  // the gloss: tight highlights from the sky above and in front
  const hv = norm3([-0.15, -0.75, 0.65]);
  const hd = Math.max(0, n[0] * hv[0] + n[1] * hv[1] + n[2] * hv[2]);
  const sp = (Math.pow(hd, 14) * (0.8 + 0.3 * fea) * 0.55 + Math.pow(hd, 50) * 0.45) * (1 - 0.5 * beak);
  R0 += 110 * sp;
  G0 += 130 * sp;
  B0 += 180 * sp;
  // the beak's horn: matt black (darker than the glossy head, so it reads as its own part of the one form), its ridge
  // catching the sky in a long soft streak
  const ridge = beak * (1 - smooth(1.5, 4.5, Math.abs(bc - 5.4 + ba * 0.16))) * (1 - smooth(18, 30, ba));
  R0 += 52 * ridge;
  G0 += 58 * ridge;
  B0 += 82 * ridge;
  // the gape: the mouth's one dark line, near side only, from the corner of the mouth to the tip
  const gp = polyDist(GAPE, lx, ly);
  const gape = (1 - smooth(0.35, 0.95, Math.abs(gp.d))) * smooth(-3, 0, ba);
  R0 *= 1 - 0.85 * gape;
  G0 *= 1 - 0.85 * gape;
  B0 *= 1 - 0.8 * gape;
  // the feathers' edges: a faint darker line
  const fl = 1 - 0.18 * smooth(0.25, 0.5, Math.abs(fea));
  R0 *= fl;
  G0 *= fl;
  B0 *= fl;
  // the wing's lower edge: a dark crease, its lip lit by the sky
  const lip = crease * (Wd.d < 0 ? 1 : 0);
  R0 = R0 * (1 - 0.55 * crease) + 60 * lip;
  G0 = G0 * (1 - 0.55 * crease) + 70 * lip;
  B0 = B0 * (1 - 0.55 * crease) + 110 * lip;
  // the shade under the body: the belly and under the tail go darker
  const under = smooth(-30, -16, ly) * (1 - inWing);
  R0 *= 1 - 0.45 * under;
  G0 *= 1 - 0.45 * under;
  B0 *= 1 - 0.4 * under;
  // the sun's gold-white rim round the outline facing it
  const facing = sat(B.nx * SUN_R[0] + B.ny * SUN_R[1]);
  const rim = (1 - smooth(0.2 / RS, 2.2 / RS, -B.d)) * smooth(0.2, 0.8, facing) * 1.5;
  R0 += 255 * rim;
  G0 += 214 * rim;
  B0 += 150 * rim;
  // a warmer sheen near the rim (the sun through the feather tips)
  const nearRim = (1 - smooth(1, 7, -B.d)) * smooth(0.2, 0.8, facing) * (0.5 + 0.5 * fea);
  R0 += 70 * nearRim;
  G0 += 46 * nearRim;
  B0 += 14 * nearRim;
  // the ink line at the silhouette (none where the rim burns)
  const ink = (1 - smooth(0.2 / RS, 1.1 / RS, -B.d)) * (1 - Math.min(1, rim));
  o[0] = tone(R0 * (1 - ink) + 5 * ink);
  o[1] = tone(G0 * (1 - ink) + 6 * ink);
  o[2] = tone(B0 * (1 - ink) + 10 * ink);
  o[3] = a;
}

/** The legs and feet on the block's top: two scaly black legs down from the belly, three toes forward and one back on
 *  each, the sun on their right sides; a small contact shadow under them. */
function legs(ctx: Ctx): void {
  const [px, py] = PERCH;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  softly(ctx, { x: px - 40, y: py - 8, w: 70, h: 16 }, (c) => {
    c.fillStyle = rgba('#050302', 0.75);
    c.beginPath();
    c.ellipse(px - 6, py + 1, 22, 3.2, 0, 0, TAU);
    c.fill();
  }, 0.4);
  for (const [dx, back] of [
    [7, 1],
    [-6, 0],
  ] as const) {
    const x = px + dx;
    const y0 = py - 15 * RS - 2;
    ctx.strokeStyle = back ? '#0a0a10' : '#14141c';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x + 2.5, y0);
    ctx.lineTo(x, py - 1);
    ctx.stroke();
    // toes: three forward (left), one back
    ctx.lineWidth = 1.8;
    for (const [tx, ty] of [
      [-10, 0.5],
      [-8, 2.4],
      [-6, -0.8],
      [5, 1.2],
    ] as const) {
      ctx.beginPath();
      ctx.moveTo(x, py - 1);
      ctx.quadraticCurveTo(x + tx * 0.6, py - 2 + ty * 0.3, x + tx, py + ty * 0.4);
      ctx.stroke();
    }
    // the sun on the leg's right side
    ctx.strokeStyle = rgba('#ffd59a', back ? 0.4 : 0.65);
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(x + 3.6, y0 + 1);
    ctx.lineTo(x + 1.4, py - 3);
    ctx.stroke();
  }
  ctx.restore();
}

/** The nasal bristles lying forward over the beak's root (feathers, not a line: short soft strokes), and the eye: dark
 *  with a bright glint. */
function beakAndEye(ctx: Ctx): void {
  const { x, y, r } = HEAD;
  const [rx, ry] = toR(BEAK_ROOT[0], BEAK_ROOT[1]);
  const ux = -BA[1];
  const uy = BA[0];
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = rgba('#262834', 0.7);
  ctx.lineWidth = 0.8;
  for (let i = 0; i < 6; i++) {
    const t = i / 5;
    const ox = rx + ux * (3 + t * 5) * RS;
    const oy = ry + uy * (3 + t * 5) * RS;
    ctx.beginPath();
    ctx.moveTo(ox - BA[0] * 2, oy - BA[1] * 2);
    ctx.lineTo(ox + BA[0] * (7 - t * 2) * RS - ux * 0.8, oy + BA[1] * (7 - t * 2) * RS - uy * 0.8);
    ctx.stroke();
  }
  ctx.restore();
  // the eye
  const ex = x - r * 0.12;
  const ey = y - r * 0.18;
  ctx.fillStyle = '#1a1414';
  ctx.beginPath();
  ctx.arc(ex, ey, 3.4, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#04040a';
  ctx.beginPath();
  ctx.arc(ex - 0.4, ey, 2.2, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(ex - 1.2, ey - 1.1, 0.9, 0, TAU);
  ctx.fill();
  ctx.fillStyle = rgba('#ffd59a', 0.8);
  ctx.beginPath();
  ctx.arc(ex + 1.6, ey + 1.2, 0.6, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = rgba('#5a5e70', 0.9);
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.arc(ex, ey, 3.4, 0, TAU);
  ctx.stroke();
}

/** The raven's sprite: its whole form (it pecks by tipping forward on its feet). */
const RAVEN_BOX = { x: BEAK_TIP[0] - 8, y: PERCH[1] - 66 * RS, w: 82 * RS + PERCH[0] - BEAK_TIP[0] + 10, h: 66 * RS + 4 };

function raven(ctx: Ctx): void {
  pixels(ctx, RAVEN_BOX, ravenPx, 2);
  beakAndEye(ctx);
}

// ——— the coin ———

/** The coin in the still: flicked up off the beak, spinning, tilted towards us. */
const COIN = { x: BEAK_TIP[0] + 10, y: BEAK_TIP[1] - 56, r: 22 };
const COIN_BOX = { x: COIN.x - 34, y: COIN.y - 34, w: 68, h: 68 };
const FLICK_BOX = { x: COIN.x - 30, y: COIN.y - 30, w: 60, h: BEAK_TIP[1] - COIN.y + 36 };

/** The flick (the still's only: the beat throws the coin for real): a short arc of light from the beak up to the coin,
 *  spin ticks round it. */
function flick(ctx: Ctx): void {
  // (a still-only sprite with no blend is painted straight into the still, so 'lighter' adds onto the picture)
  ctx.save();
  ctx.lineCap = 'round';
  ctx.globalCompositeOperation = 'lighter';
  const P0: [number, number] = [BEAK_TIP[0] + 2, BEAK_TIP[1] - 6];
  const P1: [number, number] = [COIN.x - 10, COIN.y + COIN.r + 22];
  const P2: [number, number] = [COIN.x - 3, COIN.y + COIN.r + 4];
  for (let i = 0; i < 4; i++) {
    const t0 = 0.12 + i * 0.22;
    const t1 = t0 + 0.12;
    const pt = (t: number): [number, number] => [
      (1 - t) ** 2 * P0[0] + 2 * t * (1 - t) * P1[0] + t * t * P2[0],
      (1 - t) ** 2 * P0[1] + 2 * t * (1 - t) * P1[1] + t * t * P2[1],
    ];
    const [ax, ay] = pt(t0);
    const [bx, by] = pt(t1);
    ctx.strokeStyle = rgba('#ffe2a0', 0.2 + 0.18 * i);
    ctx.lineWidth = 1.2 + 0.3 * i;
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(bx, by);
    ctx.stroke();
  }
  ctx.strokeStyle = rgba('#fff0c0', 0.75);
  ctx.lineWidth = 1.4;
  for (const a of [-2.6, -2.1, 2.5]) {
    ctx.beginPath();
    ctx.arc(COIN.x, COIN.y, COIN.r + 5, a, a + 0.35);
    ctx.stroke();
  }
  ctx.restore();
}

function coinStill(ctx: Ctx): void {
  // its own warm glow against the cold wall
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  glowAt(ctx, COIN.x, COIN.y, 33, '#ffb850', 0.42);
  ctx.restore();
  coin(ctx, COIN.x, COIN.y, COIN.r, { turn: 0.85, rot: -0.55, stamp: false, glint: 1 });
  // the sun's rim on its upper edge
  ctx.save();
  ctx.translate(COIN.x, COIN.y);
  ctx.rotate(-0.55);
  ctx.strokeStyle = rgba('#fff4d0', 0.9);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.ellipse(0, 0, COIN.r, Math.cos(0.85) * COIN.r, 0, Math.PI * 1.15, Math.PI * 1.85);
  ctx.stroke();
  ctx.restore();
  twinkle(ctx, COIN.x + 7, COIN.y - 6, 18, 1, 0.2);
}

// ——— the picture ———

function world(ctx: Ctx): void {
  pixels(ctx, { x: 0, y: 0, w: W, h: H }, yardPx);
  L.surround(ctx, 0.55);
  // the block's contact with the yard
  L.contact(ctx, BF.x0 + (BF.x1 - BF.x0) / 2, BF.y1, (BF.x1 - BF.x0) / 2 + 8, 8, 1);
  softly(ctx, { x: BF.x0 - 10, y: BF.y1 - 8, w: BF.x1 - BF.x0 + 20, h: 18 }, (c) => {
    c.fillStyle = rgba('#03060c', 0.85);
    c.fillRect(BF.x0 - 2, BF.y1 - 2, BF.x1 - BF.x0 + 4, 5);
  }, 0.4);
  // the sun's glow over the parapet and the yard's far haze, under the block and the axe
  L.bloom(ctx, 0.6, 70);
  pixels(ctx, { x: BF.x0 - 2, y: BF.y0 - BKY - 2, w: BF.x1 - BF.x0 + BKX + 4, h: BF.y1 - BF.y0 + BKY + 4 }, blockPx, 2);
  pixels(ctx, { x: E[0] - 26, y: E[1] - HAFT_L * -HD[1] - 14, w: HAFT_L * HD[0] + 42, h: HAFT_L * -HD[1] + 36 }, haftPx, 2);
  pixels(ctx, { x: E[0] - 20, y: E[1] - 30, w: 140, h: CUT_Y - E[1] + 32 }, headPx, 2);
  bite(ctx);
  legs(ctx);
}

// ——— the banner ———

/** The keep's banner: a pole on a merlon at the parapet's right end (its foot on the merlon's top), a long swallow-tailed
 *  pennon of crimson flying from it to the left in the dawn breeze, backlit by the low sun (a gold rim along its edges,
 *  its folds lighter where the light comes through the cloth). */
const POLE = { x: 511, foot: WALL_TOP - MERLON, top: 22 };
const FLAG = { len: 74, h: 22 };
/** The banner's box (the still's sprite). */
const BANNER_BOX = { x: POLE.x - FLAG.len - 16, y: POLE.top - 12, w: FLAG.len + 26, h: POLE.foot - POLE.top + 14 };

/** The pennon's centreline and half-height at s (0 at the pole … 1 at the tail), at the loop's phase p: a wave
 *  travelling out along it (twice a loop and a quicker ripple on it, whole cycles), growing towards the free end. */
function flagAt(s: number, p: number): { x: number; y: number; hh: number; fold: number } {
  const ph = TAU * 2 * p - s * 7.5;
  const rp = TAU * 5 * p - s * 15 + 0.8;
  const amp = s ** 1.15;
  const x = POLE.x - 2 - s * FLAG.len + amp * 2.2 * (1 + Math.sin(ph + 1.1));
  const y = POLE.top + FLAG.h / 2 + 1 + amp * (5.5 * Math.sin(ph) + 1.4 * Math.sin(rp)) + s * s * 6;
  const hh = (FLAG.h / 2) * (1 - 0.3 * s) * (1 - 0.18 * amp * (0.5 + 0.5 * Math.cos(ph)));
  // (the cloth's slope: a fold facing the light is brighter)
  const fold = Math.cos(ph) * 0.75 + Math.cos(rp) * 0.25;
  return { x, y, hh, fold };
}

function banner(ctx: Ctx, p: number): void {
  // the pole: dark iron, the sun's gold down its left edge, a gilt ball on top
  ctx.save();
  ctx.fillStyle = '#141a26';
  ctx.fillRect(POLE.x - 1.4, POLE.top - 2, 2.8, POLE.foot - POLE.top + 2);
  ctx.fillStyle = rgba('#ffcf8a', 0.55);
  ctx.fillRect(POLE.x - 1.4, POLE.top, 0.8, POLE.foot - POLE.top);
  const bg = ctx.createRadialGradient(POLE.x - 1, POLE.top - 4, 0.3, POLE.x, POLE.top - 3, 3.4);
  bg.addColorStop(0, '#fff2c8');
  bg.addColorStop(0.45, '#d89a3a');
  bg.addColorStop(1, '#4a2a10');
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.arc(POLE.x, POLE.top - 3, 3.2, 0, TAU);
  ctx.fill();
  // the pennon: its outline along the centreline, top edge out to the tail's two points and back along the bottom
  const N = 24;
  const pts = Array.from({ length: N + 1 }, (_, i) => flagAt(i / N, p));
  const tail = pts[N];
  const notch = flagAt(0.86, p);
  ctx.beginPath();
  ctx.moveTo(POLE.x, pts[0].y - pts[0].hh);
  for (const q of pts) ctx.lineTo(q.x, q.y - q.hh);
  ctx.lineTo(notch.x - 1, notch.y);
  for (let i = N; i >= 0; i--) ctx.lineTo(pts[i].x, pts[i].y + pts[i].hh);
  ctx.lineTo(POLE.x, pts[0].y + pts[0].hh);
  ctx.closePath();
  void tail;
  // (shaded along its length by its folds: the crimson lit through where a fold faces the sun, deep in the troughs)
  const g = ctx.createLinearGradient(POLE.x, 0, POLE.x - FLAG.len, 0);
  for (let i = 0; i <= 12; i++) {
    const q = flagAt(i / 12, p);
    const l = 0.5 + 0.5 * q.fold;
    const r = Math.round(52 + 150 * l ** 1.3);
    const gg = Math.round(10 + 42 * l ** 1.3);
    const b = Math.round(20 + 22 * l);
    g.addColorStop(i / 12, `rgb(${r},${gg},${b})`);
  }
  ctx.fillStyle = g;
  ctx.fill();
  // the gold rim of the low sun through its edges, and a dark seam along the hoist
  ctx.save();
  ctx.clip();
  ctx.strokeStyle = rgba('#ffc878', 0.55);
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  pts.forEach((q, i) => (i ? ctx.lineTo(q.x, q.y + q.hh) : ctx.moveTo(q.x, q.y + q.hh)));
  ctx.stroke();
  ctx.strokeStyle = rgba('#ffd890', 0.3);
  ctx.beginPath();
  pts.forEach((q, i) => (i ? ctx.lineTo(q.x, q.y - q.hh) : ctx.moveTo(q.x, q.y - q.hh)));
  ctx.stroke();
  ctx.fillStyle = rgba('#2a0810', 0.6);
  ctx.fillRect(POLE.x - 5, POLE.top - 2, 4, FLAG.h + 6);
  ctx.restore();
  ctx.restore();
}

/** The flare where the edge comes out of the wood: the sun caught on the bevel, a white-gold star. */
const HORN = toCard(EDGE_PTS[40][0], EDGE_PTS[40][1]);
function hornFlare(ctx: Ctx): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  glowAt(ctx, HORN[0], HORN[1], 24, '#ffc070', 0.5);
  glowAt(ctx, HORN[0], HORN[1], 7, '#fffbe8', 0.7);
  ctx.restore();
  twinkle(ctx, HORN[0], HORN[1], 10, 0.8, 0.1);
}

export const HEADSMAN_CARD: CardSceneSpec = {
  id: 'headsman',
  frame: 'window',
  motion: 'idle',
  focus: { x: 318, y: 150, r: 120 },
  budget: RARE_BUDGET,
  layers: [
    { id: 'world', draw: (ctx) => world(ctx) },
    { id: 'flare', draw: (ctx) => hornFlare(ctx) },
    // the keep's banner as the still holds it (live it flies: headsmanAmbient; after the flare, so the world and the
    // flare stay one piece)
    { id: 'banner', motion: 'sprite', stillOnly: true, box: BANNER_BOX, draw: (ctx) => banner(ctx, 0) },
    { id: 'raven', motion: 'sprite', box: RAVEN_BOX, draw: (ctx) => raven(ctx) },
    { id: 'flick', motion: 'sprite', stillOnly: true, box: FLICK_BOX, draw: (ctx) => flick(ctx) },
    { id: 'coin', motion: 'sprite', stillOnly: true, box: COIN_BOX, draw: (ctx) => coinStill(ctx) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.18, cool: 0.3, sat: 0.08 }),
  shade: L.shade({ w: W, h: H }, 0.45, 0.45),
};

/** The beat (0…1): the raven rocks back on its feet (its head up, eyeing the coin lying by its beak), pecks (PECK) and
 *  flicks it up spinning, glinting each time it turns face-on to the sun, as high as the still holds it, and it
 *  falls back to the block, bounces once and wobbles flat (LAND … 1) as the bird settles back over it. */
const PECK = 0.3;
const LAND = 0.8;
const BOUNCE = 0.9;
/** The beak's tip at the peck (the bird tipped forward 0.06 about its perch), where the flash fires. */
const PECK_TIP = ((a: number): [number, number] => {
  const dx = BEAK_TIP[0] + 4 - PERCH[0];
  const dy = BEAK_TIP[1] + 2 - PERCH[1];
  return [PERCH[0] + dx * Math.cos(a) - dy * Math.sin(a), PERCH[1] + dx * Math.sin(a) + dy * Math.cos(a)];
})(-0.06);
/** The coin lying on the block's top under the beak's tip, a little nearer us than it (so it's in front of the beak as
 *  it flies up past it), seen from a little above (its turn), and how many half-turns it spins in the air (a whole
 *  number: it lands as it lay). */
const LIE = { x: BEAK_TIP[0] - 13, y: BEAK_TIP[1] + 11, turn: 1.32 };
const SPINS = 6;
/** The coin at u (the beat's progress, or -1 at rest): where, its turn, its roll, its height off the block. */
function coinAt(u: number): { x: number; y: number; turn: number; rot: number; h: number } {
  if (u < PECK) return { x: LIE.x, y: LIE.y, turn: LIE.turn, rot: 0, h: 0 };
  if (u < LAND) {
    // up from the block to the still's place and back, spinning: straight up past the beak's tip (in front of it),
    // over to the still's place only up there, and straight down again
    const t = (u - PECK) / (LAND - PECK);
    const h = (LIE.y - COIN.y) * 4 * t * (1 - t) * (1 - 0.06 * t);
    const th = LIE.turn + Math.PI * SPINS * (1 - (1 - t) ** 1.4);
    const x = LIE.x + (COIN.x - LIE.x) * Math.sin(Math.PI * t) ** 3;
    return { x, y: LIE.y - h, turn: Math.acos(Math.max(0.06, Math.abs(Math.cos(th)))), rot: 0.35 * Math.sin(Math.PI * t), h };
  }
  if (u < BOUNCE) {
    const t = (u - LAND) / (BOUNCE - LAND);
    const h = 9 * 4 * t * (1 - t);
    return { x: LIE.x, y: LIE.y - h, turn: LIE.turn - 0.25 * Math.sin(Math.PI * t), rot: 0.12 * Math.sin(Math.PI * t), h };
  }
  // the wobble: rolling round its rim, dying away flat
  const t = (u - BOUNCE) / (1 - BOUNCE);
  const w = (1 - t) ** 2;
  return { x: LIE.x, y: LIE.y, turn: LIE.turn - 0.14 * w * (0.5 - 0.5 * Math.cos(t * Math.PI * 5)), rot: 0.1 * w * Math.sin(t * Math.PI * 5), h: 0 };
}
/** The coin drawn where it is: its shadow on the block (tighter and darker the nearer it is), then the coin. */
function liveCoin(ctx: Ctx, u: number, glint: number): void {
  const c = coinAt(u);
  const k = 1 / (1 + c.h / 30);
  ctx.save();
  ctx.fillStyle = rgba('#050302', 0.55 * k);
  ctx.beginPath();
  ctx.ellipse(c.x + 2 + c.h * 0.08, LIE.y + 3, COIN.r * (0.7 + 0.3 * k), 4 * k + 1.5, 0, 0, TAU);
  ctx.fill();
  ctx.restore();
  coin(ctx, c.x, c.y, COIN.r, { turn: c.turn, rot: c.rot, stamp: false, glint: 0.5 + 0.5 * glint });
}

/** The ambient (all loop, under the beat): the keep's banner flying in the dawn breeze, dust drifting in the dawn's
 *  light over the block, the raven shifting its weight and breathing on its feet, and the coin lying by its beak, the
 *  sun catching its rim now and then. */
function headsmanAmbient(k: CardLive) {
  const bird = k.sprite('raven');
  const motes = ambientMotes({
    box: { x: 190, y: 40, w: 270, h: 170 },
    n: 34,
    cross: 1,
    size: [0.7, 1.7],
    col: '#ffe2b0',
    a: 0.85,
    lit: (x, y) => 0.25 + 0.75 / (1 + ((x - SUN.x) ** 2 + (y - SUN.y) ** 2) / 120 ** 2),
    calm: k.calm,
  });
  return {
    update(p: number) {
      // the raven shifting its weight on its feet, restless, and its breast rising and falling (about its feet: they
      // stay on the block)
      bird.rotation += 0.032 * Math.sin(TAU * 2 * p) + 0.012 * Math.sin(TAU * 5 * p + 1);
      const br = Math.sin(TAU * 3 * p + 0.4);
      // (set, not added to: the beat turns it but never scales it)
      bird.scaleY = 1 + 0.022 * br;
      bird.scaleX = 1 - 0.008 * br;
    },
    draw(ctx: Ctx, p: number, u: number) {
      banner(ctx, p);
      motes.draw?.(ctx, p, u);
      // the sun on the lying coin's rim: three glints a loop (none while it flies: the beat's own glints)
      const g = u < 0 ? Math.max(0, Math.sin(TAU * 3 * p)) ** 12 : 0;
      liveCoin(ctx, u, g);
      if (g > 0.02) twinkle(ctx, LIE.x - 8, LIE.y - 2, 9 * g, g);
    },
  };
}

registerCardScene(
  HEADSMAN_CARD,
  rareLive({
    loop: 5,
    at: 1.4,
    dur: 2,
    sprites: { raven: 1 },
    setup(k) {
      const bird = k.sprite('raven');
      bird.pivot = PERCH;
      return {
        beat(u) {
          // the raven: rocks back (head up, eyeing the coin), tips forward past the still (the peck), springs back and
          // settles as the coin comes down by it
          if (u < PECK - 0.1) bird.rotation = 0.12 * smooth(0, PECK - 0.1, u);
          else if (u < PECK) bird.rotation = 0.12 - 0.18 * smooth(PECK - 0.1, PECK, u);
          else bird.rotation = -0.06 * (1 - smooth(PECK, PECK + 0.3, u)) + 0.05 * Math.sin(Math.PI * smooth(PECK + 0.1, 1, u));
        },
        draw(ctx, u) {
          const q = u - PECK;
          if (q < 0) return;
          const f = flash(q, 0.2);
          if (f > 0) {
            glowFast(ctx, PECK_TIP[0], PECK_TIP[1], 30, '#ffc860', 0.75 * f);
            glowFast(ctx, PECK_TIP[0], PECK_TIP[1], 9, '#fffbe8', 0.75 * f);
          }
          // the coin's glint each time it turns face-on to the sun as it spins
          if (u < LAND) {
            const c = coinAt(u);
            const g = Math.cos(c.turn) ** 10 * (1 - (u - PECK) / (LAND - PECK)) ** 0.4;
            if (g > 0.03) twinkle(ctx, c.x + 7, c.y - 6, 14 * g, g);
          }
        },
      };
    },
    ambient: headsmanAmbient,
  }),
);
