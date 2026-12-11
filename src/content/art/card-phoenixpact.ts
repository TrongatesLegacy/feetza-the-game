// Phoenix Pact's card (Legendary: full art, layered, tilting): the firewalk (run 10's concept gate, P1). Night at a
// fire festival: a long bed of coals runs away from us to a bonfire, drummers beating beside it in silhouette, torches
// on poles down both sides with the crowd behind them, paper lanterns strung across. Bare feet walk the coals towards
// us one after another, each step kicking up sparks; one of them (Clumsy Clara) falters half way, wobbles, her toes
// curling off the heat, and she's taken: a burst of burning feathers bursts up round her and she's gone, the feathers
// drifting up and burning out (the weak are finished: the pact's execute), the others walking on. 8 s.
//
// The night, the festival and the coal bed are still; the live code draws the torches' flames, the coals' shimmer, the
// walkers (hero feet, each painted once in the fire's light from below) and their sparks, and the feathers. Far to
// near: the sky and the festival (depth 1), the coals (0.65), the top drawing (0.45).

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { cardCache } from '../../art/scene/cardCache';
import { loopRate } from '../../art/scene/cardLive';
import { feather } from '../../art/scene/divine';
import { type HeroLight, drawHeroFoot, heroFootSteps } from '../../art/scene/heroFoot';
import { SPLIT, glowFast, lightPool } from '../../art/scene/kit';
import { flameShape } from '../../art/scene/props';
import { stars } from '../../art/scene/sky';
import { STANCES } from '../../art/style/figure';
import { type Ctx, makeCanvas, rgba, rng } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const C = cardCache('phoenixpact');

const W = 560;
const H = 600;
const LOOP = 8;
const w = (rate: number) => loopRate(LOOP, rate);
const sat = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const sstep = (a: number, b: number, x: number) => {
  const t = sat((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

// ——— the ground in perspective: X across, d away (camera heights) ———

const HZ = 132;
const VX = 280;
const A = 300;
const P = (X: number, Y: number, d: number): [number, number] => [VX + (A * X) / d, HZ + (A * (1 - Y)) / d];
/** The coal bed: its half width, how far it runs (its far end, the bonfire beyond). */
const BED = 0.62;
const BED_FAR = 16;
const FIRE = { d: 19 };

/** The walkers: a foot each, its line across the bed and where its walk starts in the loop. The first falters. */
const WALKERS = [
  { id: 'clara', X: 0.0, ph: 0 },
  { id: 'patty', X: -0.34, ph: 0.22 },
  { id: 'harold', X: -0.1, ph: 0.47 },
  { id: 'tony', X: 0.44, ph: 0.72 },
];
/** A foot's width (camera heights): giants on the coals, so they read. */
const FOOT_W = 0.72;
/** The falter and the burst, in the falterer's walk (0…1). */
const FALTER = { wob0: 0.47, burst: 0.62, gone: 0.86 };

/** A walker's place on its walk u (0 far … 1 off the bed): its X, d, its step's lift and its plant (squash). */
function walkAt(i: number, u: number): { X: number; d: number; lift: number; plant: number; side: number } {
  const wk = WALKERS[i];
  // (walking in down the bed, then stepping off it to the side near us)
  const k = Math.min(1, u / 0.84);
  const d = 7.5 * Math.pow(1.75 / 7.5, k);
  const off = sstep(0.84, 1, u);
  const side = wk.X < 0 ? -1 : 1;
  const X = wk.X + side * off * 1.9;
  // (steps: a lift and a plant, six a walk)
  const sp = (u * 9) % 1;
  const lift = Math.max(0, Math.sin(sp * Math.PI)) ** 1.5;
  const plant = sp < 0.12 ? 1 - sp / 0.12 : 0;
  return { X, d, lift, plant, side: Math.floor(u * 9) % 2 ? 1 : -1 };
}

// ——— the night and the festival ———

function night(ctx: Ctx): void {
  const r = rng(11);
  const g = ctx.createLinearGradient(0, 0, 0, HZ + 30);
  g.addColorStop(0, '#060818');
  g.addColorStop(0.6, '#141838');
  g.addColorStop(1, '#3a1e2a');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, HZ + 30);
  stars(ctx, r, { x: 0, y: 0, w: W, h: HZ - 20 }, 140);
  // the bonfire's glow on the low sky and the smoke going up over it
  const [fx, fy] = P(0, 0, FIRE.d);
  lightPool(ctx, fx, fy - 10, 220, 90, '#ff7a2a', 0.45);
  lightPool(ctx, fx, fy - 4, 90, 40, '#ffd070', 0.5);
  ctx.save();
  ctx.filter = 'blur(10px)';
  for (let i = 0; i < 6; i++) {
    ctx.fillStyle = rgba('#3a2a3a', 0.35);
    ctx.beginPath();
    ctx.ellipse(fx + (r() - 0.5) * 60 + i * 8, fy - 40 - i * 22, 40 + i * 10, 18 + i * 4, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  // the far hills, dark
  ctx.fillStyle = '#0a0812';
  ctx.beginPath();
  ctx.moveTo(0, HZ + 6);
  for (let x = 0; x <= W; x += 20) ctx.lineTo(x, HZ - 8 - Math.sin(x * 0.012 + 1) * 10 - Math.sin(x * 0.031) * 5);
  ctx.lineTo(W, HZ + 6);
  ctx.closePath();
  ctx.fill();
  // the ground either side of the bed, dark earth lit by the coals towards it
  const gg = ctx.createLinearGradient(0, HZ, 0, H);
  gg.addColorStop(0, '#120a0c');
  gg.addColorStop(1, '#1c0e0a');
  ctx.fillStyle = gg;
  ctx.fillRect(0, HZ - 2, W, H - HZ + 2);
  // the bonfire itself, far off: a heap of flame
  flameShape(ctx, fx, fy + 2, 34, 46, ['#ff5a1a', '#ffb030', '#fff0c0']);
  // the drummers beside it: silhouettes, rimmed by the fire
  for (const s of [-1, 1]) {
    for (let k = 0; k < 2; k++) {
      const [dx, dy] = P(s * (0.9 + k * 0.5), 0, FIRE.d - 2 - k);
      const hh = (A * 0.55) / (FIRE.d - 2 - k);
      ctx.fillStyle = '#05030a';
      ctx.beginPath();
      ctx.ellipse(dx, dy - hh * 0.85, hh * 0.13, hh * 0.15, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(dx - hh * 0.2, dy);
      ctx.lineTo(dx - hh * 0.16, dy - hh * 0.7);
      ctx.lineTo(dx + hh * 0.16, dy - hh * 0.7);
      ctx.lineTo(dx + hh * 0.2, dy);
      ctx.fill();
      // the drum
      ctx.fillStyle = '#1a0c0a';
      ctx.fillRect(dx + s * hh * 0.12 - hh * 0.14, dy - hh * 0.45, hh * 0.28, hh * 0.32);
      ctx.strokeStyle = rgba('#ff9a40', 0.7);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(dx - s * hh * 0.16, dy - hh * 0.7);
      ctx.lineTo(dx - s * hh * 0.2, dy);
      ctx.stroke();
    }
  }
  // the crowd along both sides, rows of heads and shoulders, rimmed by the coals and the torches
  for (const s of [-1, 1]) {
    for (let k = 0; k < 26; k++) {
      const d = 1.6 + k * 0.55 + r() * 0.3;
      const X = s * (BED + 0.75 + r() * 0.45);
      const [x, y] = P(X, 0, d);
      const hh = (A * 0.62) / d;
      ctx.fillStyle = '#07040a';
      ctx.beginPath();
      ctx.ellipse(x, y - hh * 0.92, hh * 0.12, hh * 0.14, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(x - hh * 0.24, y);
      ctx.quadraticCurveTo(x - hh * 0.26, y - hh * 0.75, x, y - hh * 0.78);
      ctx.quadraticCurveTo(x + hh * 0.26, y - hh * 0.75, x + hh * 0.24, y);
      ctx.fill();
      ctx.strokeStyle = rgba('#ff8a3a', 0.4);
      ctx.lineWidth = Math.max(0.6, hh * 0.025);
      ctx.beginPath();
      ctx.moveTo(x - s * hh * 0.24, y - hh * 0.1);
      ctx.quadraticCurveTo(x - s * hh * 0.26, y - hh * 0.7, x - s * hh * 0.05, y - hh * 0.78);
      ctx.stroke();
    }
  }
  // the torches' poles, and the lantern strings across the bed between them
  for (const [d, s] of TORCHES) {
    const [x, y] = P(s * (BED + 0.45), 0, d);
    const hh = (A * 1.25) / d;
    ctx.strokeStyle = '#1a0e08';
    ctx.lineWidth = Math.max(1, (A * 0.03) / d);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x, y - hh);
    ctx.stroke();
    lightPool(ctx, x, y, (A * 0.6) / d, (A * 0.15) / d, '#ff9a40', 0.35);
  }
  for (const d of [3.2, 5.5, 8.5, 12]) {
    const [x0, y0] = P(-(BED + 0.45), 1.2, d);
    const [x1] = P(BED + 0.45, 1.2, d);
    const sag = (A * 0.18) / d;
    ctx.strokeStyle = rgba('#2a1a10', 0.9);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo((x0 + x1) / 2, y0 + sag * 2, x1, y0);
    ctx.stroke();
    const n = Math.round(10 * (4 / d)) + 5;
    for (let k = 1; k < n; k++) {
      const u = k / n;
      const lx = lerp(x0, x1, u);
      const ly = y0 + sag * 4 * u * (1 - u);
      const s2 = Math.max(1.5, (A * 0.05) / d);
      const col = ['#ff3a2a', '#ffb030', '#ff6a3a'][k % 3];
      glowAt2(ctx, lx, ly + s2, s2 * 3, col, 0.35);
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.ellipse(lx, ly + s2, s2 * 0.8, s2, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}
const glowAt2 = (ctx: Ctx, x: number, y: number, r: number, col: string, a: number) => lightPool(ctx, x, y, r, r, col, a);

/** The torches: depth and side. */
const TORCHES: [number, number][] = [
  [2.2, -1],
  [2.2, 1],
  [3.8, -1],
  [3.8, 1],
  [6, -1],
  [6, 1],
  [9.5, -1],
  [9.5, 1],
  [14, -1],
  [14, 1],
];

/** The coal bed, painted pixel by pixel in its own coordinates: lumps of coal crusted dark and grey with ash on their
 *  tops, glowing orange to yellow in the cracks between them, hotter in drifts, the detail going soft with distance;
 *  its edge of stones. */
function coals(ctx: Ctx): void {
  const y0 = Math.floor(HZ + A / BED_FAR) - 1;
  const bh = H - y0;
  const [c, g] = makeCanvas(W, bh);
  const img = g.createImageData(W, bh);
  const d8 = img.data;
  const hash = (i: number, j: number) => {
    const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453;
    return s - Math.floor(s);
  };
  const noise = (x: number, y: number) => {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const fx = x - xi;
    const fy = y - yi;
    const u = fx * fx * (3 - 2 * fx);
    const v = fy * fy * (3 - 2 * fy);
    const a = hash(xi, yi);
    const b = hash(xi + 1, yi);
    const cc = hash(xi, yi + 1);
    const dd = hash(xi + 1, yi + 1);
    return a + (b - a) * u + (cc - a) * v + (a - b - cc + dd) * u * v;
  };
  for (let j = 0; j < bh; j++) {
    const y = y0 + j + 0.5;
    const d = A / Math.max(0.5, y - HZ);
    for (let i = 0; i < W; i++) {
      const x = i + 0.5;
      const X = ((x - VX) * d) / A;
      const p = (j * W + i) * 4;
      const edge = Math.abs(X) - BED;
      if (edge > 0.1 || d > BED_FAR) continue;
      // the coals: lumps in a cell net, each its own heat (some burning right through, most crusted dark with ash
      // on them), domed (the crust thickest on top), the glow welling up in the gaps between them
      const S = 15;
      const u = X * S;
      const v = d * S * 0.85;
      const ui = Math.floor(u);
      const vi = Math.floor(v);
      let f1 = 9;
      let f2 = 9;
      let id = 0;
      for (let jj = -1; jj <= 1; jj++)
        for (let ii = -1; ii <= 1; ii++) {
          const cx = ui + ii + hash(ui + ii, vi + jj) * 0.9;
          const cy = vi + jj + hash(vi + jj + 17, ui + ii) * 0.9;
          const dd = (u - cx) ** 2 + (v - cy) ** 2;
          if (dd < f1) {
            f2 = f1;
            f1 = dd;
            id = hash(ui + ii + 31, vi + jj + 7);
          } else if (dd < f2) f2 = dd;
        }
      const crack = Math.sqrt(f2) - Math.sqrt(f1);
      const heat = 0.5 + 0.5 * noise(X * 3 + 4, d * 1.2);
      const far = sat((d - 2.6) / 7);
      const gap = Math.exp(-crack * (9 + id * 8)) * heat;
      // (a coal burning through: orange inside its crust; a dead one: black with ash)
      const hot = sat((id - 0.8) * 5) * heat;
      const dome = Math.sqrt(sat(f1 * 1.6));
      const ash = sat((noise(u * 2.1, v * 2.1) - 0.5) * 3) * (1 - dome) * (1 - hot) * (id < 0.4 ? 1 : 0.4);
      let R = 34 + 26 * (1 - dome) + ash * 80 + hot * (200 * dome + 60);
      let G = 14 + 10 * (1 - dome) + ash * 70 + hot * (70 * dome + 10);
      let B = 10 + 8 * (1 - dome) + ash * 64 + hot * 14 * dome;
      // (calmer near us, under the card's text: the glow softer, fewer coals burning through)
      const calm = 0.25 + 0.75 * sstep(1.0, 2.8, d);
      R = R * (0.75 + 0.25 * calm) + gap * 255 * calm + (1 - calm) * 60;
      G = G * (0.75 + 0.25 * calm) + (gap * gap * 180 + gap * 30) * calm + (1 - calm) * 22;
      B = B * (0.75 + 0.25 * calm) + gap * gap * gap * 80 * calm + (1 - calm) * 8;
      R = lerp(R, 220 * heat, far * 0.75);
      G = lerp(G, 84 * heat, far * 0.75);
      B = lerp(B, 28 * heat, far * 0.75);
      // its edge: a kerb of dark stones, lit on the bed side
      if (edge > -0.03) {
        const st = noise(d * 14, X * 30);
        const k = sat((edge + 0.03) / 0.04);
        R = lerp(R, 40 + st * 50, k);
        G = lerp(G, 26 + st * 30, k);
        B = lerp(B, 22 + st * 26, k);
      }
      const a = edge > 0.06 ? sat((0.1 - edge) / 0.04) : 1;
      d8[p] = Math.min(255, R);
      d8[p + 1] = Math.min(255, G);
      d8[p + 2] = Math.min(255, B);
      d8[p + 3] = 255 * a;
    }
  }
  g.putImageData(img, 0, 0);
  ctx.drawImage(c, 0, y0);
  // (darker down the card, under its text)
  const vg = ctx.createLinearGradient(0, 430, 0, H);
  vg.addColorStop(0, rgba('#0a0406', 0));
  vg.addColorStop(1, rgba('#0a0406', 0.4));
  ctx.fillStyle = vg;
  ctx.fillRect(0, 430, W, H - 430);
  // the heat's glow over the bed and the ground beside it, the air above it lit
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let k = 0; k < 10; k++) {
    const d = 1.2 + k * 1.4;
    const [x, y] = P(0, 0, d);
    lightPool(ctx, x, y, (A * (BED + 0.6)) / d, (A * 0.4) / d / d + 4, '#ff5a1a', 0.16);
  }
  ctx.restore();
}

// ——— the walkers, the feathers ———

/** The fire's light on a foot walking the coals: from below, orange; the torches on its sides; the night above. */
const LIGHT_FIRE: HeroLight = {
  key: { dir: [0, 0.8, 0.6], col: '#ff9a4a', k: 1.3, wrap: 0.35 },
  fills: [
    { dir: [-0.7, -0.35, 0.55], col: '#ffc070', k: 0.45 },
    { dir: [0.6, -0.5, 0.4], col: '#8a7ac8', k: 0.25 },
  ],
  ambient: '#22285a',
  ambientK: 0.38,
  bounce: { col: '#ff6a2a', k: 0.45 },
  rim: { from: [0, -1], col: '#ffb060', k: 0.8, w: 5 },
};
/** Each walker's foot at its largest (its walk ends near us), and the falterer's flinch. */
const feetC = C.map<string, { canvas: HTMLCanvasElement; ox: number; oy: number; s: number }>();
const footPx = () => (A * FOOT_W) / 1.75;
function* footSteps(key: string, id: string, pose = STANCES.rest.pose): Generator<void, { canvas: HTMLCanvasElement; ox: number; oy: number; s: number }> {
  const got = feetC.get(key);
  if (got) return got;
  const f = yield* heroFootSteps(id, { pose, s: footPx() / 220, leg: 130, light: LIGHT_FIRE, sheen: 0.3 });
  // (the leg going up into the dark: faded out over its top)
  const g = f.canvas.getContext('2d')!;
  g.globalCompositeOperation = 'destination-out';
  const fg = g.createLinearGradient(0, 0, 0, f.oy * 0.42);
  fg.addColorStop(0, '#000');
  fg.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = fg;
  g.fillRect(0, 0, f.canvas.width, f.oy * 0.42);
  g.globalCompositeOperation = 'source-over';
  feetC.set(key, f);
  return f;
}

/** Burning feathers (painted once each: gold to red, their edges burning). */
const featherC = C.slot<HTMLCanvasElement[]>();
function featherImgs(): HTMLCanvasElement[] {
  if (featherC.v) return featherC.v;
  const out: HTMLCanvasElement[] = [];
  for (let i = 0; i < 4; i++) {
    const L = 46;
    const [c, g] = makeCanvas(L + 12, L * 0.5 + 12);
    feather(g, 6, (L * 0.5 + 12) / 2, L, 0, '#ffd070', '#8a2a08');
    g.globalCompositeOperation = 'source-atop';
    const fg = g.createLinearGradient(6, 0, L + 6, 0);
    fg.addColorStop(0, rgba('#fff0b0', 0.5));
    fg.addColorStop(0.5, rgba(['#ff9a20', '#ffb030', '#ff7a1a', '#ffc040'][i], 0.55));
    fg.addColorStop(1, rgba('#d8201a', 0.75));
    g.fillStyle = fg;
    g.fillRect(0, 0, c.width, c.height);
    out.push(c);
  }
  featherC.v = out;
  return out;
}

/** A flame (a torch's), painted once. */
const flameC = C.slot<HTMLCanvasElement>();
function flameImg(): HTMLCanvasElement {
  if (flameC.v) return flameC.v;
  const [c, g] = makeCanvas(40, 72);
  flameShape(g, 20, 66, 22, 54, ['#ff5a1a', '#ffb030', '#fff0c0']);
  flameC.v = c;
  return c;
}

/** The feathers' burst round the falterer (k 0 … 1 over its life), at (x, y), its size s. */
function burst(ctx: Ctx, x: number, y: number, s: number, k: number): void {
  const F = featherImgs();
  const r = rng(29);
  // the flash
  if (k < 0.3) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    glowFast(ctx, x, y, s * (1 + k * 3), '#ffd060', 0.9 * (1 - k / 0.3));
    glowFast(ctx, x, y, s * 0.5, '#ffffff', 0.7 * (1 - k / 0.3));
    ctx.restore();
  }
  for (let i = 0; i < 34; i++) {
    const a = -Math.PI / 2 + (r() - 0.5) * Math.PI * 1.7;
    const sp = 0.5 + r() * 0.8;
    const e = 1 - (1 - k) ** 2.2;
    // (thrown out, then rising on the heat and curling)
    const fx = x + Math.cos(a) * s * 1.6 * sp * e + Math.sin(k * 6 + i) * s * 0.1;
    const fy = y + Math.sin(a) * s * 1.1 * sp * e - k * k * s * 1.8;
    const life = sat(1 - (k - 0.45 - r() * 0.3) / 0.35);
    if (life <= 0) continue;
    const img = F[i % F.length];
    const sz = s * (0.35 + r() * 0.3);
    ctx.save();
    ctx.translate(fx, fy);
    ctx.rotate(a + k * (r() - 0.5) * 8);
    ctx.globalAlpha = life;
    ctx.drawImage(img, -sz * 0.1, -sz * 0.27, sz, sz * 0.55);
    ctx.restore();
    // its burning tip
    if (life > 0.1) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      glowFast(ctx, fx, fy, sz * 0.4, '#ff8a2a', 0.45 * life);
      ctx.restore();
    }
  }
  ctx.globalAlpha = 1;
}

// ——— the live scene ———

function scene(ctx: Ctx, t: number, still = false): void {
  // the coals breathing: slow glows moving over the bed, brighter where a foot has just stepped
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let k = 0; k < 7; k++) {
    const d = 1.3 + ((k * 1.9 + (t * 11) / LOOP) % 11);
    const X = Math.sin(k * 2.7 + t * w(0.25)) * BED * 0.6;
    const [x, y] = P(X, 0, d);
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, 0.3);
    glowFast(ctx, 0, 0, (A * 0.5) / d, '#ff7a2a', 0.1 + 0.05 * Math.sin(t * w(1) + k));
    ctx.restore();
  }
  ctx.restore();
  // the torches' flames, flickering
  const fl = flameImg();
  for (const [d, s] of TORCHES) {
    const [x, y] = P(s * (BED + 0.45), 0, d);
    const hh = (A * 1.25) / d;
    const fh = (A * 0.42) / d;
    const wob = 1 + 0.12 * Math.sin(t * w(7) + d * 3 + s) + 0.06 * Math.sin(t * w(13) + d);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    glowFast(ctx, x, y - hh - fh * 0.3, fh * 1.6, '#ff8a2a', 0.35);
    ctx.drawImage(fl, x - fh * 0.3, y - hh - fh * wob, fh * 0.6, fh * wob * 1.05);
    ctx.restore();
  }
  // the walkers, far to near; the falterer's burst
  const items = WALKERS.map((wk, i) => {
    const u = (t / LOOP + wk.ph) % 1;
    return { i, u, s: walkAt(i, u) };
  }).sort((a, b) => b.s.d - a.s.d);
  for (const { i, u, s } of items) {
    const wk = WALKERS[i];
    const falter = i === 0;
    // (the falterer lurching from side to side as the heat gets to her)
    const lurch = falter ? Math.sin(t * 9) * 0.12 * sstep(FALTER.wob0, FALTER.burst, u) : 0;
    const [x, y] = P(s.X + lurch, 0, s.d);
    const fw = (A * FOOT_W) / s.d;
    if (falter && u >= FALTER.burst) {
      // taken in the burst: she glows white-hot and goes in the first instant, the feathers bursting from her
      const k = sat((u - FALTER.burst) / (FALTER.gone - FALTER.burst));
      const bs = walkAt(0, FALTER.burst);
      const [bx, by] = P(bs.X, 0, bs.d);
      const bw = (A * FOOT_W) / bs.d;
      const fl = feetC.get('falter');
      if (fl && k < 0.3) {
        ctx.globalAlpha = 1 - k / 0.3;
        drawHeroFoot(ctx, fl, { tilt: 0.2, sx: 1, sy: 1, lift: 0 }, bx, by, bw);
        ctx.globalAlpha = 1;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        glowFast(ctx, bx, by - bw * 0.6, bw * 0.9, '#ffb040', 0.8 * (1 - k / 0.3));
        ctx.restore();
      }
      if (k < 1) burst(ctx, bx, by - bw * 0.7, bw * 1.2, k);
      continue;
    }
    const wob = falter ? sstep(FALTER.wob0, FALTER.burst, u) : 0;
    const f = feetC.get(falter && wob > 0.15 ? 'falter' : wk.id);
    if (!f) continue;
    // its shadow and the coals' glow pressed up round it as it plants
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.translate(x, y);
    ctx.scale(1, 0.28);
    glowFast(ctx, 0, 0, fw * (0.9 + s.plant * 0.7), '#ffb040', 0.45 + s.plant * 0.45);
    ctx.restore();
    ctx.fillStyle = rgba('#000000', 0.55 * (1 - s.lift));
    ctx.beginPath();
    ctx.ellipse(x, y + 2, fw * 0.42, fw * 0.07, 0, 0, Math.PI * 2);
    ctx.fill();
    const tilt = s.side * 0.05 * s.lift + (falter ? Math.sin(t * 9 + 0.6) * 0.32 * wob : 0);
    const sink = falter ? wob * fw * 0.08 : 0;
    // (a step: up and back off the coals, then swinging forward at us, bigger, and planting)
    const reach = still ? 0 : 0.07 * Math.sin(s.lift * Math.PI * 0.5) * (s.side > 0 ? 1 : 0.6);
    const fw2 = fw * (1 + reach);
    // (out of the haze at the far end: faded in)
    ctx.globalAlpha = sstep(0, 0.07, u);
    drawHeroFoot(ctx, f, { tilt, sx: 1 + s.plant * 0.07, sy: 1 - s.plant * 0.07, lift: (s.lift * 70 - (sink / fw) * 220) * (still ? 0 : 1) }, x, y, fw2);
    ctx.globalAlpha = 1;
    // the coals' light on her toes and under her sole
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    glowFast(ctx, x, y - fw * 0.12 - s.lift * fw * 0.3, fw * 0.5, '#ff7a2a', 0.22 * sstep(0, 0.07, u));
    ctx.restore();
    // sparks kicked up at each plant
    if (s.plant > 0.05) {
      const r = rng(Math.floor(u * 9) * 13 + i);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let k = 0; k < 10; k++) {
        const a = -Math.PI / 2 + (r() - 0.5) * 2.4;
        const e = 1 - s.plant;
        const sx2 = x + Math.cos(a) * fw * (0.3 + e * 0.6) * (0.5 + r());
        const sy2 = y + Math.sin(a) * fw * (0.1 + e * 0.5) * (0.5 + r());
        glowFast(ctx, sx2, sy2, 3 + r() * 3, '#ffd070', 0.8 * s.plant * sstep(0.02, 0.1, u) * (1 - sstep(0.84, 0.9, u)));
      }
      ctx.restore();
    }
    // the falter: the heat getting to her, a red flush on the coals round her
    if (falter && wob > 0.05) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      glowFast(ctx, x, y - fw * 0.4, fw * (0.8 + wob * 0.6), '#ff3a10', 0.6 * wob);
      glowFast(ctx, x, y, fw * 0.7, '#ff2a0a', 0.7 * wob);
      ctx.restore();
    }
  }
  // sparks rising off the coals all along the bed
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let k = 0; k < 36; k++) {
    const per = LOOP / (2 + (k % 4));
    const u = ((t + k * 0.37) % per) / per;
    const d = 1.4 + ((k * 2.3) % 12);
    const X = (((k * 0.618) % 1) - 0.5) * BED * 1.8;
    const [x, y] = P(X, u * 0.9, d);
    glowFast(ctx, x + Math.sin(u * 7 + k) * 5, y, 2 + 4 / d, '#ffb040', 0.7 * Math.sin(u * Math.PI));
  }
  ctx.restore();
}

// ——— the card ———

/** The still: the falterer taken, her feathers bursting, the others walking on. */
const STILL_T = (FALTER.burst + 0.04) * LOOP;

export const PHOENIX_PACT_CARD: CardSceneSpec = {
  id: 'phoenixpact',
  frame: 'full',
  motion: 'tilt',
  focus: { x: 280, y: 214, r: 110 },
  budget: 4.75 * 1048576,
  layers: [
    { id: 'night', depth: 1, box: { x: 0, y: 0, w: W, h: H }, draw: (ctx) => night(ctx) },
    { id: 'coals', depth: 0.65, box: { x: 0, y: HZ - 2, w: W, h: H - HZ + 2 }, draw: (ctx) => coals(ctx) },
    {
      id: 'moment',
      stillOnly: true,
      depth: 0.45,
      motion: 'sprite',
      box: { x: 0, y: 0, w: W, h: H },
      draw: (ctx) => {
        for (const g of prepSteps()) void g;
        scene(ctx, STILL_T, true);
      },
    },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'full' }, 0.0, '#ffb070', 0.02, SPLIT),
  shade: cardVignette({ frame: 'full' }, 0.45, '#06030a', 0.45),
};

/** Everything the live code paints for itself, a slice a step. */
function* prepSteps(): Generator<void, void> {
  for (const wk of WALKERS) yield* footSteps(wk.id, wk.id);
  yield* footSteps('falter', WALKERS[0].id, STANCES.flinch.pose);
  featherImgs();
  yield;
  flameImg();
}

registerCardScene(PHOENIX_PACT_CARD, (k) => {
  const moment = k.sprite('moment');
  let t = 0;
  return {
    loop: LOOP,
    *prepare() {
      yield* prepSteps();
    },
    update(_dt, time) {
      moment.visible = k.calm;
      t = ((time % LOOP) + LOOP) % LOOP;
    },
    draw(ctx) {
      if (k.calm) return;
      ctx.save();
      ctx.translate(...k.shift(0.45));
      scene(ctx, t);
      ctx.restore();
    },
  };
});
