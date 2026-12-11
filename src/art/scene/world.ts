// Worlds that fill a picture: a wide sky with depth and a far landscape seen through the air, for a card (or a place)
// whose setting is the world itself, not a room or a set piece in front of a wall. Everything is laid out on one
// ground plane in perspective (`Ground`: a horizon, a vanishing point, depth z from 1 at the frame's foot to far
// away), so a sky's clouds, a plain's cracks, its fires, a crowd and a flyer's shadow all recede together, and
// everything far takes the air's colour (aerial perspective: paler, warmer or bluer, less contrast).
//
// - `wideSky(kind)`: a sky over the horizon with rows of clouds receding into it: 'storm', 'dusk', 'smoke' (a sky
//   choked with it, the sun a pale disc), 'starry', 'burning' (a red sky, smoke banks lit from below by the fires),
//   'noon' (a summer midday, fair-weather cumulus), 'clear' (not a cloud in it), 'totality' (a total eclipse: night
//   overhead, a sunset all round the horizon).
// - `crag`: a mass of rock in an outline (a sea stack, a summit boulder): faceted planes lit by their facing, cracks,
//   the stone's grain and bumps, wet glints, a rim towards the light.
// - `farRidges`: ranges of hills or mountains on the horizon, each further one paler and smaller, lit on the side
//   towards the light.
// - `land(kind)`: the ground from the horizon to the frame's foot: 'scorched' (charred earth to the horizon, cracks
//   glowing with fire, ash drifts, burnt stumps, fires and smoke columns far off), 'plains' (grass and earth in
//   bands, tree lines), 'sea' (swells compressing to the horizon, the light's glitter path).
// - `farFires`: fires burning across the land, each a flicker of flame, its glow on the ground and a column of smoke
//   leaning with the wind; periodic, so a live layer drawing it at t / its period loops seamlessly.

import { vnoise } from '../style/kit';
import { type Ctx, makeCanvas, mix, rgba, shade } from '../util';
import { type Air, type Box, type R, airMix, glowAt, glowFast } from './kit';
import { billows, fireJet } from './fx';
import { lay, noiseMask } from './paint';
import { cloud, horizonGlow, skyFill, stars, sun } from './sky';
import { bump, texture } from './texture';

// ——— the ground plane ———

/** A ground plane seen in perspective: its `horizon` (y), the vanishing point's x (`vx`), the frame's foot (`foot`,
 *  y, where depth z = 1) and the frame's width (w: at z = 1, u from −1 to 1 spans it). */
export interface Ground {
  horizon: number;
  vx: number;
  foot: number;
  w: number;
}
/** The y of depth z (1 at the foot, → the horizon far away). */
export const groundY = (g: Ground, z: number): number => g.horizon + (g.foot - g.horizon) / z;
/** The x of u (−1…1 across the frame at z = 1) at depth z. */
export const groundX = (g: Ground, u: number, z: number): number => g.vx + (u * g.w) / 2 / z;
/** The depth of a y below the horizon. */
export const groundZ = (g: Ground, y: number): number => (g.foot - g.horizon) / Math.max(0.5, y - g.horizon);
/** Air depth (0 near … 1 at the horizon) of depth z: what `airMix` takes. */
export const airDepth = (z: number): number => Math.max(0, Math.min(1, 1 - 1 / z));

// ——— skies ———

export type SkyKind = 'storm' | 'dusk' | 'smoke' | 'starry' | 'burning' | 'noon' | 'totality' | 'clear';

interface SkyLook {
  stops: [number, string][];
  /** Where the light is (fraction of the box across, and its y relative to the horizon: < 0 above it). */
  light: [number, number];
  lightCol: string;
  /** The air's colour at the horizon (what far clouds and land take). */
  haze: string;
  cloud: { lit: string; body: string; shadow: string; kind: 'cumulus' | 'stratus' | 'bank'; rows: number; a: number; rim: number };
  stars: number;
  sun?: { r: number; col: string; a: number };
}

const SKIES: Record<SkyKind, SkyLook> = {
  storm: {
    stops: [[0, '#0b0f1c'], [0.45, '#1e2638'], [0.85, '#3c4658'], [1, '#5a6272']],
    light: [0.72, -0.35],
    lightCol: '#b8c8e8',
    haze: '#56606e',
    cloud: { lit: '#7a88a4', body: '#2a3242', shadow: '#0c1018', kind: 'bank', rows: 6, a: 0.95, rim: 0.45 },
    stars: 0,
  },
  dusk: {
    stops: [[0, '#141a44'], [0.35, '#3a2a5e'], [0.7, '#a24a5a'], [0.9, '#f08a4a'], [1, '#ffd08a']],
    light: [0.3, -0.04],
    lightCol: '#ffc078',
    haze: '#f0a070',
    cloud: { lit: '#ffb07a', body: '#6a3a5a', shadow: '#2a1a3a', kind: 'bank', rows: 5, a: 0.8, rim: 0.7 },
    stars: 40,
    sun: { r: 22, col: '#fff0c8', a: 1 },
  },
  smoke: {
    stops: [[0, '#1a1412'], [0.4, '#3a2c24'], [0.8, '#6e5640'], [1, '#9a7a56']],
    light: [0.62, -0.42],
    lightCol: '#ffd8a0',
    haze: '#8a6c50',
    cloud: { lit: '#9a7a5a', body: '#3e3028', shadow: '#16100c', kind: 'bank', rows: 7, a: 0.9, rim: 0.3 },
    stars: 0,
    sun: { r: 18, col: '#ffe8c0', a: 0.55 },
  },
  starry: {
    stops: [[0, '#03050c'], [0.5, '#0a1028'], [0.85, '#1a2244'], [1, '#2c3458']],
    light: [0.8, -0.6],
    lightCol: '#c8d8ff',
    haze: '#2a3256',
    cloud: { lit: '#5a6a9a', body: '#141a34', shadow: '#060812', kind: 'bank', rows: 3, a: 0.45, rim: 0.4 },
    stars: 260,
  },
  noon: {
    // a summer midday: deep blue overhead, paling to a milky horizon, the sun high, fair-weather cumulus
    stops: [[0, '#16408e'], [0.4, '#2e6cc0'], [0.78, '#78aee4'], [0.94, '#c4dcf0'], [1, '#e2ecf2']],
    light: [0.5, -0.55],
    lightCol: '#fff4d8',
    haze: '#b4cce4',
    cloud: { lit: '#ffffff', body: '#d0dcec', shadow: '#8098b8', kind: 'cumulus', rows: 4, a: 0.85, rim: 0.55 },
    stars: 0,
    sun: { r: 18, col: '#fffef4', a: 1 },
  },
  clear: {
    // not a cloud in it: a flawless deep blue, paling only at the horizon (a calm morning, a still lake)
    stops: [[0, '#1a4a9e'], [0.5, '#3a7ccc'], [0.85, '#86b8e6'], [1, '#cfe2f2']],
    light: [0.8, -0.3],
    lightCol: '#fff2d6',
    haze: '#a8c6e4',
    cloud: { lit: '#ffffff', body: '#d8e4f0', shadow: '#90a8c8', kind: 'cumulus', rows: 0, a: 0.8, rim: 0.5 },
    stars: 0,
  },
  totality: {
    // a total eclipse at noon: night overhead, stars and planets out, and all round the horizon a sunset (the light
    // from beyond the moon's shadow)
    stops: [[0, '#05061a'], [0.45, '#141644'], [0.72, '#2e2a66'], [0.88, '#7a4a78'], [0.96, '#d47a62'], [1, '#f2b070']],
    light: [0.5, -0.55],
    lightCol: '#cfc4ff',
    haze: '#6a5684',
    cloud: { lit: '#9a7aa8', body: '#2a2448', shadow: '#0c0c22', kind: 'bank', rows: 0, a: 0.6, rim: 0.4 },
    stars: 120,
  },
  burning: {
    stops: [[0, '#14050a'], [0.3, '#3a0c10'], [0.62, '#86200e'], [0.86, '#d8501a'], [1, '#ff9a3a']],
    light: [0.5, 0.06],
    lightCol: '#ff8a34',
    haze: '#c8542a',
    cloud: { lit: '#ff7a2a', body: '#3a1410', shadow: '#12060a', kind: 'bank', rows: 7, a: 0.95, rim: 0.65 },
    stars: 0,
  },
};

export interface WideSkyOpts {
  /** The horizon's y (the sky runs from the box's top to it, and a little under it to meet the land). */
  horizon: number;
  kind: SkyKind;
  /** Move the light (fraction across the box, its y relative to the horizon). */
  light?: [number, number];
  /** Rows of clouds (default the kind's). 0: a clear sky. */
  rows?: number;
  /** Clouds' strength (0…1). */
  clouds?: number;
}

/** A sky's look: its haze (the far air's colour, for the land and anything far) and where its light is. */
export function skyLight(box: Box, o: WideSkyOpts): { haze: string; col: string; x: number; y: number; air: Air } {
  const L = SKIES[o.kind];
  const [lx, ly] = o.light ?? L.light;
  return { haze: L.haze, col: L.lightCol, x: box.x + lx * box.w, y: o.horizon + ly * (o.horizon - box.y), air: { color: L.haze, far: 0.85 } };
}

/**
 * A wide sky over `box` down to the horizon: its gradient (dithered), the light (a sun or a glow under the
 * horizon), stars where it's dark enough, and rows of clouds receding to the horizon: big and near at the top,
 * smaller, flatter and taking the haze's colour as they go back, each lit on its side towards the light.
 */
export function wideSky(ctx: Ctx, r: R, box: Box, o: WideSkyOpts): void {
  const L = SKIES[o.kind];
  const lt = skyLight(box, o);
  const H = o.horizon - box.y;
  skyFill(ctx, { x: box.x, y: box.y, w: box.w, h: H + 8 }, L.stops, 0.06);
  if (L.stars) stars(ctx, r, { x: box.x, y: box.y, w: box.w, h: H * 0.85 }, Math.round((L.stars * box.w) / 560));
  if (o.kind === 'starry') {
    // the milky way: a soft band of light across the sky, dust lanes in it
    ctx.save();
    ctx.translate(box.x + box.w * 0.5, box.y + H * 0.45);
    ctx.rotate(-0.5);
    const g = ctx.createLinearGradient(0, -H * 0.18, 0, H * 0.18);
    g.addColorStop(0, rgba('#8a9ad8', 0));
    g.addColorStop(0.5, rgba('#b8c4f0', 0.16));
    g.addColorStop(1, rgba('#8a9ad8', 0));
    ctx.fillStyle = g;
    ctx.fillRect(-box.w, -H * 0.2, box.w * 2, H * 0.4);
    lay(ctx, noiseMask(5, 31, { cover: 0.45, soft: 0.25, col: '#03050c' }), { x: -box.w, y: -H * 0.08, w: box.w * 2, h: H * 0.16 }, 0.55);
    ctx.restore();
    stars(ctx, r, { x: box.x, y: box.y + H * 0.2, w: box.w, h: H * 0.5 }, Math.round((90 * box.w) / 560), '#dfe6ff');
  }
  if (L.sun) sun(ctx, lt.x, lt.y, L.sun.r, { disc: L.sun.col, a: L.sun.a, squash: 0.7 });
  else glowAt(ctx, lt.x, lt.y, H * 0.9, lt.col, o.kind === 'burning' ? 0.55 : 0.3, 0.45);
  horizonGlow(ctx, o.horizon + 2, H * 0.4, L.haze, o.kind === 'starry' ? 0.25 : 0.5, box.x, box.x + box.w);
  // clouds on a ceiling in perspective: near ones high and big, each further one lower, smaller and flatter, closer
  // to the last, until they crowd along the horizon; drawn far to near
  const rows = o.rows ?? L.cloud.rows;
  const k = o.clouds ?? 1;
  const S = box.w / 560;
  const zs = Array.from({ length: rows }, (_, i) => 1.15 * 1.62 ** i + r() * 0.3);
  for (let i = rows - 1; i >= 0; i--) {
    const z = zs[i];
    const d = airDepth(z * 0.9);
    const near = 1 / z;
    const y = o.horizon - H * 0.92 * near;
    const cw = 330 * S * near ** 0.8;
    const ch = 92 * S * near ** 1.15;
    const n = Math.max(1, Math.round((box.w / cw) * 1.5));
    for (let j = 0; j < n; j++) {
      if (r() < 0.2) continue;
      const x = box.x + ((j + r()) / n) * box.w * 1.1 - box.w * 0.05;
      cloud(ctx, r, x, y + (r() - 0.5) * ch * 0.8, cw * (0.6 + r() * 0.8), ch * (0.6 + r() * 0.7), {
        lit: L.cloud.lit,
        body: L.cloud.body,
        shadow: L.cloud.shadow,
        sunX: lt.x,
        sunY: lt.y,
        kind: L.cloud.kind,
        rim: L.cloud.rim,
        depth: 0.1 + d * 0.85,
        air: lt.air,
        a: L.cloud.a * k * (0.75 + near * 0.25),
        wisp: 0.5,
      });
    }
  }
}

// ——— far ridges ———

export interface RidgeOpts {
  horizon: number;
  /** Ranges, far to near (default 3). */
  n?: number;
  /** How tall the nearest stands over the horizon (units). */
  h?: number;
  /** 'hills' (rounded) or 'peaks' (jagged). */
  kind?: 'hills' | 'peaks';
  /** Their colour near (the air takes the far ones). */
  col?: string;
  air: Air;
  /** The light: where it is (its side of each ridge is lit) and its colour. */
  light: [number, number];
  lightCol: string;
}

/** Ranges of hills or mountains along the horizon over [x0, x1]: the farthest smallest and palest, each nearer one
 *  darker and taller, lit along its crest on the side towards the light, its foot lost in haze. */
export function farRidges(ctx: Ctx, r: R, x0: number, x1: number, o: RidgeOpts): void {
  const n = o.n ?? 3;
  const peaks = o.kind === 'peaks';
  for (let i = 0; i < n; i++) {
    const far = n > 1 ? 1 - i / (n - 1) : 0.5;
    const h = (o.h ?? 40) * (0.4 + (1 - far) * 0.6);
    const base = o.horizon + 1 + (1 - far) * 3;
    const pts: [number, number][] = [[x0, base]];
    const step = peaks ? 7 + far * 6 : 16 + far * 10;
    let y = base - h * (0.3 + r() * 0.4);
    let v = 0;
    for (let x = x0; x <= x1 + step; x += step) {
      v += (r() - 0.5) * (peaks ? 1.6 : 0.6) - (y - (base - h * 0.55)) * 0.04;
      v *= peaks ? 0.55 : 0.8;
      y = Math.min(base - 2, Math.max(base - h, y + v * step * 0.5));
      pts.push([x, y + (peaks && r() < 0.3 ? -r() * h * 0.25 : 0)]);
    }
    pts.push([x1, base + 2], [x0, base + 2]);
    const col = airMix(o.col ?? '#2a1e1c', 0.45 + far * 0.5, o.air);
    ctx.save();
    ctx.beginPath();
    pts.forEach(([px, py], j) => (j ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
    ctx.closePath();
    ctx.fillStyle = col;
    ctx.fill();
    ctx.clip();
    // the crest lit on the light's side, the foot in haze
    const g = ctx.createLinearGradient(o.light[0] < (x0 + x1) / 2 ? x0 : x1, 0, o.light[0] < (x0 + x1) / 2 ? x1 : x0, 0);
    g.addColorStop(0, rgba(o.lightCol, 0.28 * (1 - far * 0.5)));
    g.addColorStop(1, rgba(o.lightCol, 0.04));
    ctx.globalCompositeOperation = 'source-atop';
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = g;
    ctx.beginPath();
    pts.slice(1, -2).forEach(([px, py], j) => (j ? ctx.lineTo(px, py + 1) : ctx.moveTo(px, py + 1)));
    ctx.stroke();
    const fg = ctx.createLinearGradient(0, base - h, 0, base);
    fg.addColorStop(0, rgba(o.air.color, 0));
    fg.addColorStop(1, rgba(o.air.color, 0.5));
    ctx.fillStyle = fg;
    ctx.fillRect(x0, base - h - 4, x1 - x0, h + 8);
    ctx.restore();
  }
}

// ——— lands ———

export type LandKind = 'scorched' | 'plains' | 'sea';

export interface LandOpts {
  kind: LandKind;
  air: Air;
  /** The light (its glitter on the sea, its side of things) and its colour. */
  light: [number, number];
  lightCol: string;
  /** Scorched: how much of the land glows (its cracks, 0…1, default 1). */
  heat?: number;
  /** Scorched: nearer than this depth (z: 1 at the frame's foot) the ground goes quiet (soot and ash, its seams barely
   *  lit), fading in from twice as far: under a card's text. */
  quiet?: number;
  /** Plains: grass colour; sea: water colour (near). */
  col?: string;
  seed?: number;
}

/** fbm whose finest octaves fade out as a pixel's footprint (`fw`, in the noise's own units) grows: far ground goes
 *  smooth instead of sparkling. */
function fbmLod(x: number, y: number, oct: number, fw: number, seed: number): number {
  let s = 0;
  let a = 0.5;
  let f = 1;
  let n = 0;
  for (let i = 0; i < oct; i++) {
    // (an octave fades as its wavelength nears the footprint)
    const k = Math.max(0, Math.min(1, 1.6 - fw * f * 2.2));
    if (k <= 0) break;
    s += vnoise(x * f, y * f, seed + i * 17) * a * k + 0.5 * a * (1 - k);
    n += a;
    a *= 0.5;
    f *= 2;
  }
  // (the octaves never reached count as their mean)
  for (; a > 0.03; a *= 0.5) {
    s += 0.5 * a;
    n += a;
  }
  return s / n;
}

/** What a ground shader returns at a point: its colour (0–255) and light it gives off (0–1: a crack's glow). */
type GroundPx = [number, number, number, number];

/**
 * Paint the ground from the horizon to the foot of `box` pixel by pixel in the ground's own coordinates (true
 * foreshortening: things far off squashed and small), `shade(X, Z, fw)` giving each point's colour and glow: X across
 * and Z away (screen units at the frame's foot), fw the pixel's footprint there (units). The glow is bloomed and
 * added over it. Then the air: far ground takes its colour.
 */
export function groundShade(ctx: Ctx, box: Box, g: Ground, air: Air, shade: (X: number, Z: number, fw: number) => GroundPx, o: { glow?: string; bloom?: number } = {}): void {
  const k = Math.hypot(ctx.getTransform().a, ctx.getTransform().b) || 1;
  const top = Math.max(box.y, g.horizon + 0.5);
  const bot = box.y + box.h;
  const W = Math.max(1, Math.round(box.w * k));
  const Hh = Math.max(1, Math.round((bot - top) * k));
  const [c, cx] = makeCanvas(W, Hh);
  const [e, ex] = makeCanvas(W, Hh);
  const img = cx.createImageData(W, Hh);
  const emi = ex.createImageData(W, Hh);
  const focal = g.w * 0.9;
  const ac = rgbOf(air.color);
  const gc = rgbOf(o.glow ?? '#ff7a24');
  for (let j = 0; j < Hh; j++) {
    const y = top + (j + 0.5) / k;
    const z = groundZ(g, y);
    const Z = z * focal;
    const fw = z / k;
    const ak = airDepth(z) ** 1.25 * air.far;
    for (let i = 0; i < W; i++) {
      const x = box.x + (i + 0.5) / k;
      const X = (x - g.vx) * z;
      const [r0, g0, b0, gl] = shade(X, Z, fw);
      const p = (j * W + i) * 4;
      img.data[p] = r0 + (ac[0] - r0) * ak;
      img.data[p + 1] = g0 + (ac[1] - g0) * ak;
      img.data[p + 2] = b0 + (ac[2] - b0) * ak;
      img.data[p + 3] = 255;
      if (gl > 0) {
        const gk = gl * (1 - ak * 0.6);
        emi.data[p] = gc[0];
        emi.data[p + 1] = gc[1];
        emi.data[p + 2] = gc[2];
        emi.data[p + 3] = Math.min(255, gk * 255);
      }
    }
  }
  cx.putImageData(img, 0, 0);
  ex.putImageData(emi, 0, 0);
  ctx.save();
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(c, box.x, top, box.w, bot - top);
  // the glow: the cracks' light, sharp, then bloomed into the air over them
  ctx.globalCompositeOperation = 'lighter';
  ctx.drawImage(e, box.x, top, box.w, bot - top);
  const b = (o.bloom ?? 3) * k;
  if (b > 0) {
    const [bl, bx] = makeCanvas(W, Hh);
    bx.filter = `blur(${b.toFixed(1)}px)`;
    bx.drawImage(e, 0, 0);
    ctx.globalAlpha = 0.9;
    ctx.drawImage(bl, box.x, top, box.w, bot - top);
  }
  ctx.restore();
}

const rgbOf = (hex: string): [number, number, number] => {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const lerp3 = (a: [number, number, number], b: [number, number, number], t: number): [number, number, number] => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const sat = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const sstep = (a: number, b: number, x: number) => {
  const t = sat((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/** Cellular noise: the distances to the nearest and second-nearest of a jittered grid of points (in cells). */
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

/** Scorched earth as a ground shader: charred soil with a crust broken into plates (a net of thin cracks between them,
 *  glowing with the fire under it, hotter and wider where the heat gathers), a few long fissures running hot, pale ash
 *  drifting over it, the plates' relief lit from the sky. */
export function scorchedShader(o: { heat?: number; seed?: number; quiet?: number } = {}): (X: number, Z: number, fw: number) => GroundPx {
  const heat = o.heat ?? 1;
  const sd = o.seed ?? 7;
  const qz = o.quiet ?? 0;
  const SOIL: [number, number, number] = [46, 28, 20];
  const CHAR: [number, number, number] = [10, 6, 5];
  const ASH: [number, number, number] = [112, 100, 92];
  const EMBER: [number, number, number] = [170, 52, 14];
  const CELL = 34;
  return (X, Z, fw) => {
    // the ground's own colour, with fine grit near the eye
    const s = fbmLod(X / 60, Z / 60, 7, fw / 60, sd);
    let col = lerp3(CHAR, SOIL, sstep(0.28, 0.72, s));
    // the heat under the crust: zones where the cracks run wide and hot
    const hz = fbmLod(X / 240, Z / 240, 3, fw / 240, sd + 80);
    const hot = sstep(0.5, 0.72, hz) * heat;
    // the plates: a cellular net, warped a little so its edges wander
    const wx = X / CELL + (fbmLod(X / 50, Z / 50, 3, fw / 50, sd + 9) - 0.5) * 0.9;
    const wz = Z / CELL + (fbmLod(X / 50 + 9, Z / 50, 3, fw / 50, sd + 19) - 0.5) * 0.9;
    const [d1, d2] = worley(wx, wz, sd + 33);
    const edge = d2 - d1;
    const cw = 0.04 + hot * 0.035;
    const soft = Math.min(0.35, 0.02 + fw / CELL);
    const seam = 1 - sstep(cw - soft * 0.5, cw + soft, edge);
    // each plate domed a little: lit on its far side (the sky behind), dark towards its seams
    const dome = sstep(0, 0.45, edge);
    col = lerp3(col, [col[0] * 1.35 + 6, col[1] * 1.2 + 3, col[2] * 1.1 + 2], dome * 0.5);
    // ash over it, in drifts drawn out across the wind
    const a = fbmLod(X / 40, Z / 110, 5, fw / 40, sd + 40);
    col = lerp3(col, ASH, sstep(0.58, 0.74, a) * 0.55 * (0.5 + dome * 0.5));
    // the seams: black crust at their lips, the fire's red in them
    col = lerp3(col, CHAR, (1 - sstep(cw, cw * 3 + soft, edge)) * 0.9);
    col = lerp3(col, EMBER, seam * (0.35 + hot * 0.65));
    // long fissures: ridged noise, only where it runs hot
    const n = fbmLod(X / 160, Z / 160, 3, fw / 160, sd + 120);
    const ridge = 1 - Math.abs(n * 2 - 1);
    const fw2 = 0.006 + hot * 0.01;
    const fis = sstep(1 - fw2 - soft * 0.2, 1 - fw2 * 0.3, ridge) * sstep(0.35, 0.6, hz);
    col = lerp3(col, CHAR, sstep(1 - fw2 * 4, 1 - fw2, ridge) * sstep(0.35, 0.6, hz) * 0.8);
    col = lerp3(col, EMBER, fis);
    let glow = (seam * (0.1 + hot * 0.5) + fis * 0.8) * heat;
    if (qz > 0) {
      // nearer than `quiet` (under a card's text): the crust settles into soot and ash, its seams barely lit
      const q = 1 - sstep(qz * 0.5, qz, Z);
      if (q > 0) {
        const calm = lerp3(lerp3(CHAR, SOIL, 0.45 + (s - 0.5) * 0.6), ASH, sstep(0.55, 0.8, a) * 0.3);
        col = lerp3(col, calm, q * 0.75);
        glow *= 1 - q * 0.85;
      }
    }
    return [col[0], col[1], col[2], Math.min(1, glow)];
  };
}

/** Plains as a ground shader: grass in patches, earth showing through, mown-looking bands of light and dark. */
export function plainsShader(o: { col?: string; seed?: number } = {}): (X: number, Z: number, fw: number) => GroundPx {
  const G = rgbOf(o.col ?? '#3e5226');
  const D: [number, number, number] = [G[0] * 0.45, G[1] * 0.5, G[2] * 0.4];
  const L: [number, number, number] = [Math.min(255, G[0] * 1.5), Math.min(255, G[1] * 1.4), G[2] * 1.1];
  const E: [number, number, number] = [72, 58, 36];
  const sd = o.seed ?? 3;
  return (X, Z, fw) => {
    const s = fbmLod(X / 80, Z / 80, 5, fw / 80, sd);
    let col = lerp3(D, L, sstep(0.25, 0.75, s));
    const e = fbmLod(X / 40, Z / 40, 4, fw / 40, sd + 30);
    col = lerp3(col, E, sstep(0.66, 0.8, e) * 0.7);
    return [col[0], col[1], col[2], 0];
  };
}

/** A frozen lake or fjord as a ground shader: clear black ice with the depth showing in it (greener where it's
 *  thick), white cracks in a net with a few long fractures running across, snow blown over it in long drifts along the
 *  wind and in powdery patches; `sky` tints the ice with what it reflects; nearer than `quiet` (under a card's text) the
 *  drifts and cracks calm into plain snowy ice. */
export function iceShader(o: { seed?: number; quiet?: number; sky?: string } = {}): (X: number, Z: number, fw: number) => GroundPx {
  const sd = o.seed ?? 5;
  const qz = o.quiet ?? 0;
  const DEEP: [number, number, number] = [8, 22, 34];
  const CLEAR: [number, number, number] = [22, 58, 74];
  const SKY = rgbOf(o.sky ?? '#2a4a6a');
  const SNOW: [number, number, number] = [176, 200, 222];
  const CRACK: [number, number, number] = [196, 232, 250];
  const CELL = 120;
  return (X, Z, fw) => {
    // the ice's depth: dark where it's clear, greener and paler where it's thick or full of bubbles
    const d = fbmLod(X / 90, Z / 90, 5, fw / 90, sd);
    let col = lerp3(DEEP, CLEAR, sstep(0.3, 0.75, d));
    // the sky in it, more of it far off (a glancing look)
    col = lerp3(col, SKY, Math.min(0.55, 0.15 + Z / 4000));
    // cracks: a net of plates, the seams white, a dark line beside each (the crack's depth)
    const wx = X / CELL + (fbmLod(X / 60, Z / 60, 3, fw / 60, sd + 9) - 0.5) * 0.8;
    const wz = Z / (CELL * 0.6) + (fbmLod(X / 60 + 7, Z / 60, 3, fw / 60, sd + 19) - 0.5) * 0.8;
    const [d1, d2] = worley(wx, wz, sd + 33);
    const edge = d2 - d1;
    const soft = Math.min(0.3, 0.015 + fw / CELL);
    const seam = 1 - sstep(0.02 - soft * 0.4, 0.02 + soft, edge);
    col = lerp3(col, [col[0] * 0.6, col[1] * 0.6, col[2] * 0.7], (1 - sstep(0.02, 0.07 + soft, edge)) * 0.5);
    col = lerp3(col, CRACK, seam * 0.28);
    // long fractures across it
    const n = fbmLod(X / 260, Z / 140, 3, fw / 140, sd + 120);
    const ridge = 1 - Math.abs(n * 2 - 1);
    col = lerp3(col, CRACK, sstep(0.985 - soft * 0.1, 0.996, ridge) * 0.8);
    // snow: long drifts blown across, and patches
    const sn = fbmLod(X / 160, Z / 40, 5, fw / 40, sd + 40);
    const patch = fbmLod(X / 70, Z / 70, 4, fw / 70, sd + 60);
    const snow = Math.max(sstep(0.6, 0.76, sn), sstep(0.68, 0.8, patch) * 0.6);
    col = lerp3(col, lerp3(SNOW, [255, 255, 255], sstep(0.7, 0.9, sn) * 0.3), snow * 0.7);
    if (qz > 0) {
      const q = 1 - sstep(qz * 0.5, qz, Z);
      if (q > 0) col = lerp3(col, lerp3(CLEAR, SNOW, 0.35 + (d - 0.5) * 0.3), q * 0.6);
    }
    return [col[0], col[1], col[2], 0];
  };
}

/** A line across the ground in perspective: points (u, z) projected, stroked with each width at its depth. */
function groundLine(ctx: Ctx, g: Ground, pts: [number, number][], w: number, col: string, a: number): void {
  ctx.strokeStyle = rgba(col, a);
  ctx.lineCap = 'round';
  for (let i = 0; i < pts.length - 1; i++) {
    const [u0, z0] = pts[i];
    const [u1, z1] = pts[i + 1];
    ctx.lineWidth = Math.max(0.3, w / ((z0 + z1) / 2));
    ctx.beginPath();
    ctx.moveTo(groundX(g, u0, z0), groundY(g, z0));
    ctx.lineTo(groundX(g, u1, z1), groundY(g, z1));
    ctx.stroke();
  }
}

/** Things standing on scorched ground: rocks and burnt stumps, `n` of them between depths z0 and z1, each with its
 *  shadow, lit on its edge towards the light, far ones in the air. */
export function scorchedLitter(ctx: Ctx, r: R, g: Ground, o: { n?: number; z0?: number; z1?: number; air: Air; lightCol: string; spread?: number }): void {
  const S = g.w / 560;
  const items = Array.from({ length: o.n ?? 40 }, () => {
    const z = (o.z0 ?? 1.1) + r() ** 1.3 * ((o.z1 ?? 26) - (o.z0 ?? 1.1));
    return { z, u: (r() - 0.5) * (o.spread ?? 2.4) * Math.min(z, 9) * 0.7, stump: r() < 0.35, a: r(), b: r(), c: r(), d: r() };
  }).sort((p, q) => q.z - p.z);
  for (const it of items) {
    const { z } = it;
    const x = groundX(g, it.u, z);
    const y = groundY(g, z);
    const s = S / z;
    const fade = 1 - airDepth(z);
    const dark = airMix('#0c0606', airDepth(z) * 0.95, o.air);
    if (it.stump) {
      // a stump: a charred trunk snapped off, a branch or two
      const h = (18 + it.a * 40) * s;
      const wd = Math.max(0.6, (3 + it.b * 3) * s);
      const lean = (it.c - 0.5) * h * 0.25;
      ctx.strokeStyle = dark;
      ctx.lineCap = 'round';
      ctx.lineWidth = wd;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + lean, y - h);
      if (it.d < 0.6) {
        ctx.moveTo(x + lean * 0.6, y - h * 0.6);
        ctx.lineTo(x + lean * 0.6 + (it.d - 0.3) * h * 0.9, y - h * (0.85 + it.a * 0.3));
      }
      ctx.stroke();
      ctx.lineWidth = wd * 0.4;
      ctx.strokeStyle = rgba(o.lightCol, 0.4 * fade);
      ctx.beginPath();
      ctx.moveTo(x + wd * 0.3, y);
      ctx.lineTo(x + lean + wd * 0.3, y - h);
      ctx.stroke();
    } else {
      // a rock: a low lump, its shadow, its top caught by the light
      const rw = (5 + it.a * 14) * s;
      const rh = rw * (0.4 + it.b * 0.35);
      ctx.fillStyle = rgba('#000000', 0.4 * fade);
      ctx.beginPath();
      ctx.ellipse(x + rw * 0.35, y + rh * 0.1, rw * 1.2, rh * 0.3, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = dark;
      ctx.beginPath();
      ctx.moveTo(x - rw, y);
      ctx.quadraticCurveTo(x - rw * 0.8, y - rh * 1.1, x - rw * 0.1 + (it.c - 0.5) * rw * 0.5, y - rh);
      ctx.quadraticCurveTo(x + rw * 0.8, y - rh * 0.9, x + rw, y);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = rgba(o.lightCol, 0.32 * fade);
      ctx.beginPath();
      ctx.ellipse(x - rw * 0.2, y - rh * 0.8, rw * 0.55, rh * 0.22, -0.1, Math.PI, 0);
      ctx.fill();
    }
  }
}

/**
 * The land from the horizon to the foot of `box` on the ground `g`: 'scorched' (charred earth to the horizon, ash
 * drifting over it, cracks glowing with the fire under it, rocks and burnt stumps standing up off it, paler and redder
 * in the far haze), 'plains' (grass in patches, earth showing, tree lines far off), 'sea' (swells compressing to the
 * horizon, the light's glitter path).
 */
export function land(ctx: Ctx, r: R, box: Box, g: Ground, o: LandOpts): void {
  const top = g.horizon - 1;
  const bx = { x: box.x, y: top, w: box.w, h: box.y + box.h - top };
  const haze = o.air.color;
  if (o.kind === 'scorched') {
    groundShade(ctx, box, g, o.air, scorchedShader({ heat: o.heat, seed: o.seed, quiet: o.quiet ? o.quiet * g.w * 0.9 : 0 }));
    scorchedLitter(ctx, r, g, { air: o.air, lightCol: o.lightCol });
    heatHaze(ctx, box, g.horizon, haze, 0.2);
    return;
  }
  if (o.kind === 'plains') {
    groundShade(ctx, box, g, o.air, plainsShader({ col: o.col, seed: o.seed }));
    // tree lines far off
    for (let i = 0; i < 9; i++) {
      const z = 6 + r() * 24;
      const y = groundY(g, z);
      const x = box.x + r() * box.w;
      const w = (60 + r() * 120) / Math.sqrt(z);
      ctx.fillStyle = airMix('#1a2410', airDepth(z) * 0.9, o.air);
      ctx.beginPath();
      ctx.ellipse(x, y, w, Math.max(1, 14 / z ** 0.8), 0, Math.PI, 0);
      ctx.fill();
    }
    return;
  }
  // the sea
  ctx.save();
  ctx.beginPath();
  ctx.rect(bx.x, bx.y, bx.w, bx.h);
  ctx.clip();
  const base = o.col ?? '#1c3448';
  skyFill(ctx, bx, [[0, mix(haze, base, 0.35)], [0.25, mix(base, haze, 0.3)], [1, base]], 0.05);
  // swells: lines compressing to the horizon, lit on their crests towards the light
  for (let i = 0; i < 160; i++) {
    const z = 1 + r() ** 1.6 * 30;
    const u = (r() - 0.5) * 2.6 * z * 0.6;
    const len = 0.15 + r() * 0.4;
    groundLine(ctx, g, [[u - len, z], [u + len, z + 0.02]], 2.2, '#06121c', 0.3 * (1 - airDepth(z) * 0.8));
    groundLine(ctx, g, [[u - len * 0.6, z - 0.04], [u + len * 0.6, z - 0.02]], 1.2, o.lightCol, 0.2 * (1 - airDepth(z) * 0.6));
  }
  // the glitter path under the light
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 160; i++) {
    const y = top + r() ** 1.8 * bx.h;
    const z = groundZ(g, y);
    const x = o.light[0] + (r() - 0.5) * (14 + (bx.h / Math.max(1, z)) * 0.5);
    const w = (2 + r() * 10) / Math.sqrt(z);
    ctx.fillStyle = rgba(o.lightCol, (0.15 + r() * 0.4) * (1 - airDepth(z) * 0.4));
    ctx.fillRect(x - w / 2, y, w, Math.max(0.5, 1.6 / Math.sqrt(z)));
  }
  ctx.restore();
}

// ——— rock spires ———

export interface Spire {
  /** On the ground: u across, depth z; its height and width at z = 1 (units). */
  u: number;
  z: number;
  h: number;
  w: number;
}

/**
 * Pinnacles of rock standing up off the ground (a badland's stacks, a volcanic plain's spires), each at its place on
 * the ground `g`: a tapering column with ledges and a broken top, lit along its edge towards the light, dark on its
 * far side, its foot in its own shadow and rubble; the far ones in the air. Drawn far to near.
 */
export function spires(ctx: Ctx, r: R, g: Ground, o: { items: Spire[]; air: Air; lightX: number; lightCol: string; col?: string }): void {
  for (const sp of [...o.items].sort((a, b) => b.z - a.z)) {
    const x = groundX(g, sp.u, sp.z);
    const y = groundY(g, sp.z);
    const h = sp.h / sp.z;
    const w = sp.w / sp.z;
    const ad = airDepth(sp.z) ** 2.2;
    const body = airMix(o.col ?? '#1a0e0c', ad, o.air);
    // its outline: up one side, ledges, a broken crown, down the other
    const pts: [number, number][] = [];
    const n = 9;
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const ww = w * (0.5 - t * 0.32) * (1 + (r() - 0.5) * 0.25);
      pts.push([x - ww + (r() - 0.5) * w * 0.06, y - h * t]);
    }
    pts.push([x - w * 0.12, y - h * 1.04], [x + w * 0.02, y - h * (0.96 + r() * 0.08)], [x + w * 0.14, y - h * 0.99]);
    for (let i = n; i >= 0; i--) {
      const t = i / n;
      const ww = w * (0.5 - t * 0.32) * (1 + (r() - 0.5) * 0.25);
      pts.push([x + ww + (r() - 0.5) * w * 0.06, y - h * t]);
    }
    // its shadow on the ground, away from the light
    const away = o.lightX < x ? 1 : -1;
    ctx.fillStyle = rgba('#000000', 0.35 * (1 - ad));
    ctx.beginPath();
    ctx.ellipse(x + away * w * 0.5, y + 1, w * 0.9, Math.max(1, w * 0.12), 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.beginPath();
    pts.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
    ctx.closePath();
    ctx.fillStyle = body;
    ctx.fill();
    ctx.clip();
    // the light's side lit, the far side in shade; strata across it
    const lg = ctx.createLinearGradient(x - away * w * 0.6, 0, x + away * w * 0.6, 0);
    lg.addColorStop(0, rgba(o.lightCol, 0.42 * (1 - ad * 0.7)));
    lg.addColorStop(0.35, rgba(o.lightCol, 0.08 * (1 - ad)));
    lg.addColorStop(1, rgba('#000000', 0.3 * (1 - ad)));
    ctx.fillStyle = lg;
    ctx.fillRect(x - w, y - h * 1.1, w * 2, h * 1.2);
    ctx.lineWidth = Math.max(0.5, w * 0.03);
    for (let i = 0; i < 7; i++) {
      const sy = y - h * (0.08 + i * 0.13 + r() * 0.05);
      ctx.strokeStyle = rgba('#000000', 0.3 * (1 - ad));
      ctx.beginPath();
      ctx.moveTo(x - w, sy);
      ctx.lineTo(x + w, sy + (r() - 0.5) * w * 0.15);
      ctx.stroke();
      ctx.strokeStyle = rgba(o.lightCol, 0.2 * (1 - ad));
      ctx.beginPath();
      ctx.moveTo(x - w, sy - ctx.lineWidth * 1.2);
      ctx.lineTo(x + w, sy - ctx.lineWidth * 1.2 + (r() - 0.5) * w * 0.15);
      ctx.stroke();
    }
    // its foot lost in the ground's haze
    const fg = ctx.createLinearGradient(0, y - h * 0.25, 0, y);
    fg.addColorStop(0, rgba(o.air.color, 0));
    fg.addColorStop(1, rgba(o.air.color, 0.25 + ad * 0.4));
    ctx.fillStyle = fg;
    ctx.fillRect(x - w, y - h * 0.25, w * 2, h * 0.25 + 1);
    ctx.restore();
  }
}

// ——— fires across the land ———

export interface FarFire {
  /** On the ground: u across, depth z. */
  u: number;
  z: number;
  /** Its size (1: a house on fire at z = 1, about 60 units). */
  s: number;
}

/** Fires scattered over the ground (for farFires): `n` of them, between depths z0 and z1. */
export function scatterFires(r: R, n: number, z0 = 2, z1 = 20, spread = 2.2): FarFire[] {
  return Array.from({ length: n }, () => {
    const z = z0 + (r() ** 1.4) * (z1 - z0);
    return { u: (r() - 0.5) * spread * Math.min(z, 8) * 0.7, z, s: 0.5 + r() * 0.8 };
  });
}

let fireSmoke: HTMLCanvasElement[] | null = null;

/**
 * Fires burning across the land, at `ph` (0…1, periodic: a live layer draws it at t / its period): each a
 * few flames (fireJet's billows rising), its glow on the ground round it, and a column of smoke rising from it,
 * leaning with `wind` and spreading as it goes. Far ones fade into the air.
 */
export function farFires(ctx: Ctx, g: Ground, fires: FarFire[], ph: number, o: { air: Air; wind?: number; smoke?: number; scale?: number } = { air: { color: '#c8542a', far: 0.8 } }): void {
  const sc = o.scale ?? 1;
  const wind = o.wind ?? 0.4;
  const smoke = (fireSmoke ??= billows('#1a0e0c', true));
  const a0 = ctx.globalAlpha;
  for (let i = 0; i < fires.length; i++) {
    const f = fires[i];
    const x = groundX(g, f.u, f.z);
    const y = groundY(g, f.z);
    const s = (f.s * sc) / f.z;
    const fade = 1 - airDepth(f.z) * 0.6;
    // its smoke: billows rising and leaning, each its own place in the cycle
    if ((o.smoke ?? 1) > 0) {
      for (let j = 0; j < 7; j++) {
        const p = (ph + j / 7 + i * 0.13) % 1;
        const rad = s * (14 + p * 46);
        ctx.globalAlpha = a0 * 0.42 * (o.smoke ?? 1) * Math.min(1, p / 0.15) * (1 - p) * fade;
        ctx.drawImage(smoke[(i + j) % 4], x + wind * p * p * s * 260 - rad, y - s * 20 - p * s * 220 - rad, rad * 2, rad * 2);
      }
      ctx.globalAlpha = a0;
    }
    // its glow on the ground and round it, flickering (glowFast: a gradient painted once, as this runs every frame)
    const fl = 0.8 + 0.2 * Math.sin((ph * 7 + i * 0.37) * Math.PI * 2);
    glowFast(ctx, x, y, s * 50, '#ff6a1a', 0.3 * fade * fl);
    glowFast(ctx, x, y - s * 14, s * 34, '#ff8a2a', 0.35 * fade * fl);
    // the flames
    fireJet(ctx, x, y, -Math.PI / 2 + Math.sin(i * 3.1) * 0.2 - wind * 0.15, s * 46 * fl, s * 18, s * 6, (ph * 2 + i * 0.29) % 1, { n: 7, a: 0.9 * fade, stretch: 1.6, seed: 5 + i });
  }
}

/** A heat shimmer's colour wash over the horizon band (a still's finishing touch on a burning land). */
export function heatHaze(ctx: Ctx, box: Box, horizon: number, col: string, a = 0.35): void {
  const g = ctx.createLinearGradient(0, horizon - 30, 0, horizon + 40);
  g.addColorStop(0, rgba(col, 0));
  g.addColorStop(0.45, rgba(col, a));
  g.addColorStop(1, rgba(col, 0));
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  ctx.fillStyle = g;
  ctx.fillRect(box.x, horizon - 30, box.w, 70);
  ctx.restore();
}

// ——— crags ———

export interface CragOpts {
  /** The rock's colour (its lit face's, before the light's colour). */
  col: string;
  /** Towards the light (a direction, [-1, -1] the top left) and its colour. */
  light: [number, number];
  lightCol: string;
  /** Wet (rain, spray): glints down its lit faces and a sheen (0…1). */
  wet?: number;
  /** How big its facets are (units, default a fifth of its size). */
  facet?: number;
  /** Layered rock (a sea stack's sandstone, a cliff's shale): bands this deep (units), each a ledge (a lit lip, a
   *  shadow under it), alternating in tone, tilted a little (`dip`, radians). */
  strata?: number;
  dip?: number;
  /** Turned two ways: the faces on the far side of this x (a vertical edge down it) in shadow. */
  edgeX?: number;
  air?: Air;
  depth?: number;
}

/**
 * A mass of rock in `outline` (a sea stack's top, a summit boulder, a cliff): broken into facets, each a plane turned its
 * own way and lit by how it faces the light (lit faces in the light's colour, the ones turned away in shade), a few
 * cracks with a lit lip, the stone's grain and bumps (texture 'stone', when loaded), wet glints running down its lit
 * faces, its edges towards the light caught in a rim and its foot in its own occlusion.
 */
export function crag(ctx: Ctx, r: R, outline: [number, number][], o: CragOpts): void {
  const path = new Path2D();
  outline.forEach(([x, y], i) => (i ? path.lineTo(x, y) : path.moveTo(x, y)));
  path.closePath();
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const [x, y] of outline) {
    x0 = Math.min(x0, x);
    y0 = Math.min(y0, y);
    x1 = Math.max(x1, x);
    y1 = Math.max(y1, y);
  }
  const bw = x1 - x0;
  const bh = y1 - y0;
  const base = o.air ? airMix(o.col, o.depth ?? 0, o.air) : o.col;
  const ln = Math.hypot(o.light[0], o.light[1]) || 1;
  const L = [o.light[0] / ln, o.light[1] / ln];
  ctx.save();
  ctx.clip(path);
  // its body: lit towards the light, falling into shade away from it
  const g = ctx.createLinearGradient(x0 + bw * (0.5 + L[0] * 0.5), y0 + bh * (0.5 + L[1] * 0.5), x0 + bw * (0.5 - L[0] * 0.5), y0 + bh * (0.5 - L[1] * 0.5));
  g.addColorStop(0, mix(base, o.lightCol, 0.18));
  g.addColorStop(0.5, base);
  g.addColorStop(1, shade(base, -0.45));
  ctx.fillStyle = g;
  ctx.fillRect(x0 - 2, y0 - 2, bw + 4, bh + 4);
  // facets: planes turned this way and that, each lit by its own facing
  const f = o.facet ?? Math.max(10, Math.min(bw, bh) / 5);
  const n = Math.round(((bw * bh) / (f * f)) * 1.6);
  for (let i = 0; i < n; i++) {
    const cx = x0 + r() * bw;
    const cy = y0 + r() * bh;
    const a = r() * Math.PI * 2;
    const nx = Math.cos(a);
    const ny = Math.sin(a) * 0.8 - 0.2;
    const lit = nx * L[0] + ny * L[1];
    const pts: [number, number][] = [];
    const k = 3 + Math.floor(r() * 3);
    const rad = f * (0.5 + r() * 0.8);
    for (let j = 0; j < k; j++) {
      const t = (j / k) * Math.PI * 2 + r() * 0.6;
      pts.push([cx + Math.cos(t) * rad * (0.7 + r() * 0.5), cy + Math.sin(t) * rad * 0.7 * (0.7 + r() * 0.5)]);
    }
    ctx.fillStyle = lit > 0 ? rgba(mix(base, o.lightCol, 0.4), lit * 0.18) : rgba(shade(base, -0.6), -lit * 0.22);
    ctx.beginPath();
    pts.forEach(([px, py], j) => (j ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
    ctx.closePath();
    ctx.fill();
    // its edge towards the light caught
    if (lit > 0.3) {
      ctx.strokeStyle = rgba(o.lightCol, 0.12 * lit);
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      ctx.lineTo(pts[1][0], pts[1][1]);
      ctx.stroke();
    }
  }
  // strata: bands of layered rock, each one's lip a ledge, alternating a touch lighter and darker
  if (o.strata) {
    const dip = o.dip ?? 0.04;
    let y = y0 + o.strata * (0.3 + r() * 0.5);
    let band = 0;
    while (y < y1) {
      const h = o.strata * (0.6 + r() * 0.8);
      const bd = dip * (0.6 + r() * 0.8);
      const ph = r() * 9;
      const wav = (x: number) => y + (x - x0) * bd + Math.sin(x * 0.05 + ph) * 2.2 + Math.sin(x * 0.013 + ph * 2) * 3;
      ctx.fillStyle = band % 2 ? rgba(shade(base, -0.4), 0.18) : rgba(mix(base, '#b8a890', 0.25), 0.1);
      ctx.beginPath();
      ctx.moveTo(x0, wav(x0));
      for (let x = x0; x <= x1 + 6; x += 6) ctx.lineTo(x, wav(x));
      ctx.lineTo(x1, wav(x1) + h);
      ctx.lineTo(x0, wav(x0) + h);
      ctx.closePath();
      ctx.fill();
      // the ledge: a lit lip, the shadow it casts under it
      // (in broken runs: a ledge stops and starts)
      ctx.lineWidth = 1;
      for (let x = x0; x <= x1; ) {
        const run = 20 + r() * 70;
        const gap = 6 + r() * 30;
        ctx.strokeStyle = rgba(o.lightCol, 0.1 + r() * 0.16);
        ctx.beginPath();
        for (let xx = x; xx <= Math.min(x1, x + run); xx += 5) (xx === x ? ctx.moveTo(xx, wav(xx) - 0.8) : ctx.lineTo(xx, wav(xx) - 0.8 + (r() - 0.5) * 0.6));
        ctx.stroke();
        ctx.strokeStyle = rgba('#000000', 0.2 + r() * 0.2);
        ctx.lineWidth = 1.6 + r() * 1.4;
        ctx.beginPath();
        for (let xx = x; xx <= Math.min(x1, x + run); xx += 5) (xx === x ? ctx.moveTo(xx, wav(xx) + 1.4) : ctx.lineTo(xx, wav(xx) + 1.4));
        ctx.stroke();
        ctx.lineWidth = 1;
        x += run + gap;
      }
      y += h;
      band++;
    }
  }
  // cracks: dark, jagged, a lit lip on the side towards the light
  for (let i = 0; i < Math.round(bw / 40); i++) {
    let x = x0 + r() * bw;
    let y = y0 + r() * bh * 0.5;
    const pts: [number, number][] = [[x, y]];
    for (let j = 0; j < 6; j++) {
      x += (r() - 0.5) * f * 0.7;
      y += f * (0.3 + r() * 0.4);
      pts.push([x, y]);
    }
    for (const [dx, dy, col, w] of [
      [0, 0, rgba(shade(base, -0.75), 0.8), 1.4],
      [L[0] * 1.2, L[1] * 1.2, rgba(o.lightCol, 0.22), 0.7],
    ] as const) {
      ctx.strokeStyle = col;
      ctx.lineWidth = w;
      ctx.beginPath();
      pts.forEach(([px, py], j) => (j ? ctx.lineTo(px + dx, py + dy) : ctx.moveTo(px + dx, py + dy)));
      ctx.stroke();
    }
  }
  // the stone's grain and its bumps, lit from the light
  const box = { x: x0, y: y0, w: bw, h: bh };
  texture(ctx, 'stone', path, box, { scale: Math.max(60, f * 4), alpha: 0.55, offset: [r() * 300, r() * 300] });
  bump(ctx, 'stone', path, box, { scale: Math.max(60, f * 4), light: [L[0], L[1]], depth: 1.2, alpha: 0.5 });
  // wet: glints running down the lit faces
  const wet = o.wet ?? 0;
  if (wet > 0) {
    ctx.lineCap = 'round';
    for (let i = 0; i < Math.round((bw * bh) / 400) * wet; i++) {
      const x = x0 + r() * bw;
      const y = y0 + r() * bh;
      const l = 2 + r() * f * 0.5;
      ctx.strokeStyle = rgba(o.lightCol, (0.1 + r() * 0.25) * wet);
      ctx.lineWidth = 0.6;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (r() - 0.5) * 1.5, y + l);
      ctx.stroke();
    }
  }
  // turned two ways: the far faces past the edge in shadow, the edge itself caught
  if (o.edgeX !== undefined) {
    const ex = o.edgeX;
    const sg = ctx.createLinearGradient(ex - bw * 0.06, 0, x1, 0);
    sg.addColorStop(0, rgba('#02040a', 0));
    sg.addColorStop(0.18, rgba('#02040a', 0.42));
    sg.addColorStop(1, rgba('#02040a', 0.62));
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.moveTo(ex - bw * 0.06, y0 - 2);
    ctx.lineTo(x1 + 2, y0 - 2);
    ctx.lineTo(x1 + 2, y1 + 2);
    ctx.lineTo(ex - bw * 0.06 + bh * 0.05, y1 + 2);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = rgba(o.lightCol, 0.12);
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(ex, y0);
    for (let y = y0; y <= y1; y += 12) ctx.lineTo(ex + ((y - y0) / bh) * bh * 0.05 + (r() - 0.5) * 6, y);
    ctx.stroke();
  }
  // its foot in occlusion
  const og = ctx.createLinearGradient(0, y1 - bh * 0.35, 0, y1);
  og.addColorStop(0, 'rgba(0,0,0,0)');
  og.addColorStop(1, 'rgba(0,0,0,0.4)');
  ctx.fillStyle = og;
  ctx.fillRect(x0, y1 - bh * 0.35, bw, bh * 0.35);
  ctx.restore();
  // the rim: its outline's edges that face the light
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < outline.length; i++) {
    const [ax, ay] = outline[i];
    const [cx, cy] = outline[(i + 1) % outline.length];
    // (the edge's outward normal, for a clockwise outline on screen)
    const ex = cx - ax;
    const ey = cy - ay;
    const el = Math.hypot(ex, ey) || 1;
    const facing = (ey / el) * L[0] - (ex / el) * L[1];
    if (facing <= 0.15) continue;
    ctx.strokeStyle = rgba(o.lightCol, 0.5 * facing * (1 - (o.depth ?? 0) * 0.6));
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(cx, cy);
    ctx.stroke();
  }
  ctx.restore();
}

// ——— a massif from a height field ———

export interface MassifOpts {
  /** Its outline: nothing is painted outside it. */
  outline: [number, number][];
  /** How far each point stands out towards us (scene units): the mountain's bulk and anything carved into it (a
   *  brow, a hollow, a ridge). Ridges and gullies running down its faces are added on top (`rough`). */
  height: (x: number, y: number) => number;
  /** The ridges' and gullies' depth (units, default 22) and their size (default 34): they run down the slope. */
  rough?: number;
  grain?: number;
  /** Towards the light (x right, y down, z out of the picture) and its colour; the sky's colour fills the shade. */
  light: [number, number, number];
  lightCol: string;
  sky: string;
  /** Rock's and snow's colours. */
  rock?: string;
  snow?: string;
  /** How readily snow lies (0…1, default 0.55: on everything that faces up a little); none below `snowline` (y). */
  snowy?: number;
  snowline?: number;
  /** Where the snow should stay off (a crevasse, a cave): 0…1 at a point. */
  bare?: (x: number, y: number) => number;
  /** The air thickening towards the mountain's foot (its y) and the air's colour. */
  foot?: number;
  air?: string;
  seed?: number;
}

/**
 * A mountain painted pixel by pixel from a height field: rock and snow by how each point faces (snow on what faces up,
 * rock on the steep faces and in the gullies), lit by one light wrapped round the forms with the sky's colour in the
 * shade, occlusion in the hollows (from how far a point sits below its surroundings), ridges and gullies running down
 * its faces, the air thickening towards its foot. A face, a brow or a hollow carved into the height reads as part of
 * the rock (a giant asleep in the mountain).
 */
export function massif(ctx: Ctx, box: Box, o: MassifOpts): void {
  const k = Math.hypot(ctx.getTransform().a, ctx.getTransform().b) || 1;
  const Wp = Math.max(2, Math.round(box.w * k));
  const Hp = Math.max(2, Math.round(box.h * k));
  const sd = o.seed ?? 11;
  const rough = o.rough ?? 22;
  const gr = o.grain ?? 34;
  const h = new Float32Array(Wp * Hp);
  for (let j = 0; j < Hp; j++) {
    const y = box.y + (j + 0.5) / k;
    for (let i = 0; i < Wp; i++) {
      const x = box.x + (i + 0.5) / k;
      // (ridges down the slope: ridged noise stretched along it, finer ridges on the big ones)
      const n1 = 1 - Math.abs(fbmLod(x / gr, y / (gr * 1.3), 4, 0.5 / (gr * k), sd) * 2 - 1);
      const n2 = 1 - Math.abs(fbmLod(x / (gr * 0.4), y / gr, 3, 0.5 / (gr * 0.4 * k), sd + 7) * 2 - 1);
      h[j * Wp + i] = o.height(x, y) + rough * (n1 * n1 * 0.8 + n2 * 0.35);
    }
  }
  // (each point's height against its surroundings': hollows sit below, for the occlusion)
  const blur = new Float32Array(Wp * Hp);
  const R = Math.max(2, Math.round(7 * k));
  const tmp = new Float32Array(Wp * Hp);
  for (let j = 0; j < Hp; j++) {
    let s = 0;
    for (let i = -R; i <= R; i++) s += h[j * Wp + Math.min(Wp - 1, Math.max(0, i))];
    for (let i = 0; i < Wp; i++) {
      tmp[j * Wp + i] = s / (2 * R + 1);
      s += h[j * Wp + Math.min(Wp - 1, i + R + 1)] - h[j * Wp + Math.max(0, i - R)];
    }
  }
  for (let i = 0; i < Wp; i++) {
    let s = 0;
    for (let j = -R; j <= R; j++) s += tmp[Math.min(Hp - 1, Math.max(0, j)) * Wp + i];
    for (let j = 0; j < Hp; j++) {
      blur[j * Wp + i] = s / (2 * R + 1);
      s += tmp[Math.min(Hp - 1, j + R + 1) * Wp + i] - tmp[Math.max(0, j - R) * Wp + i];
    }
  }
  const [lx0, ly0, lz0] = o.light;
  const ll = Math.hypot(lx0, ly0, lz0) || 1;
  const [lx, ly, lz] = [lx0 / ll, ly0 / ll, lz0 / ll];
  const LC = rgbOf(o.lightCol);
  const SK = rgbOf(o.sky);
  const ROCK = rgbOf(o.rock ?? '#4a5468');
  const SNOW = rgbOf(o.snow ?? '#eef4fc');
  const AIR = rgbOf(o.air ?? o.sky);
  const snowy = o.snowy ?? 0.55;
  const img = new ImageData(Wp, Hp);
  for (let j = 0; j < Hp; j++) {
    const y = box.y + (j + 0.5) / k;
    for (let i = 0; i < Wp; i++) {
      const x = box.x + (i + 0.5) / k;
      const p = j * Wp + i;
      const hx = (h[j * Wp + Math.min(Wp - 1, i + 1)] - h[j * Wp + Math.max(0, i - 1)]) * k * 0.5;
      const hy = (h[Math.min(Hp - 1, j + 1) * Wp + i] - h[Math.max(0, j - 1) * Wp + i]) * k * 0.5;
      // (the surface's normal: out of the picture, leaning against the slope)
      const nl = Math.hypot(hx, hy, 1);
      const nx = -hx / nl;
      const ny = -hy / nl;
      const nz = 1 / nl;
      const dif = nx * lx + ny * ly + nz * lz;
      // (wrapped: the shade side still turns)
      const lit = Math.max(0, (dif + 0.25) / 1.25);
      // snow on what faces up (ny < 0 on the screen), broken up by noise, never on the steepest faces
      const up = -ny * 0.9 + nz * 0.35;
      const brk = fbmLod(x / 18, y / 26, 3, 0.5 / (18 * k), sd + 21);
      let sn = sstep(0.62 - snowy * 0.4, 0.8 - snowy * 0.3, up + (brk - 0.5) * 0.35);
      if (o.snowline !== undefined) sn *= 1 - sstep(o.snowline - 20, o.snowline + 20, y + (brk - 0.5) * 50);
      if (o.bare) sn *= 1 - o.bare(x, y);
      const alb = lerp3(ROCK, SNOW, sn);
      // occlusion: hollows (below their surroundings) darker
      const ao = 1 - Math.min(0.7, Math.max(0, (blur[p] - h[p]) / 24)) * 0.6;
      const glint = sn * Math.max(0, dif) ** 18 * 0.35;
      let r0 = alb[0] * ((SK[0] / 255) * 0.55 + (LC[0] / 255) * lit * 0.85) * ao + 255 * glint;
      let g0 = alb[1] * ((SK[1] / 255) * 0.55 + (LC[1] / 255) * lit * 0.85) * ao + 255 * glint;
      let b0 = alb[2] * ((SK[2] / 255) * 0.55 + (LC[2] / 255) * lit * 0.85) * ao + 255 * glint;
      if (o.foot !== undefined) {
        const a = sstep(o.foot - 90, o.foot + 4, y) * 0.55;
        r0 += (AIR[0] - r0) * a;
        g0 += (AIR[1] - g0) * a;
        b0 += (AIR[2] - b0) * a;
      }
      img.data[p * 4] = r0;
      img.data[p * 4 + 1] = g0;
      img.data[p * 4 + 2] = b0;
      img.data[p * 4 + 3] = 255;
    }
  }
  const [c, cx] = makeCanvas(Wp, Hp);
  cx.putImageData(img, 0, 0);
  const path = new Path2D();
  o.outline.forEach(([x, y], i) => (i ? path.lineTo(x, y) : path.moveTo(x, y)));
  path.closePath();
  ctx.save();
  ctx.clip(path);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(c, box.x, box.y, box.w, box.h);
  ctx.restore();
}
