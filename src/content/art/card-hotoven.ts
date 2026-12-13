// Hot Plates' card (Epic: a window, always moving): the road (the Epic gate, HP1). A desert highway at noon, low on
// the asphalt: the road running away in one-point perspective to a heat mirage at the horizon, red mesas in the haze,
// telephone poles and their sagging wires along the left shoulder, saguaros and scrub, a yellow HOT ROAD sign on the
// right with a vulture on it, the sun blazing up on the left. On the road a pizza lies baking, and beside it, the joke:
// an egg frying on the asphalt. Barefoot Bob hangs over the pizza, winds up and stomps it: TSSS, his sole sizzles like
// the egg (steam bursting out from under his toes, little flames, his toes glowing red), he hops on the spot, ow, ow,
// ow, leaps up and hangs there cooling, the red fading and the steam trailing off him, and can't help himself: down he
// comes again. A lizard does the hot-foot dance on the far lane.
//
// Far to near: the sky and the sun, the mesas, the desert and the road (a ground painted pixel by pixel in its own
// perspective), the poles and their wires, the sign and the vulture, the pizza and the egg; live: the mirage's shimmer,
// the heat rising, the egg's bubbles, the lizard, the vulture's head, the foot, the sizzle (steam, flames, the cheese
// squeezed out), the cooling wisps.

import { type CardSceneSpec, CARD_LINE, cardGrade, cardVignette } from '../../art/scene/card';
import { cardCache } from '../../art/scene/cardCache';
import { loopRate } from '../../art/scene/cardLive';
import { billows, fireJet } from '../../art/scene/fx';
import { type R, glowFast, groundShadow, solid } from '../../art/scene/kit';
import { type FootLight, type LitFoot, drawLegColumn, drawLitFoot, legColumn, legTop, litFootSteps } from '../../art/scene/litFoot';
import { skyFill, sun } from '../../art/scene/sky';
import { texture } from '../../art/scene/texture';
import { type Ground, crag, groundShade, groundX, groundY } from '../../art/scene/world';
import { pose } from '../../art/style/kit';
import { type Ctx, makeCanvas, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const C = cardCache('hotoven');

const W = 560;
const H = 300;
const LOOP = 5.6;
const TAU = Math.PI * 2;
const w = (rate: number) => loopRate(LOOP, rate);
const sat = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const sstep = (a: number, b: number, x: number) => {
  const t = sat((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const hash = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};
const INK = '#2a1a12';

/** The ground: the horizon, the vanishing point, the frame's foot. The road's half width (units at the foot). */
const G: Ground = { horizon: 118, vx: 250, foot: 300, w: W };
const ROAD = 330;
/** The sun (its reflection makes the road's glare). */
const SUN_AT = { x: 104, y: 38 };
/** Bob: his sole's contact on the pizza, his width. The pizza and the egg on the asphalt. */
const FOOT = { x: 370, y: 226, w: 118 };
const FOOT_ID = 'tony';
const PIZZA = { x: 366, y: 232, rx: 100, ry: 26 };
const EGG = { x: 170, y: 248 };
/** The sign on the right shoulder: its post's foot and the diamond's centre. */
const SIGN = { x: 520, y: 238, cy: 146, r: 34 };
/** The lizard on the far lane. */
const LIZ = { x: 112, y: 206 };
/** The beats: the wind-up, the stomp lands, the sizzle peaks and dies, the hops, the leap up, hanging and cooling. */
const B = { wind: 0.0, land: 0.62, hop0: 1.5, hop1: 3.1, up: 3.5 };
/** The still: just after the stomp, the sizzle at its height (steam bursting out, toes red, flames). */
const STILL_T = 1.02;

// ——— a little noise for the ground ———

function vn(x: number, y: number, seed: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const h = (i: number, j: number) => {
    const s = Math.sin(i * 127.1 + j * 311.7 + seed * 74.7) * 43758.5453;
    return s - Math.floor(s);
  };
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  return lerp(lerp(h(xi, yi), h(xi + 1, yi), u), lerp(h(xi, yi + 1), h(xi + 1, yi + 1), u), v);
}
function fbm(x: number, y: number, seed: number, oct = 3): number {
  let s = 0;
  let a = 0.5;
  let n = 0;
  for (let o = 0; o < oct; o++) {
    s += vn(x, y, seed + o * 13) * a;
    n += a;
    x *= 2.03;
    y *= 2.03;
    a *= 0.5;
  }
  return s / n;
}
/** The distances to the nearest and second-nearest point of a jittered grid (in cells). */
function worley(x: number, y: number, seed: number): [number, number] {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  let d1 = 9;
  let d2 = 9;
  for (let j = -1; j <= 1; j++)
    for (let i = -1; i <= 1; i++) {
      const cx = xi + i;
      const cy = yi + j;
      const px = cx + vn(cx * 7.13, cy * 3.71, seed) * 0.9 + 0.05;
      const py = cy + vn(cx * 2.39, cy * 9.17, seed + 5) * 0.9 + 0.05;
      const d = Math.hypot(x - px, y - py);
      if (d < d1) {
        d2 = d1;
        d1 = d;
      } else if (d < d2) d2 = d;
    }
  return [d1, d2];
}
const mix3 = (a: [number, number, number], b: [number, number, number], t: number): [number, number, number] => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

/** The road and the desert as a ground shader: sun-faded asphalt (its stones speckled, the wheel tracks paler, oil
 *  darker down each lane's middle, alligator cracks in patches, black tar snakes sealing the long cracks), the double
 *  yellow line and the white edge lines faded and cracked, the gravel shoulder, the sand beyond with its scrub's shade;
 *  the sun's glare lying down the road under it; and the mirage near the horizon, where the road turns into the sky. */
function roadShader(X: number, Z: number, fw: number): [number, number, number, number] {
  const ax = Math.abs(X);
  // the sun's glare on the road: a broad column under the sun, strongest in the middle distance
  const sx = (SUN_AT.x - G.vx) * (Z / (G.w * 0.9));
  const glare = Math.exp(-(((X - sx) / (160 + Z * 0.05)) ** 2)) * sstep(500, 1600, Z) * (1 - sstep(4000, 9000, Z) * 0.6);
  // the mirage: the far road turns into the sky's pale blue
  const mir = sstep(4200, 8200, Z);
  let col: [number, number, number];
  if (ax > ROAD + 26) {
    // the desert: warm sand in drifts, pebbles, the shade of scrub
    const n = fbm(X * 0.004, Z * 0.004, 3);
    const m = fbm(X * 0.03, Z * 0.03, 9);
    col = mix3([214, 160, 104], [236, 196, 140], n);
    col = mix3(col, [176, 116, 70], sat((m - 0.55) * 3) * 0.6);
    if (fw < 6 && vn(X * 0.35, Z * 0.35, 21) > 0.86) col = mix3(col, [120, 84, 58], 0.6);
    // the scrub's shade
    const sc = worley(X * 0.012, Z * 0.012, 31);
    if (sc[0] < 0.12) col = mix3(col, [116, 104, 64], (1 - sc[0] / 0.12) * 0.7);
    col = mix3(col, [236, 226, 210], mir * 0.5);
    return [col[0], col[1], col[2], 0];
  }
  if (ax > ROAD) {
    // the gravel shoulder
    const g = vn(X * 0.5, Z * 0.5, 41);
    col = mix3([150, 132, 112], [196, 176, 150], g);
    col = mix3(col, [210, 220, 230], mir * 0.6);
    return [col[0], col[1], col[2], 0];
  }
  // the asphalt: sun-faded blue-grey, warm where it's worn
  const n = fbm(X * 0.006, Z * 0.006, 5);
  col = mix3([84, 82, 84], [112, 106, 100], n);
  // its stones
  if (fw < 3) {
    const s = vn(X * 1.1, Z * 1.1, 61);
    if (s > 0.8) col = mix3(col, [168, 160, 150], (s - 0.8) * 3 * (1 - fw / 3));
    else if (s < 0.14) col = mix3(col, [44, 42, 46], (0.14 - s) * 4 * (1 - fw / 3));
  }
  // the wheel tracks paler, the oil down each lane's middle darker
  const lane = ax / ROAD;
  const track = Math.exp(-(((lane - 0.3) / 0.08) ** 2)) + Math.exp(-(((lane - 0.72) / 0.08) ** 2));
  col = mix3(col, [128, 122, 114], track * 0.32);
  col = mix3(col, [52, 48, 50], Math.exp(-(((lane - 0.5) / 0.07) ** 2)) * 0.35 * (0.6 + vn(X * 0.01, Z * 0.002, 7) * 0.6));
  // alligator cracks, in patches
  const patch = sstep(0.52, 0.64, fbm(X * 0.0035, Z * 0.0035, 71));
  if (patch > 0) {
    const [d1, d2] = worley(X * 0.05, Z * 0.05, 81);
    const e = d2 - d1;
    const wv = 0.07 + fw * 0.03;
    if (e < wv) col = mix3(col, [36, 32, 34], (1 - e / wv) * patch * 0.85);
  }
  // tar snakes: long glossy black lines sealing the cracks, wandering across the lanes
  for (let k = 0; k < 2; k++) {
    const line = Math.abs(vn(X * 0.0025 + k * 7, Z * 0.0009, 91 + k) - 0.5);
    const tw = 0.012 + fw * 0.0016;
    if (line < tw) col = mix3(col, [26, 24, 28], (1 - line / tw) * 0.9);
  }
  // the double yellow line down the middle, dashed beside it? no: two solid lines, faded and cracked
  const yl = Math.min(Math.abs(X - 8), Math.abs(X + 8));
  const yk = sat((5 - yl) / Math.max(0.6, fw) + 0.5) * (0.75 + vn(X * 0.2, Z * 0.05, 101) * 0.25);
  if (yk > 0) col = mix3(col, [230, 182, 52], yk * (vn(X * 0.4, Z * 0.06, 111) > 0.12 ? 1 : 0.3));
  // the white edge lines
  const el = Math.abs(ax - (ROAD - 22));
  const ek = sat((6 - el) / Math.max(0.6, fw) + 0.5) * (0.7 + vn(X * 0.3, Z * 0.04, 121) * 0.3);
  if (ek > 0) col = mix3(col, [228, 224, 214], ek);
  // the glare
  col = mix3(col, [250, 240, 220], glare * 0.55);
  // the mirage: the sky's pale blue lying on the far road, with a brighter shimmer line
  col = mix3(col, [196, 222, 240], mir * 0.92);
  return [col[0], col[1], col[2], 0];
}

// ——— the still world ———

function sky(ctx: Ctx, r: R): void {
  skyFill(ctx, { x: 0, y: 0, w: W, h: G.horizon + 2 }, [
    [0, '#2a64b8'],
    [0.45, '#5a98d8'],
    [0.8, '#b8d8ec'],
    [1, '#f4eedc'],
  ]);
  // thin high haze, bleached by the heat
  for (let i = 0; i < 5; i++) {
    const y = 50 + i * 12 + r() * 6;
    const g = ctx.createLinearGradient(0, y - 4, 0, y + 4);
    g.addColorStop(0, rgba('#ffffff', 0));
    g.addColorStop(0.5, rgba('#ffffff', 0.12));
    g.addColorStop(1, rgba('#ffffff', 0));
    ctx.fillStyle = g;
    ctx.fillRect(0, y - 4, W, 8);
  }
  sun(ctx, SUN_AT.x, SUN_AT.y, 17, { glow: '#fff2c0', a: 0.85, bloom: 11, disc: '#fffef4' });
}

/** The mesas on the horizon: flat-topped red rock, layered, lit from the sun on the left, paled by the far air. */
function mesas(ctx: Ctx, r: R): void {
  const air = { color: '#e8d8c8', far: 0.75 };
  const hz = G.horizon + 1;
  const items: { pts: [number, number][]; depth: number }[] = [
    // far, pale
    { pts: [[300, hz], [312, 96], [330, 92], [372, 92], [384, 98], [400, hz]], depth: 0.85 },
    { pts: [[440, hz], [448, 100], [500, 98], [508, 104], [566, 104], [566, hz]], depth: 0.8 },
    // the big butte on the left, nearer
    { pts: [[-10, hz], [-10, 80], [22, 76], [30, 64], [118, 62], [126, 70], [146, 74], [158, 92], [176, 104], [200, hz]], depth: 0.55 },
    { pts: [[196, hz], [206, 104], [236, 100], [246, 106], [262, hz]], depth: 0.7 },
  ];
  for (const it of items) {
    crag(ctx, r, it.pts, { col: '#c8683a', light: [-0.9, -0.5], lightCol: '#ffe2b8', strata: 5, dip: 0.02, facet: 14, air, depth: it.depth });
  }
  // the haze over their feet
  const g = ctx.createLinearGradient(0, 88, 0, hz + 2);
  g.addColorStop(0, rgba('#f4ecdc', 0));
  g.addColorStop(1, rgba('#f4ecdc', 0.7));
  ctx.fillStyle = g;
  ctx.fillRect(0, 88, W, hz + 2 - 88);
}

/** The road and the desert, painted in their own perspective. */
function ground(ctx: Ctx): void {
  groundShade(ctx, { x: 0, y: G.horizon, w: W, h: H - G.horizon }, G, { color: '#ecdccc', far: 0.55 }, roadShader, { bloom: 0 });
  texture(ctx, 'stone', (c) => {
    const yl = groundY(G, 1.8);
    c.moveTo(groundX(G, -ROAD / (W / 2), 1), H);
    c.lineTo(groundX(G, -ROAD / (W / 2), 1.8), yl);
    c.lineTo(groundX(G, ROAD / (W / 2), 1.8), yl);
    c.lineTo(groundX(G, ROAD / (W / 2), 1), H);
    c.closePath();
  }, { x: 0, y: 160, w: W, h: H - 160 }, { scale: 22, alpha: 0.35 });
}

/** Telephone poles marching away down the left shoulder, their crossbars and insulators, the wires sagging between. */
function poles(ctx: Ctx): void {
  const zs = [1.7, 2.6, 3.9, 5.8, 8.6, 13, 20];
  const X = -(ROAD + 90) / (W / 2);
  const tops: [number, number, number][] = [];
  for (const z of zs) {
    const x = groundX(G, X, z);
    const y = groundY(G, z);
    const h = 300 / z;
    const pw = Math.max(1, 7 / z);
    tops.push([x, y - h, h]);
    if (x < -20) continue;
    groundShadow(ctx, x + 18 / z, y + 1, 14 / z, 2 / z, 0.4, '#5a3a20');
    solid(ctx, (c) => c.rect(x - pw / 2, y - h, pw, h), { x: x - pw / 2, y: y - h, w: pw, h }, 'wood', '#7a5434', { line: Math.max(0.5, 1.6 / z), ink: INK, depth: Math.min(0.9, 0.2 + z * 0.05) });
    // the crossbar and its insulators
    const cw = 46 / z;
    ctx.fillStyle = '#5a3c24';
    ctx.fillRect(x - cw, y - h + 10 / z, cw * 2, Math.max(1, 3.4 / z));
    for (const dx of [-0.85, -0.4, 0.4, 0.85]) {
      ctx.fillStyle = '#9ac8c0';
      ctx.fillRect(x + dx * cw - 1.4 / z, y - h + 5 / z, Math.max(0.8, 2.8 / z), Math.max(1, 5 / z));
    }
  }
  // the wires: from each crossbar to the next, sagging
  ctx.strokeStyle = rgba('#2a2420', 0.75);
  for (const dx of [-0.85, -0.4, 0.4, 0.85]) {
    for (let i = 0; i < tops.length - 1; i++) {
      const [x0, y0, h0] = tops[i];
      const [x1, y1, h1] = tops[i + 1];
      const ax0 = x0 + dx * 46 * (h0 / 300);
      const ax1 = x1 + dx * 46 * (h1 / 300);
      const ay0 = y0 + 6 * (h0 / 300);
      const ay1 = y1 + 6 * (h1 / 300);
      ctx.lineWidth = Math.max(0.4, 1.1 * (h0 / 300));
      ctx.beginPath();
      ctx.moveTo(ax0, ay0);
      ctx.quadraticCurveTo((ax0 + ax1) / 2, (ay0 + ay1) / 2 + 14 * (h0 / 300), ax1, ay1);
      ctx.stroke();
    }
  }
}

/** A saguaro: a ribbed green column with arms turned up, lit on the sun's side, its shadow on the sand. */
function saguaro(ctx: Ctx, x: number, y: number, s: number, arms: [number, number, number][], depth: number): void {
  const air = { color: '#ecdccc', far: 0.8 };
  groundShadow(ctx, x + 22 * s, y + 1, 18 * s, 3 * s, 0.35, '#6a4a2a');
  const trunk = (c: Ctx) => c.roundRect(x - 7 * s, y - 92 * s, 14 * s, 92 * s, 7 * s);
  for (const [ay, side, len] of arms) {
    const ax = x + side * 7 * s;
    const arm = (c: Ctx) => {
      c.moveTo(ax, y - ay * s);
      c.lineTo(ax + side * 14 * s, y - ay * s);
      c.arc(ax + side * 14 * s, y - (ay + 5) * s, 5 * s, Math.PI / 2, side > 0 ? 0 : Math.PI, side < 0);
      c.lineTo(ax + side * 19 * s, y - (ay + len) * s);
      c.arc(ax + side * 14 * s, y - (ay + len) * s, 5 * s, side > 0 ? 0 : Math.PI, Math.PI * 1.5, side < 0);
      c.lineTo(ax + side * 9 * s, y - (ay + 5) * s);
      c.lineTo(ax, y - (ay + 5) * s);
      c.closePath();
    };
    solid(ctx, arm, { x: Math.min(ax, ax + side * 20 * s), y: y - (ay + len + 6) * s, w: 20 * s, h: (len + 10) * s }, 'stone', '#4a8a3a', { line: Math.max(0.5, 1.4 * s), ink: '#1a3a1a', air, depth });
  }
  solid(ctx, trunk, { x: x - 7 * s, y: y - 92 * s, w: 14 * s, h: 92 * s }, 'stone', '#4a8a3a', { line: Math.max(0.5, 1.4 * s), ink: '#1a3a1a', air, depth });
  // its ribs
  ctx.strokeStyle = rgba('#1e4a1e', 0.45);
  ctx.lineWidth = Math.max(0.4, 0.8 * s);
  for (const dx of [-3.5, 0, 3.5]) {
    ctx.beginPath();
    ctx.moveTo(x + dx * s, y - 88 * s);
    ctx.lineTo(x + dx * s, y - 2 * s);
    ctx.stroke();
  }
  ctx.strokeStyle = rgba('#d8f0a0', 0.5);
  ctx.beginPath();
  ctx.moveTo(x - 5 * s, y - 86 * s);
  ctx.lineTo(x - 5 * s, y - 4 * s);
  ctx.stroke();
}

/** Scrub and the desert's odds and ends along the shoulders. */
function roadside(ctx: Ctx, r: R): void {
  // saguaros out on the left, small with distance
  saguaro(ctx, 150, 140, 0.32, [[46, 1, 24], [56, -1, 20]], 0.6);
  saguaro(ctx, 96, 150, 0.46, [[40, -1, 30]], 0.5);
  saguaro(ctx, 444, 132, 0.22, [[50, 1, 22]], 0.7);
  // creosote bushes: low olive mounds
  for (let i = 0; i < 18; i++) {
    const right = i % 2 === 0;
    const z = 1.6 + r() * 12;
    const u = (right ? 1 : -1) * (ROAD + 50 + r() * 260) / (W / 2);
    const x = groundX(G, u, z);
    const y = groundY(G, z);
    if (x < -10 || x > W + 10) continue;
    const s = 22 / z;
    groundShadow(ctx, x + s * 0.8, y, s * 1.2, s * 0.25, 0.3, '#6a4a2a');
    for (let k = 0; k < 6; k++) {
      ctx.fillStyle = k < 3 ? '#6a7a3a' : '#9aa85a';
      ctx.beginPath();
      ctx.arc(x + (hash(i * 9 + k) - 0.5) * s * 1.4 - (k < 3 ? 0 : s * 0.2), y - s * 0.4 - hash(i * 7 + k) * s * 0.5 - (k < 3 ? 0 : s * 0.15), s * (0.35 + hash(k + i) * 0.2), 0, TAU);
      ctx.fill();
    }
  }
}

/** The sign: a yellow diamond on a steel post on the right shoulder: a foot over three heat waves, HOT ROAD, and a
 *  plate under it, 50°C. A vulture sits on top. */
function sign(ctx: Ctx): void {
  const { x, y, cy, r } = SIGN;
  // the post and its long shadow on the shoulder
  ctx.fillStyle = rgba('#4a3020', 0.35);
  ctx.beginPath();
  ctx.moveTo(x - 2, y);
  ctx.lineTo(x + 2, y);
  ctx.lineTo(x + 46, y + 12);
  ctx.lineTo(x + 40, y + 13);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x + 30, y + 8);
  ctx.lineTo(x + 50, y + 3);
  ctx.lineTo(x + 70, y + 8);
  ctx.lineTo(x + 50, y + 14);
  ctx.closePath();
  ctx.fill();
  solid(ctx, (c) => c.rect(x - 2.4, cy, 4.8, y - cy), { x: x - 3, y: cy, w: 6, h: y - cy }, 'iron', '#9aa0a8', { line: 1, ink: INK });
  // the diamond
  const dia = (c: Ctx) => {
    c.moveTo(x, cy - r);
    c.lineTo(x + r, cy);
    c.lineTo(x, cy + r);
    c.lineTo(x - r, cy);
    c.closePath();
  };
  solid(ctx, dia, { x: x - r, y: cy - r, w: r * 2, h: r * 2 }, 'enamel', '#f4c420', { line: CARD_LINE, ink: INK });
  ctx.strokeStyle = '#1a1410';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x, cy - r + 4);
  ctx.lineTo(x + r - 4, cy);
  ctx.lineTo(x, cy + r - 4);
  ctx.lineTo(x - r + 4, cy);
  ctx.closePath();
  ctx.stroke();
  // the pictogram: a foot (a sole and five toes) over three wavy heat lines
  ctx.fillStyle = '#1a1410';
  ctx.beginPath();
  ctx.ellipse(x, cy - 6, 6.5, 9, 0, 0, TAU);
  ctx.fill();
  for (let k = 0; k < 5; k++) {
    ctx.beginPath();
    ctx.arc(x - 6 + k * 3, cy - 17 + Math.abs(k - 1) * 0.8, k === 0 ? 2.2 : 1.5, 0, TAU);
    ctx.fill();
  }
  ctx.strokeStyle = '#c81a10';
  ctx.lineWidth = 1.8;
  for (let k = 0; k < 3; k++) {
    ctx.beginPath();
    for (let i = 0; i <= 12; i++) {
      const px = x - 13 + (i / 12) * 26;
      const py = cy + 8 + k * 5 + Math.sin(i * 1.4) * 1.4;
      if (i) ctx.lineTo(px, py);
      else ctx.moveTo(px, py);
    }
    ctx.stroke();
  }
  // the plate: 50°C
  solid(ctx, (c) => c.rect(x - 16, cy + r + 4, 32, 14), { x: x - 16, y: cy + r + 4, w: 32, h: 14 }, 'enamel', '#f4f0e4', { line: 1.4, ink: INK });
  ctx.fillStyle = '#c81a10';
  ctx.font = 'bold 10px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('50°C', x, cy + r + 11.5);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  // bullet dents and sun-bleach on the diamond's top
  ctx.fillStyle = rgba('#ffffff', 0.25);
  ctx.beginPath();
  ctx.moveTo(x, cy - r + 3);
  ctx.lineTo(x - r + 8, cy - 5);
  ctx.lineTo(x - r + 14, cy - 5);
  ctx.lineTo(x + 4, cy - r + 10);
  ctx.closePath();
  ctx.fill();
  for (const [dx, dy] of [[10, -4], [-8, 14], [14, 10]] as const) {
    ctx.fillStyle = '#6a5a30';
    ctx.beginPath();
    ctx.arc(x + dx, cy + dy, 1.6, 0, TAU);
    ctx.fill();
    ctx.fillStyle = rgba('#fff4c0', 0.8);
    ctx.beginPath();
    ctx.arc(x + dx - 0.5, cy + dy - 0.6, 0.8, 0, TAU);
    ctx.fill();
  }
  vultureBody(ctx);
}

/** The vulture perched on the sign's top point: hunched black wings, a ruff of white, its bare pink neck (live). */
const VUL = { x: SIGN.x + 2, y: SIGN.cy - SIGN.r + 2 };
function vultureBody(ctx: Ctx): void {
  const { x, y } = VUL;
  // its feet on the point
  ctx.strokeStyle = '#c8a890';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(x - 3, y);
  ctx.lineTo(x - 2, y - 6);
  ctx.moveTo(x + 3, y);
  ctx.lineTo(x + 2, y - 6);
  ctx.stroke();
  // the body: hunched wings, folded, lit on their left edge
  const body = (c: Ctx) => {
    c.moveTo(x - 4, y - 4);
    c.bezierCurveTo(x - 16, y - 8, x - 16, y - 26, x - 6, y - 32);
    c.bezierCurveTo(x + 2, y - 36, x + 12, y - 32, x + 14, y - 22);
    c.bezierCurveTo(x + 16, y - 12, x + 18, y + 2, x + 22, y + 8);
    c.lineTo(x + 12, y + 2);
    c.bezierCurveTo(x + 8, y - 2, x + 4, y - 4, x - 4, y - 4);
    c.closePath();
  };
  solid(ctx, body, { x: x - 16, y: y - 36, w: 38, h: 44 }, 'fur', '#2a2224', { line: 1.4, ink: '#0a0606' });
  ctx.strokeStyle = rgba('#8a7a7a', 0.6);
  ctx.lineWidth = 1;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(x - 10 + i * 4, y - 24 + i * 3);
    ctx.quadraticCurveTo(x + i * 3, y - 16 + i * 3, x + 14 + i * 2, y - 4 + i * 3);
    ctx.stroke();
  }
  // the ruff
  ctx.fillStyle = '#ece4dc';
  ctx.beginPath();
  ctx.ellipse(x - 2, y - 31, 7, 4, -0.2, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = rgba(INK, 0.6);
  ctx.lineWidth = 0.8;
  ctx.stroke();
}

/** The vulture's neck and head (live): a bare pink neck bobbing, a hooked beak, a beady eye on the foot. */
function vultureHead(ctx: Ctx, t: number): void {
  const bob = Math.sin(t * w(2)) * 1.5 + Math.max(0, Math.sin(t * w(1) + 1)) ** 8 * 4;
  const x = VUL.x - 3;
  const y = VUL.y - 32;
  const hx = x - 9 - bob * 0.5;
  const hy = y - 9 + bob;
  ctx.strokeStyle = '#d88a7a';
  ctx.lineWidth = 3.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo(x - 2, hy - 2, hx, hy);
  ctx.stroke();
  ctx.fillStyle = '#e8a090';
  ctx.beginPath();
  ctx.ellipse(hx, hy, 4.6, 3.6, -0.3, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.9;
  ctx.stroke();
  // the beak, hooked, pointing at the foot (down and left)
  ctx.fillStyle = '#f0e0b0';
  ctx.beginPath();
  ctx.moveTo(hx - 3, hy - 1.6);
  ctx.quadraticCurveTo(hx - 9, hy - 1, hx - 9, hy + 2.6);
  ctx.lineTo(hx - 6, hy + 1.4);
  ctx.lineTo(hx - 3, hy + 1.8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#1a0a08';
  ctx.beginPath();
  ctx.arc(hx - 1, hy - 1, 1, 0, TAU);
  ctx.fill();
}

/** The pizza lying on the asphalt in perspective: a baked rim, sauce, melted cheese with blisters, pepperoni cupped
 *  and oily; its near edge catching the sun. */
function pizza(ctx: Ctx, r: R): void {
  const { x, y, rx, ry } = PIZZA;
  groundShadow(ctx, x + 12, y + 6, rx * 1.05, ry * 1.0, 0.75, '#140c0e');
  // the crust's side (its thickness, seen a little from above)
  ctx.fillStyle = '#9a5a1e';
  ctx.beginPath();
  ctx.ellipse(x, y + 3.5, rx, ry, 0, 0, TAU);
  ctx.fill();
  const cg = ctx.createLinearGradient(x - rx, y - ry, x + rx * 0.5, y + ry);
  cg.addColorStop(0, '#f8d488');
  cg.addColorStop(0.6, '#e0a04a');
  cg.addColorStop(1, '#b8722a');
  ctx.fillStyle = cg;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, TAU);
  ctx.fill();
  // the sauce, then the cheese in a lumpy pool
  ctx.fillStyle = '#c42e16';
  ctx.beginPath();
  ctx.ellipse(x, y + 0.5, rx * 0.86, ry * 0.8, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#f6dc8a';
  ctx.beginPath();
  for (let i = 0; i <= 28; i++) {
    const a = (i / 28) * TAU;
    const k = 0.74 + Math.sin(a * 5 + 1) * 0.04 + (r() - 0.5) * 0.05;
    const px = x + Math.cos(a) * rx * k;
    const py = y + Math.sin(a) * ry * k;
    if (i) ctx.lineTo(px, py);
    else ctx.moveTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  // blisters
  for (let i = 0; i < 14; i++) {
    const a = r() * TAU;
    const d = r() * 0.7;
    const bx = x + Math.cos(a) * rx * d;
    const by = y + Math.sin(a) * ry * d;
    ctx.fillStyle = rgba('#c8782a', 0.55);
    ctx.beginPath();
    ctx.ellipse(bx, by, 3 + r() * 3, 1.2 + r() * 0.8, 0, 0, TAU);
    ctx.fill();
  }
  // pepperoni, cupped, with oil in them
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU + r() * 0.4;
    const d = 0.3 + r() * 0.38;
    const px = x + Math.cos(a) * rx * d;
    const py = y + Math.sin(a) * ry * d;
    ctx.fillStyle = '#a8221a';
    ctx.beginPath();
    ctx.ellipse(px, py, 9, 3.4, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#7a1410';
    ctx.beginPath();
    ctx.ellipse(px + 1, py + 0.6, 6.5, 2.2, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = rgba('#ffd8a0', 0.7);
    ctx.beginPath();
    ctx.ellipse(px - 3, py - 1, 2.6, 0.8, 0, 0, TAU);
    ctx.fill();
  }
  // the rim's lit edge on the sun's side and the outline
  ctx.strokeStyle = rgba('#fff0c8', 0.8);
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.ellipse(x, y, rx - 2, ry - 1, 0, Math.PI * 0.9, Math.PI * 1.5);
  ctx.stroke();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, TAU);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(x, y + 3.5, rx, ry, 0, 0.05, Math.PI - 0.05);
  ctx.stroke();
}

/** The egg frying on the road: its white spread in a lacy, browned frill, the yolk domed and glossy. */
function egg(ctx: Ctx, r: R): void {
  const { x, y } = EGG;
  ctx.fillStyle = rgba('#1a1214', 0.3);
  ctx.beginPath();
  ctx.ellipse(x + 3, y + 3, 40, 11, 0, 0, TAU);
  ctx.fill();
  // the white: a ragged pool, its frill browned and crisp
  const edge = (k: number) => {
    ctx.beginPath();
    for (let i = 0; i <= 30; i++) {
      const a = (i / 30) * TAU;
      const rr = (1 + Math.sin(a * 3 + 0.5) * 0.12 + Math.sin(a * 7) * 0.06) * k;
      const px = x + Math.cos(a) * 38 * rr;
      const py = y + Math.sin(a) * 10.5 * rr;
      if (i) ctx.lineTo(px, py);
      else ctx.moveTo(px, py);
    }
    ctx.closePath();
  };
  ctx.fillStyle = '#c8823a';
  edge(1.04);
  ctx.fill();
  ctx.fillStyle = '#f2e4cc';
  edge(0.94);
  ctx.fill();
  const wg = ctx.createRadialGradient(x - 8, y - 3, 2, x, y, 36);
  wg.addColorStop(0, '#fffefa');
  wg.addColorStop(1, rgba('#f6eee0', 0));
  ctx.fillStyle = wg;
  edge(0.8);
  ctx.fill();
  // the crisp lace at the frill
  for (let i = 0; i < 30; i++) {
    const a = r() * TAU;
    ctx.fillStyle = rgba('#8a4a1a', 0.5);
    ctx.beginPath();
    ctx.arc(x + Math.cos(a) * 36, y + Math.sin(a) * 10, 0.8 + r() * 1.2, 0, TAU);
    ctx.fill();
  }
  // the yolk
  const yx = x + 4;
  const yy = y - 3;
  ctx.fillStyle = rgba('#7a3a08', 0.35);
  ctx.beginPath();
  ctx.ellipse(yx + 1.5, yy + 2.5, 11, 5, 0, 0, TAU);
  ctx.fill();
  const yg = ctx.createRadialGradient(yx - 4, yy - 3, 1, yx, yy, 11);
  yg.addColorStop(0, '#ffe890');
  yg.addColorStop(0.5, '#ffb81a');
  yg.addColorStop(1, '#e07a08');
  ctx.fillStyle = yg;
  ctx.beginPath();
  ctx.ellipse(yx, yy, 11, 6.5, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = rgba('#a85008', 0.8);
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = rgba('#ffffff', 0.9);
  ctx.beginPath();
  ctx.ellipse(yx - 4, yy - 2.6, 3.4, 1.4, -0.3, 0, TAU);
  ctx.fill();
}

function world(ctx: Ctx, r: R): void {
  sky(ctx, r);
  mesas(ctx, r);
  ground(ctx);
  roadside(ctx, r);
  poles(ctx);
  sign(ctx);
  egg(ctx, r);
  pizza(ctx, r);
}

// ——— the mirage (painted once): the far road's band, to shimmer live ———

const MIR = { y: 116, h: 22 };

// ——— the foot ———

const NOON: FootLight = {
  key: { from: [-0.75, -0.65], lit: '#fffaf0', shade: '#8a6a7a' },
  wash: '#fffaf6',
  bounce: { col: '#c8a890', a: 0.3 },
  rims: [{ from: [-0.85, -0.5], col: '#fffae8', a: 1, w: 4 }],
};

interface Pose2 {
  foot: LitFoot;
  /** The red heat over its toes and sole (its silhouette, half resolution). */
  hot: HTMLCanvasElement;
}
interface Parts {
  poised: LitFoot;
  stomp: Pose2;
  hop: Pose2;
  mirage: HTMLCanvasElement;
  /** Each painting's leg run on up out of the picture, lit from the sun on its left. */
  legs: HTMLCanvasElement[];
}

/** The heat over a foot: its silhouette filled red-orange at the sole, fading up the toes; half its resolution. */
function hotOf(f: LitFoot): HTMLCanvasElement {
  const s = 0.5;
  const [c, x] = makeCanvas(Math.ceil(f.canvas.width * s), Math.ceil(f.canvas.height * s));
  x.drawImage(f.canvas, 0, 0, c.width, c.height);
  x.globalCompositeOperation = 'source-in';
  const oy = f.oy * s;
  const hh = 84 * (FOOT.w / 220) * f.k * s;
  const g = x.createLinearGradient(0, oy, 0, oy - hh);
  g.addColorStop(0, '#ff2a06');
  g.addColorStop(0.25, rgba('#ff4a12', 0.8));
  g.addColorStop(0.6, rgba('#ff6a2a', 0.3));
  g.addColorStop(1, rgba('#ff6a2a', 0));
  x.fillStyle = g;
  x.fillRect(0, 0, c.width, c.height);
  return c;
}

/** A foot's leg (its trouser) as a column run up out of the picture, with the sun down its left side and its right in
 *  shade, a crease or two. */
function litLeg(f: LitFoot): HTMLCanvasElement {
  const c = legColumn(f, { col: '#3a2a3a', a: 0.15 }, 64);
  const x = c.getContext('2d')!;
  x.globalCompositeOperation = 'source-atop';
  const fw = c.width;
  const g = x.createLinearGradient(fw * 0.2, 0, fw * 0.8, 0);
  g.addColorStop(0, rgba('#fff4e0', 0.34));
  g.addColorStop(0.3, rgba('#fff4e0', 0.12));
  g.addColorStop(0.6, rgba('#000000', 0));
  g.addColorStop(1, rgba('#1a1020', 0.35));
  x.fillStyle = g;
  x.fillRect(0, 0, fw, c.height);
  x.strokeStyle = rgba('#ffffff', 0.12);
  x.lineWidth = 2;
  for (const u of [0.38, 0.62]) {
    x.beginPath();
    x.moveTo(fw * u, 0);
    x.lineTo(fw * u + 3, c.height);
    x.stroke();
  }
  return c;
}

function mirageCanvas(): HTMLCanvasElement {
  // (the band of the world the mirage covers is repainted here: its sky-blue road and the mesas' feet, so the live
  // shimmer can slide its rows)
  const [c, x] = makeCanvas(W, MIR.h);
  x.translate(0, -MIR.y);
  // the sky's reflection: pale blue, brightest at the horizon
  const g = x.createLinearGradient(0, MIR.y, 0, MIR.y + MIR.h);
  g.addColorStop(0, rgba('#e8f2f8', 0));
  g.addColorStop(0.25, rgba('#d8eaf6', 0.9));
  g.addColorStop(0.6, rgba('#b8d8f0', 0.6));
  g.addColorStop(1, rgba('#b8d8f0', 0));
  x.fillStyle = g;
  // (only over the road and a little over the sand beside it)
  x.beginPath();
  x.moveTo(groundX(G, -1.6, 20), G.horizon);
  x.lineTo(groundX(G, 1.6, 20), G.horizon);
  x.lineTo(groundX(G, 1.9, 7.5), MIR.y + MIR.h);
  x.lineTo(groundX(G, -1.9, 7.5), MIR.y + MIR.h);
  x.closePath();
  x.fill();
  // the mesas' feet reflected upside down in it, pale: the butte's and the far ones'
  x.fillStyle = rgba('#d8a080', 0.35);
  x.beginPath();
  x.moveTo(150, G.horizon + 1);
  x.lineTo(200, G.horizon + 1);
  x.lineTo(194, G.horizon + 6);
  x.lineTo(160, G.horizon + 7);
  x.closePath();
  x.moveTo(300, G.horizon + 1);
  x.lineTo(400, G.horizon + 1);
  x.lineTo(386, G.horizon + 6);
  x.lineTo(314, G.horizon + 6);
  x.closePath();
  x.fill();
  return c;
}

const partsC = C.slot<Parts>();
const FW = FOOT.w;
function* partsSteps(): Generator<void, Parts> {
  if (partsC.v) return partsC.v;
  const poised = legTop(yield* litFootSteps(FOOT_ID, pose({ curl: -0.3, wiggle: [0.25, -0.1, 0.15, -0.1, 0.2] }), FW, { leg: 80, light: NOON }));
  yield;
  const sf = legTop(yield* litFootSteps(FOOT_ID, pose({ curl: -0.75, wiggle: [0.55, -0.35, 0.4, -0.45, 0.5] }), FW, { leg: 80, light: NOON }));
  yield;
  const hf = legTop(yield* litFootSteps(FOOT_ID, pose({ curl: 0.35, wiggle: [0.55, -0.35, 0.45, -0.45, 0.35] }), FW, { leg: 80, light: NOON }));
  yield;
  const stomp = { foot: sf, hot: hotOf(sf) };
  const hop = { foot: hf, hot: hotOf(hf) };
  yield;
  return (partsC.v = { poised, stomp, hop, mirage: mirageCanvas(), legs: [poised, sf, hf].map(litLeg) });
}
function partsAt(): Parts {
  if (partsC.v) return partsC.v;
  const g = partsSteps();
  let r = g.next();
  while (!r.done) r = g.next();
  return r.value;
}
/** The steam's billows, Hot Plates' own (counted in its budget, let go with it). */
const STEAM = { cache: C.map<string, HTMLCanvasElement[]>(), size: 40 };
const FLAME = ['#fff4c0', '#ffb03a', '#f0501a', '#a8200e'];

// ——— the beats ———

interface FootState {
  /** Height off the pizza (units), lean, squash. */
  lift: number;
  tilt: number;
  sx: number;
  sy: number;
  /** Which painting: the wind-up's, the stomp's (splayed) or a hop's (toes curled up). */
  which: 'poised' | 'stomp' | 'hop';
  /** How hot (0…1): the red over the toes, the steam, the flames. */
  heat: number;
  /** A shiver (units). */
  jx: number;
}

/** Where the hops land and leave: each hop a quick lift off the pizza and down, alternating lean. */
const HOPS = 3;
/** When the steam bursts out: the stomp, and each hop's landing. */
const BURSTS = [B.land, ...[1, 2, 3].map((i) => B.hop0 + (i / 3) * (B.hop1 - B.hop0) - 0.02)];
function footAt(t: number): FootState {
  // hanging, cooling: the end of the loop, carried round the wrap into the wind-up
  if (t < B.land) {
    // the wind-up: rising a little higher, toes curling back, then dropping fast
    const up = sstep(0, 0.42, t);
    const drop = sstep(0.42, B.land, t) ** 2.2;
    const hang = 70 + Math.sin(t * w(1) + 1.2) * 3 + 10;
    const lift = lerp(hang + up * 8, 0, drop);
    return { lift, tilt: -0.06 * (1 - drop), sx: 1 - drop * 0.04 + (1 - drop) * 0.03, sy: 1 + drop * 0.06 - (1 - drop) * 0.04, which: drop > 0.6 ? 'stomp' : 'poised', heat: 0, jx: 0 };
  }
  if (t < B.hop0) {
    // landed: squashed, shivering as it sizzles, getting hotter
    const k = t - B.land;
    const sq = Math.exp(-k * 9) * 0.12;
    const heat = sstep(0, 0.18, k);
    return { lift: 0, tilt: Math.sin(k * 40) * 0.015, sx: 1 + sq, sy: 1 - sq, which: 'stomp', heat, jx: Math.sin(k * 70) * 1.6 * sstep(0.1, 0.3, k) };
  }
  if (t < B.hop1) {
    // the hops: off the pizza and back down, three times, leaning one way and the other
    const u = (t - B.hop0) / (B.hop1 - B.hop0);
    const h = u * HOPS;
    const i = Math.floor(h);
    const f = h - i;
    const air = Math.sin(f * Math.PI);
    const tall = [46, 58, 40][i] ?? 40;
    const lean = (i % 2 ? 1 : -1) * 0.12 * air;
    const land = f < 0.12 ? 1 - f / 0.12 : f > 0.92 ? (f - 0.92) / 0.08 : 0;
    return { lift: air ** 0.8 * tall, tilt: lean, sx: 1 - air * 0.03 + land * 0.06, sy: 1 + air * 0.05 - land * 0.07, which: air > 0.25 ? 'hop' : 'stomp', heat: 1, jx: 0 };
  }
  if (t < B.up) {
    // the leap up off it
    const k = sstep(B.hop1, B.up, t);
    return { lift: lerp(0, 74, 1 - (1 - k) ** 2.4), tilt: 0.06 * Math.sin(k * Math.PI), sx: 1 - k * 0.02, sy: 1 + Math.sin(k * Math.PI) * 0.06, which: 'hop', heat: 1, jx: 0 };
  }
  // hanging, cooling: the red fades, it bobs, it uncurls its toes
  const k = (t - B.up) / (LOOP - B.up);
  const heat = 1 - sstep(0.05, 0.75, k);
  const settle = Math.exp(-(t - B.up) * 5) * Math.sin((t - B.up) * 14) * 4;
  // a shake to cool off, flicking the sweat away
  const sh = sstep(B.up + 0.3, B.up + 0.45, t) * (1 - sstep(B.up + 1.0, B.up + 1.2, t));
  const shake = Math.sin((t - B.up) * 36) * sh;
  // (and at the end of the loop it gathers itself: up a little, leaning back, squashing for the stomp)
  const gather = sstep(LOOP - 0.75, LOOP, t);
  return { lift: 70 + Math.sin(t * w(1) + 1.2) * 3 + settle + gather * 10, tilt: Math.sin(t * w(2)) * 0.02 + shake * 0.08 - gather * 0.06, sx: 1 + gather * 0.03, sy: 1 - gather * 0.04, which: k < 0.35 ? 'hop' : 'poised', heat, jx: shake * 5 };
}

// ——— the live layers ———

/** The mirage shimmering: its rows slid side to side by a travelling wave. */
function mirage(ctx: Ctx, P: Parts, t: number): void {
  const rows = 11;
  const rh = MIR.h / rows;
  for (let i = 0; i < rows; i++) {
    const dx = Math.sin(t * w(3) + i * 1.3) * (0.8 + i * 0.12) + Math.sin(t * w(5) - i * 0.7) * 0.6;
    ctx.drawImage(P.mirage, 0, i * rh, W, rh, dx, MIR.y + i * rh, W, rh + 0.3);
  }
}

/** Heat rising off the road: faint wavering streaks going up. */
function heatLines(ctx: Ctx, t: number): void {
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < 7; i++) {
    const ph = (t / LOOP + hash(i) ) % 1;
    const x0 = 40 + hash(i + 10) * 480;
    const y0 = 270 - hash(i + 20) * 90;
    const y = y0 - ph * 50;
    const a = Math.sin(ph * Math.PI) * 0.16;
    ctx.strokeStyle = rgba('#fff8ec', a);
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (let k = 0; k <= 8; k++) {
      const yy = y - k * 4;
      const xx = x0 + Math.sin(k * 0.9 + t * w(4) + i) * 2.2;
      if (k) ctx.lineTo(xx, yy);
      else ctx.moveTo(xx, yy);
    }
    ctx.stroke();
  }
  ctx.restore();
}

/** The egg's bubbles: little blisters swelling and popping round its frill. */
function eggLive(ctx: Ctx, t: number): void {
  for (let i = 0; i < 9; i++) {
    // (each a whole number of times a loop)
    const per = LOOP / Math.round(LOOP / (0.9 + hash(i + 5) * 0.8));
    const ph = ((t / per + hash(i)) % 1 + 1) % 1;
    const a = hash(i + 3) * TAU;
    const d = 0.55 + hash(i + 7) * 0.35;
    const x = EGG.x + Math.cos(a) * 38 * d;
    const y = EGG.y + Math.sin(a) * 10.5 * d;
    const rr = 0.6 + ph * 2.4;
    if (ph > 0.9) {
      // the pop: a ring
      ctx.strokeStyle = rgba('#ffffff', (1 - ph) * 8 * 0.6);
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.ellipse(x, y, rr * 1.4, rr * 0.7, 0, 0, TAU);
      ctx.stroke();
      continue;
    }
    ctx.fillStyle = rgba('#ffffff', 0.85);
    ctx.beginPath();
    ctx.ellipse(x, y, rr, rr * 0.6, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = rgba('#a87a4a', 0.6);
    ctx.lineWidth = 0.6;
    ctx.stroke();
  }
  // a wisp off it now and then (twice a loop)
  const ph = (t / (LOOP / 2)) % 1;
  ctx.strokeStyle = rgba('#ffffff', Math.sin(ph * Math.PI) * 0.35);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(EGG.x - 6, EGG.y - 6 - ph * 8);
  ctx.bezierCurveTo(EGG.x - 12, EGG.y - 14 - ph * 14, EGG.x, EGG.y - 22 - ph * 16, EGG.x - 8, EGG.y - 30 - ph * 20);
  ctx.stroke();
}

/** The lizard on the far lane, dancing the hot-foot: lifting one foot and the other off the road, tail curled up. */
function lizard(ctx: Ctx, t: number): void {
  const { x, y } = LIZ;
  const s = 0.9;
  const step = Math.sin(t * w(4));
  const l = Math.max(0, step) * 4;
  const rgt = Math.max(0, -step) * 4;
  const body = Math.abs(step) * 0.8;
  ctx.save();
  ctx.translate(x, y - body);
  ctx.scale(s, s);
  // shadow
  ctx.fillStyle = rgba('#1a1214', 0.3);
  ctx.beginPath();
  ctx.ellipse(4, 4 + body, 20, 2.6, 0, 0, TAU);
  ctx.fill();
  // legs: front left and back right lift together, then the others
  ctx.strokeStyle = '#6a7a3a';
  ctx.lineWidth = 2.2;
  ctx.lineCap = 'round';
  for (const [lx, lift] of [[-8, l], [12, l], [-4, rgt], [16, rgt]] as const) {
    ctx.beginPath();
    ctx.moveTo(lx, -2);
    ctx.lineTo(lx - 2, 3 - lift);
    ctx.stroke();
  }
  // tail curling up off the road, body, head up
  ctx.strokeStyle = '#8a9a4a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(16, -3);
  ctx.bezierCurveTo(28, -3, 32, -10, 28, -16 - body);
  ctx.stroke();
  ctx.fillStyle = '#9aaa52';
  ctx.beginPath();
  ctx.ellipse(4, -4, 14, 4.2, -0.05, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(-12, -7, 5.4, 3.6, -0.3, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = '#3a4a1a';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.ellipse(4, -4, 14, 4.2, -0.05, 0, TAU);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(-12, -7, 5.4, 3.6, -0.3, 0, TAU);
  ctx.stroke();
  // its back's spots and its eye
  ctx.fillStyle = '#c8a040';
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.arc(-4 + i * 5, -6, 1.1, 0, TAU);
    ctx.fill();
  }
  ctx.fillStyle = '#1a1008';
  ctx.beginPath();
  ctx.arc(-14, -8.4, 1, 0, TAU);
  ctx.fill();
  ctx.restore();
}

/** The pizza squashed under the stomp: cheese and sauce squeezed out round the toes, bubbling while it's hot. */
function squeeze(ctx: Ctx, t: number, s: FootState): void {
  const k = t - B.land;
  if (k < 0) return;
  const out = sstep(0, 0.12, k) * (1 - sstep(B.up - B.land - 0.1, B.up - B.land + 0.4, k) * 0.5) * (1 - sstep(B.up + 0.6, LOOP - 0.2, t));
  const { x, y } = FOOT;
  ctx.save();
  // cheese pushed out in lobes either side of the toes and in front, sauce under it
  for (let i = 0; i < 7; i++) {
    const a = Math.PI * (-0.05 + (i / 6) * 1.1);
    const d = 64 + hash(i) * 14;
    const px = x + Math.cos(a) * d * 1.05;
    const py = y + 4 + Math.sin(a) * 15;
    const rr = (9 + hash(i + 4) * 7) * out;
    if (rr < 0.5) continue;
    ctx.fillStyle = '#c42e16';
    ctx.beginPath();
    ctx.ellipse(px + 1, py + 1.6, rr * 1.15, rr * 0.42, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#fbe39a';
    ctx.beginPath();
    ctx.ellipse(px, py, rr, rr * 0.38, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = rgba('#ffffff', 0.6);
    ctx.beginPath();
    ctx.ellipse(px - rr * 0.3, py - rr * 0.12, rr * 0.35, rr * 0.1, 0, 0, TAU);
    ctx.fill();
  }
  // bubbles boiling in it while it's hot
  if (s.heat > 0.05) {
    for (let i = 0; i < 8; i++) {
      const ph = ((t * 2.4 + hash(i + 30)) % 1 + 1) % 1;
      const a = Math.PI * (hash(i + 40) * 1.1 - 0.05);
      const px = x + Math.cos(a) * (58 + hash(i) * 20);
      const py = y + 4 + Math.sin(a) * 14;
      ctx.fillStyle = rgba('#fff8d8', 0.8 * s.heat * (1 - ph));
      ctx.beginPath();
      ctx.arc(px, py - ph * 2, 0.8 + ph * 2, 0, TAU);
      ctx.fill();
    }
  }
  // the toes' prints seared into the cheese once it's lifted off: dark and glossy, fading as it cools
  const pa = sstep(B.hop1 - 0.1, B.up, t) * (1 - sstep(B.up + 0.6, LOOP - 0.2, t));
  if (pa > 0) {
    ctx.globalAlpha = pa;
    for (let i = 0; i < 5; i++) {
      const px = x - 46 + i * 23 + (i === 0 ? -5 : 0);
      const py = y + 1 - Math.abs(i - 1) * 1.2;
      const rr = i === 0 ? 13 : 10 - i * 0.6;
      ctx.fillStyle = '#5a2208';
      ctx.beginPath();
      ctx.ellipse(px, py, rr, rr * 0.38, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = rgba('#1a0a04', 0.8);
      ctx.beginPath();
      ctx.ellipse(px + 1, py + 0.6, rr * 0.7, rr * 0.24, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = rgba('#ffe0a0', 0.6);
      ctx.beginPath();
      ctx.ellipse(px - rr * 0.3, py - rr * 0.2, rr * 0.3, rr * 0.08, 0, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  // cheese strings from the toes down to the pizza as a hop lifts them
  if (s.lift > 2 && t < B.hop1 + 0.1) {
    const st = sat(1 - s.lift / 60);
    ctx.strokeStyle = rgba('#f8dc80', 0.9 * st);
    for (let i = 0; i < 3; i++) {
      const dx = (i - 1) * 30;
      ctx.lineWidth = 2.2 * st + 0.4;
      ctx.beginPath();
      ctx.moveTo(x + dx, y - s.lift + 2);
      ctx.quadraticCurveTo(x + dx + 4, y - s.lift * 0.5 + 4, x + dx * 1.1, y + 2);
      ctx.stroke();
    }
  }
  ctx.restore();
}

/** The foot and its leg, its shadow on the pizza, the heat over its toes. */
function foot(ctx: Ctx, P: Parts, t: number, s: FootState): void {
  const st = { tilt: s.tilt, sx: s.sx, sy: s.sy, lift: (s.lift * 220) / FW };
  const x = FOOT.x + s.jx;
  const y = FOOT.y;
  // its shadow on the pizza and the road: down and right, smaller and softer the higher it is
  const hk = sat(s.lift / 90);
  groundShadow(ctx, x + 12 + hk * 26, y + 3, FW * 0.46 * (1 - hk * 0.3), 9 * (1 - hk * 0.3), 0.6 * (1 - hk * 0.5), '#1a0c0a');
  const lf = s.which === 'poised' ? P.poised : s.which === 'stomp' ? P.stomp.foot : P.hop.foot;
  const leg = s.which === 'poised' ? P.legs[0] : s.which === 'stomp' ? P.legs[1] : P.legs[2];
  drawLegColumn(ctx, lf, leg, st, x, y, FW, 260);
  drawLitFoot(ctx, lf, st, x, y, FW);
  if (s.heat > 0.01 && s.which !== 'poised') {
    const hot = s.which === 'stomp' ? P.stomp.hot : P.hop.hot;
    const fl = 0.85 + 0.15 * Math.sin(t * w(31));
    ctx.save();
    ctx.translate(x, y - st.lift * (FW / 220));
    ctx.rotate(st.tilt);
    ctx.scale(st.sx, st.sy);
    const d = 2 / lf.k;
    ctx.globalCompositeOperation = 'multiply';
    ctx.globalAlpha = 0.9 * s.heat;
    ctx.drawImage(hot, -lf.ox, -lf.oy, hot.width * d, hot.height * d);
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.2 * s.heat * fl;
    ctx.drawImage(hot, -lf.ox, -lf.oy, hot.width * d, hot.height * d);
    // the sole's red-hot line under the toes
    ctx.globalAlpha = 0.7 * s.heat * fl;
    for (let i = 0; i < 5; i++) glowFast(ctx, (i - 2) * FW * 0.19, -4, 16, '#ff6a1a', 0.8);
    ctx.restore();
  }
}

/** A wisp of steam: a ribbon curling up from (x, y) `len` long, leaning `lean` (− left), its curl travelling with `ph`,
 *  widening and fading as it rises (drawn in segments, a wide faint pass and a narrow brighter one). */
function wisp(ctx: Ctx, x: number, y: number, len: number, lean: number, ph: number, a: number, wd: number): void {
  if (a <= 0.01) return;
  const N = 8;
  const pt = (k: number): [number, number] => [x + lean * len * k * k * 0.8 + Math.sin(k * 5 + ph) * 8 * k, y - len * k];
  ctx.save();
  ctx.lineCap = 'round';
  for (const [wk, ak] of [[2.6, 0.32], [1.1, 0.85]] as const) {
    let [px, py] = pt(0);
    for (let i = 1; i <= N; i++) {
      const k = i / N;
      const [nx, ny] = pt(k);
      ctx.strokeStyle = rgba('#ffffff', a * ak * Math.sin(Math.min(1, k * 1.6) * Math.PI * 0.5) * (1 - k) ** 0.8);
      ctx.lineWidth = wd * wk * (0.5 + k);
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(nx, ny);
      ctx.stroke();
      px = nx;
      py = ny;
    }
  }
  ctx.restore();
}

/** The sizzle's burst, behind the foot: steam blasting out sideways from under the toes and rolling up (on the stomp
 *  and each hop's landing), and the glow on the pizza and the road under the toes while they're hot and down. */
function sizzleBack(ctx: Ctx, t: number, s: FootState): void {
  const set = billows('#ffffff', true, STEAM);
  if (s.heat > 0 && s.lift < 30) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    glowFast(ctx, FOOT.x, FOOT.y, 66, '#ff5a1a', 0.3 * s.heat * (1 - s.lift / 30));
    ctx.restore();
  }
  for (const [bi, b0] of BURSTS.entries()) {
    const q = t - b0;
    const dur = bi === 0 ? 1.5 : 0.95;
    if (q < 0 || q > dur) continue;
    const u = q / dur;
    const big = bi === 0 ? 1 : 0.7;
    // a low cushion of steam squeezed out flat either side of the toes
    for (let i = 0; i < (bi === 0 ? 8 : 4); i++) {
      const side = i % 2 ? 1 : -1;
      const out = 1 - (1 - u) ** 2.4;
      const px = FOOT.x + side * (44 + out * 70 * (0.6 + hash(i + bi * 7) * 0.6) * big);
      const py = FOOT.y - 2 - out * (6 + hash(i + 9) * 18);
      const rr = (16 + out * 30) * big;
      ctx.globalAlpha = 0.72 * (1 - u) ** 1.2 * sstep(0, 0.05, q);
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(hash(i + 11) * TAU + u * side);
      ctx.drawImage(set[i % 4], -rr * 1.3, -rr * 0.7, rr * 2.6, rr * 1.4);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
    // and wisps shooting up out of it, curling as they rise and thin out
    for (let i = 0; i < (bi === 0 ? 8 : 4); i++) {
      const side = i % 2 ? 1 : -1;
      const x0 = FOOT.x + side * (40 + hash(i + 21 + bi) * 34);
      const len = (60 + hash(i + 23) * 70) * big * (0.4 + u * 0.8);
      wisp(ctx, x0, FOOT.y - 4, len, side * (0.3 + hash(i + 25) * 0.5), u * 3 + i, 0.95 * (1 - u) ** 1.1 * sstep(0, 0.05, q), (6 + u * 10) * big);
    }
  }
  ctx.globalAlpha = 1;
}

/** The sizzle in front: little flames licking at the toes' edges while they're on the pizza, the steam curling up off
 *  them, and as it cools, thin wisps trailing off the hanging toes. */
function sizzleFront(ctx: Ctx, t: number, s: FootState): void {
  const footY = FOOT.y - s.lift;
  const fk = s.heat * (1 - sat(s.lift / 14)) * (t < B.hop1 ? 1 : 0);
  if (fk > 0.05) {
    for (let i = 0; i < 4; i++) {
      const fx = FOOT.x + [-54, -24, 24, 52][i];
      const fy = FOOT.y + 4;
      fireJet(ctx, fx, fy, -Math.PI / 2 + (i - 1.5) * 0.14, 44 + Math.sin(t * w(9) + i) * 9, 16, 4, ((t / LOOP) * 6 + i * 0.27) % 1, { n: 9, cols: FLAME, a: 0.85 * fk, stretch: 1.8, rise: 4, seed: 3 + i, billows: STEAM });
    }
  }
  // steam curling up off the toes while it's hot
  if (s.heat > 0.1 && t > B.land && t < B.up) {
    for (let i = 0; i < 5; i++) {
      const ph = ((t * 0.9 + i / 5) % 1 + 1) % 1;
      const side = i % 2 ? 1 : -1;
      const x0 = FOOT.x + side * (58 + i * 7);
      wisp(ctx, x0, footY + 2, 36 + ph * 60, side * 0.25, t * 3 + i * 1.7, 0.85 * s.heat * Math.sin(ph * Math.PI), 4 + ph * 4);
    }
  }
  if (t > B.up && s.heat > 0.02) {
    ctx.save();
    ctx.lineCap = 'round';
    for (let i = 0; i < 5; i++) {
      const ph = ((t * 0.7 + i / 5) % 1 + 1) % 1;
      const x0 = FOOT.x + (i - 2) * 30;
      const y0 = footY + 8;
      ctx.strokeStyle = rgba('#ffffff', 0.45 * s.heat * Math.sin(ph * Math.PI));
      ctx.lineWidth = 3 + ph * 4;
      ctx.beginPath();
      ctx.moveTo(x0, y0 - ph * 16);
      const dir = i < 2 ? -1 : i > 2 ? 1 : 0.4;
      ctx.bezierCurveTo(x0 + dir * 14, y0 - 8 - ph * 10, x0 + dir * 30, y0 - 14 - ph * 20, x0 + dir * (44 + ph * 20), y0 - 30 - ph * 34);
      ctx.stroke();
    }
    ctx.restore();
  }
}

/** Impact lines and a little TSSS! as the stomp lands. */
/** The sweat flicked off as it shakes itself cool: drops flying out either side and falling, a fizz where they land. */
function sweat(ctx: Ctx, t: number, s: FootState): void {
  const k = t - B.up - 0.35;
  if (k < 0 || k > 1.3) return;
  for (let i = 0; i < 8; i++) {
    const t0 = (i / 8) * 0.6;
    const q = k - t0;
    if (q < 0 || q > 0.7) continue;
    const side = i % 2 ? 1 : -1;
    const vx = side * (60 + hash(i + 3) * 60);
    const vy = -50 - hash(i + 5) * 40;
    const x = FOOT.x + side * 40 + vx * q;
    const y = FOOT.y - s.lift - 40 + vy * q + 260 * q * q;
    if (y > FOOT.y + 8) continue;
    ctx.fillStyle = rgba('#dff4ff', 0.9);
    ctx.beginPath();
    ctx.ellipse(x, y, 2.2, 3, Math.atan2(vy + 520 * q, vx) + Math.PI / 2, 0, TAU);
    ctx.fill();
    ctx.fillStyle = rgba('#ffffff', 0.9);
    ctx.beginPath();
    ctx.arc(x - 0.6, y - 0.8, 0.8, 0, TAU);
    ctx.fill();
  }
}

function tsss(ctx: Ctx, t: number): void {
  const k = t - B.land;
  if (k < 0 || k > 0.9) return;
  const a = sstep(0, 0.05, k) * (1 - sstep(0.6, 0.9, k));
  const sc = 1 + Math.exp(-k * 10) * 0.4;
  ctx.save();
  ctx.translate(FOOT.x - 126, FOOT.y - 108);
  ctx.rotate(-0.1);
  ctx.scale(sc, sc);
  ctx.globalAlpha = a;
  ctx.font = 'bold 26px "Fredoka", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#3a1408';
  ctx.strokeText('TSSS!', 0, 0);
  const g = ctx.createLinearGradient(0, -12, 0, 12);
  g.addColorStop(0, '#fff4b0');
  g.addColorStop(1, '#ff7a1a');
  ctx.fillStyle = g;
  ctx.fillText('TSSS!', 0, 0);
  ctx.restore();
}

function scene(ctx: Ctx, P: Parts, t: number): void {
  mirage(ctx, P, t);
  heatLines(ctx, t);
  eggLive(ctx, t);
  lizard(ctx, t);
  vultureHead(ctx, t);
  const s = footAt(t);
  squeeze(ctx, t, s);
  sizzleBack(ctx, t, s);
  foot(ctx, P, t, s);
  sizzleFront(ctx, t, s);
  sweat(ctx, t, s);
  tsss(ctx, t);
}

export const HOTOVEN_CARD: CardSceneSpec = {
  id: 'hotoven',
  frame: 'window',
  motion: 'moving',
  focus: { x: 330, y: 170, r: 115 },
  budget: 2.25 * 1048576,
  textures: ['stone'],
  layers: [
    { id: 'world', draw: (ctx, r) => world(ctx, r) },
    { id: 'moment', stillOnly: true, motion: 'sprite', draw: (ctx) => scene(ctx, partsAt(), STILL_T) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'window' }, 0.0, '#fff6e4', 0.03, { warm: '#ffc070', cool: '#6a8ac8', a: 0.12 }),
  shade: cardVignette({ frame: 'window' }, 0.26, '#3a1a0a', 0.55),
};

registerCardScene(HOTOVEN_CARD, (k) => {
  const moment = k.sprite('moment');
  let t = 0;
  return {
    loop: LOOP,
    *prepare() {
      yield* partsSteps();
    },
    update(_dt, time) {
      moment.visible = k.calm;
      t = ((time % LOOP) + LOOP) % LOOP;
    },
    draw(ctx) {
      if (k.calm) return;
      scene(ctx, partsAt(), t);
    },
  };
});
