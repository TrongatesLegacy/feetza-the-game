// Inferno Crust's card (Epic: a window, always moving): the birthday cake (the Epic gate, IN3). Low at the level of a
// giant birthday cake's top: its pink frosting runs across the bottom of the picture, a piped shell border along its
// edge, cream drips hanging down its side, sprinkles everywhere. On top stand three feet as its candles (Clara, Barefoot
// Bob in the middle, Patty), each in a ring of piped frosting, its leg a striped wax candle with its wick and flame on
// top, wax dripping down it. Behind, a dark party room out of focus: warm bokeh, balloons and crepe streamers. Every six
// seconds (as the topping burns): the flames flicker calmly, a puff of wind blows confetti across and bends them low,
// then they flare one, two, three in tall roaring columns, sparks raining on the feet's toes, which catch and burn a
// moment (the feet hop), a puff of smoke, and it all settles to a flicker again.
//
// The feet's legs end in their candles' wicks, in the picture, on purpose: they are the candles.
//
// Far to near: the room and its bokeh, the cake: painted once. Live: the bokeh's twinkle, the candles' light on the
// cake and the room, the feet and candles, the flames and flares, sparks, toe fires, smoke, wind and confetti.

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { cardCache } from '../../art/scene/cardCache';
import { loopRate } from '../../art/scene/cardLive';
import { type R, glowFast, solid } from '../../art/scene/kit';
import { billows, fireJet } from '../../art/scene/fx';
import { type FootLight, type LitFoot, drawLitFoot, legTop, litFootSteps } from '../../art/scene/litFoot';
import { pose } from '../../art/style/kit';
import { type Ctx, makeCanvas, rgba, shade } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const C = cardCache('inferno');
/** The flares' billows: the card's own, small, warmed in prepare (made lazily they'd cost the first flare a frame). */
const FLAMES = { cache: C.map<string, HTMLCanvasElement[]>(), size: 40 };
const FIRE: string[] = ['#fffbe8', '#ffe8a0', '#ffc04a', '#ff8a24', '#f0501a', '#b8240e'];

const W = 560;
const H = 300;
const LOOP = 6;
const TAU = Math.PI * 2;
const w = (rate: number) => loopRate(LOOP, rate);
const sat = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const hash = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

/** The cake's top: an ellipse seen almost edge-on from its own level; its front edge where the side begins. */
const TOP = { x: 280, y: 222, rx: 400, ry: 12 };
const EDGE = TOP.y + TOP.ry;

/** The three candles: the foot, where it stands, how big, its candle's stripe colour and height (above the ankle). */
const FEET = [
  { id: 'clara', x: 150, y: 228, w: 68, stripe: '#3ab8d8', h: 42, flip: false, ankle: 0.2 },
  { id: 'bob', x: 282, y: 224, w: 78, stripe: '#ff5a98', h: 50, flip: false, ankle: 0.2 },
  { id: 'patty', x: 412, y: 230, w: 66, stripe: '#f0b020', h: 38, flip: false, ankle: 0.2 },
] as const;

/** The beats: calm; the puff of wind (PUFF0–PUFF1); each flare (FLARE + i * STAGGER); the toes burning; calm again. */
const PUFF0 = 1.3;
const PUFF1 = 2.2;
const FLARE = 2.35;
const STAGGER = 0.28;
const STILL_T = FLARE + STAGGER * 2 + 0.2;
/** How long the toes burn, and the smoke after (all of it over before the loop comes round). */
const BURN = 1.3;
const SMOKE = 1.0;

// ——— the room ———

function room(ctx: Ctx, r: R): void {
  const g = ctx.createLinearGradient(0, 0, 0, EDGE);
  g.addColorStop(0, '#1e0c22');
  g.addColorStop(0.6, '#2e1430');
  g.addColorStop(1, '#40182e');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // a warm haze low behind the cake (the party's lamps)
  const hz = ctx.createRadialGradient(280, 230, 10, 280, 230, 340);
  hz.addColorStop(0, rgba('#a04a3a', 0.55));
  hz.addColorStop(1, rgba('#a04a3a', 0));
  ctx.fillStyle = hz;
  ctx.fillRect(0, 0, W, H);
  // out of focus: balloons and streamers, softened
  ctx.save();
  ctx.filter = 'blur(3px)';
  for (const [x, y, rr, col] of [
    [44, 40, 34, '#c83a6a'],
    [96, 18, 28, '#e8b040'],
    [500, 34, 36, '#3a9ac8'],
    [454, 10, 26, '#c83a6a'],
    [530, 92, 24, '#e8b040'],
  ] as const) {
    const bg = ctx.createRadialGradient(x - rr * 0.35, y - rr * 0.4, 2, x, y, rr * 1.1);
    bg.addColorStop(0, shade(col, 0.35));
    bg.addColorStop(0.6, col);
    bg.addColorStop(1, shade(col, -0.5));
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.ellipse(x, y, rr * 0.9, rr, 0, 0, TAU);
    ctx.fill();
    // its shine and its knot
    ctx.fillStyle = rgba('#ffffff', 0.55);
    ctx.beginPath();
    ctx.ellipse(x - rr * 0.35, y - rr * 0.45, rr * 0.18, rr * 0.28, -0.5, 0, TAU);
    ctx.fill();
    ctx.fillStyle = shade(col, -0.3);
    ctx.beginPath();
    ctx.moveTo(x - 4, y + rr + 5);
    ctx.lineTo(x, y + rr - 1);
    ctx.lineTo(x + 4, y + rr + 5);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = rgba('#f0e0d0', 0.4);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x, y + rr);
    ctx.bezierCurveTo(x + 8, y + rr + 30, x - 8, y + rr + 60, x + 4, y + rr + 110);
    ctx.stroke();
  }
  // two crepe-paper streamers swagged across, twisting (the band narrowing and widening as it turns)
  for (const [x0, x1, y0, sag, col] of [
    [60, 330, 8, 46, '#f04858'],
    [250, 540, 18, 40, '#34d0c8'],
  ] as const) {
    const n = 60;
    const pt = (u: number) => [lerp(x0, x1, u), y0 + Math.sin(u * Math.PI) * sag] as const;
    for (let j = 0; j < n; j++) {
      const u0 = j / n;
      const u1 = (j + 1) / n;
      const tw0 = Math.cos(u0 * 22);
      const tw1 = Math.cos(u1 * 22);
      const [ax, ay] = pt(u0);
      const [bx, by] = pt(u1);
      ctx.fillStyle = shade(col, tw0 > 0 ? 0.15 * tw0 : 0.45 * tw0);
      ctx.beginPath();
      ctx.moveTo(ax, ay - 5 * Math.abs(tw0) - 0.6);
      ctx.lineTo(bx, by - 5 * Math.abs(tw1) - 0.6);
      ctx.lineTo(bx, by + 5 * Math.abs(tw1) + 0.6);
      ctx.lineTo(ax, ay + 5 * Math.abs(tw0) + 0.6);
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.restore();
  // bokeh: discs of the room's lights, warm golds and pinks, a few teal, brighter at the rim
  for (let i = 0; i < 30; i++) {
    const x = r() * W;
    const y = 10 + r() ** 0.8 * (EDGE - 20);
    const rr = 6 + r() * 18;
    const col = ['#ffc860', '#ff8aa8', '#ffe0a0', '#ff9a50', '#7ad0d8'][Math.floor(r() * 5)];
    const a = 0.08 + r() * 0.18;
    ctx.fillStyle = rgba(col, a);
    ctx.beginPath();
    ctx.arc(x, y, rr, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = rgba(col, a * 1.4);
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }
}

// ——— the cake ———

const PINK = '#f49ab8';

function cake(ctx: Ctx, r: R): void {
  // the top surface, a thin bright ellipse of frosting
  const top = (p: Ctx) => p.ellipse(TOP.x, TOP.y, TOP.rx, TOP.ry, 0, 0, TAU);
  solid(ctx, top, { x: TOP.x - TOP.rx, y: TOP.y - TOP.ry, w: TOP.rx * 2, h: TOP.ry * 2 }, 'enamel', '#ffc0d4', { line: false, formSize: 40 });
  // the side: pink frosting from the edge down, rounding away at the bottom, lit from the candles above
  const side = (p: Ctx) => {
    p.moveTo(-10, TOP.y);
    p.ellipse(TOP.x, TOP.y, TOP.rx, TOP.ry, 0, Math.PI, 0, true);
    p.lineTo(W + 10, H + 10);
    p.lineTo(-10, H + 10);
    p.closePath();
  };
  solid(ctx, side, { x: -10, y: TOP.y, w: W + 20, h: H - TOP.y + 10 }, 'enamel', PINK, { line: false, formSize: 120 });
  const sg = ctx.createLinearGradient(0, EDGE, 0, H);
  sg.addColorStop(0, rgba('#fff0e0', 0.25));
  sg.addColorStop(0.5, rgba('#fff0e0', 0));
  sg.addColorStop(1, rgba('#4a1028', 0.45));
  ctx.fillStyle = sg;
  ctx.fillRect(0, EDGE, W, H - EDGE);
  // cream drips down the side, glossy, each its own length
  ctx.fillStyle = '#f6c2d2';
  ctx.beginPath();
  ctx.moveTo(-10, EDGE - 2);
  let x = -10;
  while (x < W + 10) {
    const dw = 22 + r() * 24;
    const len = 10 + r() ** 1.5 * 40;
    const mx = x + dw / 2;
    ctx.lineTo(x, EDGE + 4);
    ctx.bezierCurveTo(x + 2, EDGE + 4 + len * 0.7, mx - dw * 0.3, EDGE + 4 + len, mx, EDGE + 4 + len);
    ctx.bezierCurveTo(mx + dw * 0.3, EDGE + 4 + len, x + dw - 2, EDGE + 4 + len * 0.7, x + dw, EDGE + 4);
    x += dw;
  }
  ctx.lineTo(W + 10, EDGE - 2);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = rgba('#c86a8a', 0.55);
  ctx.lineWidth = 1.2;
  ctx.stroke();
  // their gloss: a highlight down each drip's left
  ctx.strokeStyle = rgba('#ffffff', 0.8);
  ctx.lineWidth = 1.6;
  ctx.lineCap = 'round';
  for (let i = 0; i < 24; i++) {
    const gx = r() * W;
    ctx.beginPath();
    ctx.moveTo(gx, EDGE + 6);
    ctx.lineTo(gx, EDGE + 8 + r() * 10);
    ctx.stroke();
  }
  // the shell border along the edge: piped swirls
  for (let sx = -8; sx < W + 10; sx += 16) {
    const y = EDGE - 1;
    solid(ctx, (p) => p.ellipse(sx, y, 10, 7, 0, 0, TAU), { x: sx - 10, y: y - 7, w: 20, h: 14 }, 'enamel', '#ffe4ec', { line: 1, ink: '#b8587a', formSize: 14 });
    ctx.strokeStyle = rgba('#d0789a', 0.7);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(sx + 1, y - 1, 4, 0.5, 4.2);
    ctx.stroke();
  }
  // sprinkles on the side and the top
  const cols = ['#ff4a6a', '#ffd040', '#4ac8ff', '#6ae07a', '#c070ff', '#ffffff', '#ff9a3a'];
  for (let i = 0; i < 120; i++) {
    const onTop = i < 50;
    const sx = r() * W;
    const sy = onTop ? TOP.y - TOP.ry * 0.8 + r() * TOP.ry * 1.6 : EDGE + 12 + r() * (H - EDGE - 12);
    if (!onTop && sy > 270 && sy < 286) continue;
    const a = r() * Math.PI;
    const l = onTop ? 2.4 : 3.2;
    ctx.strokeStyle = rgba(cols[Math.floor(r() * cols.length)], 0.75);
    ctx.lineWidth = onTop ? 1.4 : 1.8;
    ctx.beginPath();
    ctx.moveTo(sx - Math.cos(a) * l, sy - Math.sin(a) * l * (onTop ? 0.4 : 1));
    ctx.lineTo(sx + Math.cos(a) * l, sy + Math.sin(a) * l * (onTop ? 0.4 : 1));
    ctx.stroke();
  }
  // the candles' light on it: warm pools round each foot on the top and down the side
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const f of FEET) {
    const g = ctx.createRadialGradient(f.x, EDGE + 10, 0, f.x, EDGE + 10, 110);
    g.addColorStop(0, rgba('#ffa860', 0.22));
    g.addColorStop(1, rgba('#ffa860', 0));
    ctx.fillStyle = g;
    ctx.fillRect(f.x - 110, EDGE - 100, 220, 220);
  }
  ctx.restore();
}

/** A ring of piped frosting round a candle's foot: its far half (behind the foot) or its near half (over the sole's
 *  edge), rosettes along an ellipse on the cake's top, centred at (cx, cy). */
function ring(ctx: Ctx, cx: number, cy: number, fw: number, near: boolean): void {
  const n = 9;
  for (let j = 0; j < n; j++) {
    const a = (near ? 0 : Math.PI) + ((j + 0.5) / n) * Math.PI;
    const x = cx + Math.cos(a) * fw * 0.6;
    const y = cy + Math.sin(a) * (near ? 4 : 6);
    const rr = near ? 4.2 : 4.5;
    ctx.fillStyle = near ? '#ffe4ee' : '#f8c4d6';
    ctx.strokeStyle = rgba('#b8587a', 0.7);
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.ellipse(x, y, rr * 1.2, rr, 0, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = rgba('#d8789a', 0.45);
    ctx.beginPath();
    ctx.ellipse(x + 0.6, y + rr * 0.35, rr, rr * 0.55, 0, 0, Math.PI);
    ctx.fill();
    ctx.fillStyle = rgba('#ffffff', 0.85);
    ctx.beginPath();
    ctx.arc(x - rr * 0.4, y - rr * 0.4, rr * 0.28, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = rgba('#c8688a', 0.6);
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.arc(x + 0.5, y - 0.5, rr * 0.45, 0.6, 4.4);
    ctx.stroke();
  }
}

function world(ctx: Ctx, r: R): void {
  room(ctx, r);
  cake(ctx, r);
  for (const f of FEET) ring(ctx, f.x, f.y - 2, f.w, false);
}

// ——— the feet and candles ———

const CANDLELIGHT: FootLight = {
  key: { from: [-0.45, -0.7], lit: '#fff8ec', shade: '#c08898' },
  wash: '#fff4f0',
  bounce: { col: '#ffb8cc', a: 0.5, h: 0.4 },
  rims: [
    { from: [0, -1], col: '#ffd080', a: 0.7, w: 3 },
    { from: [-0.8, -0.4], col: '#ffc070', a: 0.6, w: 2.5 },
    { from: [0.8, -0.4], col: '#ff8ab0', a: 0.45, w: 2 },
  ],
};

interface Foot {
  rest: LitFoot;
  hot: LitFoot;
  /** The ankle's cut: its half-width and its height above the sole (card units). */
  half: number;
  up: number;
  candle: HTMLCanvasElement;
  /** The near half of its frosting ring, over the sole's edge. */
  near: HTMLCanvasElement;
}
interface Parts {
  feet: Foot[];
  flame: HTMLCanvasElement;
  puff: HTMLCanvasElement;
  shadow: HTMLCanvasElement;
}

/** The ankle's cut: its half-width (from the foot's own ankle, set by eye in FEET: reading it off the canvas would
 *  stall the GPU) and its height above the sole, in card units. */
function ankle(f: LitFoot, w: number, k: number): { half: number; up: number } {
  return { half: w * k, up: (f.oy - (f.legRow ?? 2)) / f.k };
}

/** A striped wax candle `cw` wide and `ch` tall (its foot at the bottom): spiral stripes, round shading, its top's wax
 *  pool and the wick, wax drips running down its sides and over the ankle below. */
function candleSprite(cw: number, ch: number, stripe: string): HTMLCanvasElement {
  const pad = 6;
  const [c, x] = makeCanvas(Math.ceil(cw + pad * 2), Math.ceil(ch + 30));
  const x0 = pad;
  const y0 = 18;
  const body = (p: Ctx) => {
    p.moveTo(x0, y0 + 3);
    p.lineTo(x0, y0 + ch);
    p.lineTo(x0 + cw, y0 + ch);
    p.lineTo(x0 + cw, y0 + 3);
    p.ellipse(x0 + cw / 2, y0 + 3, cw / 2, 3, 0, 0, Math.PI, true);
    p.closePath();
  };
  x.fillStyle = '#fff6ee';
  x.beginPath();
  body(x);
  x.fill();
  x.save();
  x.clip();
  // the spiral stripes
  x.fillStyle = stripe;
  const sp = cw * 0.9;
  for (let k = -2; k < ch / sp + 2; k++) {
    const yy = y0 + k * sp;
    x.beginPath();
    x.moveTo(x0, yy);
    x.lineTo(x0 + cw, yy - cw * 0.55);
    x.lineTo(x0 + cw, yy - cw * 0.55 + sp * 0.42);
    x.lineTo(x0, yy + sp * 0.42);
    x.closePath();
    x.fill();
  }
  // round: lit on the left and in the middle, shade to the right edge; the flame's light warm at the top
  const g = x.createLinearGradient(x0, 0, x0 + cw, 0);
  g.addColorStop(0, rgba('#3a1028', 0.25));
  g.addColorStop(0.3, rgba('#ffffff', 0.28));
  g.addColorStop(0.55, rgba('#ffffff', 0));
  g.addColorStop(1, rgba('#3a1028', 0.45));
  x.fillStyle = g;
  x.fillRect(x0, 0, cw, ch + 30);
  const tg = x.createLinearGradient(0, y0, 0, y0 + ch);
  tg.addColorStop(0, rgba('#ffd090', 0.35));
  tg.addColorStop(1, rgba('#ffd090', 0));
  x.fillStyle = tg;
  x.fillRect(x0, y0, cw, ch);
  x.restore();
  x.strokeStyle = shade(stripe, -0.55);
  x.lineWidth = 1.4;
  x.beginPath();
  body(x);
  x.stroke();
  // the top: its melted pool, the wick
  x.fillStyle = '#fff0e0';
  x.beginPath();
  x.ellipse(x0 + cw / 2, y0 + 3, cw / 2 - 1, 3, 0, 0, TAU);
  x.fill();
  x.fillStyle = rgba('#ffc070', 0.6);
  x.beginPath();
  x.ellipse(x0 + cw / 2, y0 + 3, cw / 3, 1.8, 0, 0, TAU);
  x.fill();
  x.strokeStyle = '#2a1a14';
  x.lineWidth = 1.6;
  x.beginPath();
  x.moveTo(x0 + cw / 2, y0 + 3);
  x.quadraticCurveTo(x0 + cw / 2 + 1.5, y0 - 3, x0 + cw / 2 + 0.5, y0 - 7);
  x.stroke();
  // wax drips running down from the rim
  for (const [u, len] of [
    [0.18, 0.3],
    [0.72, 0.55],
    [0.46, 0.18],
  ] as const) {
    const dx = x0 + cw * u;
    const L = ch * len;
    x.fillStyle = '#fff6ee';
    x.beginPath();
    x.moveTo(dx - 3, y0 + 2);
    x.lineTo(dx - 2.4, y0 + L);
    x.arc(dx, y0 + L, 2.6, Math.PI, 0, true);
    x.lineTo(dx + 3, y0 + 2);
    x.closePath();
    x.fill();
    x.strokeStyle = rgba('#a06a6a', 0.6);
    x.lineWidth = 0.9;
    x.stroke();
  }
  return c;
}

/** A candle flame, painted once: a teardrop, blue at its root, white-gold at its heart, orange at its edge. */
function flameSprite(): HTMLCanvasElement {
  const [c, x] = makeCanvas(40, 80);
  const tear = (s: number) => {
    x.beginPath();
    x.moveTo(20, 76 - 70 * s);
    x.bezierCurveTo(20 + 15 * s, 76 - 40 * s, 20 + 14 * s, 74, 20, 76);
    x.bezierCurveTo(20 - 14 * s, 74, 20 - 15 * s, 76 - 40 * s, 20, 76 - 70 * s);
    x.closePath();
  };
  const g = x.createLinearGradient(0, 76, 0, 6);
  g.addColorStop(0, '#ff7a2a');
  g.addColorStop(0.4, '#ffb040');
  g.addColorStop(1, rgba('#ff6a1a', 0.2));
  x.fillStyle = g;
  tear(1);
  x.fill();
  const g2 = x.createLinearGradient(0, 76, 0, 30);
  g2.addColorStop(0, '#ffe8a0');
  g2.addColorStop(1, '#fffbe8');
  x.fillStyle = g2;
  tear(0.6);
  x.fill();
  x.fillStyle = rgba('#5a8aff', 0.7);
  x.beginPath();
  x.ellipse(20, 71, 4, 5, 0, 0, TAU);
  x.fill();
  return c;
}

/** A soft grey puff of smoke, painted once. */
function puffSprite(): HTMLCanvasElement {
  const [c, x] = makeCanvas(48, 48);
  const g = x.createRadialGradient(24, 24, 2, 24, 24, 24);
  g.addColorStop(0, rgba('#b0a0a6', 0.75));
  g.addColorStop(0.55, rgba('#8a7a82', 0.35));
  g.addColorStop(1, rgba('#8a7a82', 0));
  x.fillStyle = g;
  x.fillRect(0, 0, 48, 48);
  return c;
}

const partsC = C.slot<Parts>();
function* partsSteps(): Generator<void, Parts> {
  if (partsC.v) return partsC.v;
  const feet: Foot[] = [];
  for (const f of FEET) {
    const rest = legTop(yield* litFootSteps(f.id, pose({ curl: -0.45, wiggle: [-0.2, 0.15, -0.15, 0.15, -0.2] }), f.w, { leg: 14, light: CANDLELIGHT, flip: f.flip }));
    yield;
    const hot = legTop(yield* litFootSteps(f.id, pose({ curl: -0.5, wiggle: [-0.7, 0.6, -0.6, 0.6, -0.7] }), f.w, { leg: 14, light: CANDLELIGHT, flip: f.flip }));
    const a = ankle(rest, f.w, f.ankle);
    const candle = candleSprite(a.half * 2 * 0.92, f.h, f.stripe);
    const [near, nx] = makeCanvas(Math.ceil(f.w * 1.5), 24);
    ring(nx, near.width / 2, 6, f.w, true);
    feet.push({ rest, hot, half: a.half, up: a.up, candle, near });
    yield;
  }
  const flame = flameSprite();
  yield;
  for (const c of FIRE) {
    billows(c, false, FLAMES);
    yield;
  }
  billows('#1c1012', true, FLAMES);
  yield;
  const [shadow, sx] = makeCanvas(64, 20);
  const sg = sx.createRadialGradient(32, 10, 0, 32, 10, 32);
  sg.addColorStop(0, rgba('#5a1030', 0.85));
  sg.addColorStop(1, rgba('#5a1030', 0));
  sx.save();
  sx.scale(1, 20 / 64);
  sx.fillStyle = sg;
  sx.fillRect(0, 0, 64, 64);
  sx.restore();
  return (partsC.v = { feet, flame, puff: puffSprite(), shadow });
}
function partsAt(): Parts {
  if (partsC.v) return partsC.v;
  const g = partsSteps();
  let r = g.next();
  while (!r.done) r = g.next();
  return r.value;
}

// ——— live ———

/** The gust: 0 till PUFF0, up and back down by PUFF1. */
function gustAt(t: number): number {
  if (t < PUFF0 || t > PUFF1) return 0;
  return Math.sin(((t - PUFF0) / (PUFF1 - PUFF0)) * Math.PI) ** 0.8;
}
/** Candle i's flare: a quick roar up, held, dying back. */
function flareAt(i: number, t: number): number {
  const k = t - (FLARE + i * STAGGER);
  if (k < 0 || k > 1.6) return 0;
  if (k < 0.12) return k / 0.12;
  if (k < 0.55) return 1;
  return (1 - (k - 0.55) / 1.05) ** 1.5;
}
/** Candle i's toes burning, from the sparks raining on them after its flare. */
function burnAt(i: number, t: number): number {
  const k = t - (FLARE + i * STAGGER + 0.3);
  if (k < 0 || k > BURN) return 0;
  return Math.min(1, k / 0.15) * Math.min(1, (BURN - k) / 0.45);
}

/** A foot's stance: still, a slight sway; hopping while its toes burn. */
function stanceAt(i: number, t: number): { tilt: number; sx: number; sy: number; lift: number } {
  const b = burnAt(i, t);
  const hop = b > 0 ? Math.abs(Math.sin((t - FLARE - i * STAGGER) * 11)) * b : 0;
  const sway = Math.sin(t * w(TAU * 0.5) + i * 2) * 0.015;
  return { tilt: sway + (b > 0 ? Math.sin((t + i) * 14) * 0.05 * b : 0), sx: 1 - hop * 0.03, sy: 1 + hop * 0.04, lift: hop * 40 };
}

/** Where candle i's wick is at its stance (screen). */
function wickAt(P: Parts, i: number, t: number): { x: number; y: number } {
  const f = FEET[i];
  const s = stanceAt(i, t);
  const ft = P.feet[i];
  const up = (ft.up + f.h) * s.sy + s.lift * (f.w / 220);
  return { x: f.x + Math.sin(s.tilt) * up, y: f.y - up - 6 };
}

function foot(ctx: Ctx, P: Parts, i: number, t: number): void {
  const f = FEET[i];
  const ft = P.feet[i];
  const s = stanceAt(i, t);
  const hot = burnAt(i, t) > 0.2;
  const lit = hot ? ft.hot : ft.rest;
  ctx.globalAlpha = 1 - sat(s.lift / 30) * 0.5;
  ctx.drawImage(P.shadow, f.x - f.w * 0.6, f.y - 7, f.w * 1.2, 14);
  ctx.globalAlpha = 1;
  // the candle on the ankle (under the foot's cut), then the foot
  ctx.save();
  ctx.translate(f.x, f.y - s.lift * (f.w / 220));
  ctx.rotate(s.tilt);
  ctx.scale(s.sx, s.sy);
  const cw = ft.candle.width;
  ctx.drawImage(ft.candle, -cw / 2, -ft.up - f.h - 18 + 1, cw, ft.candle.height);
  ctx.restore();
  drawLitFoot(ctx, lit, s, f.x, f.y, f.w);
  // the candles' and the frosting's warm light on its toes
  glowFast(ctx, f.x, f.y - f.w * 0.16 - s.lift * (f.w / 220), f.w * 0.62, '#ffb878', i === 2 ? 0.42 : 0.32);
  ctx.drawImage(ft.near, f.x - ft.near.width / 2, f.y + 6 - 6);
}

/** A candle's flame: flickering; bent low by the gust; roaring up in its flare. */
function flame(ctx: Ctx, P: Parts, i: number, t: number): void {
  const wk = wickAt(P, i, t);
  const g = gustAt(t);
  const fl = flareAt(i, t);
  const flick = 1 + Math.sin(t * w(TAU * 4) + i * 1.7) * 0.08 + Math.sin(t * w(TAU * 9) + i) * 0.05;
  const s = (1 - g * 0.55) * flick;
  // its halo
  glowFast(ctx, wk.x, wk.y - 10, 34 + fl * 50, '#ffb050', 0.4 + fl * 0.15);
  if (fl > 0.02) {
    const ph = (t * 2 + i * 0.3) % 1;
    fireJet(ctx, wk.x, wk.y + 4, -Math.PI / 2 + Math.sin(t * 6 + i) * 0.06, 40 + fl * 100, 16, 30 + fl * 24, ph, { a: Math.min(1, fl * 1.5), n: 12, smoke: 0.2, seed: i + 3, rise: 0, cols: FIRE, billows: FLAMES });
  }
  ctx.save();
  ctx.translate(wk.x, wk.y + 4);
  ctx.rotate(g * 0.9 + Math.sin(t * w(TAU * 2) + i) * 0.04);
  const fw = 14 * s * (1 + fl * 1.3);
  const fh = 25 * s * (1 + fl * 2.8);
  ctx.drawImage(P.flame, -fw / 2, -fh, fw, fh);
  ctx.restore();
}

/** Sparks raining from a flare onto its foot's toes. */
function sparks(ctx: Ctx, P: Parts, i: number, t: number): void {
  const k = t - (FLARE + i * STAGGER);
  if (k < 0.05 || k > 1.0) return;
  const wk = wickAt(P, i, t);
  const f = FEET[i];
  for (let q = 0; q < 10; q++) {
    const kk = k - hash(q + i * 20) * 0.3;
    if (kk < 0 || kk > 0.7) continue;
    const vx = (hash(q + 40 + i) - 0.5) * 140;
    const vy = -120 - hash(q + 60) * 80;
    const x = wk.x + vx * kk;
    const y = wk.y - 20 + vy * kk + 520 * kk * kk;
    if (y > f.y) continue;
    glowFast(ctx, x, y, 4, '#ffd070', 1 - kk / 0.7);
    ctx.fillStyle = rgba('#fffbe0', 1 - kk / 0.7);
    ctx.fillRect(x - 1, y - 1, 2, 2);
  }
}

/** Its toes burning: small flames along the front of the foot, and the smoke after. */
function toeFire(ctx: Ctx, P: Parts, i: number, t: number): void {
  const f = FEET[i];
  const b = burnAt(i, t);
  const s = stanceAt(i, t);
  const y = f.y - s.lift * (f.w / 220) - 4;
  if (b > 0.02) {
    glowFast(ctx, f.x, y - 8, f.w * 0.7, '#ff8a30', 0.35 * b);
    for (let j = 0; j < 5; j++) {
      const u = (j + 0.5) / 5;
      const hh = 18 * b * (0.6 + 0.4 * Math.sin(u * Math.PI)) * (0.8 + hash(j + i * 7) * 0.4);
      const ph = (t * 1.5 + i * 0.37 + hash(j + 50)) % 1;
      fireJet(ctx, f.x + (u - 0.5) * f.w * 0.72, y, -Math.PI / 2 + (hash(j + 9) - 0.5) * 0.3, hh, 7, 3, ph, { cols: FIRE, n: 6, a: b, stretch: 1.6, seed: i * 7 + j, billows: FLAMES });
    }
  }
  // the puff of smoke as the fire goes out, rising
  const k = t - (FLARE + i * STAGGER + 0.3 + BURN);
  if (k > -0.3 && k < SMOKE) {
    const kk = Math.max(0, k + 0.3);
    for (let q = 0; q < 4; q++) {
      const a = sat(1 - kk / (SMOKE + 0.3)) * 0.85;
      const r = 14 + kk * 30 + q * 4;
      ctx.globalAlpha = a;
      ctx.drawImage(P.puff, f.x + (q - 1.5) * 10 + kk * 8 - r, y - 10 - kk * 75 - q * 8 - r, r * 2, r * 2);
    }
    ctx.globalAlpha = 1;
  }
}

/** The gust: streaks of wind and confetti blown across from the left. */
function wind(ctx: Ctx, t: number): void {
  const k = (t - PUFF0 + 0.2) / (PUFF1 - PUFF0 + 0.6);
  if (k < 0 || k > 1) return;
  ctx.strokeStyle = rgba('#fff0f4', 0.5 * Math.sin(k * Math.PI));
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  for (let q = 0; q < 5; q++) {
    const x = lerp(-120, 640, k) + q * 30 - 60;
    const y = 60 + q * 26;
    ctx.beginPath();
    ctx.moveTo(x - 70, y + 4);
    ctx.quadraticCurveTo(x - 30, y - 6, x, y);
    ctx.quadraticCurveTo(x + 14, y + 2, x + 10, y + 10);
    ctx.stroke();
  }
  const cols = ['#ff4a6a', '#ffd040', '#4ac8ff', '#6ae07a', '#c070ff'];
  for (let q = 0; q < 26; q++) {
    const kk = k * 1.3 - hash(q) * 0.3;
    if (kk < 0 || kk > 1) continue;
    const x = lerp(-20, 600, kk) + hash(q + 5) * 40;
    const y = 30 + hash(q + 9) * 170 + Math.sin(kk * 9 + q) * 14 + kk * 20;
    const rot = kk * 14 + q;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.fillStyle = cols[q % cols.length];
    ctx.fillRect(-3.5, -2 * Math.abs(Math.cos(rot * 0.7)) - 0.5, 7, 4 * Math.abs(Math.cos(rot * 0.7)) + 1);
    ctx.restore();
  }
}

/** The bokeh twinkling and the room warming with the flames. */
function roomLight(ctx: Ctx, t: number): void {
  const all = (flareAt(0, t) + flareAt(1, t) + flareAt(2, t)) / 3;
  for (let q = 0; q < 10; q++) {
    const x = hash(q + 300) * W;
    const y = 20 + hash(q + 301) * 160;
    const a = (Math.sin(t * w(TAU * (0.5 + (q % 3) * 0.5)) + q * 2) * 0.5 + 0.5) ** 2;
    glowFast(ctx, x, y, 10 + hash(q) * 10, ['#ffc860', '#ff8aa8', '#ffe0a0'][q % 3], 0.35 * a);
  }
  if (all > 0) glowFast(ctx, 280, 120, 300, '#ff8a40', 0.12 * all);
}

function scene(ctx: Ctx, P: Parts, t: number): void {
  roomLight(ctx, t);
  for (let i = 0; i < 3; i++) {
    // the candle's light on the cake round it
    const fl = flareAt(i, t);
    glowFast(ctx, FEET[i].x, EDGE + 6, 70 + fl * 40, '#ffa050', 0.2 + fl * 0.1);
  }
  for (let i = 0; i < 3; i++) foot(ctx, P, i, t);
  for (let i = 0; i < 3; i++) toeFire(ctx, P, i, t);
  for (let i = 0; i < 3; i++) flame(ctx, P, i, t);
  for (let i = 0; i < 3; i++) sparks(ctx, P, i, t);
  wind(ctx, t);
}

export const INFERNO_CARD: CardSceneSpec = {
  id: 'inferno',
  frame: 'window',
  motion: 'moving',
  focus: { x: 282, y: 150, r: 120 },
  budget: 2.25 * 1048576,
  layers: [
    { id: 'world', draw: (ctx, r) => world(ctx, r) },
    { id: 'moment', stillOnly: true, motion: 'sprite', draw: (ctx) => scene(ctx, partsAt(), STILL_T) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'window' }, 0.0, '#fff0e0', 0.03, { warm: '#ffc070', cool: '#6a3a8a', a: 0.12 }),
  shade: cardVignette({ frame: 'window' }, 0.32, '#12040e', 0.55),
};

registerCardScene(INFERNO_CARD, (k) => {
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
