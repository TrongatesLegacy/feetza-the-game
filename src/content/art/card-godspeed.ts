// Godspeed's card (Legendary: full art, layered, tilting): outrunning the sunset (run 10's concept gate, G3). From the
// edge of space: the earth's curve across the card, the day side going gold towards the line where the sun is setting
// and the night side beyond it pricked with city lights, its thin blue air glowing along the rim and burning orange
// where the sun sits on it, its glint on the sea. Pedicure Patty, wings at her ankle like a messenger god's sandals,
// runs on the top of the world right at the sunset line, keeping up with it (a pool of gold light round her): the
// planet pours away under her, cloud decks, coasts and islands streaming past, and each time she comes down she stomps
// twice in an instant (a flash and a puff of cloud bursting off the deck to each side of her); the land she has run
// over goes into the night and its cities come on behind her. Smacks may hit twice; she's faster than the sunset (the
// topping: +50% chance to stomp twice, ×1.2 speed).
//
// The surface is a strip painted once (the planet seen from over its pole: arcs as rows, near the rim squeezed), slid
// under the rim each frame; day, night and the air are a fixed light laid over it. Far to near: space and the sun
// (depth 1), the planet (0.7), Patty, her wings and the puffs (the top drawing, 0.45).

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { cardCache } from '../../art/scene/cardCache';
import { loopRate } from '../../art/scene/cardLive';
import { wing } from '../../art/scene/divine';
import { billows } from '../../art/scene/fx';
import { SPLIT, glowFast } from '../../art/scene/kit';
import { stars, sun } from '../../art/scene/sky';
import { STANCES, type Stance } from '../../art/style/figure';
import { type Ctx, makeCanvas, mix, rgba, rng } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';
import { type HeroLight, drawHeroFoot, heroFootSteps } from '../../art/scene/heroFoot';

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
/** The surface strip's period across (it slides one period a loop) and its top (just over the rim). */
const P = 560;
const TOP = Math.floor(rimY(PC.x)) - 2;
/** The sun's direction (from the left, a little behind the planet: the sunset line runs down through the rim's top). */
const SUNDIR = (() => {
  const v = [-1, 0.02, 0.26];
  const l = Math.hypot(v[0], v[1], v[2]);
  return v.map((x) => x / l) as [number, number, number];
})();
const SUN = { x: 30, y: rimY(30) - 10 };
/** The runner: her sole's contact on the rim, her width. */
const RUNNER = { x: 286, y: rimY(286) + 3, w: 134 };
/** Pedicure Patty (bare toes, painted nails: a foot at a glance against the dark). */
const FOOT_ID = 'patty';

// ——— a noise that repeats across (the strip slides round) ———

function hash(i: number, j: number, seed: number): number {
  const s = Math.sin(i * 127.1 + j * 311.7 + seed * 74.7) * 43758.5453;
  return s - Math.floor(s);
}
/** Value noise at (x, y), repeating every `per` across. */
function tnoise(x: number, y: number, per: number, seed: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const fx = x - xi;
  const fy = y - yi;
  const u = fx * fx * (3 - 2 * fx);
  const v = fy * fy * (3 - 2 * fy);
  const m = (i: number) => ((i % per) + per) % per;
  const a = hash(m(xi), yi, seed);
  const b = hash(m(xi + 1), yi, seed);
  const c = hash(m(xi), yi + 1, seed);
  const d = hash(m(xi + 1), yi + 1, seed);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
/** Octaves of it (each octave's period doubling with its frequency, so the whole still repeats every strip). */
function tfbm(x: number, y: number, per: number, seed: number, oct = 5): number {
  let s = 0;
  let a = 0.5;
  let f = 1;
  let n = 0;
  for (let o = 0; o < oct; o++) {
    s += a * tnoise(x * f, y * f, per * f, seed + o * 17);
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

/** The strip (P across, TOP to H down): the ground and its clouds as the day would light them flat. `lights`: the
 *  cities instead (on the land, in clusters, strung along coasts). */
function surfaceStrip(lights: boolean): HTMLCanvasElement {
  const g = surfaceSteps(lights);
  let r = g.next();
  while (!r.done) r = g.next();
  return r.value;
}
/** surfaceStrip sixteen rows at a time (the live code paints it in idle moments: its prepare). */
function* surfaceSteps(lights: boolean): Generator<void, HTMLCanvasElement> {
  const k = lights ? 0.5 : 1;
  const sw = Math.round(P * k);
  const sh = Math.round((H - TOP) * k);
  const [c, x] = makeCanvas(sw, sh);
  const img = x.createImageData(sw, sh);
  const d = img.data;
  // (the noise's scale across: whole cells across the strip so it repeats)
  const CELLS = 7;
  for (let j = 0; j < sh; j++) {
    if (j % 16 === 15) yield;
    const y = TOP + j / k;
    const s = groundS(y);
    // (far rows, near the rim, are seen through more air and squeezed: their detail goes soft)
    const v = s / (P / CELLS);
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
        const fade = 1 - sat((y - 380) / 260) * 0.6;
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
      const warp = tfbm((u * 6) / CELLS, v * 0.6, 6, 21, 2) * 1.4;
      const cl = tfbm(u * 2 + warp, v * 2, CELLS * 2, 31, 7);
      const band = 0.75 + 0.25 * Math.sin(v * 1.7 + 1);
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

/** The ground at slide `off` (strip units, 0 … P): the strip laid twice so it wraps, clipped to the disc. */
function ground(ctx: Ctx, off: number, lights = false): void {
  const img = strip(lights);
  ctx.save();
  disc(ctx);
  ctx.clip();
  // (on whole units, a unit of overlap: no seam where the copies meet)
  const x0 = Math.round(off % P) - P;
  for (const x of [x0, x0 + P - 1]) ctx.drawImage(img, x, TOP, P + 1, H - TOP);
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
      let col = mixRGB(mixRGB([150, 70, 30], [255, 150, 50], gold), [3, 6, 20], night);
      let a = Math.max(night * 0.95, dim * 0.4, gold * 0.12);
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

/** Her foot at a stance, painted once: the setting sun on her left (gold, a hot rim), the night's blue on her right,
 *  the world's blue under her; her wings apart (they beat). Her sole's contact at (0, 0). The hero foot (heroFoot.ts). */
const FW = { x: -0.95, y: -2.55, w: 1.9, h: 2.7 };
const LIGHT_RUN: HeroLight = {
  key: { dir: [-1, -0.12, 0.42], col: '#ffcc98', k: 1.0, wrap: 0.25 },
  fills: [{ dir: [0.7, -0.3, 0.5], col: '#3a5ab8', k: 0.35 }],
  ambient: '#2a3a80',
  ambientK: 0.5,
  bounce: { col: '#4a8ae8', k: 0.35 },
  rim: { from: [-1, -0.15], col: '#ffd090', k: 1.5, w: 7 },
};
const feet = C.map<string, { img: HTMLCanvasElement; k: number }>();
function footImg(key: 'rest' | 'stomp' | 'poised', st: Stance): { img: HTMLCanvasElement; k: number } {
  const g = footSteps(key, st);
  let r = g.next();
  while (!r.done) r = g.next();
  return r.value;
}
/** footImg a band at a time (the live code's prepare). */
function* footSteps(key: 'rest' | 'stomp' | 'poised', st: Stance): Generator<void, { img: HTMLCanvasElement; k: number }> {
  const got = feet.get(key);
  if (got) return got;
  const fw = RUNNER.w;
  const k = 1;
  const [c, x] = makeCanvas(Math.ceil(fw * FW.w * k), Math.ceil(fw * FW.h * k));
  x.scale(k, k);
  x.translate(-fw * FW.x, -fw * FW.y);
  // the hero foot (sculpted, its leg modelled) in this world's light: the setting sun low on her left, a hot gold rim
  // on that edge, the night's blue in her shade, the world's blue coming up under her toes
  const f = yield* heroFootSteps(FOOT_ID, { pose: st.pose, s: (fw / 220) * k, leg: 300, light: LIGHT_RUN, sheen: 0.3 });
  drawHeroFoot(x, f, { ...st, lift: 0 }, 0, 0, fw);
  // (her leg fading into the dark of space above: the foot is what reads)
  x.setTransform(1, 0, 0, 1, 0, 0);
  x.globalCompositeOperation = 'destination-in';
  const fg = x.createLinearGradient(0, (-fw * FW.y - fw * 2.5) * k, 0, (-fw * FW.y - fw * 1.35) * k);
  fg.addColorStop(0, rgba('#000000', 0));
  fg.addColorStop(1, rgba('#000000', 1));
  x.fillStyle = fg;
  x.fillRect(0, 0, c.width, c.height);
  const out = { img: c, k };
  feet.set(key, out);
  return out;
}

/** A wing at his ankle, painted once a side (white, the sunset on its leading edge). */
const wings = C.map<number, HTMLCanvasElement>();
const WING = { span: 72 };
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

/** One stride: up off the rim, a stretch, down, the double stomp (two hits an instant apart), the squash. 4 a loop. */
const STRIDE = LOOP / 4;
function strideAt(t: number): { lift: number; stomp: number; stance: 'rest' | 'stomp' | 'poised'; squash: number; reach: number; kick: number } {
  const u = (((t % STRIDE) + STRIDE) % STRIDE) / STRIDE;
  // (0 … 0.18 on the ground squashed; up to 0.6; down hard to 0.86: hit, a flick up, hit again at 0.93)
  const up = u < 0.18 ? 0 : u < 0.6 ? Math.sin(((u - 0.18) / 0.42) * Math.PI * 0.5) : u < 0.86 ? Math.cos(((u - 0.6) / 0.26) * Math.PI * 0.5) : 0;
  const flick = u > 0.86 && u < 0.93 ? Math.sin(((u - 0.86) / 0.07) * Math.PI) * 0.12 : 0;
  const lift = (up * up * 0.9 + flick) * 50;
  const hit1 = u >= 0.86 ? Math.exp(-(u - 0.86) * 40) : 0;
  const hit2 = u >= 0.93 ? Math.exp(-(u - 0.93) * 30) : u < 0.18 ? Math.exp(-(u + 0.07) * 30) : 0;
  const stomp = Math.max(hit1, hit2);
  const squash = stomp * 0.16;
  // (a stride seen from in front: the foot pulls back and away as it leaves the ground, its toes trailing; swings
  // forward at us as it comes down, bigger, and lands)
  const v = (u - 0.18) / 0.68;
  const reach = u < 0.18 ? 0.06 * (1 - u / 0.18) : u < 0.86 ? -0.09 * Math.sin(v * Math.PI) + 0.08 * sstep(0.5, 1, v) : 0.08 - 0.02 * ((u - 0.86) / 0.14);
  const kick = u > 0.12 && u < 0.5 ? Math.sin(((u - 0.12) / 0.38) * Math.PI) : 0;
  return { lift, stomp, stance: u > 0.55 && u < 0.86 ? 'poised' : stomp > 0.2 ? 'stomp' : 'rest', squash, reach, kick };
}

/** The puffs his double stomp throws up: one to each side of him, out of the cloud deck, at each stride's landing. */
function puffs(ctx: Ctx, t: number): void {
  for (let n = 0; n < 4; n++) {
    const tl = n * STRIDE + STRIDE * 0.86;
    // (the second puff: an instant after the first, on the other side)
    for (const [side, dt0] of [
      [-1, 0],
      [1, STRIDE * 0.07],
    ] as const) {
      let u = t - (tl + dt0);
      if (u < 0) u += LOOP;
      if (u > 1.2) continue;
      const k = sat(u / 1.2);
      const x0 = RUNNER.x + side * RUNNER.w * 0.62 + k * 80;
      const y0 = rimY(x0) + 6 - k * 16;
      const rad = 20 + 46 * Math.sqrt(k);
      const a = (1 - k) ** 1.5;
      ctx.save();
      // the puff: billows of cloud thrown up off the deck, the sunset gold on their left, blue in their shade
      const B = billows('#f4f6ff');
      const Bw = billows('#ffc890');
      for (let i = 0; i < 6; i++) {
        const ang = -Math.PI / 2 + (i - 2.5) * 0.5;
        const dist = rad * (0.25 + 0.35 * (i % 3) * 0.5);
        const bx = x0 + Math.cos(ang) * dist;
        const by = y0 + Math.sin(ang) * dist * 0.8 - rad * 0.15;
        const bs = rad * (1.8 + (i % 2) * 0.6);
        ctx.globalAlpha = a;
        ctx.drawImage(B[(n * 3 + i) % B.length], bx - bs / 2, by - bs / 2, bs, bs);
        ctx.globalAlpha = 0.5 * a;
        ctx.drawImage(Bw[(n * 5 + i) % Bw.length], bx - bs / 2 - bs * 0.12, by - bs / 2 - bs * 0.05, bs * 0.8, bs * 0.8);
      }
      ctx.globalAlpha = 1;
      // the hit: a flash of light where the sole met the cloud, gone in an instant
      if (u < 0.25) {
        ctx.globalCompositeOperation = 'lighter';
        glowFast(ctx, x0, y0, 30, '#fff2d0', 0.6 * (1 - u / 0.25));
        glowFast(ctx, x0, y0, 9, '#ffffff', 0.55 * (1 - u / 0.25));
        ctx.globalCompositeOperation = 'source-over';
      }
      // a ring of it running out along the cloud deck
      ctx.strokeStyle = rgba('#e8f0ff', 0.45 * a);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(x0, y0 + 6, rad * 1.7, rad * 0.2, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }
}

/** The runner at time t: her stride, her shadow on the rim, her wings beating, the puffs at the still. */
function runner(ctx: Ctx, t: number, still = false): void {
  const s = still ? { lift: 0, stomp: 1, stance: 'stomp' as const, squash: 0.1, reach: 0.07, kick: 0 } : strideAt(t);
  const f = footImg(s.stance, STANCES[s.stance]);
  const fw = RUNNER.w;
  // her bound from side to side, stride by stride (a runner's weight going from one side to the other)
  const sway = still ? 0 : Math.sin((Math.PI * t) / STRIDE);
  const x = RUNNER.x + sway * 9;
  const y = RUNNER.y - s.lift;
  // her shadow: the sun's low on her left, so long and thin along the rim to the right; a soft dark contact under her
  // toes; the cloud deck pressed into a dent at each landing
  ctx.save();
  const near = sat(1 - s.lift / 40);
  const soft = (cx: number, cy: number, rx: number, ry: number, col: string, a: number) => {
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
  };
  soft(x + 56, RUNNER.y + 1, fw * 0.95, 6, '#000814', 0.4 * near);
  soft(x, RUNNER.y + 1, fw * 0.5, 6, '#000208', 0.5 * near * near);
  if (s.stomp > 0.05) {
    // (a dent of light running out across the deck: soft, then a thin bright edge)
    const rx = fw * (0.5 + (1 - s.stomp) * 0.6);
    const ry = 5 + (1 - s.stomp) * 3;
    ctx.globalCompositeOperation = 'lighter';
    for (const [lw, a] of [
      [7, 0.12],
      [1.6, 0.3],
    ] as const) {
      ctx.strokeStyle = rgba('#dfe8ff', a * s.stomp);
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.ellipse(x, RUNNER.y + 2, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  ctx.restore();
  // the far wing (behind her leg), the foot, the near wing: the wings at her ankle, moving with it
  const beat = Math.sin(t * w(9));
  ctx.save();
  ctx.translate(x, y);
  // (leaning into the run, towards the sun, rolling with her bound; a squash at each landing)
  ctx.rotate(-0.08 - (s.lift / 38) * 0.05 + s.kick * 0.12 + sway * 0.05);
  ctx.scale((1 + s.reach) * (1 + s.squash * 0.5), (1 + s.reach) * (1 - s.squash));
  const wingAt = (side: 1 | -1) => {
    const img = wingImg(side);
    const s2 = WING.span;
    ctx.save();
    ctx.translate(side * fw * 0.1, -fw * 1.04);
    ctx.rotate(side * (-0.15 + beat * 0.35));
    ctx.drawImage(img, side > 0 ? -s2 * 0.15 : -s2 * 2.05, -s2 * 1.0, img.width, img.height);
    ctx.restore();
  };
  wingAt(1);
  ctx.drawImage(f.img, fw * FW.x, fw * FW.y, fw * FW.w, fw * FW.h);
  wingAt(-1);
  ctx.restore();
  if (still) {
    puffsAt(ctx, 0.25);
  }
}

/** The two puffs at a moment of their life (for the still). */
function puffsAt(ctx: Ctx, at: number): void {
  puffs(ctx, STRIDE * 0.86 + at);
}

// ——— the card ———

/** How far the ground has slid at t (one strip a loop: the world streams away under him to the right). */
const slide = (t: number) => ((t / LOOP) * P * 2) % P;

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
  ctx.translate(RUNNER.x - 30, rimY(RUNNER.x) + 50);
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

const STILL_T = STRIDE * 0.86 + 0.25;
/** The cities' scratch canvas (the live code's). */
const scratchC = C.slot<[HTMLCanvasElement, Ctx]>();

export const GODSPEED_CARD: CardSceneSpec = {
  id: 'godspeed',
  frame: 'full',
  motion: 'tilt',
  focus: { x: 286, y: 196, r: 104 },
  // (5.25: her three stances painted as the hero foot, a third bigger than the roster foot was)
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
    { id: 'moment', stillOnly: true, depth: 0.45, motion: 'sprite', box: { x: 150, y: 0, w: 300, h: TOP + 60 }, draw: (ctx) => runner(ctx, STILL_T, true) },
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
      for (const st of ['rest', 'stomp', 'poised'] as const) {
        yield* footSteps(st, STANCES[st]);
      }
      wingImg(1);
      wingImg(-1);
      scratchC.v ??= makeCanvas(W / 2, (H - TOP) / 2);
    },
    update(_dt, time) {
      world.visible = k.calm;
      moment.visible = k.calm;
      t = ((time % LOOP) + LOOP) % LOOP;
    },
    draw(ctx) {
      if (k.calm) return;
      ctx.save();
      ctx.translate(...k.shift(0.7));
      planet(ctx, t, shadeImg(), nightMask(), scratchC.v, airI);
      ctx.restore();
      ctx.save();
      ctx.translate(...k.shift(0.45));
      runner(ctx, t);
      puffs(ctx, t);
      ctx.restore();
    },
  };
});

