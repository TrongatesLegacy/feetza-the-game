// Godspeed's card (Legendary: full art, layered, tilting): outrunning the sunset (run 10's concept gate, G3). From the
// edge of space: the earth's curve across the card, the day side going gold towards the line where the sun is setting
// and the night side beyond it pricked with city lights, its thin blue air glowing along the rim and burning orange
// where the sun sits on it, its glint on the sea. Pedicure Patty (her two feet as the game draws her, wings at her
// ankles like a messenger god's sandals) runs at us down the sunset line, keeping up with it (a pool of gold light
// round her): the planet pours away under her towards the rim, cloud decks, coasts and islands streaming back, each
// foot landing in front, carried back, kicking up behind her and swinging through; each landing is a double stomp (a
// hit, a flick, a hit an instant later: a flash, puffs of cloud bursting off the deck, two rings of light pressed into
// it that stream back to the rim as her trail). Smacks may hit twice; she's faster than the sunset (the topping: +50%
// chance to stomp twice, ×1.2 speed). (Run 12: the run front-on with the game's feet; it read as a hop in place.)
//
// The surface is a tile painted once (repeating both ways), streamed away under her in bands of rows (the planet seen
// from over its pole: arcs as rows, near the rim squeezed); day, night and the air are a fixed light laid over it. Far to near: space and the sun
// (depth 1), the planet (0.7), Patty, her wings and the puffs (the top drawing, 0.45).

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { cardCache } from '../../art/scene/cardCache';
import { loopRate } from '../../art/scene/cardLive';
import { wing } from '../../art/scene/divine';
import { billows } from '../../art/scene/fx';
import { SPLIT, glowFast } from '../../art/scene/kit';
import { stars, sun } from '../../art/scene/sky';
import { STANCES } from '../../art/style/figure';
import { type Ctx, makeCanvas, mix, rgba, rng } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';
import { type FootLight, type LitFoot, litFootSteps } from '../../art/scene/litFoot';

const C = cardCache('godspeed');

const W = 560;
const H = 600;
const LOOP = 6;
const w = (rate: number) => loopRate(LOOP, rate);
const sat = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const sstep = (a: number, b: number, x: number) => {
  const t = sat((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/** The planet: its centre below the card and its radius (its rim at the card's top middle at y = PC.y − PR). */
const PC = { x: 280, y: 790 };
const PR = 566;
/** Where the rim is at x. */
const rimY = (x: number) => PC.y - Math.sqrt(PR * PR - (x - PC.x) ** 2);
/** The surface tile: its period across (the card's width) and down (ground units: it streams away under her towards
 *  the rim, three tiles a loop), and the top of the ground (just over the rim). */
const P = 560;
const PV = 560;
const TOP = Math.floor(rimY(PC.x)) - 2;
/** The sun's direction (from the left, a little behind the planet: the sunset line runs down through the rim's top). */
const SUNDIR = (() => {
  const v = [-1, 0.02, 0.26];
  const l = Math.hypot(v[0], v[1], v[2]);
  return v.map((x) => x / l) as [number, number, number];
})();
const SUN = { x: 30, y: rimY(30) - 10 };
/** Pedicure Patty (bare toes, painted nails: a foot at a glance against the dark). */
const FOOT_ID = 'patty';

// ——— a noise that repeats across (the strip slides round) ———

function hash(i: number, j: number, seed: number): number {
  const s = Math.sin(i * 127.1 + j * 311.7 + seed * 74.7) * 43758.5453;
  return s - Math.floor(s);
}
/** Value noise at (x, y), repeating every `per` across and every `perY` down. */
function tnoise(x: number, y: number, per: number, seed: number, perY = per): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const fx = x - xi;
  const fy = y - yi;
  const u = fx * fx * (3 - 2 * fx);
  const v = fy * fy * (3 - 2 * fy);
  const m = (i: number) => ((i % per) + per) % per;
  const n = (j: number) => ((j % perY) + perY) % perY;
  const a = hash(m(xi), n(yi), seed);
  const b = hash(m(xi + 1), n(yi), seed);
  const c = hash(m(xi), n(yi + 1), seed);
  const d = hash(m(xi + 1), n(yi + 1), seed);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
/** Octaves of it (each octave's period doubling with its frequency, so the whole still repeats every tile). */
function tfbm(x: number, y: number, per: number, seed: number, oct = 5, perY = per): number {
  let s = 0;
  let a = 0.5;
  let f = 1;
  let n = 0;
  for (let o = 0; o < oct; o++) {
    s += a * tnoise(x * f, y * f, per * f, seed + o * 17, perY * f);
    n += a;
    a *= 0.5;
    f *= 2;
  }
  return s / n;
}

/** Where a pixel of the strip is on the ground: across (in strip units) and along the ground away from the rim (the
 *  planet seen from over its pole: the rows near the rim cover more ground, squeezed). */
const groundS = (y: number) => {
  const rr = Math.min(PR - 0.5, PC.y - y);
  return PR * (Math.PI / 2 - Math.asin(rr / PR));
};

// ——— the surface: ocean, land and cloud, and the cities ———

const RGB = (h: string): [number, number, number] => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const OCEAN_DEEP = RGB('#0a2a5a');
const OCEAN = RGB('#1a5a9a');
const SHALLOW = RGB('#2a9ab0');
const LAND_GREEN = RGB('#3a6a2a');
const LAND_DRY = RGB('#9a7a4a');
const SNOW = RGB('#e8eef4');
const CLOUD = RGB('#f4f6fa');

/** The tile (P across, PV down, repeating both ways): the ground and its clouds as the day would light them flat.
 *  `lights`: the cities instead (on the land, in clusters, strung along coasts). */
function surfaceStrip(lights: boolean): HTMLCanvasElement {
  const g = surfaceSteps(lights);
  let r = g.next();
  while (!r.done) r = g.next();
  return r.value;
}
/** surfaceStrip sixteen rows at a time (the live code paints it in idle moments: its prepare). */
function* surfaceSteps(lights: boolean): Generator<void, HTMLCanvasElement> {
  const k = lights ? 0.5 : 0.75;
  const sw = Math.round(P * k);
  const sh = Math.round(PV * k);
  const [c, x] = makeCanvas(sw, sh);
  const img = x.createImageData(sw, sh);
  const d = img.data;
  // (the noise's scale across: whole cells across the strip so it repeats)
  const CELLS = 7;
  for (let j = 0; j < sh; j++) {
    if (j % 16 === 15) yield;
    // (the tile flat: a unit of ground a unit down; groundFlow squeezes it towards the rim)
    const v = j / k / (P / CELLS);
    for (let i = 0; i < sw; i++) {
      const u = ((i / k) / P) * CELLS;
      const land = tfbm(u, v, CELLS, 3, 7);
      const isLand = land > 0.55;
      const coast = Math.abs(land - 0.55);
      const p = (j * sw + i) * 4;
      if (lights) {
        if (!isLand) {
          d[p + 3] = 0;
          continue;
        }
        // cities: points of light, thick in clusters (a noise of its own) and along the coasts, a few strung inland
        const town = tfbm(u * 3, v * 3, CELLS * 3, 9, 3);
        const dense = sat((town - 0.5) * 5) * 0.55 + sat(1 - coast * 10) * 0.35 + 0.03;
        const hsh = hash(i, j, 5);
        const fade = 0.7;
        const lit = hsh < dense * 0.18 * fade ? (0.45 + (hsh / Math.max(0.01, dense * 0.18)) * 0.4) * fade : 0;
        d[p] = 255;
        d[p + 1] = 206 + lit * 40;
        d[p + 2] = 120 + lit * 80;
        d[p + 3] = Math.round(255 * lit);
        continue;
      }
      let col: [number, number, number];
      if (isLand) {
        const dry = tfbm(u * 2, v * 2, CELLS * 2, 11, 3);
        const hi = sat((land - 0.68) * 5);
        col = mixRGB(mixRGB(LAND_GREEN, LAND_DRY, sat((dry - 0.4) * 2.5)), SNOW, hi * hi);
        // (its relief: lit on the sun's side)
        const e = tfbm(u + 0.02, v, CELLS, 3, 7) - land;
        const sh2 = 1 + e * -14;
        col = [col[0] * sh2, col[1] * sh2, col[2] * sh2];
      } else {
        col = mixRGB(OCEAN_DEEP, OCEAN, sat((land - 0.3) * 3));
        col = mixRGB(col, SHALLOW, sat(1 - coast * 30) * 0.6);
      }
      // (the land seen through the air: its greens muted)
      if (isLand) col = mixRGB(col, [90, 110, 120], 0.25);
      // the cloud deck: swirls and streets of cloud, thicker in bands, its shadows on the sea
      // (its scale across a whole number of cells a strip, so it repeats too)
      const warp = tfbm((u * 6) / CELLS, (v * 6) / CELLS, 6, 21, 2) * 1.4;
      const cl = tfbm(u * 2 + warp, v * 2, CELLS * 2, 31, 7);
      const band = 0.75 + 0.25 * Math.sin(((v * 4 * Math.PI) / CELLS) + 1);
      const cloud = sat((cl - 0.46 / band) * 3.4);
      const shadowC = sat((tfbm(u * 2 + warp - 0.03, v * 2 - 0.05, CELLS * 2, 31, 4) - 0.46 / band) * 3) * (1 - cloud);
      col = mixRGB(col, [col[0] * 0.6, col[1] * 0.6, col[2] * 0.7], shadowC * 0.6);
      col = mixRGB(col, CLOUD, cloud * 0.95);
      d[p] = col[0];
      d[p + 1] = col[1];
      d[p + 2] = col[2];
      d[p + 3] = 255;
    }
  }
  x.putImageData(img, 0, 0);
  return c;
}
const mixRGB = (a: [number, number, number], b: [number, number, number], k: number): [number, number, number] => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];

const strips = C.map<string, HTMLCanvasElement>();
const strip = (lights: boolean): HTMLCanvasElement => {
  const key = lights ? 'lights' : 'ground';
  let c = strips.get(key);
  if (!c) strips.set(key, (c = surfaceStrip(lights)));
  return c;
};
function* stripSteps(lights: boolean): Generator<void> {
  const key = lights ? 'lights' : 'ground';
  if (strips.has(key)) return;
  strips.set(key, yield* surfaceSteps(lights));
}

/** The planet's disc (a path): everything under the rim. */
function disc(ctx: Ctx): void {
  ctx.beginPath();
  ctx.arc(PC.x, PC.y, PR, 0, Math.PI * 2);
}

/** The tile at half size (the far rows, squeezed towards the rim, draw from it: no shimmer). */
const mipC = C.slot<HTMLCanvasElement>();
function mip(): HTMLCanvasElement {
  if (mipC.v) return mipC.v;
  const src = strip(false);
  const [c, x] = makeCanvas(src.width / 2, src.height / 2);
  x.imageSmoothingQuality = 'high';
  x.drawImage(src, 0, 0, c.width, c.height);
  return (mipC.v = c);
}

/** The rows of the ground as bands (screen y0…y1, ground v0…v1 away from the rim), thinner where the ground is squeezed
 *  towards the rim, so each band is near enough a straight stretch of the tile. */
const BANDS = (() => {
  const out: { y0: number; y1: number; v0: number; v1: number; far: boolean }[] = [];
  let y = TOP;
  while (y < H) {
    const rr = Math.min(PR - 0.5, PC.y - y);
    const dsdy = 1 / Math.sqrt(Math.max(1e-4, 1 - (rr / PR) ** 2));
    const h = Math.max(1.5, Math.min(10, 26 / dsdy));
    const y1 = Math.min(H, y + h);
    out.push({ y0: y, y1, v0: groundS(y), v1: groundS(y1), far: dsdy > 2.2 });
    y = y1;
  }
  return out;
})();

/** The ground at slide `off` (ground units, 0 … PV): the tile streaming away towards the rim, each band of rows drawn
 *  from its stretch of the tile (two pieces where it wraps), clipped to the disc. */
function ground(ctx: Ctx, off: number, lights = false): void {
  const img = strip(lights);
  const far = lights ? img : mip();
  ctx.save();
  disc(ctx);
  ctx.clip();
  for (const b of BANDS) {
    const src = b.far ? far : img;
    const kv = src.height / PV;
    const ku = src.width / P;
    let v0 = (((b.v0 + off) % PV) + PV) % PV;
    let dv = b.v1 - b.v0;
    let y0 = b.y0;
    const dy = b.y1 - b.y0;
    // (a band longer than the tile can't happen here: dv is at most a few dozen units)
    while (dv > 1e-3) {
      const take = Math.min(dv, PV - v0);
      const hy = (dy * take) / (b.v1 - b.v0);
      ctx.drawImage(src, 0, v0 * kv, P * ku, Math.max(take * kv, 0.5), 0, y0, W, hy + 0.6);
      y0 += hy;
      dv -= take;
      v0 = 0;
    }
  }
  ctx.restore();
}

// ——— the light: day, the sunset line, night, the air ———

/** How lit a point of the disc is (the sun's light on the sphere there: −1 … 1). */
function litAt(x: number, y: number): number {
  const nx = (x - PC.x) / PR;
  const ny = (y - PC.y) / PR;
  const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
  return nx * SUNDIR[0] + ny * SUNDIR[1] + nz * SUNDIR[2];
}

/** The day and night over the ground (plain alpha: the night side dark, the day side's far edge warm), at half size. */
const shadeC = C.slot<HTMLCanvasElement>();
function shadeImg(): HTMLCanvasElement {
  return (shadeC.v ??= paintShade());
}
function paintShade(): HTMLCanvasElement {
  const k = 0.5;
  const sw = Math.round(W * k);
  const sh = Math.round((H - TOP) * k);
  const [c, x] = makeCanvas(sw, sh);
  const img = x.createImageData(sw, sh);
  const d = img.data;
  for (let j = 0; j < sh; j++) {
    const y = TOP + j / k;
    for (let i = 0; i < sw; i++) {
      const px = i / k;
      const l = litAt(px, y);
      const p = (j * sw + i) * 4;
      // night: deep blue-black; the twilight band; day: clear, its low-sun side warm
      // (night past the line; the twilight a soft band either side; the day falling off towards the line, gold)
      const night = sstep(0.03, -0.16, l);
      const dim = 1 - sat(l * 1.8);
      // (the golden hour: a warm band along the day side of the line)
      const gold = Math.exp(-(((l - 0.06) / 0.07) ** 2));
      // (the sunset line itself: a bright thread of gold where the day ends)
      const line = Math.exp(-(((l - 0.012) / 0.016) ** 2));
      let col = mixRGB(mixRGB(mixRGB([150, 70, 30], [255, 150, 50], gold), [255, 205, 130], line), [3, 6, 20], night);
      let a = Math.max(night * 0.95, dim * 0.4, gold * 0.26, line * 0.5);
      // (calmer down the card, under the text: the far pole in the dusk, its detail softened)
      const low = sstep(290, 470, y);
      col = mixRGB(col, [8, 14, 36], low * (1 - night) * 0.85);
      a = Math.max(a, low * 0.84);
      d[p] = col[0];
      d[p + 1] = col[1];
      d[p + 2] = col[2];
      d[p + 3] = Math.round(255 * a);
    }
  }
  x.putImageData(img, 0, 0);
  return c;
}

/** The night side's mask for the cities (where it's dark enough for them to show), at half size. */
const nightC = C.slot<HTMLCanvasElement>();
function nightMask(): HTMLCanvasElement {
  return (nightC.v ??= paintNight());
}
function paintNight(): HTMLCanvasElement {
  const k = 0.5;
  const sw = Math.round(W * k);
  const sh = Math.round((H - TOP) * k);
  const [c, x] = makeCanvas(sw, sh);
  const img = x.createImageData(sw, sh);
  const d = img.data;
  for (let j = 0; j < sh; j++) {
    for (let i = 0; i < sw; i++) {
      const l = litAt(i / k, TOP + j / k);
      const p = (j * sw + i) * 4;
      d[p + 3] = Math.round(255 * sat((-l - 0.02) * 9));
    }
  }
  x.putImageData(img, 0, 0);
  return c;
}

/** The air along the rim: a thin blue shell glowing on the day side, burning orange and red where the sun sits on the
 *  rim and where the sunset line crosses it, gone violet into the night; its haze laid over the far ground. */
function air(ctx: Ctx): void {
  // the shell: a ring round the planet, brightest just over the rim (its glow drawn in its own canvas, then coloured
  // along the rim: blue by day, orange to red at the sun and the sunset line, violet into the night)
  const box = { x: 0, y: TOP - 28, w: W, h: 150 };
  const [c, x] = makeCanvas(W, box.h);
  x.translate(0, -box.y);
  const rg = x.createRadialGradient(PC.x, PC.y, PR - 10, PC.x, PC.y, PR + 26);
  rg.addColorStop(0, rgba('#ffffff', 0));
  rg.addColorStop(10 / 36, rgba('#ffffff', 0.55));
  rg.addColorStop(14 / 36, rgba('#ffffff', 1));
  rg.addColorStop(20 / 36, rgba('#ffffff', 0.45));
  rg.addColorStop(1, rgba('#ffffff', 0));
  x.fillStyle = rg;
  x.fillRect(0, box.y, W, box.h);
  x.globalCompositeOperation = 'source-in';
  const lg = x.createLinearGradient(0, 0, W, 0);
  for (let i = 0; i <= 20; i++) {
    const px = (i / 20) * W;
    const l = litAt(px, rimY(px) + 2);
    const day = sat(l * 4 + 0.6);
    const sunset = Math.exp(-((l * 7) ** 2));
    const nearSun = Math.exp(-(((px - SUN.x) / 110) ** 2));
    const col = mix(mix('#4a3a98', '#8ac4ff', day), '#ff9040', Math.max(sunset * 0.85, nearSun));
    lg.addColorStop(i / 20, rgba(col, 0.35 + day * 0.4 + sunset * 0.35 + nearSun * 0.4));
  }
  x.fillStyle = lg;
  x.fillRect(0, box.y, W, box.h);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.drawImage(c, box.x, box.y);
  ctx.restore();
}

/** The far ground through the air: hazy, blue (a ring of it inside the rim). */
function haze(ctx: Ctx): void {
  ctx.save();
  disc(ctx);
  ctx.clip();
  const hg = ctx.createRadialGradient(PC.x, PC.y, PR - 80, PC.x, PC.y, PR);
  hg.addColorStop(0, rgba('#9ac8ff', 0));
  hg.addColorStop(1, rgba('#9ac8ff', 0.55));
  ctx.fillStyle = hg;
  ctx.fillRect(0, TOP - 4, W, H - TOP + 4);
  ctx.restore();
}

// ——— space ———

function space(ctx: Ctx, r: () => number): void {
  const g = ctx.createLinearGradient(0, 0, 0, TOP + 80);
  g.addColorStop(0, '#02030a');
  g.addColorStop(0.7, '#050a1e');
  g.addColorStop(1, '#0c1a3a');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, TOP + 80);
  stars(ctx, r, { x: 0, y: 0, w: W, h: TOP + 40 }, 160);
  // the milky way: a faint band of dust and stars
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  // (its glow: a soft band painted small and drawn up; then its stars)
  const [mc, mx] = makeCanvas(W / 8, TOP / 8);
  mx.scale(1 / 8, 1 / 8);
  for (let i = 0; i < 40; i++) {
    const u = r();
    const bx = u * W;
    const by = 30 + u * 140 + (r() - 0.5) * 30;
    const g2 = mx.createRadialGradient(bx, by, 0, bx, by, 30 + r() * 30);
    g2.addColorStop(0, rgba(r() < 0.6 ? '#7a8ad8' : '#d8a8a0', 0.12));
    g2.addColorStop(1, rgba('#7a8ad8', 0));
    mx.fillStyle = g2;
    mx.fillRect(bx - 60, by - 60, 120, 120);
  }
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(mc, 0, 0, W, TOP);
  for (let i = 0; i < 300; i++) {
    const u = r();
    const bx = u * W;
    const by = 30 + u * 140 + (r() - 0.5) * 50 * r();
    ctx.fillStyle = rgba('#e8eeff', 0.3 + r() * 0.5);
    ctx.fillRect(bx, by, r() < 0.9 ? 0.8 : 1.4, r() < 0.9 ? 0.8 : 1.4);
  }
  ctx.restore();
  // the sun sitting on the rim, its light flaring along it
  sun(ctx, SUN.x, SUN.y, 18, { disc: '#fffef4', glow: '#ffc070', a: 1, bloom: 14, squash: 0.5 });
  // (its rays across the black: long thin spikes)
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const [ang, len, a] of [
    [0, 230, 0.35],
    [Math.PI / 2, 90, 0.25],
    [-Math.PI / 2, 120, 0.25],
    [0.4, 80, 0.15],
    [-0.35, 100, 0.15],
  ] as const) {
    const g3 = ctx.createLinearGradient(SUN.x, SUN.y, SUN.x + Math.cos(ang) * len, SUN.y + Math.sin(ang) * len);
    g3.addColorStop(0, rgba('#fff0d0', a));
    g3.addColorStop(1, rgba('#fff0d0', 0));
    ctx.strokeStyle = g3;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(SUN.x - Math.cos(ang) * len * 0.3, SUN.y - Math.sin(ang) * len * 0.3);
    ctx.lineTo(SUN.x + Math.cos(ang) * len, SUN.y + Math.sin(ang) * len);
    ctx.stroke();
  }
  ctx.restore();
}

// ——— the runner ———

/** Her feet, as the game draws Pedicure Patty (litFoot.ts), in this world's light: the setting sun low on her left (a
 *  hot gold rim on that edge), the night's blue in her shade, the world's blue coming up under her toes; the leg
 *  fading into the dark of space above. Her right foot (on our left: its big toe inward, to the right) is the roster
 *  foot as it is; her left foot is it mirrored, the light staying put. Painted at their nearest (the landing). */
const LIGHT_RUN: FootLight = {
  key: { from: [-1, -0.15], lit: '#ffe8d0', shade: '#7a86c8' },
  bounce: { col: '#5a8ae8', a: 0.28, h: 0.4 },
  rims: [
    { from: [-1, -0.15], col: '#ffc070', w: 7, soft: 2.5, a: 1 },
    { from: [-0.3, 1], col: '#ffd8a0', w: 4, soft: 2, a: 0.45 },
    { from: [0.9, -0.3], col: '#6a8aff', w: 3, soft: 1.5, a: 0.4 },
  ],
  fade: [640, 470],
};
type Pace = 'rest' | 'poised';
const feet = C.map<string, LitFoot>();
function* footSteps(pace: Pace, left: boolean): Generator<void, LitFoot> {
  const key = `${pace}|${left ? 'L' : 'R'}`;
  const got = feet.get(key);
  if (got) return got;
  const f = yield* litFootSteps(FOOT_ID, STANCES[pace].pose, RUN.w, { leg: 400, light: LIGHT_RUN, flip: left });
  feet.set(key, f);
  return f;
}
function footImg(pace: Pace, left: boolean): LitFoot {
  const g = footSteps(pace, left);
  let r = g.next();
  while (!r.done) r = g.next();
  return r.value;
}

/** A wing at her ankle, painted once a side (white, the sunset on its leading edge). */
const wings = C.map<number, HTMLCanvasElement>();
const WING = { span: 64 };
function wingImg(side: 1 | -1): HTMLCanvasElement {
  const got = wings.get(side);
  if (got) return got;
  const s = WING.span;
  const [c, x] = makeCanvas(Math.ceil(s * 2.2), Math.ceil(s * 1.6));
  wing(x, rng(side > 0 ? 3 : 4), side > 0 ? s * 0.15 : s * 2.05, s * 1.0, s, side, 0.5, '#fbf6ee', { shade: '#a8b0d8', ink: '#5a5a7a' });
  // (the sunset on it: warm from the left)
  x.globalCompositeOperation = 'source-atop';
  const g = x.createLinearGradient(0, 0, c.width, 0);
  g.addColorStop(0, rgba('#ffb060', side > 0 ? 0.15 : 0.45));
  g.addColorStop(1, rgba('#3a4a9a', side > 0 ? 0.35 : 0.1));
  x.fillStyle = g;
  x.fillRect(0, 0, c.width, c.height);
  wings.set(side, c);
  return c;
}

// ——— the run ———

/**
 * The run, front-on: she runs at us along the sunset line and the world pours away under her towards the rim (the
 * camera keeps ahead of her). Each foot lands in front (nearest us: lowest and biggest), is carried back by the
 * ground as she passes over it (up towards the rim, smaller), pushes off, kicks up behind her (its toes tipping away,
 * squeezed), and swings through at us to land again; the other half a stride behind. Each landing is the double stomp:
 * a hit, a flick up, a hit an instant later. Six strides a loop.
 */
const STRIDE = LOOP / 6;
const STANCE_END = 0.36;
/** The runner: the middle between her feet, where her feet land (nearest) and push off (furthest), their width, and
 *  how far apart they run. */
const RUN = { x: 280, near: rimY(280) + 74, far: rimY(280) + 28, w: 112, gap: 60 };
interface FootState {
  /** How near (1: landing, in front; 0: pushing off, back towards the rim). */
  d: number;
  /** Off the ground (card units at the near size). */
  lift: number;
  /** Tipped away (0 … 1: its toes going back as it kicks up behind her). */
  tip: number;
  /** The landing's hits (1 at each, dying). */
  hit: number;
  /** The phase within its stride (0 at the first hit). */
  u: number;
}
function footAt(t: number, left: boolean): FootState {
  const u = (((t / STRIDE + (left ? 0.5 : 0)) % 1) + 1) % 1;
  if (u < STANCE_END) {
    // planted: carried back by the ground; the double stomp's flick just after the landing
    const k = u / STANCE_END;
    const flick = u > 0.02 && u < 0.09 ? Math.sin(((u - 0.02) / 0.07) * Math.PI) * 9 : 0;
    const hit = Math.max(Math.exp(-u * 34), u >= 0.09 ? Math.exp(-(u - 0.09) * 30) : 0);
    return { d: 1 - k, lift: flick, tip: sstep(0.75, 1, k) * 0.25, hit, u };
  }
  // the swing: up behind her (toes tipping away), then through and down at us, reaching
  const k = (u - STANCE_END) / (1 - STANCE_END);
  const lift = Math.sin(Math.min(1, k / 0.85) * Math.PI) ** 0.8 * 104;
  const tip = k < 0.45 ? 0.25 + 0.75 * sstep(0, 0.3, k) : 1 - sstep(0.45, 0.85, k);
  const d = sstep(0.15, 0.95, k) * 1.12 - (k > 0.95 ? ((k - 0.95) / 0.05) * 0.12 : 0);
  return { d, lift, tip, hit: 0, u };
}

/** A foot's place: its sole's contact (x, y) on the ground under it, its width. */
function footPlace(s: FootState, left: boolean): { x: number; y: number; w: number } {
  const d = s.d;
  const w = RUN.w * (0.74 + 0.26 * d);
  const x = RUN.x + (left ? 1 : -1) * RUN.gap * (0.92 + 0.12 * d);
  return { x, y: RUN.far + (RUN.near - RUN.far) * d, w };
}

/** The puffs her stomps throw up (behind her feet): a burst of cloud off the deck to each side of the landing foot at
 *  each of its two hits, carried back with the ground (up and smaller, towards the rim) as they swell and fade; a
 *  spray kicked up from under its toes as it pushes off. */
function puffs(ctx: Ctx, t: number): void {
  const B = billows('#f4f6ff');
  const Bw = billows('#ffc890');
  for (const left of [false, true]) {
    for (let n = 0; n < 6; n++) {
      // (each landing's two hits: the second an instant later)
      for (const [hitN, dt0] of [
        [0, 0],
        [1, STRIDE * 0.09],
      ] as const) {
        const tl = (n + (left ? 0.5 : 0)) * STRIDE + dt0;
        const u = (((t - tl) % LOOP) + LOOP) % LOOP;
        if (u > 1.25) continue;
        const k = sat(u / 1.1);
        const back = sstep(0, 1, k);
        const side = left ? 1 : -1;
        const cx = RUN.x + side * RUN.gap;
        const y0 = RUN.near - back * (RUN.near - RUN.far) * 1.6 + 4;
        const sc = 1 - back * 0.35;
        const a = Math.min(1, (1 - k) ** 1.4 * (hitN ? 0.9 : 1.15));
        for (const out of k >= 1 ? [] : ([-1, 1] as const)) {
          const x0 = cx + out * RUN.w * (0.6 + 0.4 * Math.sqrt(k)) * sc;
          const rad = (20 + 40 * Math.sqrt(k)) * sc * (hitN ? 0.8 : 1);
          for (let i = 0; i < 4; i++) {
            const ang = -Math.PI / 2 + out * (0.4 + i * 0.35);
            const dist = rad * (0.2 + 0.25 * i);
            const bx = x0 + Math.cos(ang) * dist;
            const by = y0 + Math.sin(ang) * dist * 0.7 - rad * 0.2;
            const bs = rad * (1.6 + (i % 2) * 0.5);
            // (twice over: a cloud dense enough to read against the bright deck)
            ctx.globalAlpha = a;
            ctx.drawImage(B[(n * 3 + i + hitN) % B.length], bx - bs / 2, by - bs / 2, bs, bs);
            ctx.drawImage(B[(n * 3 + i + hitN + 1) % B.length], bx - bs * 0.4, by - bs * 0.45, bs * 0.8, bs * 0.8);
            ctx.globalAlpha = 0.5 * a;
            ctx.drawImage(Bw[(n * 5 + i) % Bw.length], bx - bs / 2 - bs * 0.12, by - bs / 2 - bs * 0.05, bs * 0.8, bs * 0.8);
          }
        }
        ctx.globalAlpha = 1;
        // the push-off: a spray of cloud kicked up from under its toes as it leaves the deck, thrown back towards the rim
        if (hitN === 0) {
          const uk = u - STRIDE * STANCE_END;
          if (uk > 0 && uk < 0.8) {
            const kk = uk / 0.8;
            for (let i = 0; i < 3; i++) {
              const bx = cx + (i - 1) * 16 * (1 - kk * 0.4);
              const by = RUN.far - 4 - kk * 26 - i * 3;
              const bs = (18 + 26 * Math.sqrt(kk)) * (1 - kk * 0.35);
              ctx.globalAlpha = 0.75 * (1 - kk) ** 1.5;
              ctx.drawImage(B[(n + i * 2 + 1) % B.length], bx - bs / 2, by - bs / 2, bs, bs);
            }
            ctx.globalAlpha = 1;
          }
        }
        // the hit: a flash where the sole met the cloud, gone in an instant
        if (u < 0.2) {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          glowFast(ctx, cx, RUN.near + 2, 44, '#fff2d0', 0.7 * (1 - u / 0.2));
          glowFast(ctx, cx, RUN.near + 2, 14, '#ffffff', 0.7 * (1 - u / 0.2));
          ctx.restore();
        }
      }
    }
  }
}

/** Where a point `v` ground units from the rim is on the card (groundS turned round). */
const yOfGround = (v: number) => PC.y - PR * Math.sin(Math.PI / 2 - Math.min(Math.PI / 2, v / PR));
/** How squeezed the ground is at y (1 at the card's foot: rows near the rim cover more ground). */
const squeezeAt = (y: number) => Math.sqrt(Math.max(0, 1 - ((PC.y - y) / PR) ** 2));

/** Her trail: each landing's double stomp pressed into the cloud deck as two rings of light, one in the other, carried
 *  back with the ground to the rim: a line of them, left and right, running away behind her to the horizon. */
function prints(ctx: Ctx, t: number): void {
  const speed = (PV * 3) / LOOP;
  const v0 = groundS(RUN.near);
  const q0 = squeezeAt(RUN.near);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const left of [false, true]) {
    for (let n = 0; n < 6; n++) {
      const tl = (n + (left ? 0.5 : 0)) * STRIDE;
      const age = (((t - tl) % LOOP) + LOOP) % LOOP;
      const v = v0 - age * speed;
      if (v <= 2) continue;
      const y = yOfGround(v);
      const q = squeezeAt(y) / q0;
      // (across: drawn in towards the middle with the distance, as the deck goes away)
      const f = 0.35 + 0.65 * Math.sqrt(q);
      const x = RUN.x + (left ? 1 : -1) * RUN.gap * f;
      const rx = RUN.w * 0.42 * f;
      const ry = Math.max(0.8, rx * 0.22 * q);
      // (fresh, bright; then fading as it goes, gone into the haze at the rim)
      const a = Math.min(1, age / 0.08) * (0.35 + 0.65 * Math.exp(-age * 0.9)) * sstep(0, 0.25, q);
      for (const [r, lw, al] of [
        [1, 3.2, 0.32],
        [0.62, 2.2, 0.42],
      ] as const) {
        ctx.strokeStyle = rgba('#ffe4b0', al * a);
        ctx.lineWidth = lw * Math.max(0.4, q);
        ctx.beginPath();
        ctx.ellipse(x, y, rx * r, ry * r, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }
  ctx.restore();
}

/** A soft dark (or light) blot: a shadow on the deck. */
function blot(ctx: Ctx, cx: number, cy: number, rx: number, ry: number, col: string, a: number): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(rx, ry);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  g.addColorStop(0, rgba(col, a));
  g.addColorStop(0.6, rgba(col, a * 0.5));
  g.addColorStop(1, rgba(col, 0));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, 1, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** A foot at its state: its shadow and its dent in the deck, the foot (tipped, lifted, squashed at a hit), its wing. */
function drawRunFoot(ctx: Ctx, s: FootState, left: boolean, t: number): void {
  const p = footPlace(s, left);
  const k = p.w / RUN.w;
  // its shadow on the deck under it: the low sun on her left throws it long to the right; softer as it lifts
  const near = sat(1 - s.lift / 50);
  blot(ctx, p.x + 40 * k, p.y + 1, p.w * 0.85, 6 * k, '#000814', 0.5 * near);
  blot(ctx, p.x, p.y + 1, p.w * 0.52, 7 * k, '#000208', 0.9 * near * near);
  // (the deck lit gold round a foot as it touches down)
  if (s.hit > 0.05) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.translate(p.x, p.y + 2);
    ctx.scale(2.4, 0.5);
    glowFast(ctx, 0, 0, p.w * 0.45, '#ffd890', 0.5 * s.hit);
    ctx.restore();
  }
  if (s.hit > 0.05) {
    // (a dent of light running out across the deck at each hit)
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const rx = p.w * (0.5 + (1 - s.hit) * 0.7);
    const ry = 4 + (1 - s.hit) * 3;
    for (const [lw, a] of [
      [6, 0.12],
      [1.5, 0.3],
    ] as const) {
      ctx.strokeStyle = rgba('#dfe8ff', a * s.hit);
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y + 2, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }
  const pace: Pace = s.u >= STANCE_END + 0.05 && s.u < 0.93 ? 'poised' : 'rest';
  const f = feet.get(`${pace}|${left ? 'L' : 'R'}`) ?? footImg(pace, left);
  const side = left ? 1 : -1;
  // (tipped away: its toes going back, so it's squeezed from the top; leaning out a little as it swings; squashed
  // at each hit)
  const sy = (1 - s.tip * 0.45) * (1 - s.hit * 0.1);
  const sx = 1 + s.hit * 0.06 - s.tip * 0.04;
  const tilt = side * (0.13 * s.tip - 0.03 * s.hit) + (left ? 0.03 : -0.03);
  // (the foot squeezed as it tips, its leg not: the leg runs on up off the card whatever the foot does)
  const c = f.canvas;
  const sc = k / f.k;
  const ys = Math.round(f.oy - 250 * (RUN.w / 220) * f.k);
  ctx.save();
  ctx.translate(p.x, p.y - s.lift * k);
  ctx.rotate(tilt);
  ctx.scale(sx * sc, sc);
  ctx.save();
  ctx.scale(1, sy);
  ctx.drawImage(c, 0, ys, c.width, c.height - ys, -f.ox, ys - f.oy, c.width, c.height - ys);
  ctx.restore();
  const top = (ys - f.oy) * sy;
  ctx.drawImage(c, 0, 0, c.width, ys + 1, -f.ox, top - ys, c.width, ys + 1);
  ctx.restore();
  // the wing on its outer side, at the ankle, beating, swept back as the foot kicks up
  const beat = Math.sin(t * w(12) + (left ? 1.3 : 0));
  const img = wingImg(side as 1 | -1);
  const s2 = WING.span * k;
  ctx.save();
  ctx.translate(p.x, p.y - s.lift * k);
  ctx.rotate(tilt);
  ctx.translate(side * p.w * 0.24, -p.w * 0.9 * sy);
  ctx.rotate(side * (-0.25 + beat * 0.38 - s.tip * 0.25));
  ctx.drawImage(img, side > 0 ? -s2 * 0.15 : -s2 * 2.05, -s2, img.width * k, img.height * k);
  ctx.restore();
}

/** The runner at time t: her two feet (the one further back first). */
function runner(ctx: Ctx, t: number): void {
  const R = footAt(t, false);
  const L = footAt(t, true);
  const order: [FootState, boolean][] = R.d <= L.d ? [[R, false], [L, true]] : [[L, true], [R, false]];
  for (const [s, left] of order) drawRunFoot(ctx, s, left, t);
}

// ——— the card ———

/** How far the ground has streamed at t (three tiles a loop: the world pours away under her towards the rim). */
const slide = (t: number) => ((t / LOOP) * PV * 3) % PV;

/** The planet at a slide: ground, cities in the dark, the day and night, the air. */
function planet(ctx: Ctx, t: number, shade: CanvasImageSource, mask: CanvasImageSource, scratch: [HTMLCanvasElement, Ctx] | null, airI?: { img: CanvasImageSource; box: { x: number; y: number; w: number; h: number } }): void {
  ground(ctx, slide(t));
  haze(ctx);
  ctx.drawImage(shade, 0, TOP, W, H - TOP);
  // the golden hour: light pooled on the day side of the sunset line where she runs, running down it
  ctx.save();
  disc(ctx);
  ctx.clip();
  ctx.globalCompositeOperation = 'lighter';
  ctx.translate(RUN.x - 30, rimY(RUN.x) + 50);
  ctx.scale(1.7, 0.75);
  glowFast(ctx, 0, 0, 110, '#ffa848', 0.32);
  glowFast(ctx, 0, -20, 45, '#ffd890', 0.3);
  ctx.restore();
  // the sun's glint on the sea under it, stretched along the rim
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.translate(SUN.x + 56, rimY(SUN.x + 56) + 22);
  ctx.scale(2.6, 1);
  glowFast(ctx, 0, 0, 26, '#ffd8a0', 0.5);
  glowFast(ctx, 0, 0, 9, '#fffaf0', 0.5);
  ctx.restore();
  // the cities, only where it's night (laid on a scratch canvas, cut to the night, then added)
  if (scratch) {
    const [sc, sx] = scratch;
    sx.setTransform(1, 0, 0, 1, 0, 0);
    sx.globalCompositeOperation = 'source-over';
    sx.clearRect(0, 0, sc.width, sc.height);
    sx.setTransform(sc.width / W, 0, 0, sc.height / (H - TOP), 0, -TOP * (sc.height / (H - TOP)));
    ground(sx, slide(t), true);
    sx.setTransform(1, 0, 0, 1, 0, 0);
    sx.globalCompositeOperation = 'destination-in';
    sx.drawImage(mask, 0, 0, sc.width, sc.height);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.85;
    ctx.drawImage(sc, 0, TOP, W, H - TOP);
    // (their glow: the same drawn a little larger, soft, kept to the planet)
    disc(ctx);
    ctx.clip();
    ctx.globalAlpha = 0.9;
    ctx.imageSmoothingQuality = 'low';
    ctx.drawImage(sc, 0, 0, sc.width, sc.height, -3, TOP - 3, W + 6, H - TOP + 6);
    ctx.restore();
  }
  // (the air: baked once, laid over)
  if (airI) ctx.drawImage(airI.img, airI.box.x, airI.box.y, airI.box.w, airI.box.h);
  else air(ctx);
}

/** The still: her right foot just down (the double stomp's puffs bursting), her left kicked up behind her. */
const STILL_T = STRIDE * 2.2;
/** The cities' scratch canvas (the live code's). */
const scratchC = C.slot<[HTMLCanvasElement, Ctx]>();

export const GODSPEED_CARD: CardSceneSpec = {
  id: 'godspeed',
  frame: 'full',
  motion: 'tilt',
  focus: { x: 280, y: 214, r: 100 },
  // (the list row: both winged feet over the world)
  row: { x: 130, y: 110, w: 320, h: 200 },
  // (5.25: her two feet at two paces each, the tile and its half-size copy)
  budget: 5.25 * 1048576,
  layers: [
    { id: 'space', depth: 1, box: { x: 0, y: 0, w: W, h: TOP + 80 }, draw: (ctx, r) => space(ctx, r) },
    {
      // the planet, for the still (live, the top drawing slides it)
      id: 'world',
      stillOnly: true,
      depth: 0.7,
      motion: 'sprite',
      box: { x: 0, y: TOP - 30, w: W, h: H - TOP + 30 },
      draw: (ctx) => {
        planet(ctx, STILL_T, shadeImg(), nightMask(), makeCanvas(W / 2, (H - TOP) / 2));
      },
    },
    { id: 'air', depth: 0.7, motion: 'sprite', liveOnly: true, box: { x: 0, y: TOP - 28, w: W, h: 150 }, draw: (ctx) => air(ctx) },
    {
      id: 'moment',
      stillOnly: true,
      depth: 0.45,
      motion: 'sprite',
      box: { x: 60, y: 0, w: 440, h: TOP + 140 },
      draw: (ctx) => {
        prints(ctx, STILL_T);
        puffs(ctx, STILL_T);
        runner(ctx, STILL_T);
      },
    },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'full' }, 0.0, '#c8b8ff', 0.03, SPLIT),
  shade: cardVignette({ frame: 'full' }, 0.4, '#02030a', 0.5),
};

registerCardScene(GODSPEED_CARD, (k) => {
  const world = k.sprite('world');
  const moment = k.sprite('moment');
  const airI = k.image('air');
  let t = 0;
  return {
    loop: LOOP,
    *prepare() {
      yield* stripSteps(false);
      yield* stripSteps(true);
      shadeImg();
      yield;
      nightMask();
      yield;
      for (const pace of ['rest', 'poised'] as const) for (const left of [false, true]) yield* footSteps(pace, left);
      mip();
      wingImg(1);
      wingImg(-1);
      scratchC.v ??= makeCanvas(W / 2, (H - TOP) / 2);
    },
    update(_dt, time) {
      world.visible = k.calm;
      moment.visible = k.calm;
      // (a quarter of a stride on: the loop point falls mid-stride, not on a landing's hit, which snaps on by design)
      t = (((time + STRIDE / 4) % LOOP) + LOOP) % LOOP;
    },
    draw(ctx) {
      if (k.calm) return;
      ctx.save();
      ctx.translate(...k.shift(0.7));
      planet(ctx, t, shadeImg(), nightMask(), scratchC.v, airI);
      ctx.restore();
      ctx.save();
      ctx.translate(...k.shift(0.45));
      prints(ctx, t);
      puffs(ctx, t);
      runner(ctx, t);
      ctx.restore();
    },
  };
});

