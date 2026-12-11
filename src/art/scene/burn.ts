// Fire's work on a thing: scorching it to char and crumbling it to dust. Generic: the thing is any baked image (a
// foot's sprite, a statue, a pizza), and every step is a function of a progress (0…1), so a live layer drawing it at a
// time in its loop is seamless and a still can show any moment.
//
// - `charOf(img)`: the thing charred, made once: its own form kept in dark (its shading through a near-black, warm
//   char), the crust broken by a net of cracks that glow with embers (`embers`, apart, to pulse live), ash catching
//   the light along its top edges.
// - `burnSweep(ctx, base, char, box, k)`: the scorch at progress k: a front of heat crossing it from the side the
//   fire comes from (the colour going red-hot ahead of the front, a white-gold seam at it), char behind it, the
//   embers glowing in the char.
// - `rimLit(img, rims)`: a copy of it with light along its edges facing each light (a fire's hot rim, the ground's glow
//   from under it), so a dark charred thing still separates from a dark ground at a small size.
// - `crumbler(img)` → `draw(ctx, box, k)`: the thing breaking up at progress k into flakes (its own pieces, cracked
//   apart in place first, then torn off and blown away on the wind, turning, shrinking, greying to ash) with dust
//   streaming off them and a few still glowing; at 1 nothing is left.

import { vnoise } from '../style/kit';
import { type Ctx, makeCanvas, rgba } from '../util';
import { glowFast } from './kit';

type Img = HTMLCanvasElement;

const sat = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const sstep = (a: number, b: number, x: number) => {
  const t = sat((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/** Cellular noise: distances to the nearest and second-nearest of a jittered grid of points (in cells). */
function worley(x: number, y: number, seed: number): [number, number] {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  let d1 = 9;
  let d2 = 9;
  for (let j = -1; j <= 1; j++)
    for (let i = -1; i <= 1; i++) {
      const cx = xi + i;
      const cy = yi + j;
      const px = cx + vnoise(cx * 7.13, cy * 3.71, seed) * 0.9 + 0.05;
      const py = cy + vnoise(cx * 2.39, cy * 9.17, seed + 5) * 0.9 + 0.05;
      const d = Math.hypot(x - px, y - py);
      if (d < d1) {
        d2 = d1;
        d1 = d;
      } else if (d < d2) d2 = d;
    }
  return [d1, d2];
}

export interface CharOpts {
  /** The crack net's cell (image px; default an eighth of its width). */
  cell?: number;
  /** Where the light comes from (a unit-ish direction, image space: [-1, -1] the top left): ash catches it. */
  light?: [number, number];
  /** The char's colour (near black, warm) and the embers'. */
  col?: string;
  ember?: string;
  /** How much of the form's own shading shows through (0…1, default 0.45). */
  form?: number;
  seed?: number;
}

/** A thing charred: its form in near-black char, cracks glowing with embers in it (`embers` alone, for live code to
 *  pulse), ash on its lit edges. Same size as `img`. */
export function charOf(img: Img, o: CharOpts = {}): { char: Img; embers: Img } {
  const W = img.width;
  const H = img.height;
  const sd = o.seed ?? 11;
  const [c, cx] = makeCanvas(W, H);
  // the form's own shading, darkened to char
  cx.filter = `grayscale(1) contrast(${(1.25 + (o.form ?? 0.45) * 0.3).toFixed(2)}) brightness(${(0.18 + (o.form ?? 0.45) * 0.3).toFixed(2)})`;
  cx.drawImage(img, 0, 0);
  cx.filter = 'none';
  cx.globalCompositeOperation = 'source-atop';
  cx.fillStyle = rgba(o.col ?? '#2a140c', 0.55);
  cx.fillRect(0, 0, W, H);
  // per pixel: the crust's plates (lighter in their middles, black at their seams), ash on the lit edge, embers in the seams
  const src = cx.getImageData(0, 0, W, H);
  const alpha = (() => {
    const ax = makeCanvas(W, H)[1];
    ax.drawImage(img, 0, 0);
    return ax.getImageData(0, 0, W, H).data;
  })();
  const [e, ex] = makeCanvas(W, H);
  const emi = ex.createImageData(W, H);
  const cell = o.cell ?? Math.max(6, W / 15);
  const [lx, ly] = o.light ?? [-0.6, -0.8];
  const ll = Math.hypot(lx, ly) || 1;
  const er = parseInt((o.ember ?? '#ff6a1a').slice(1), 16);
  const E = [(er >> 16) & 255, (er >> 8) & 255, er & 255];
  const edgeAt = (i: number, j: number) => (i < 0 || j < 0 || i >= W || j >= H ? 0 : alpha[(j * W + i) * 4 + 3] / 255);
  for (let j = 0; j < H; j++)
    for (let i = 0; i < W; i++) {
      const p = (j * W + i) * 4;
      const a = alpha[p + 3];
      if (a < 8) continue;
      // (alligator char: the plates drawn out along the thing's length, their edges wandering)
      const wx = i / cell + (vnoise(i / 7, j / 7, sd) - 0.5) * 0.8;
      const wy = j / (cell * 1.7) + (vnoise(i / 7 + 17, j / 7, sd + 3) - 0.5) * 0.6;
      const [d1, d2] = worley(wx, wy, sd);
      const edge = d2 - d1;
      const seam = 1 - sstep(0.03, 0.1, edge);
      const plate = sstep(0.05, 0.4, edge);
      // the light's side: how much the silhouette's edge faces it (the alpha's gradient), ash there
      const gx = edgeAt(i + 2, j) - edgeAt(i - 2, j);
      const gy = edgeAt(i, j + 2) - edgeAt(i, j - 2);
      const lit = Math.max(0, (-gx * lx - gy * ly) / ll);
      const ash = sat(lit * 0.9) * (0.3 + vnoise(i / 3, j / 3, sd + 9) * 0.5) + sstep(0.64, 0.82, vnoise(i / 5, j / 5, sd + 21)) * 0.3 * plate;
      let r = src.data[p] * (0.75 + plate * 0.5);
      let g = src.data[p + 1] * (0.75 + plate * 0.45);
      let b = src.data[p + 2] * (0.75 + plate * 0.4);
      r += (150 - r) * ash * 0.55;
      g += (140 - g) * ash * 0.55;
      b += (132 - b) * ash * 0.55;
      const dark = 1 - seam * 0.85;
      src.data[p] = r * dark;
      src.data[p + 1] = g * dark;
      src.data[p + 2] = b * dark;
      // embers: in the seams, brighter where the noise gathers them
      const hot = seam * (0.35 + 0.65 * sstep(0.35, 0.7, vnoise(i / 14, j / 14, sd + 40)));
      if (hot > 0.02) {
        emi.data[p] = E[0];
        emi.data[p + 1] = E[1];
        emi.data[p + 2] = E[2];
        emi.data[p + 3] = Math.min(255, hot * 255 * (a / 255));
      }
    }
  cx.globalCompositeOperation = 'source-over';
  cx.putImageData(src, 0, 0);
  ex.putImageData(emi, 0, 0);
  return { char: c, embers: e };
}

/** A scratch canvas (one per size, reused: burnSweep draws a frame at a time). */
const scratches = new Map<string, [Img, Ctx]>();
function scratch(i: number, w: number, h: number): [Img, Ctx] {
  const key = `${i}`;
  let s = scratches.get(key);
  if (!s || s[0].width !== w || s[0].height !== h) {
    s = makeCanvas(w, h);
    scratches.set(key, s);
  }
  s[1].setTransform(1, 0, 0, 1, 0, 0);
  s[1].globalCompositeOperation = 'source-over';
  s[1].globalAlpha = 1;
  s[1].clearRect(0, 0, w, h);
  return s;
}

export interface SweepOpts {
  /** The way the heat travels across it (image space; default from the top left). */
  dir?: [number, number];
  /** How wide the front's band of heat is (a fraction of the sweep, default 0.3; at least 0.02). */
  band?: number;
  /** How much the embers glow (0…1; live code pulses it). */
  glow?: number;
  /** The heat's colours: red-hot ahead of the front, the seam at it. */
  heat?: string;
  seam?: string;
}

/**
 * The scorch at progress k (0 untouched … 1 all char), `base` and `char` (charOf) drawn into `box`: a front of heat
 * crossing it along `dir`, the base going red-hot ahead of it, a gold seam at it, char behind it with its embers.
 */
export function burnSweep(ctx: Ctx, base: Img, ch: { char: Img; embers: Img }, box: { x: number; y: number; w: number; h: number }, k: number, o: SweepOpts = {}): void {
  const W = base.width;
  const H = base.height;
  const [dx0, dy0] = o.dir ?? [0.6, 0.8];
  const dl = Math.hypot(dx0, dy0) || 1;
  const dx = dx0 / dl;
  const dy = dy0 / dl;
  // the sweep runs from the corner the heat comes from to the far one
  const p0 = Math.min(0, dx * W) + Math.min(0, dy * H);
  const p1 = Math.max(0, dx * W) + Math.max(0, dy * H);
  const band = Math.max(0.02, o.band ?? 0.3);
  const front = p0 + (p1 - p0) * (-band + k * (1 + band * 2));
  const bw = (p1 - p0) * band;
  const grad = (g: Ctx, stops: [number, string][]) => {
    // (a gradient along dir, its stops in sweep units from the front)
    const x0 = dx * (front - bw * 2);
    const y0 = dy * (front - bw * 2);
    const x1 = dx * (front + bw * 2);
    const y1 = dy * (front + bw * 2);
    const gr = g.createLinearGradient(x0, y0, x1, y1);
    for (const [s, c] of stops) gr.addColorStop(sat((s + bw * 2) / (bw * 4)), c);
    return gr;
  };
  ctx.save();
  if (k <= 0) {
    ctx.drawImage(base, box.x, box.y, box.w, box.h);
    ctx.restore();
    return;
  }
  // 1) the base, going red-hot ahead of the front
  const [a, ax] = scratch(0, W, H);
  ax.drawImage(base, 0, 0);
  ax.globalCompositeOperation = 'source-atop';
  ax.fillStyle = grad(ax, [[-bw * 0.3, rgba(o.heat ?? '#8a1a08', 0.9)], [bw * 0.3, rgba(o.heat ?? '#c8320c', 0.6)], [bw * 1.2, rgba(o.heat ?? '#e0501a', 0.25)], [bw * 1.9, rgba(o.heat ?? '#e0501a', 0)]]);
  ax.fillRect(0, 0, W, H);
  ctx.drawImage(a, box.x, box.y, box.w, box.h);
  // 2) the char behind the front, with its embers
  if (front > p0 - bw) {
    const [b, bx] = scratch(1, W, H);
    bx.drawImage(ch.char, 0, 0);
    bx.globalCompositeOperation = 'destination-in';
    bx.fillStyle = grad(bx, [[-bw * 0.5, '#000'], [bw * 0.15, 'rgba(0,0,0,0)']]);
    bx.fillRect(0, 0, W, H);
    ctx.drawImage(b, box.x, box.y, box.w, box.h);
    const [e, ex] = scratch(2, W, H);
    ex.drawImage(ch.embers, 0, 0);
    ex.globalCompositeOperation = 'destination-in';
    ex.fillStyle = grad(ex, [[-bw * 1.2, '#000'], [0, 'rgba(0,0,0,0.6)'], [bw * 0.2, 'rgba(0,0,0,0)']]);
    ex.fillRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = o.glow ?? 1;
    ctx.drawImage(e, box.x, box.y, box.w, box.h);
    ctx.globalAlpha = 1;
  }
  // 3) the seam at the front: a narrow band of gold-white heat on the thing
  const [s, sx] = scratch(3, W, H);
  sx.drawImage(base, 0, 0);
  sx.globalCompositeOperation = 'source-in';
  sx.fillStyle = grad(sx, [[-bw * 0.3, rgba(o.seam ?? '#ff9a30', 0)], [-bw * 0.08, rgba(o.seam ?? '#ffc860', 0.7)], [bw * 0.1, rgba(o.seam ?? '#ff7a20', 0)]]);
  sx.fillRect(0, 0, W, H);
  ctx.globalCompositeOperation = 'lighter';
  ctx.drawImage(s, box.x, box.y, box.w, box.h);
  ctx.restore();
}

export interface CrumbleOpts {
  /** A flake's size (image px, default 9). */
  cell?: number;
  /** The wind (image px it carries a flake over its life; + right) and how much it lifts (− up). */
  wind?: [number, number];
  /** The side it starts breaking from (a direction in image space: [0, -1] the top first, [-1, 0] the left). */
  from?: [number, number];
  /** How long each flake takes to go, as a fraction of the whole (default 0.4). */
  life?: number;
  /** The dust's colour, and the embers' (a share of flakes glowing as they go). */
  dust?: string;
  ember?: string;
  embers?: number;
  seed?: number;
}

interface Flake {
  /** Its piece of the atlas (image px). */
  sx: number;
  sy: number;
  sw: number;
  sh: number;
  delay: number;
  /** Its own drift (a multiplier of the wind), spin, fall. */
  vx: number;
  vy: number;
  spin: number;
  glow: boolean;
  ph: number;
}

/**
 * A thing crumbling to dust: `img` cracked into flakes once (each its own piece, its edges ragged), then `draw(ctx,
 * box, k)` at progress k: flakes crack apart in place (k just over their turn), then tear off on the wind, turning,
 * shrinking and greying, dust streaming off them, a few glowing; at k = 1 all are gone.
 */
export function crumbler(img: Img, o: CrumbleOpts = {}): { draw(ctx: Ctx, box: { x: number; y: number; w: number; h: number }, k: number): void } {
  const W = img.width;
  const H = img.height;
  const cell = Math.max(3, Math.round(o.cell ?? 7));
  const sd = o.seed ?? 5;
  const life = o.life ?? 0.4;
  const [fx0, fy0] = o.from ?? [0, -1];
  const fl = Math.hypot(fx0, fy0) || 1;
  const [atlas, ax] = makeCanvas(W, H);
  const alpha = (() => {
    const x = makeCanvas(W, H)[1];
    x.drawImage(img, 0, 0);
    return x.getImageData(0, 0, W, H).data;
  })();
  const flakes: Flake[] = [];
  const cols = Math.ceil(W / cell);
  const rows = Math.ceil(H / cell);
  // the projection of each point on `from` (0 where it starts … 1 where it ends)
  const pr = (x: number, y: number) => (x * fx0 + y * fy0) / fl;
  const pmin = Math.min(pr(0, 0), pr(W, 0), pr(0, H), pr(W, H));
  const pmax = Math.max(pr(0, 0), pr(W, 0), pr(0, H), pr(W, H));
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < cols; i++) {
      const x0 = i * cell;
      const y0 = j * cell;
      const w = Math.min(cell, W - x0);
      const h = Math.min(cell, H - y0);
      // (an empty cell is no flake)
      let cover = 0;
      for (let y = y0; y < y0 + h; y += 2) for (let x = x0; x < x0 + w; x += 2) cover += alpha[(y * W + x) * 4 + 3];
      if (cover < 255 * 1.5) continue;
      // its piece, its edges ragged: a polygon inset a little from the cell, its corners jittered
      const n = (a: number, b: number) => vnoise(a * 3.1, b * 2.7, sd);
      const jit = cell * 0.34;
      const pts: [number, number][] = [
        [x0 + n(i, j) * jit, y0 + n(i + 0.5, j) * jit],
        [x0 + w / 2, y0 + n(i + 0.3, j + 0.7) * jit * 0.6],
        [x0 + w - n(i + 1, j) * jit, y0 + n(i + 1.5, j) * jit],
        [x0 + w - n(i + 1.2, j + 0.4) * jit * 0.6, y0 + h / 2],
        [x0 + w - n(i + 1, j + 1) * jit, y0 + h - n(i + 1.5, j + 1) * jit],
        [x0 + w / 2, y0 + h - n(i + 0.6, j + 1.2) * jit * 0.6],
        [x0 + n(i, j + 1) * jit, y0 + h - n(i + 0.5, j + 1) * jit],
        [x0 + n(i + 0.2, j + 0.6) * jit * 0.6, y0 + h / 2],
      ];
      ax.save();
      ax.beginPath();
      pts.forEach(([px, py], q) => (q ? ax.lineTo(px, py) : ax.moveTo(px, py)));
      ax.closePath();
      ax.clip();
      ax.drawImage(img, x0, y0, w, h, x0, y0, w, h);
      ax.restore();
      // (the side it starts from goes first)
      const u = (pmax - pr(x0 + w / 2, y0 + h / 2)) / (pmax - pmin || 1);
      const r1 = vnoise(i * 1.7 + 0.3, j * 1.3 + 0.7, sd + 1);
      const r2 = vnoise(i * 2.3 + 0.1, j * 1.9 + 0.4, sd + 2);
      const r3 = vnoise(i * 0.9 + 0.6, j * 2.1 + 0.2, sd + 3);
      flakes.push({ sx: x0, sy: y0, sw: w, sh: h, delay: sat(u * (1 - life) * 0.92 + (r1 - 0.5) * 0.14 + 0.04), vx: 0.6 + r2 * 0.8, vy: 0.5 + r3, spin: (r1 - 0.5) * 9, glow: r2 < (o.embers ?? 0.12), ph: r3 * 6.28 });
    }
  // the dust: a soft puff in its colour, painted once
  const [puff, px] = makeCanvas(32, 32);
  const pg = px.createRadialGradient(16, 16, 0, 16, 16, 16);
  pg.addColorStop(0, rgba(o.dust ?? '#5a4a44', 0.55));
  pg.addColorStop(0.5, rgba(o.dust ?? '#5a4a44', 0.22));
  pg.addColorStop(1, rgba(o.dust ?? '#5a4a44', 0));
  px.fillStyle = pg;
  px.fillRect(0, 0, 32, 32);
  const [wx, wy] = o.wind ?? [W * 1.6, -H * 0.25];
  return {
    draw(ctx, box, k) {
      if (k <= 0) {
        ctx.drawImage(img, box.x, box.y, box.w, box.h);
        return;
      }
      if (k >= 1) return;
      const sx = box.w / W;
      const sy = box.h / H;
      const a0 = ctx.globalAlpha;
      ctx.save();
      // pieces still in place (cracked apart, a hair), then the ones on the wind, then their dust
      for (const f of flakes) {
        const t = (k - f.delay) / life;
        if (t >= 1) continue;
        // (each flake from full: the last one's fade doesn't carry over)
        ctx.globalAlpha = a0;
        const cx = box.x + (f.sx + f.sw / 2) * sx;
        const cy = box.y + (f.sy + f.sh / 2) * sy;
        if (t <= -0.12) {
          // (still whole: its own cell of the image, a hair over its edges so the cells meet without seams)
          ctx.drawImage(img, f.sx, f.sy, f.sw, f.sh, box.x + f.sx * sx - 0.3, box.y + f.sy * sy - 0.3, f.sw * sx + 0.6, f.sh * sy + 0.6);
          continue;
        }
        if (t <= 0) {
          // (just before its turn it shivers loose: its ragged edge shows, a hairline gap opens round it)
          const shiver = sstep(-0.12, 0, t);
          const s = 1 - shiver * 0.035;
          ctx.drawImage(atlas, f.sx, f.sy, f.sw, f.sh, cx - (f.sw / 2) * sx * s, cy - (f.sh / 2) * sy * s + shiver * 0.6, f.sw * sx * s, f.sh * sy * s);
          continue;
        }
        // torn off: carried on the wind (easing in), lifted, then sinking a little; turning; shrinking; fading
        const e = t * t * (3 - 2 * t * 0.6);
        const x = cx + wx * sx * f.vx * e + Math.sin(f.ph + t * 7) * 3 * sx;
        const y = cy + wy * sy * f.vy * e + t * t * 18 * sy;
        const s = 1 - t * 0.75;
        ctx.globalAlpha = a0 * (1 - t) ** 1.3;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(f.spin * t);
        ctx.drawImage(atlas, f.sx, f.sy, f.sw, f.sh, (-f.sw / 2) * sx * s, (-f.sh / 2) * sy * s, f.sw * sx * s, f.sh * sy * s);
        ctx.restore();
        // its dust, trailing behind it and spreading
        const dr = (9 + t * 46) * sx;
        ctx.globalAlpha = a0 * 0.85 * Math.sin(t * Math.PI);
        ctx.drawImage(puff, x - wx * sx * 0.06 * t - dr, y - dr * 0.6, dr * 2, dr * 1.4);
      }
      // the embers: a few flakes still glowing as they go
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = a0;
      for (const f of flakes) {
        if (!f.glow) continue;
        const t = (k - f.delay) / life;
        if (t <= 0 || t >= 0.8) continue;
        const e = t * t * (3 - 2 * t * 0.6);
        const x = box.x + (f.sx + f.sw / 2) * sx + wx * sx * f.vx * e;
        const y = box.y + (f.sy + f.sh / 2) * sy + wy * sy * f.vy * e + t * t * 18 * sy;
        glowFast(ctx, x, y, 5 * sx + 3, o.ember ?? '#ff7a2a', 0.6 * (1 - t / 0.8) * (0.7 + 0.3 * Math.sin(f.ph + t * 20)));
      }
      ctx.restore();
    },
  };
}

export interface Rim {
  /** Where the light is (towards it, image space: [-1, -1] the top left). */
  from: [number, number];
  col: string;
  /** How deep the rim reaches in from the edge (image px; default 4), its softness (px, default 1.5) and strength. */
  w?: number;
  soft?: number;
  a?: number;
}

/** A copy of `img` with light along the edges that face each of `rims` (added: a rim glows), kept to its silhouette. */
export function rimLit(img: Img, rims: Rim[]): Img {
  const W = img.width;
  const H = img.height;
  const [c, cx] = makeCanvas(W, H);
  cx.drawImage(img, 0, 0);
  for (const rl of rims) {
    const n = Math.hypot(rl.from[0], rl.from[1]) || 1;
    const d = rl.w ?? 4;
    const dx = (-rl.from[0] / n) * d;
    const dy = (-rl.from[1] / n) * d;
    // the silhouette less itself moved away from the light: its edge facing the light
    const [e, ex] = makeCanvas(W, H);
    ex.drawImage(img, 0, 0);
    ex.globalCompositeOperation = 'destination-out';
    ex.drawImage(img, dx, dy);
    ex.globalCompositeOperation = 'source-in';
    ex.fillStyle = rl.col;
    ex.fillRect(0, 0, W, H);
    // softened, kept inside the silhouette, added
    const [f, fx] = makeCanvas(W, H);
    fx.filter = `blur(${(rl.soft ?? 1.5).toFixed(2)}px)`;
    fx.drawImage(e, 0, 0);
    fx.filter = 'none';
    fx.globalCompositeOperation = 'destination-in';
    fx.drawImage(img, 0, 0);
    cx.globalCompositeOperation = 'lighter';
    cx.globalAlpha = rl.a ?? 1;
    cx.drawImage(f, 0, 0);
    cx.globalAlpha = 1;
  }
  cx.globalCompositeOperation = 'source-over';
  return c;
}
