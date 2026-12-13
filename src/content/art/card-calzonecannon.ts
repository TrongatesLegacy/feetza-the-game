// Calzone Cannon's card (Epic: a window, always moving): the potato cannon (the Epic gate, CC2). A summer-camp lake on
// a bright morning, seen low from the swimming raft (its sun-bleached planks in the near corner): the far shore's
// pines and hills in the morning mist, the camp's log cabin and its flag, the sun up on the right laying a path of
// glitter down the water. Out on the lake a red canoe with three feet in it, Sneaker Steve, Pedicure Patty and
// Flip-Flop Phil, paddling along. From the end of the camp's jetty a fat drainpipe cannon goes FOOMP: a calzone (a big
// golden half-moon, steaming) sails up in a high lob, comes down at us, the feet in the canoe see it coming and recoil,
// and it lands in the water just off the bow and EXPLODES: a crown of water, a burst of sauce and cheese and crust,
// two gobs of sauce flung on to plop down nearby, the canoe rocking, everyone spattered. The rings spread and settle,
// the sauce slick fades, the canoe stills, and the cannon fires again.
//
// (The gate's CC2 framed it from the jetty behind the cannon; that's Pizza Mortar's shape and camera (a launcher in the
// near corner lobbing at feet far off), so the camera's turned round: from the water, the cannon far off on its
// jetty, the calzone coming at us, the canoe big in the middle distance.)
//
// Far to near: the sky, the sun and a cloud, the hills and pines, the cabin, the flagpole, the jetty; the lake (a
// ground painted pixel by pixel in its own perspective: wind ripples, the sky's light, the sun's glitter) with the far
// shore laid upside down in it; the lily pads and reeds, the raft. Live: the flag, the glitter, the cannon and its
// smoke, the rings and the canoe's reflection, the canoe and its feet, the calzone and its trail of steam, the
// explosion.

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { cardCache } from '../../art/scene/cardCache';
import { loopRate } from '../../art/scene/cardLive';
import { billows, splat } from '../../art/scene/fx';
import { type R, glowFast, groundShadow, solid } from '../../art/scene/kit';
import { type FootLight, type LitFoot, drawLegColumn, drawLitFoot, legColumn, legTop, litFootSteps } from '../../art/scene/litFoot';
import { reflect, rippleField } from '../../art/scene/mirror';
import { cloud, skyFill, sun } from '../../art/scene/sky';
import { texture } from '../../art/scene/texture';
import { type Ground, groundShade } from '../../art/scene/world';
import { pose } from '../../art/style/kit';
import { type Ctx, makeCanvas, mix, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const C = cardCache('calzonecannon');

const W = 560;
const H = 300;
const LOOP = 5.2;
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
const INK = '#1e1a24';

/** The lake: its far shore's waterline, the vanishing point, the frame's foot. */
const G: Ground = { horizon: 122, vx: 300, foot: 300, w: W };
const SHORE = 125;
/** The sun, up on the right: its glitter runs down the water under it. */
const SUN_AT = { x: 476, y: 46 };
/** The canoe: its middle on the waterline, its length. */
const CANOE = { x: 402, y: 216, len: 236 };
/** Its three feet: along it (from its middle), their widths. */
const CREW = [
  { id: 'sneaker', dx: -66, w: 50 },
  { id: 'patty', dx: 2, w: 54 },
  { id: 'flipflop', dx: 66, w: 48 },
];
/** The cannon at the jetty's end: its breech, its aim (radians, up and to the right), its length. */
const GUN = { x: 128, y: 117, ang: -0.8, len: 54 };
const MUZZLE = { x: GUN.x + Math.cos(GUN.ang) * GUN.len, y: GUN.y + Math.sin(GUN.ang) * GUN.len };
/** Where the calzone comes down: in the water just off the canoe's bow, a little nearer than it. */
const HIT = { x: 240, y: 232 };
/** The two gobs of sauce flung on (the "2× nearby"): where they come down. */
const GOBS = [
  { x: 186, y: 252, at: 0.5 },
  { x: 214, y: 204, at: 0.62 },
];
/** The beats: the cannon fires, the calzone lands and bursts. */
const B = { fire: 0.3, land: 1.85 };
/** The still: just after the burst, the water crown up, the sauce flying, the feet recoiling. */
const STILL_T = 2.02;

// ——— a little noise ———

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
type V3 = [number, number, number];
const mix3 = (a: V3, b: V3, t: number): V3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

// ——— the sky and the far shore ———

function sky(ctx: Ctx, r: R): void {
  skyFill(ctx, { x: 0, y: 0, w: W, h: SHORE + 2 }, [
    [0, '#6aa4d8'],
    [0.5, '#a8cce6'],
    [0.85, '#e8e4d4'],
    [1, '#f6e8cc'],
  ]);
  sun(ctx, SUN_AT.x, SUN_AT.y, 15, { glow: '#fff0c8', a: 0.8, bloom: 10, disc: '#fffcf0' });
  cloud(ctx, r, 120, 46, 150, 30, { lit: '#fffaf0', body: '#e8eef4', shadow: '#b4c0d4', sunX: SUN_AT.x, sunY: SUN_AT.y, kind: 'cumulus', a: 0.92 });
  cloud(ctx, r, 300, 30, 90, 16, { lit: '#fffaf0', body: '#eef2f6', shadow: '#c4ccdc', sunX: SUN_AT.x, sunY: SUN_AT.y, kind: 'stratus', a: 0.7 });
}

/** A pine: a trunk and drooping tiers narrowing to a spire, its right side lit by the morning sun. */
function pine(ctx: Ctx, r: R, x: number, y: number, h: number, col: string, lit: string): void {
  const wd = h * 0.36;
  ctx.fillStyle = mix(col, '#3a2414', 0.5);
  ctx.fillRect(x - h * 0.02, y - h * 0.2, h * 0.04, h * 0.2);
  const tiers = 6;
  for (let i = 0; i < tiers; i++) {
    const k = i / tiers;
    const ty = y - h * 0.12 - k * h * 0.82;
    const tw = wd * (1 - k * 0.8) * (0.9 + r() * 0.2);
    const th = h * 0.26;
    const g = ctx.createLinearGradient(x - tw, 0, x + tw, 0);
    g.addColorStop(0, mix(col, '#0a1414', 0.25));
    g.addColorStop(0.55, col);
    g.addColorStop(1, lit);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x, ty - th);
    ctx.quadraticCurveTo(x + tw * 0.4, ty - th * 0.3, x + tw, ty + 1 + r() * 2);
    // (a ragged hem of needles)
    for (let j = 1; j < 6; j++) ctx.lineTo(x + tw - (j / 6) * tw * 2, ty + (j % 2 ? 2.5 : -0.5) + r() * 1.5);
    ctx.lineTo(x - tw, ty + 1);
    ctx.quadraticCurveTo(x - tw * 0.4, ty - th * 0.3, x, ty - th);
    ctx.fill();
  }
}

/** The far shore: the hills in the mist, the forested shore with its pines, the camp's cabin and flagpole, the jetty
 *  and its cannon's frame. Painted into its own canvas so the lake can lay it upside down. */
function shoreCanvas(r: R): HTMLCanvasElement {
  const [c, x] = makeCanvas(W, SHORE + 2);
  // the far hills: pale, blue in the mist
  const hill = (pts: [number, number][], col: string) => {
    x.fillStyle = col;
    x.beginPath();
    x.moveTo(-4, SHORE + 2);
    for (const [px, py] of pts) x.lineTo(px, py);
    x.lineTo(W + 4, SHORE + 2);
    x.closePath();
    x.fill();
  };
  hill([[-4, 92], [60, 84], [140, 90], [230, 80], [320, 88], [400, 76], [470, 86], [564, 82]], '#9ab4bc');
  hill([[-4, 104], [80, 98], [180, 102], [260, 96], [360, 104], [430, 98], [564, 100]], '#7a9a98');
  // the treeline along the shore: rows of small pines, far ones bluer
  for (let row = 0; row < 2; row++) {
    const col = row ? '#3e5e4a' : '#5a7a6a';
    const lit = row ? '#8aa86a' : '#a4b894';
    for (let px = -6; px < W + 6; px += 5 + r() * 5) {
      if (px > 150 && px < 200 && row) continue;
      const hh = (row ? 16 : 12) + r() * (row ? 12 : 8);
      pine(x, r, px, SHORE - 1 - row * 0.5 + r() * 1.5, hh, col, lit);
    }
  }
  // the headland on the left: bigger pines, darker
  for (let i = 0; i < 9; i++) {
    const px = -4 + i * 14 + r() * 6;
    pine(x, r, px, SHORE + 1, 34 + r() * 22, '#2a4a38', '#7a9a58');
  }
  for (let i = 0; i < 5; i++) pine(x, r, 500 + i * 15 + r() * 6, SHORE + 1, 30 + r() * 18, '#2e4e3c', '#8aa860');
  // the cabin: logs, a green roof, a warm window, a red door
  const cx0 = 152;
  const cx1 = 198;
  const cy = SHORE - 1;
  solid(x, (p) => p.rect(cx0, cy - 15, cx1 - cx0, 15), { x: cx0, y: cy - 15, w: cx1 - cx0, h: 15 }, 'wood', '#8a5a34', { line: 0.8, ink: INK });
  x.strokeStyle = rgba('#3a2010', 0.5);
  x.lineWidth = 0.6;
  for (let y = cy - 12; y < cy; y += 3) {
    x.beginPath();
    x.moveTo(cx0, y);
    x.lineTo(cx1, y);
    x.stroke();
  }
  solid(x, (p) => {
    p.moveTo(cx0 - 5, cy - 14);
    p.lineTo(cx0 + 10, cy - 26);
    p.lineTo(cx1 - 10, cy - 26);
    p.lineTo(cx1 + 5, cy - 14);
    p.closePath();
  }, { x: cx0 - 5, y: cy - 26, w: cx1 - cx0 + 10, h: 12 }, 'wood', '#3a6a4a', { line: 0.8, ink: INK });
  x.fillStyle = '#ffd890';
  x.fillRect(cx0 + 8, cy - 11, 7, 5);
  x.fillStyle = '#b8342a';
  x.fillRect(cx0 + 30, cy - 12, 6, 12);
  // the flagpole (its flag is live)
  x.fillStyle = '#f4f0e8';
  x.fillRect(FLAG.x - 0.8, FLAG.y - 2, 1.6, SHORE - FLAG.y + 1);
  x.beginPath();
  x.arc(FLAG.x, FLAG.y - 2, 1.6, 0, TAU);
  x.fill();
  // the morning mist lying on the shore
  const g = x.createLinearGradient(0, 96, 0, SHORE + 2);
  g.addColorStop(0, rgba('#f4f0e4', 0));
  g.addColorStop(0.7, rgba('#f4f0e4', 0.35));
  g.addColorStop(1, rgba('#f4f0e4', 0.55));
  x.fillStyle = g;
  x.fillRect(0, 96, W, SHORE + 2 - 96);
  return c;
}
const FLAG = { x: 218, y: 70 };

// ——— the lake ———

const SKY_NEAR: V3 = [40, 92, 104];
const SKY_FAR: V3 = [214, 226, 224];
/** The lake as a ground shader: deep green-blue near, the pale morning sky's light far off (the water turning to a
 *  mirror at a grazing angle), long wind ripples catching the sky on their crests, and the sun's glitter: a path of
 *  sparks down the water under it, widening towards us. */
function lakeShader(X: number, Z: number, fw: number): [number, number, number, number] {
  const z = Z / (W * 0.9);
  const f = sstep(1.1, 10, z) ** 0.8;
  let col = mix3(SKY_NEAR, SKY_FAR, f);
  // the ripples: long and low, finer far off, gone into a sheen at the horizon
  const amp = 1 - sstep(3, 14, fw);
  const wave = fbm(X * 0.006, Z * 0.05, 7, 3);
  const crest = sat((wave - 0.54) * 5) * amp;
  const trough = sat((0.44 - wave) * 5) * amp;
  col = mix3(col, [226, 236, 232], crest * 0.32);
  col = mix3(col, [18, 52, 66], trough * 0.32);
  // the sun's path: warm light down a column under it, sparks on the crests
  const dx = X / z - (SUN_AT.x - G.vx);
  const wd = 12 + 46 / Math.sqrt(z);
  const path = Math.exp(-((dx / wd) ** 2));
  col = mix3(col, [255, 240, 204], path * (0.2 + f * 0.3));
  const spark = vn(X * 0.06, Z * 0.3, 11);
  const glow = path * sat((spark - 0.7) * 5) * (0.4 + crest * 0.6) * (1 - f * 0.4);
  return [col[0], col[1], col[2], glow * 0.9];
}

/** The lake, with the far shore laid in it upside down (fading as it comes towards us, broken by the ripples). */
function lake(ctx: Ctx, shore: HTMLCanvasElement): void {
  groundShade(ctx, { x: 0, y: G.horizon, w: W, h: H - G.horizon }, G, { color: '#e8ece4', far: 0.4 }, lakeShader, { glow: '#fff4d8', bloom: 2 });
  // the shore's reflection: flipped about the waterline, squashed, in strips slid by the ripples, fading
  const [rc, rx] = makeCanvas(W, 64);
  for (let y = 0; y < 64; y += 2) {
    const sy = SHORE - 1 - y / 0.85;
    if (sy < 60) break;
    const dx = Math.sin(y * 0.9) * (y / 64) * 2.5;
    rx.drawImage(shore, 0, sy, W, 2, dx, y, W, 2);
  }
  rx.globalCompositeOperation = 'destination-in';
  const g = rx.createLinearGradient(0, 0, 0, 64);
  g.addColorStop(0, rgba('#000000', 0.62));
  g.addColorStop(0.5, rgba('#000000', 0.3));
  g.addColorStop(1, rgba('#000000', 0));
  rx.fillStyle = g;
  rx.fillRect(0, 0, W, 64);
  ctx.drawImage(rc, 0, SHORE - 1);
  // the sun's own reflection: a bright pillar breaking up the water under it
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 14; i++) {
    const y = SHORE + 2 + i * 5;
    const ww = 6 + i * 1.6;
    ctx.fillStyle = rgba('#fff0c8', 0.32 * (1 - i / 14));
    ctx.fillRect(SUN_AT.x - ww / 2 + Math.sin(i * 2.3) * 3, y, ww, 1.6);
  }
  ctx.restore();
}

/** The lily pads and reeds in the near right: a calm edge to the water. */
function lilies(ctx: Ctx, r: R): void {
  // reeds and two bulrushes behind the pads
  for (let i = 0; i < 13; i++) {
    const x = 506 + i * 4.6 + r() * 4;
    const h = 46 + r() * 40;
    const lean = (r() - 0.3) * 10;
    ctx.strokeStyle = i % 2 ? '#4a7a3a' : '#6a9a48';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, 282);
    ctx.quadraticCurveTo(x + lean * 0.3, 282 - h * 0.6, x + lean, 282 - h);
    ctx.stroke();
    if (i === 3 || i === 8) {
      solid(ctx, (p) => p.ellipse(x + lean * 0.95, 282 - h + 8, 3, 9, 0, 0, TAU), { x: x + lean - 4, y: 282 - h - 2, w: 8, h: 20 }, 'fur', '#6a3a1e', { line: 0.8, ink: INK });
    }
  }
  const pads: [number, number, number][] = [
    [500, 262, 22],
    [540, 254, 16],
    [470, 284, 26],
    [534, 290, 24],
    [448, 252, 12],
  ];
  for (const [x, y, rad] of pads) {
    groundShadow(ctx, x + 2, y + 2, rad * 1.05, rad * 0.3, 0.35, '#0a2a30');
    const notch = r() * TAU;
    const path = (p: Ctx) => {
      p.moveTo(x, y);
      p.ellipse(x, y, rad, rad * 0.34, 0, notch + 0.3, notch + TAU - 0.3);
      p.closePath();
    };
    solid(ctx, path, { x: x - rad, y: y - rad * 0.34, w: rad * 2, h: rad * 0.7 }, 'plastic', '#4a8a3a', { line: 1, ink: '#1a3a1a' });
    ctx.strokeStyle = rgba('#d8f0a8', 0.5);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(x, y, rad * 0.94, rad * 0.3, 0, Math.PI * 1.05, Math.PI * 1.7);
    ctx.stroke();
  }
  // a water lily on the big pad
  const fx = 492;
  const fy = 258;
  for (let i = 0; i < 7; i++) {
    const a = -Math.PI / 2 + (i - 3) * 0.42;
    solid(ctx, (p) => p.ellipse(fx + Math.cos(a) * 5, fy + Math.sin(a) * 4, 3.4, 7, a + Math.PI / 2, 0, TAU), { x: fx - 12, y: fy - 14, w: 24, h: 18 }, 'plastic', i % 2 ? '#f4c8d8' : '#fce4ec', { line: 0.7, ink: '#8a3a5a' });
  }
  glowFast(ctx, fx, fy - 2, 4, '#ffe070', 0.9);
}

/** The raft in the near left: sun-bleached planks with gaps, a cleat and a coil of rope, the water lapping its edge. */
function raft(ctx: Ctx): void {
  // (its far edge runs a little uphill to the right, the boards towards the vanishing point)
  const edge = (x: number) => 270 - x * 0.04;
  const x1 = 196;
  // its side: the dark face of the far edge, and the water lapping it
  ctx.fillStyle = '#4a3a2a';
  ctx.beginPath();
  ctx.moveTo(-4, edge(-4));
  ctx.lineTo(x1, edge(x1));
  ctx.lineTo(x1 + 3, edge(x1) + 6);
  ctx.lineTo(-4, edge(-4) + 6);
  ctx.closePath();
  ctx.fill();
  for (let i = 0; i < 5; i++) {
    const x0 = -4 + (i / 5) * (x1 + 4);
    const xa = -4 + ((i + 1) / 5) * (x1 + 4) - 2;
    const top = (x: number) => edge(x);
    // (each board fans out towards us)
    const bx0 = lerp(x0, (x0 - G.vx) * 1.08 + G.vx, 1);
    const bx1 = lerp(xa, (xa - G.vx) * 1.08 + G.vx, 1);
    const path = (p: Ctx) => {
      p.moveTo(x0, top(x0));
      p.lineTo(xa, top(xa));
      p.lineTo(bx1, H + 2);
      p.lineTo(bx0, H + 2);
      p.closePath();
    };
    const base = ['#c8b08a', '#bca480', '#d0b894', '#c0a884', '#cab290'][i];
    solid(ctx, path, { x: bx0, y: top(x0), w: bx1 - bx0, h: H - top(x0) }, 'wood', base, { line: 1.2, ink: '#3a2a1a' });
    texture(ctx, 'wood', path, { x: bx0, y: top(x0), w: bx1 - bx0, h: H - top(x0) }, { scale: 18, alpha: 0.4 });
    // nail heads at the joist
    ctx.fillStyle = '#4a3a30';
    for (const u of [0.3, 0.7]) {
      ctx.beginPath();
      ctx.arc(lerp(x0, xa, u), top(lerp(x0, xa, u)) + 8, 1.1, 0, TAU);
      ctx.fill();
    }
  }
  // the sun on the boards' far edge
  ctx.strokeStyle = rgba('#fff4dc', 0.7);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-4, edge(-4) + 0.6);
  ctx.lineTo(x1, edge(x1) + 0.6);
  ctx.stroke();
  // the boards' far ends darker, wet from the lapping
  const wg = ctx.createLinearGradient(0, edge(100), 0, edge(100) + 12);
  wg.addColorStop(0, rgba('#3a2a1a', 0.35));
  wg.addColorStop(1, rgba('#3a2a1a', 0));
  ctx.fillStyle = wg;
  ctx.fillRect(-4, edge(x1), x1 + 8, 16);
  // a wet patch where a swimmer climbed out, and the sun along the boards' seams
  ctx.fillStyle = rgba('#5a4a3a', 0.25);
  ctx.beginPath();
  ctx.ellipse(96, 288, 40, 9, -0.05, 0, TAU);
  ctx.fill();
  ctx.fillStyle = rgba('#fffaf0', 0.35);
  ctx.beginPath();
  ctx.ellipse(104, 286, 14, 2, -0.05, 0, TAU);
  ctx.fill();
}

/** The camp's jetty: a boardwalk on posts running out from the headland, standing in its own reflection; the
 *  cannon's trestle stands on its end (live, with the cannon). */
function jetty(ctx: Ctx): void {
  const jy = SHORE + 3;
  for (let px = 4; px <= 146; px += 14) {
    ctx.fillStyle = '#4a3020';
    ctx.fillRect(px, jy - 1, 2.4, 7);
    ctx.fillStyle = rgba('#4a3020', 0.35);
    ctx.fillRect(px, jy + 6, 2.4, 6);
  }
  solid(ctx, (p) => {
    p.moveTo(-4, jy - 5);
    p.lineTo(152, jy - 5);
    p.lineTo(152, jy);
    p.lineTo(-4, jy);
    p.closePath();
  }, { x: -4, y: jy - 5, w: 156, h: 5 }, 'wood', '#c8a070', { line: 1, ink: INK });
  ctx.fillStyle = rgba('#fff4dc', 0.7);
  ctx.fillRect(-4, jy - 5, 156, 1);
  // a life ring hung on its end post
  ctx.strokeStyle = '#e84a2a';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(64, jy + 2, 4.5, 0, TAU);
  ctx.stroke();
  ctx.strokeStyle = '#ffffff';
  ctx.setLineDash([2.4, 2.4]);
  ctx.stroke();
  ctx.setLineDash([]);
}

function world(ctx: Ctx, r: R): void {
  sky(ctx, r);
  const shore = shoreCanvas(r);
  ctx.drawImage(shore, 0, 0);
  lake(ctx, shore);
  jetty(ctx);
  lilies(ctx, r);
  raft(ctx);
}

// ——— the canoe, the calzone, the sauce ———

/** The canoe in two paintings (its middle on the waterline at 0, 0): its inside and far gunwale (drawn under the feet)
 *  and its near side (over them): red enamel, a white stripe, a varnished gunwale, ribs and thwarts inside. */
const HL = CANOE.len / 2;
function hullNear(p: Ctx): void {
  p.moveTo(-HL, -34);
  p.quadraticCurveTo(-HL + 20, -15, -40, -14);
  p.quadraticCurveTo(0, -13, 40, -14);
  p.quadraticCurveTo(HL - 20, -15, HL, -34);
  p.quadraticCurveTo(HL - 6, -8, HL - 26, 1);
  p.lineTo(-HL + 26, 1);
  p.quadraticCurveTo(-HL + 6, -8, -HL, -34);
  p.closePath();
}
function hullInside(p: Ctx): void {
  p.moveTo(-HL, -34);
  p.quadraticCurveTo(-HL + 30, -30, -40, -30);
  p.quadraticCurveTo(0, -30.5, 40, -30);
  p.quadraticCurveTo(HL - 30, -30, HL, -34);
  p.quadraticCurveTo(HL - 20, -15, 40, -14);
  p.quadraticCurveTo(0, -13, -40, -14);
  p.quadraticCurveTo(-HL + 20, -15, -HL, -34);
  p.closePath();
}
const HULL_BOX = { x: -HL - 4, y: -40, w: CANOE.len + 8, h: 44 };

function canoeBack(): HTMLCanvasElement {
  const [c, x] = makeCanvas(HULL_BOX.w, HULL_BOX.h);
  x.translate(-HULL_BOX.x, -HULL_BOX.y);
  solid(x, hullInside, { x: -HL, y: -34, w: CANOE.len, h: 21 }, 'enamel', '#8a2a24', { line: 1.2, ink: INK });
  // the inside's shade under the far gunwale, the ribs and two thwarts
  x.save();
  hullInside(x);
  x.clip();
  const g = x.createLinearGradient(0, -31, 0, -14);
  g.addColorStop(0, rgba('#1a0808', 0.6));
  g.addColorStop(1, rgba('#1a0808', 0));
  x.fillStyle = g;
  x.fillRect(-HL, -34, CANOE.len, 21);
  x.strokeStyle = rgba('#e8c090', 0.45);
  x.lineWidth = 2;
  for (let i = -8; i <= 8; i++) {
    x.beginPath();
    x.moveTo(i * 12, -30);
    x.lineTo(i * 12.4, -14);
    x.stroke();
  }
  x.restore();
  // the far gunwale: varnished wood catching the sun
  x.strokeStyle = '#a8703a';
  x.lineWidth = 3;
  x.beginPath();
  x.moveTo(-HL, -34);
  x.quadraticCurveTo(-HL + 30, -30, -40, -30);
  x.quadraticCurveTo(0, -30.5, 40, -30);
  x.quadraticCurveTo(HL - 30, -30, HL, -34);
  x.stroke();
  x.strokeStyle = rgba('#ffe8c0', 0.8);
  x.lineWidth = 1;
  x.stroke();
  return c;
}
function canoeFront(): HTMLCanvasElement {
  const [c, x] = makeCanvas(HULL_BOX.w, HULL_BOX.h);
  x.translate(-HULL_BOX.x, -HULL_BOX.y);
  solid(x, hullNear, { x: -HL, y: -34, w: CANOE.len, h: 35 }, 'enamel', '#d03a2a', { line: 1.4, ink: INK, spec: true });
  x.save();
  hullNear(x);
  x.clip();
  // the white stripe along it, the water's light bouncing up under it, the sun along its top
  x.strokeStyle = '#f4ece0';
  x.lineWidth = 3;
  x.beginPath();
  x.moveTo(-HL + 8, -21);
  x.quadraticCurveTo(0, -6, HL - 8, -21);
  x.stroke();
  const g = x.createLinearGradient(0, -14, 0, 2);
  g.addColorStop(0, rgba('#000000', 0));
  g.addColorStop(0.6, rgba('#401010', 0.3));
  g.addColorStop(1, rgba('#7ac0c8', 0.35));
  x.fillStyle = g;
  x.fillRect(-HL, -16, CANOE.len, 18);
  // a long soft gleam on its belly
  x.strokeStyle = rgba('#ffd8c8', 0.35);
  x.lineWidth = 2.5;
  x.beginPath();
  x.moveTo(-60, -9);
  x.quadraticCurveTo(10, -6, 80, -9);
  x.stroke();
  x.restore();
  // the near gunwale
  x.strokeStyle = '#8a5a2a';
  x.lineWidth = 3.4;
  x.beginPath();
  x.moveTo(-HL, -34);
  x.quadraticCurveTo(-HL + 20, -15, -40, -14);
  x.quadraticCurveTo(0, -13, 40, -14);
  x.quadraticCurveTo(HL - 20, -15, HL, -34);
  x.stroke();
  x.strokeStyle = rgba('#ffe0b0', 0.85);
  x.lineWidth = 1.1;
  x.stroke();
  // the deck plates at bow and stern
  for (const s of [-1, 1]) {
    solid(x, (p) => {
      p.moveTo(s * HL, -34);
      p.lineTo(s * (HL - 22), -28);
      p.lineTo(s * (HL - 18), -20);
      p.closePath();
    }, { x: Math.min(s * HL, s * (HL - 22)), y: -34, w: 22, h: 14 }, 'wood', '#b8844a', { line: 1, ink: INK });
  }
  return c;
}

/** The calzone: a big golden half-moon, its crimped edge rolled over, blistered, three slits with sauce showing and
 *  a floury bloom; painted lying flat (its fold along the bottom), 1 unit a texel at its biggest. */
const CZ = { w: 70, h: 42 };
function calzoneCanvas(r: R): HTMLCanvasElement {
  const [c, x] = makeCanvas(CZ.w + 8, CZ.h + 8);
  x.translate(4, 4);
  const cx = CZ.w / 2;
  const by = CZ.h - 4;
  const half = (p: Ctx) => {
    p.moveTo(2, by);
    p.bezierCurveTo(2, 2, CZ.w - 2, 2, CZ.w - 2, by);
    p.quadraticCurveTo(cx, by + 6, 2, by);
    p.closePath();
  };
  solid(x, half, { x: 0, y: 0, w: CZ.w, h: CZ.h }, 'skin', '#d8963e', { line: 1.6, ink: '#4a2408' });
  x.save();
  half(x);
  x.clip();
  // the bake: golden on top, browner at the edges, a pale floury bloom, blisters
  const g = x.createRadialGradient(cx - 8, 10, 2, cx, by - 8, CZ.w * 0.6);
  g.addColorStop(0, rgba('#ffe4a0', 0.8));
  g.addColorStop(0.5, rgba('#e8a850', 0));
  g.addColorStop(1, rgba('#6a3410', 0.55));
  x.fillStyle = g;
  x.fillRect(0, 0, CZ.w, CZ.h + 4);
  for (let i = 0; i < 14; i++) {
    const bx = 8 + r() * (CZ.w - 16);
    const bby = 8 + r() * (by - 14);
    x.fillStyle = rgba(i % 3 ? '#8a4a18' : '#5a2a0a', 0.45);
    x.beginPath();
    x.ellipse(bx, bby, 1.5 + r() * 2.5, 1 + r() * 1.5, r() * 3, 0, TAU);
    x.fill();
  }
  x.fillStyle = rgba('#fff8e8', 0.22);
  x.beginPath();
  x.ellipse(cx - 6, 14, 18, 7, -0.2, 0, TAU);
  x.fill();
  const u = x.createLinearGradient(0, by - 12, 0, by + 4);
  u.addColorStop(0, rgba('#3a1804', 0));
  u.addColorStop(1, rgba('#3a1804', 0.55));
  x.fillStyle = u;
  x.fillRect(0, by - 12, CZ.w, 18);
  x.restore();
  // the slits, sauce peeping through
  for (const [sx, sy, a] of [[cx - 14, 18, 0.5], [cx, 14, 0.1], [cx + 14, 19, -0.4]] as const) {
    x.save();
    x.translate(sx, sy);
    x.rotate(a);
    x.fillStyle = '#5a1a08';
    x.beginPath();
    x.ellipse(0, 0, 5, 1.8, 0, 0, TAU);
    x.fill();
    x.fillStyle = '#d8401e';
    x.beginPath();
    x.ellipse(0, 0.3, 3.6, 1, 0, 0, TAU);
    x.fill();
    x.restore();
  }
  // the crimp along its rim: a rolled rope of dough
  for (let i = 0; i <= 18; i++) {
    const u = i / 18;
    const a = Math.PI + u * Math.PI;
    const px = cx + Math.cos(a) * (cx - 3);
    const py = by + Math.sin(a) * (by - 4) * 1.02;
    x.fillStyle = i % 2 ? '#c27a2c' : '#e0a24c';
    x.beginPath();
    x.ellipse(px, py, 3.4, 2.6, a + Math.PI / 2, 0, TAU);
    x.fill();
    x.strokeStyle = rgba('#4a2408', 0.6);
    x.lineWidth = 0.6;
    x.stroke();
  }
  x.strokeStyle = rgba('#fff0c8', 0.8);
  x.lineWidth = 1.4;
  x.beginPath();
  x.arc(cx, by, cx - 8, Math.PI * 1.12, Math.PI * 1.42);
  x.stroke();
  return c;
}

/** Three gobs of sauce (splats), and a shard of crust. */
function sauceCanvases(r: R): HTMLCanvasElement[] {
  return [0, 1, 2].map((i) => {
    const [c, x] = makeCanvas(36, 36);
    splat(x, r, 18, 18, 9 + i, ['#b0200e', '#a01c0c', '#c0300e'][i], i * 2);
    return c;
  });
}

// ——— the parts ———

const MORNING: FootLight = {
  key: { from: [0.65, -0.7], lit: '#fff6e4', shade: '#6a7a9a' },
  wash: '#fffaf4',
  bounce: { col: '#8ac8d0', a: 0.3 },
  rims: [{ from: [0.85, -0.45], col: '#fff2d0', a: 1, w: 3 }],
};

interface CrewParts {
  rest: LitFoot;
  shock: LitFoot;
  col: HTMLCanvasElement;
  colS: HTMLCanvasElement;
}
interface Parts {
  crew: CrewParts[];
  back: HTMLCanvasElement;
  front: HTMLCanvasElement;
  calzone: HTMLCanvasElement;
  sauce: HTMLCanvasElement[];
}

const partsC = C.slot<Parts>();
function* partsSteps(): Generator<void, Parts> {
  if (partsC.v) return partsC.v;
  const crew: CrewParts[] = [];
  const dark = { col: '#3a4a6a', a: 0.12 };
  for (const [i, f] of CREW.entries()) {
    const rest = legTop(yield* litFootSteps(f.id, pose({ curl: 0.05, wiggle: [0.1, -0.05, 0.1, 0, 0.1 - i * 0.05] }), f.w, { leg: 110, light: MORNING }));
    yield;
    const shock = legTop(yield* litFootSteps(f.id, pose({ curl: -0.85, wiggle: [0.7, -0.5, 0.6, -0.55, 0.75 - i * 0.1] }), f.w, { leg: 110, light: MORNING }));
    yield;
    crew.push({ rest, shock, col: legColumn(rest, dark), colS: legColumn(shock, dark) });
  }
  let s = 7;
  const r: R = () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
  const back = canoeBack();
  const front = canoeFront();
  yield;
  return (partsC.v = { crew, back, front, calzone: calzoneCanvas(r), sauce: sauceCanvases(r) });
}
function partsAt(): Parts {
  if (partsC.v) return partsC.v;
  const g = partsSteps();
  let r = g.next();
  while (!r.done) r = g.next();
  return r.value;
}
/** The smoke's and the steam's billows, the card's own. */
const PUFF = { cache: C.map<string, HTMLCanvasElement[]>(), size: 32 };

// ——— the beats ———

/** The calzone's flight (0…1 from the muzzle to the water): where it is, how big (it comes at us), its spin. */
function flightAt(t: number): { x: number; y: number; s: number; rot: number; u: number } | null {
  const u = (t - B.fire) / (B.land - B.fire);
  if (u < 0 || u >= 1) return null;
  const x = lerp(MUZZLE.x, HIT.x, u);
  const y = lerp(MUZZLE.y, HIT.y - 6, u) - 150 * 4 * u * (1 - u) * (1 - u * 0.15);
  const s = lerp(0.22, 1.15, u ** 1.6);
  return { x, y, s, rot: -0.5 + u * 1.3, u };
}
/** Time since the burst (or −1 before it). */
const since = (t: number) => (t >= B.land ? t - B.land : -1);

/** How much the canoe rocks (radians) and bobs (units): an idle bob, and the burst's wave knocking it, dying away. */
function canoeAt(t: number): { tilt: number; dy: number } {
  const bob = Math.sin(w(TAU * 2) * t) * 0.8;
  const tau = since(t);
  if (tau < 0) return { tilt: Math.sin(w(TAU * 1) * t) * 0.006, dy: bob };
  const k = Math.exp(-tau * 1.1) * (1 - sstep(2.4, 3.2, tau));
  return { tilt: Math.sin(w(TAU * 1) * t) * 0.006 + Math.sin(tau * 6) * 0.07 * k, dy: bob - Math.sin(tau * 6 + 0.6) * 4 * k };
}
/** How scared the crew are (0…1): from when they see it coming till a while after the splash. */
const scareAt = (t: number) => sstep(B.land - 0.55, B.land - 0.3, t) * (1 - sstep(B.land + 1.4, B.land + 2.1, t));

// ——— live layers ———

function flag(ctx: Ctx, t: number): void {
  const n = 10;
  const fw = 26;
  const fh = 15;
  for (let i = 0; i < n; i++) {
    const u0 = i / n;
    const u1 = (i + 1) / n;
    const wv = (u: number) => Math.sin(w(TAU * 3) * t - u * 5) * 2.4 * u;
    const x0 = FLAG.x + u0 * fw;
    const x1 = FLAG.x + u1 * fw + 0.4;
    const y0 = FLAG.y + wv(u0);
    const y1 = FLAG.y + wv(u1);
    const slope = wv(u1) - wv(u0);
    ctx.fillStyle = mix('#e8742a', slope > 0 ? '#7a2a0a' : '#fff0d0', Math.min(0.45, Math.abs(slope) * 0.6));
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.lineTo(x1, y1 + fh);
    ctx.lineTo(x0, y0 + fh);
    ctx.closePath();
    ctx.fill();
  }
  // its emblem: a little white half-moon
  const ex = FLAG.x + fw * 0.5;
  const ey = FLAG.y + fh * 0.5 + Math.sin(w(TAU * 3) * t - 2.5) * 1.2;
  ctx.fillStyle = '#fff6e4';
  ctx.beginPath();
  ctx.arc(ex, ey + 2.5, 5, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
}

/** The glitter: sparks winking on the sun's path. */
function glitter(ctx: Ctx, t: number): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 18; i++) {
    const y = 132 + hash(i) ** 1.4 * 110;
    const z = (G.foot - G.horizon) / (y - G.horizon);
    const spread = (12 + 46 / Math.sqrt(z)) * 0.8;
    const x = SUN_AT.x + (hash(i + 7) - 0.5) * 2 * spread;
    const ph = hash(i + 3);
    const on = Math.max(0, Math.sin(w(TAU * (2 + (i % 3))) * t + TAU * ph)) ** 10;
    if (on < 0.02) continue;
    const s = 3 + (1 - z / 30) * 3;
    glowFast(ctx, x, y, s * 2.2, '#fff4d0', 0.5 * on);
    ctx.fillStyle = rgba('#ffffff', on);
    ctx.fillRect(x - s, y - 0.5, s * 2, 1);
    ctx.fillRect(x - 0.5, y - s * 0.6, 1, s * 1.2);
  }
  ctx.restore();
}

/** The cannon: a fat grey drainpipe on its trestle, a black cap on its breech; it jolts back as it fires, a flash, a
 *  cloud of smoke rolling out of its mouth and drifting up. */
function cannon(ctx: Ctx, t: number): void {
  const k = t - B.fire;
  const recoil = k > 0 && k < 0.6 ? Math.sin(Math.min(1, k / 0.08) * Math.PI * 0.5) * (1 - sstep(0.08, 0.6, k)) * 3 : 0;
  const ca = Math.cos(GUN.ang);
  const sa = Math.sin(GUN.ang);
  const bx = GUN.x - ca * recoil;
  const by = GUN.y - sa * recoil;
  // its trestle: two planks crossed under it, standing on the jetty's end
  ctx.strokeStyle = '#6a4428';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(GUN.x - 6, SHORE - 2);
  ctx.lineTo(GUN.x + 14, GUN.y - 14);
  ctx.moveTo(GUN.x + 20, SHORE - 2);
  ctx.lineTo(GUN.x + 6, GUN.y - 10);
  ctx.stroke();
  ctx.save();
  ctx.translate(bx, by);
  ctx.rotate(GUN.ang);
  solid(ctx, (p) => p.rect(-2, -10, GUN.len + 2, 20), { x: -2, y: -10, w: GUN.len + 2, h: 20 }, 'plastic', '#6a7478', { line: 1.2, ink: INK });
  ctx.fillStyle = rgba('#ffffff', 0.6);
  ctx.fillRect(0, -7, GUN.len, 2.4);
  ctx.fillStyle = rgba('#2a3040', 0.3);
  ctx.fillRect(0, 4, GUN.len, 4);
  // the black breech cap with its igniter button, the joint collar, the mouth
  ctx.fillStyle = '#2a2a2e';
  ctx.fillRect(-8, -12, 8, 24);
  ctx.fillStyle = '#d83a2a';
  ctx.fillRect(-9, -2, 3, 4);
  ctx.fillStyle = '#c8ccd0';
  ctx.fillRect(GUN.len * 0.45, -11.5, 5, 23);
  ctx.fillRect(GUN.len - 5, -11.5, 5.6, 23);
  ctx.fillStyle = '#1a1a1e';
  ctx.beginPath();
  ctx.ellipse(GUN.len + 0.4, 0, 3, 9, 0, 0, TAU);
  ctx.fill();
  ctx.restore();
  if (k > 0 && k < 1.6) {
    // the flash
    if (k < 0.15) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      glowFast(ctx, MUZZLE.x, MUZZLE.y, 34 * (1 - k / 0.15) + 10, '#fff0b0', 0.95);
      ctx.restore();
    }
    // the smoke
    const set = billows('#eef0ee', true, PUFF);
    for (let i = 0; i < 6; i++) {
      const kk = k - i * 0.03;
      if (kk <= 0) continue;
      const d = (1 - Math.exp(-kk * 4)) * (14 + i * 6);
      const x = MUZZLE.x + Math.cos(GUN.ang + (hash(i) - 0.5) * 0.9) * d - kk * 6;
      const y = MUZZLE.y + Math.sin(GUN.ang + (hash(i) - 0.5) * 0.9) * d - kk * 8;
      const rr = 8 + kk * 16 + i * 1.5;
      ctx.globalAlpha = 0.75 * (1 - sstep(0.5, 1.6, k));
      ctx.drawImage(set[i % 4], x - rr, y - rr, rr * 2, rr * 2);
    }
    ctx.globalAlpha = 1;
  }
}

/** The rings spreading from the splash and the gobs, and the canoe's reflection broken by them. */
function water(ctx: Ctx, P: Parts, t: number, cs: { tilt: number; dy: number }): void {
  const src = [
    { x: HIT.x, y: HIT.y, t0: B.land, r: 170, life: 3.0, amp: 5 },
    ...GOBS.map((g) => ({ x: g.x, y: g.y, t0: B.land + g.at, r: 60, life: 2, amp: 2 })),
    { x: FISH.x, y: FISH.y, t0: FISH.t0, r: 30, life: 0.9, amp: 1.5 },
    { x: FISH.x + FISH.d, y: FISH.y, t0: FISH.t0 + 0.42, r: 34, life: 0.8, amp: 1.5 },
    // (the canoe's own little wake as it bobs)
    { x: CANOE.x - 20, y: CANOE.y + 2, t0: B.land + 0.3, r: 130, life: 2.6, amp: 3 },
  ];
  const rf = rippleField(src, t, { light: '#f4fbff', shade: '#0e3a48' });
  const box = { x: CANOE.x + HULL_BOX.x, y: CANOE.y + HULL_BOX.y + cs.dy, w: HULL_BOX.w, h: HULL_BOX.h };
  reflect(ctx, P.front, box, CANOE.y + 1, { a: 0.42, wobble: (y) => rf.wobble(y) + Math.sin(y * 0.7 + w(TAU * 2) * t) * 0.8, clip: { x: 0, y: CANOE.y, w: W, h: 50 }, squash: 0.8 });
  // the legs' and feet's colour in the water under the canoe: soft dark streaks
  ctx.fillStyle = rgba('#0e2a34', 0.16);
  ctx.fillRect(CANOE.x - HL + 20, CANOE.y + 1, CANOE.len - 40, 3);
  rf.rings(ctx);
  // the sauce slick spreading where it burst, fading
  const tau = since(t);
  if (tau > 0.1) {
    const a = sstep(0.1, 0.5, tau) * (1 - sstep(1.4, 3.0, tau));
    const rr = 18 + (1 - Math.exp(-tau * 1.4)) * 30;
    ctx.fillStyle = rgba('#e0542a', 0.3 * a);
    for (let i = 0; i < 6; i++) {
      const ox = (hash(i + 80) - 0.5) * rr * 1.4;
      const oy = (hash(i + 81) - 0.5) * rr * 0.2;
      const r2 = rr * (0.25 + hash(i + 82) * 0.3);
      ctx.beginPath();
      ctx.ellipse(HIT.x + ox, HIT.y + 1 + oy, r2, r2 * 0.2, 0, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = rgba('#f4e8d8', 0.5 * a);
    ctx.beginPath();
    ctx.ellipse(HIT.x - rr * 0.2, HIT.y, rr * 0.55, rr * 0.1, 0, 0, TAU);
    ctx.fill();
  }
}

/** A fish jumping in the quiet after: out, a silver arc, back in. */
const FISH = { x: 170, y: 176, d: 26, t0: 4.0 };
function fish(ctx: Ctx, t: number): void {
  const u = (t - FISH.t0) / 0.42;
  if (u <= 0 || u >= 1) return;
  const x = FISH.x + FISH.d * u;
  const y = FISH.y - 22 * 4 * u * (1 - u);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-1.2 + u * 2.4);
  solid(ctx, (p) => {
    p.ellipse(0, 0, 7, 2.6, 0, 0, TAU);
    p.moveTo(-6, 0);
    p.lineTo(-10, -3);
    p.lineTo(-10, 3);
    p.closePath();
  }, { x: -10, y: -3, w: 17, h: 6 }, 'scales', '#a8b8c0', { line: 0.8, ink: INK });
  ctx.restore();
  ctx.fillStyle = rgba('#f4fbff', 0.8);
  for (let i = 0; i < 4; i++) ctx.fillRect(x - 6 + i * 3, y + 3 + hash(i) * 3 + u * 4, 1.2, 1.2);
}

/** The calzone's shadow on the water as it comes down. */
function shadowOf(ctx: Ctx, t: number): void {
  const f = flightAt(t);
  if (!f || f.u < 0.55) return;
  const a = sstep(0.55, 1, f.u);
  groundShadow(ctx, f.x + 4, HIT.y + 2, 26 * f.s, 5 * f.s, 0.45 * a, '#0a2a34');
}

/** The canoe and its crew: rocking and bobbing, the feet sitting up in it (leaning back and splaying their toes when
 *  they see what's coming), then spattered. */
function canoe(ctx: Ctx, P: Parts, t: number, cs: { tilt: number; dy: number }): void {
  const tau = since(t);
  ctx.save();
  ctx.translate(CANOE.x, CANOE.y + cs.dy);
  ctx.rotate(cs.tilt);
  ctx.drawImage(P.back, HULL_BOX.x, HULL_BOX.y);
  for (const [i, f] of CREW.entries()) {
    const p = P.crew[i];
    // (each a beat after the one nearer the bow)
    const sci = scareAt(t - i * 0.08);
    const shocked = sci > 0.5;
    const lf = shocked ? p.shock : p.rest;
    const sway = Math.sin(w(TAU * 2) * t + i * 1.7) * 0.035;
    // the blast's kick: a jolt back and a wobble, each a little later
    const ti = tau - i * 0.08;
    const kick = ti > 0 && ti < 1.6 ? Math.sin(ti * 11) * Math.exp(-ti * 3) * 0.12 : 0;
    // (leaning away from the bow, the nearest most)
    const hop = ti > 0 && ti < 0.45 ? Math.sin((ti / 0.45) * Math.PI) * (16 - i * 4) : 0;
    const st = { tilt: sway + sci * [0.2, 0.08, 0.15][i] + kick, sx: 1 + sci * 0.05, sy: 1 - sci * 0.06 + Math.abs(kick) * 0.3, lift: (hop * 220) / f.w };
    const y = -19;
    drawLegColumn(ctx, lf, shocked ? p.colS : p.col, st, f.dx, y, f.w, 260);
    drawLitFoot(ctx, lf, st, f.dx, y, f.w);
    // the spatter: sauce on the two nearest the bow
    if (tau > 0.12 && i < 2) {
      const a = sstep(0.12, 0.2, tau) * (1 - sstep(2.0, 3.0, tau));
      ctx.save();
      ctx.translate(f.dx, y);
      ctx.rotate(st.tilt);
      ctx.globalAlpha = a;
      for (let j = 0; j < (i ? 2 : 4); j++) {
        const sx = (hash(j + i * 9) - 0.6) * f.w * 0.7;
        const sy = -12 - hash(j + i * 9 + 3) * f.w * 0.7;
        ctx.drawImage(P.sauce[j % 3], sx - 6, sy - 6, 12, 12);
      }
      ctx.restore();
    }
  }
  ctx.drawImage(P.front, HULL_BOX.x, HULL_BOX.y);
  // where the hull sits in the water: its shadow under it and a line of light lapping along it
  ctx.fillStyle = rgba('#0a2a34', 0.45);
  ctx.beginPath();
  ctx.ellipse(0, 1.5, HL - 22, 3.2, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = rgba('#e8f8ff', 0.6);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  for (let i = 0; i <= 20; i++) {
    const xx = -HL + 26 + (i / 20) * (CANOE.len - 52);
    const yy = 1.6 + Math.sin(i * 1.7 + w(TAU * 3) * t) * 0.6;
    if (i) ctx.lineTo(xx, yy);
    else ctx.moveTo(xx, yy);
  }
  ctx.stroke();
  // sauce up the bow
  if (tau > 0.1) {
    const a = sstep(0.1, 0.16, tau) * (1 - sstep(2.0, 3.0, tau));
    ctx.globalAlpha = a;
    for (let j = 0; j < 5; j++) {
      const sx = -HL + 14 + hash(j + 40) * 60;
      const sy = -26 + hash(j + 44) * 20;
      const ss = 8 + hash(j + 48) * 8;
      ctx.drawImage(P.sauce[j % 3], sx - ss / 2, sy - ss / 2, ss, ss);
    }
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

/** The calzone flying: tumbling slowly, a trail of steam behind it along its arc. */
function calzone(ctx: Ctx, P: Parts, t: number): void {
  // the trail: puffs of steam left along the arc, fading (also hanging on a moment after it lands)
  const set = billows('#fffaf0', true, PUFF);
  for (let j = 1; j <= 16; j++) {
    const tj = t - j * 0.07;
    const fj = flightAt(tj);
    if (!fj) continue;
    const age = j * 0.07;
    const a = (1 - age / 1.1) * 0.75 * sstep(0, 0.1, fj.u);
    if (a <= 0) continue;
    const rr = (5 + age * 16) * (0.6 + fj.s * 0.6);
    ctx.globalAlpha = a;
    ctx.drawImage(set[j % 4], fj.x - rr, fj.y - rr - age * 6, rr * 2, rr * 2);
  }
  ctx.globalAlpha = 1;
  const f = flightAt(t);
  if (!f) return;
  const s = f.s;
  ctx.save();
  ctx.translate(f.x, f.y);
  ctx.rotate(f.rot);
  const cw = (CZ.w + 8) * s;
  const ch = (CZ.h + 8) * s;
  ctx.drawImage(P.calzone, -cw / 2, -ch / 2, cw, ch);
  ctx.restore();
  // a wisp off its slits
  ctx.globalAlpha = 0.6;
  const rr = 6 * s + 3;
  ctx.drawImage(set[Math.floor(t * 8) % 4], f.x - rr - 6 * s, f.y - 22 * s - rr, rr * 2, rr * 2);
  ctx.globalAlpha = 1;
}

/** A crown of water thrown up at (x, y): spikes round a ring leaning outward, a column up the middle, the droplets
 *  falling back, the foam left; `k` 0…1 its strength (the gobs' are small), tau the time since. */
function splash(ctx: Ctx, x: number, y: number, tau: number, k: number, seed: number): void {
  if (tau < 0 || tau > 2.2) return;
  // the foam
  const fa = (1 - sstep(0.4, 2.2, tau)) * 0.75;
  const fr = (16 + (1 - Math.exp(-tau * 2)) * 26) * k;
  ctx.fillStyle = rgba('#f4fbff', fa * 0.6);
  ctx.beginPath();
  ctx.ellipse(x, y, fr, fr * 0.22, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = rgba('#ffffff', fa);
  ctx.lineWidth = 1.4;
  ctx.stroke();
  // the crown and the column: up fast, down slower
  const up = tau < 0.9 ? Math.sin(Math.min(1, tau / 0.9) * Math.PI) : 0;
  if (up > 0) {
    const hc = 110 * k * up;
    const n = 16;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + seed;
      const bx = x + Math.cos(a) * 26 * k;
      const by = y + Math.sin(a) * 5 * k;
      const lean = Math.cos(a) * (14 + tau * 30) * k;
      const hh = hc * (0.55 + hash(i + seed * 3) * 0.45) * (Math.sin(a) > 0 ? 0.8 : 1);
      const tx = bx + lean;
      const ty = by - hh;
      const g = ctx.createLinearGradient(0, by, 0, ty);
      g.addColorStop(0, rgba('#a8d4dc', 0.85));
      g.addColorStop(1, rgba('#ffffff', 0.95));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(bx - 3.5 * k, by);
      ctx.quadraticCurveTo(bx + lean * 0.2, by - hh * 0.6, tx, ty);
      ctx.quadraticCurveTo(bx + lean * 0.3, by - hh * 0.5, bx + 3.5 * k, by);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = rgba('#ffffff', 0.95);
      ctx.beginPath();
      ctx.arc(tx, ty, 2 * k + 0.6, 0, TAU);
      ctx.fill();
    }
    // the column
    const ch = 136 * k * Math.sin(Math.min(1, tau / 0.75) * Math.PI);
    if (ch > 0) {
      const g = ctx.createLinearGradient(0, y, 0, y - ch);
      g.addColorStop(0, rgba('#9accd8', 0.9));
      g.addColorStop(0.7, rgba('#f4fbff', 0.95));
      g.addColorStop(1, rgba('#ffffff', 0.6));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(x - 9 * k, y);
      ctx.quadraticCurveTo(x - 4 * k, y - ch * 0.6, x - 1, y - ch);
      ctx.quadraticCurveTo(x + 4 * k, y - ch * 1.06, x + 6 * k, y - ch * 0.9);
      ctx.quadraticCurveTo(x + 5 * k, y - ch * 0.5, x + 9 * k, y);
      ctx.closePath();
      ctx.fill();
    }
  }
  // the droplets: thrown out and up, falling back in
  const gr = 520;
  for (let i = 0; i < 34; i++) {
    const a = -Math.PI * (0.1 + hash(i + seed * 5) * 0.8);
    const v = (120 + hash(i + seed * 5 + 2) * 150) * (0.5 + k * 0.5);
    const d0 = 0.08 * hash(i + 11);
    const tt = tau - d0;
    if (tt <= 0) continue;
    const px = x + Math.cos(a) * v * tt * 0.9;
    const py = y + Math.sin(a) * v * tt + 0.5 * gr * tt * tt;
    if (py > y + 4) continue;
    const s = (1.2 + hash(i + 31) * 1.8) * k + 0.4;
    ctx.fillStyle = rgba('#f4fbff', 0.9);
    ctx.beginPath();
    ctx.ellipse(px, py, s, s * 1.3, 0, 0, TAU);
    ctx.fill();
  }
}

/** The calzone bursting: a flash, sauce and cheese and crust flung out, steam boiling up, the two gobs flying on and
 *  plopping down with splashes of their own. */
function burst(ctx: Ctx, P: Parts, t: number): void {
  const tau = since(t);
  if (tau < 0) return;
  // the steam and smoke boiling up out of it
  const set = billows('#fff6ec', true, PUFF);
  const st = 1 - sstep(0.6, 1.8, tau);
  if (st > 0) {
    for (let i = 0; i < 7; i++) {
      const kk = tau - i * 0.03;
      if (kk <= 0) continue;
      const rr = 8 + kk * 22 + hash(i) * 6;
      const x = HIT.x + (hash(i + 1) - 0.5) * 50 * (1 - Math.exp(-kk * 3));
      const y = HIT.y - 10 - kk * 34 - hash(i + 2) * 20;
      ctx.globalAlpha = 0.26 * st;
      ctx.drawImage(set[i % 4], x - rr, y - rr, rr * 2, rr * 2);
    }
    ctx.globalAlpha = 1;
  }
  splash(ctx, HIT.x, HIT.y, tau, 1, 0.3);
  // the calzone split in two, its halves flung up and apart, tumbling, sauce trailing off their torn edges
  if (tau < 1.1) {
    const cw = CZ.w + 8;
    const ch = CZ.h + 8;
    for (const sd of [-1, 1]) {
      const x = HIT.x + sd * (70 + sd * 10) * tau;
      const y = HIT.y - 30 - 210 * tau + 0.5 * 420 * tau * tau;
      if (y > HIT.y) continue;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(sd * (0.3 + tau * 3.2));
      const sc = 0.95;
      // (each half: that half of the painting)
      const sx = sd < 0 ? 0 : cw / 2;
      ctx.drawImage(P.calzone, sx, 0, cw / 2, ch, sd < 0 ? -cw * sc * 0.5 : 0, -ch * sc * 0.5, (cw / 2) * sc, ch * sc);
      ctx.drawImage(P.sauce[sd < 0 ? 0 : 1], -7, -6, 14, 14);
      ctx.restore();
    }
  }
  // the sauce, cheese and crust flung out
  const gr = 460;
  for (let i = 0; i < 11; i++) {
    const a = -Math.PI * (0.08 + (i / 10) * 0.84) + (hash(i + 60) - 0.5) * 0.2;
    const v = 170 + hash(i + 61) * 150;
    const px = HIT.x + Math.cos(a) * v * tau;
    const py = HIT.y - 18 + Math.sin(a) * v * tau + 0.5 * gr * tau * tau;
    if (py > HIT.y + 8 || tau > 1.4) continue;
    const s = (16 + hash(i + 62) * 12) * (1 - tau * 0.3);
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(tau * 6 * (hash(i) - 0.5) + i);
    if (i % 3 === 2) {
      // a shard of crust: a curved piece of the half-moon, tumbling
      ctx.fillStyle = '#d8963e';
      ctx.strokeStyle = '#4a2408';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(0, s * 0.3, s * 0.6, Math.PI * 1.1, Math.PI * 1.9);
      ctx.lineTo(s * 0.3, s * 0.1);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = rgba('#ffe8b0', 0.7);
      ctx.fillRect(-s * 0.2, -s * 0.25, s * 0.3, 1.2);
    } else ctx.drawImage(P.sauce[i % 3], -s / 2, -s / 2, s, s);
    ctx.restore();
  }
  // cheese strings stretching out from the middle and snapping
  if (tau < 0.5) {
    const a = 1 - tau / 0.5;
    ctx.strokeStyle = rgba('#fff0a8', 0.95 * a);
    ctx.lineWidth = 3.4;
    for (let i = 0; i < 4; i++) {
      const an = -Math.PI * (0.2 + i * 0.2);
      const L = 20 + tau * 160;
      ctx.beginPath();
      ctx.moveTo(HIT.x, HIT.y - 16);
      ctx.quadraticCurveTo(HIT.x + Math.cos(an) * L * 0.5, HIT.y - 16 + Math.sin(an) * L * 0.5 + 10, HIT.x + Math.cos(an) * L, HIT.y - 16 + Math.sin(an) * L);
      ctx.stroke();
    }
  }
  // the flash: a hot burst of light
  if (tau < 0.22) {
    const k = 1 - tau / 0.22;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    glowFast(ctx, HIT.x, HIT.y - 18, 64 + (1 - k) * 40, '#fff0d0', 0.7 * k);
    glowFast(ctx, HIT.x, HIT.y - 18, 20, '#fff8e0', 0.9 * k);
    ctx.restore();
    ctx.fillStyle = rgba('#d8401e', 0.7 * k);
    ctx.beginPath();
    for (let i = 0; i < 16; i++) {
      const an = (i / 16) * TAU;
      const rr = (i % 2 ? 18 : 48) * (0.6 + (1 - k) * 0.8);
      ctx.lineTo(HIT.x + Math.cos(an) * rr, HIT.y - 18 + Math.sin(an) * rr * 0.8);
    }
    ctx.closePath();
    ctx.fill();
  }
  // the two gobs flung on: arcing over, then a little red-and-white plop each
  for (const [i, g] of GOBS.entries()) {
    const u = tau / g.at;
    if (u < 1) {
      const x = lerp(HIT.x, g.x, u);
      const y = lerp(HIT.y - 20, g.y, u) - 60 * 4 * u * (1 - u);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(u * 5);
      ctx.drawImage(P.sauce[i], -9, -9, 18, 18);
      ctx.restore();
    } else {
      const tt = tau - g.at;
      splash(ctx, g.x, g.y, tt, 0.4, 1.7 + i);
      if (tt < 0.15) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        glowFast(ctx, g.x, g.y - 6, 16, '#ff9a40', 0.6 * (1 - tt / 0.15));
        ctx.restore();
      }
    }
  }
}

/** The jolt the burst gives the picture. */
function shakeAt(t: number): number {
  const tau = since(t);
  if (tau < 0 || tau > 0.5) return 0;
  return Math.sin(tau * 70) * 2.2 * (1 - tau / 0.5);
}

function scene(ctx: Ctx, P: Parts, t: number): void {
  const sk = shakeAt(t);
  ctx.save();
  ctx.translate(sk * 0.6, sk);
  flag(ctx, t);
  glitter(ctx, t);
  cannon(ctx, t);
  const cs = canoeAt(t);
  water(ctx, P, t, cs);
  shadowOf(ctx, t);
  fish(ctx, t);
  canoe(ctx, P, t, cs);
  calzone(ctx, P, t);
  burst(ctx, P, t);
  ctx.restore();
}

export const CALZONECANNON_CARD: CardSceneSpec = {
  id: 'calzonecannon',
  frame: 'window',
  motion: 'moving',
  focus: { x: 300, y: 165, r: 115 },
  budget: 2.25 * 1048576,
  textures: ['wood'],
  layers: [
    { id: 'world', draw: (ctx, r) => world(ctx, r) },
    { id: 'moment', stillOnly: true, motion: 'sprite', draw: (ctx) => scene(ctx, partsAt(), STILL_T) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'window' }, 0.0, '#fff8ec', 0.03, { warm: '#ffc880', cool: '#5a88c8', a: 0.12 }),
  shade: cardVignette({ frame: 'window' }, 0.22, '#0a2030', 0.55),
};

registerCardScene(CALZONECANNON_CARD, (k) => {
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

