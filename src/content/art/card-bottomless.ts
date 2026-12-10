// Bottomless Pizza's card (Legendary: full art, layered, tilting). Looking straight down into an open FEETZA box on
// the Trattoria's dark walnut pass, and the box has no bottom: its cardboard walls run on down into the light, box rim
// under box rim, warming band by band from the lamp's shadow under the rim to amber, gold and white-hot, and pizzas hang
// in it all the way down, each a little smaller and further round, a chain of them spiralling down for ever into the
// gold glow, a ribbon of the glow's light winding down just outside them (one free counter pizza every 10 waves,
// always). Each pizza is a solid: its thick baked edge lit gold from the deep below. The lid stands open
// behind it, the ∞ printed on its inside; the lamp's warm light falls from the top left, the glow from the deep lights
// the rim, the lid and the wood round it; flour and basil on the boards. Far to near: the pass, the box and its
// endless shaft (depth 1), the pizzas from the deepest up (sprites, each its own depth: the shaft tilts in depth), the
// dark and the glow down the shaft over them, the rim's light.
//
// Motion: the pizzas rise up the shaft for ever: each climbs to the place of the one above it, growing and turning
// round the spiral, the top one rising out of the box and fading as the next takes its place (a seamless loop); a new
// one comes up out of the glow at the bottom; gold motes rise out of the box, sparkles on the rim; the glow breathes.
// Reduced motion: the still.

import { CARD_LINE, type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { embersLive, liveAll, twinkles } from '../../art/scene/cardLive';
import { type Box, type R, SPLIT, glowAt, glowFast, polyPath, rim, solid, within } from '../../art/scene/kit';
import { surface } from '../../art/scene/paint';
import { bump, texture as tex } from '../../art/scene/texture';
import { type Ctx, makeCanvas, mix, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';
import { pizzaSolid } from './cardBits';
import { H, W } from './cardShop';

type P = [number, number];
/** The box's rim seen from above (its outer top edges): far left, far right, near right, near left. */
const RIM: [P, P, P, P] = [
  [100, 96],
  [460, 96],
  [490, 352],
  [70, 352],
];
/** Where the shaft's walls run to (the vanishing point, deep in the light), and how fast they close in. */
const V: P = [280, 214];
const KD = 0.75;
/** The cardboard's thickness at the rim. */
const WALL = 6;
/** How much the pizzas' tops are squashed (the box is seen from above, a little in front). */
const SQ = 0.7;
/** The pizzas: N of them on a spiral, one every STEP deep, the top one at D0. */
const N = 18;
const D0 = 0.2;
const STEP = 0.4;
/** Turn round the spiral per pizza (radians). */
const TURN = 0.72;
const PIZZA = 'pepperoni';
const CARD = '#c89a62';
const GOLD = '#ffcf6a';

/** How big a cross-section of the shaft is at depth d (1 at the rim). */
const sAt = (d: number) => 1 / (1 + KD * d);
/** A rim corner taken down the shaft to depth d. */
const down = (p: P, d: number): P => [V[0] + (p[0] - V[0]) * sAt(d), V[1] + (p[1] - V[1]) * sAt(d)];
/** The opening's inner corners (the rim less the cardboard). */
const INNER: [P, P, P, P] = [
  [RIM[0][0] + WALL, RIM[0][1] + WALL * 0.7],
  [RIM[1][0] - WALL, RIM[1][1] + WALL * 0.7],
  [RIM[2][0] - WALL, RIM[2][1] - WALL * 0.7],
  [RIM[3][0] + WALL, RIM[3][1] - WALL * 0.7],
];
/** The opening's width at the rim. */
const OPEN_W = INNER[2][0] - INNER[3][0];

/** Pizza j's place at depth d: its centre (round the spiral) and its width. */
function pizzaAt(d: number, out = 0): { x: number; y: number; w: number } {
  const s = sAt(d);
  const th = 0.6 + ((d - D0) / STEP) * TURN;
  const rad = OPEN_W * (0.39 + out) * s;
  const cx = V[0] + ((INNER[0][0] + INNER[1][0] + INNER[2][0] + INNER[3][0]) / 4 - V[0]) * s;
  const cy = V[1] + ((INNER[0][1] + INNER[1][1] + INNER[2][1] + INNER[3][1]) / 4 - V[1]) * s;
  return { x: cx + Math.cos(th) * rad, y: cy + Math.sin(th) * rad * SQ, w: OPEN_W * 0.31 * s };
}
const depthOf = (j: number) => D0 + j * STEP;

/** Cardboard over a shape: the board's colour drifting, its fibres (the paper's grain and tooth lit from the lamp),
 *  scuffed. */
function board(ctx: Ctx, r: R, path: (c: Ctx) => void, box: Box, base = CARD, lit: readonly [number, number] = [-0.6, -0.8]): void {
  ctx.fillStyle = base;
  path(ctx);
  ctx.fill();
  within(ctx, path, () => {
    surface(ctx, r, box, base, { over: true, vary: 0.25, cells: 5, mottle: 0.2, strokes: 0.08, grain: 0.15, grainKind: 'canvas' });
  });
  const m = (c: Ctx) => {
    path(c);
    c.fill();
  };
  tex(ctx, 'paper', m, box, { alpha: 0.3, scale: 160, offset: [r() * 200, r() * 200], blend: 'soft-light' });
  bump(ctx, 'paper', m, box, { alpha: 0.22, scale: 160, light: lit });
}

/** The pass: dark walnut boards seen from above, the lamp's warm pool from the top left, flour and basil. */
function pass(ctx: Ctx, r: R): void {
  const all = { x: -24, y: -24, w: W + 48, h: H + 48 };
  surface(ctx, r, all, '#3a2214', { vary: 0.4, cells: 5, mottle: 0.3, strokes: 0.2, strokeAng: 0, grain: 0.12 });
  const fill = (c: Ctx) => c.fillRect(all.x, all.y, all.w, all.h);
  tex(ctx, 'wood', fill, all, { map: 'c', alpha: 0.8, scale: 380, rot: 0.04, offset: [r() * 300, r() * 300] });
  tex(ctx, 'wood', fill, all, { alpha: 0.55, scale: 380, rot: 0.04 });
  // the boards' joints, running across, a little closer together further away
  ctx.save();
  for (let i = 0; i < 10; i++) {
    const y = -10 + i * 64 + i * i * 0.6;
    ctx.strokeStyle = rgba('#0a0402', 0.55);
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-24, y);
    ctx.lineTo(W + 24, y + 3);
    ctx.stroke();
    ctx.strokeStyle = rgba('#c8905a', 0.16);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-24, y + 2);
    ctx.lineTo(W + 24, y + 5);
    ctx.stroke();
  }
  ctx.restore();
  // the varnish catching the lamp, and the lamp's pool
  const pool = ctx.createRadialGradient(70, 40, 20, 70, 40, 520);
  pool.addColorStop(0, rgba('#ffd8a0', 0.32));
  pool.addColorStop(0.5, rgba('#ffb060', 0.1));
  pool.addColorStop(1, rgba('#000000', 0));
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = pool;
  ctx.fillRect(all.x, all.y, all.w, all.h);
  ctx.restore();
  // flour dusted round where the box was set down
  ctx.save();
  for (let i = 0; i < 120; i++) {
    const a = r() * Math.PI * 2;
    const d = 190 + r() * 120;
    const x = 280 + Math.cos(a) * (d + 40) * 1.05;
    const y = 230 + Math.sin(a) * (d + 40) * 0.8;
    ctx.fillStyle = rgba('#f4ead8', 0.04 + r() * 0.1);
    ctx.beginPath();
    ctx.ellipse(x, y, 1 + r() * 5, 0.8 + r() * 3, r() * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  // basil, fallen on the boards
  for (const [x, y, s, a] of [
    [40, 430, 22, -0.6],
    [64, 454, 16, 0.5],
    [516, 70, 18, 2.4],
  ] as const)
    leaf(ctx, x, y, s, a);
}

/** A basil leaf lying on the boards: its blade lit from the lamp, its midrib and veins, a contact shadow. */
function leaf(ctx: Ctx, x: number, y: number, s: number, a: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(a);
  const blade = (c: Ctx) => {
    c.beginPath();
    c.moveTo(-s, 0);
    c.bezierCurveTo(-s * 0.4, -s * 0.62, s * 0.5, -s * 0.5, s, 0);
    c.bezierCurveTo(s * 0.5, s * 0.5, -s * 0.4, s * 0.62, -s, 0);
    c.closePath();
  };
  ctx.fillStyle = rgba('#0a0402', 0.5);
  ctx.save();
  ctx.translate(2, 3);
  ctx.filter = 'blur(2px)';
  blade(ctx);
  ctx.fill();
  ctx.restore();
  solid(ctx, blade, { x: -s, y: -s * 0.6, w: s * 2, h: s * 1.2 }, 'enamel', '#3e7a2a', { line: 1, depth: 0, ink: '#12240c' });
  ctx.strokeStyle = rgba('#a8d878', 0.5);
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(-s, 0);
  ctx.quadraticCurveTo(0, -s * 0.06, s * 0.9, 0);
  ctx.stroke();
  for (let i = -2; i <= 2; i++) {
    if (!i) continue;
    ctx.beginPath();
    ctx.moveTo(i * s * 0.3, -s * 0.02);
    ctx.lineTo(i * s * 0.3 + s * 0.22, -s * 0.34 * Math.sign(i + 0.1));
    ctx.stroke();
  }
  ctx.restore();
}

/** The box: its shadow on the pass, the lid standing open behind with the ∞ on its inside, the front's printed face,
 *  the rim's four edges of board; and the shaft: its four walls running down into the light, box rim under box rim at
 *  every pizza's depth, darkening down the shaft until the gold glow takes over at its bottom. */
function box(ctx: Ctx, r: R): void {
  const [FL, FR, NR, NL] = RIM;
  // its shadow, thrown down and to the right by the lamp
  ctx.save();
  ctx.filter = 'blur(10px)';
  ctx.fillStyle = rgba('#050201', 0.6);
  polyPath([
    [FL[0] + 14, FL[1] + 16],
    [FR[0] + 22, FR[1] + 16],
    [NR[0] + 26, NR[1] + 52],
    [NL[0] + 18, NL[1] + 52],
  ])(ctx);
  ctx.fill();
  ctx.restore();
  // the front's printed face, the board's edge turned to us
  const FH = 48;
  const front = polyPath([NL, NR, [NR[0] - 2, NR[1] + FH], [NL[0] + 2, NL[1] + FH]]);
  board(ctx, r, front, { x: NL[0], y: NL[1], w: NR[0] - NL[0], h: FH }, mix(CARD, '#6a4428', 0.25));
  within(ctx, front, () => {
    // corrugation showing at the cut edge, and the print
    ctx.strokeStyle = rgba('#3a2414', 0.25);
    ctx.lineWidth = 1;
    for (let x = NL[0]; x < NR[0]; x += 4) {
      ctx.beginPath();
      ctx.moveTo(x, NL[1]);
      ctx.lineTo(x, NL[1] + 3);
      ctx.stroke();
    }
    ctx.font = "30px 'Lilita One', sans-serif";
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = rgba('#a81c26', 0.85);
    ctx.fillText('FEETZA', 280, NL[1] + FH * 0.55);
    infinity(ctx, 392, NL[1] + FH * 0.55, 20, '#a81c26', 3.4, 0.85);
    infinity(ctx, 168, NL[1] + FH * 0.55, 20, '#a81c26', 3.4, 0.85);
    const g = ctx.createLinearGradient(0, NL[1], 0, NL[1] + FH);
    g.addColorStop(0, rgba('#000000', 0));
    g.addColorStop(1, rgba('#000000', 0.35));
    ctx.fillStyle = g;
    ctx.fillRect(NL[0], NL[1], NR[0] - NL[0], FH);
  });
  // the lid, standing open behind, leaning back: its inside to us, the ∞ on it, the glow from the shaft on its foot
  const LT = 12;
  const lid = polyPath([FL, FR, [FR[0] + 26, LT], [FL[0] - 26, LT]]);
  ctx.save();
  ctx.filter = 'blur(6px)';
  ctx.fillStyle = rgba('#050201', 0.5);
  polyPath([
    [FL[0] - 10, FL[1]],
    [FR[0] + 30, FR[1]],
    [FR[0] + 66, LT + 10],
    [FL[0] - 4, LT + 10],
  ])(ctx);
  ctx.fill();
  ctx.restore();
  board(ctx, r, lid, { x: FL[0] - 26, y: LT, w: FR[0] - FL[0] + 52, h: FL[1] - LT }, '#d8ae78');
  within(ctx, lid, () => {
    infinity(ctx, 280, 52, 66, '#b02028', 6, 0.75);
    ctx.fillStyle = rgba('#7a4a18', 0.2);
    ctx.beginPath();
    ctx.ellipse(370, 62, 20, 8, 0.2, 0, Math.PI * 2);
    ctx.fill();
    const g = ctx.createLinearGradient(0, FL[1], 0, LT);
    g.addColorStop(0, rgba('#ffcf6a', 0.55));
    g.addColorStop(0.5, rgba('#ffb050', 0.12));
    g.addColorStop(1, rgba('#000000', 0.25));
    ctx.fillStyle = g;
    ctx.fillRect(FL[0] - 30, LT, FR[0] - FL[0] + 60, FL[1] - LT);
  });
  rim(ctx, lid, 0.35, 2.4, '#ffe0b0');
  // the shaft's four walls: rim to the deep
  const deep = 18;
  const walls: { pts: P[]; lit: number }[] = [
    { pts: [INNER[0], INNER[1], down(INNER[1], deep), down(INNER[0], deep)], lit: 0.9 },
    { pts: [INNER[1], INNER[2], down(INNER[2], deep), down(INNER[1], deep)], lit: 1.05 },
    { pts: [INNER[3], INNER[0], down(INNER[0], deep), down(INNER[3], deep)], lit: 0.55 },
    { pts: [INNER[2], INNER[3], down(INNER[3], deep), down(INNER[2], deep)], lit: 0.4 },
  ];
  for (const w of walls) {
    const path = polyPath(w.pts);
    const xs = w.pts.map((p) => p[0]);
    const ys = w.pts.map((p) => p[1]);
    const b = { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
    board(ctx, r, path, b, mix('#2a160a', CARD, w.lit * 0.75));
  }
  // down the shaft, band by band: the lamp's shadow just under the rim, then the deep's warm light taking over,
  // amber, then gold, then white-hot where it runs out of sight (the walls lit from below the deeper they go)
  ctx.save();
  for (let j = 0; j < 44; j++) {
    const d0 = j * 0.34;
    const d1 = d0 + 0.34;
    const shadow = 0.55 * Math.exp(-d0 / 1.1);
    ctx.fillStyle = rgba('#140802', shadow);
    ctx.beginPath();
    polyTo(ctx, INNER.map((p) => down(p, d0)));
    polyTo(ctx, INNER.map((p) => down(p, d1)).reverse());
    ctx.fill('evenodd');
  }
  ctx.globalCompositeOperation = 'lighter';
  for (let j = 0; j < 44; j++) {
    const d0 = j * 0.34;
    const d1 = d0 + 0.34;
    const warm = smoothstep(0.2, 6, d0);
    ctx.fillStyle = rgba(mix('#c8641a', '#ffc050', warm), 0.12 + warm * 0.38);
    ctx.beginPath();
    polyTo(ctx, INNER.map((p) => down(p, d0)));
    polyTo(ctx, INNER.map((p) => down(p, d1)).reverse());
    ctx.fill('evenodd');
  }
  polyPath(INNER)(ctx);
  ctx.clip();
  glowAt(ctx, V[0], V[1], 150, '#ff9a3a', 0.35);
  glowAt(ctx, V[0], V[1], 90, GOLD, 0.6);
  glowAt(ctx, V[0], V[1], 40, '#ffe7a0', 0.9);
  glowAt(ctx, V[0], V[1], 16, '#ffffff', 1);
  ctx.restore();
  // the spiral's path: a ribbon of the deep's light winding down the shaft just outside the pizzas' chain, from the
  // rim into the glow (a corkscrew you can follow down)
  // (each pass stroked whole on a canvas of its own, a pizza's step to a stroke, then blurred and added once)
  const m = ctx.getTransform();
  const kk = Math.hypot(m.a, m.b) || 1;
  for (const [wk, al, blur] of [
    [0.3, 0.22, 5],
    [0.08, 0.6, 0.8],
  ] as const) {
    const [rc, rx] = makeCanvas(ctx.canvas.width, ctx.canvas.height);
    rx.setTransform(m);
    rx.lineCap = 'round';
    rx.lineJoin = 'round';
    const d0 = D0 + 0.3;
    for (let j = 0; j < N + 26; j++) {
      const mid = pizzaAt(d0 + (j + 0.5) * STEP, 0.17);
      rx.strokeStyle = rgba('#ffd890', al * Math.min(1, 0.5 + (d0 + j * STEP) * 0.12));
      rx.lineWidth = Math.max(0.5, mid.w * wk);
      rx.beginPath();
      for (let i = 0; i <= 5; i++) {
        const p = pizzaAt(d0 + (j + i / 5) * STEP, 0.17);
        rx.lineTo(p.x, p.y);
      }
      rx.stroke();
    }
    ctx.save();
    // (inside the shaft only: never over the cardboard's lip)
    polyPath(INNER)(ctx);
    ctx.clip();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = 'lighter';
    ctx.filter = `blur(${(blur * kk).toFixed(2)}px)`;
    ctx.drawImage(rc, 0, 0);
    ctx.restore();
  }
  // pizzas further down than the climbing ones, too small to see move: the spiral going on for ever into the light
  for (let j = N + 22; j >= N; j--) {
    const d = depthOf(j);
    const p = pizzaAt(d);
    pizzaSolid(ctx, PIZZA, p.x, p.y, p.w, SQ, { thick: 0.1, under: GOLD });
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = rgba(GOLD, Math.min(0.75, 0.2 + (j - N) * 0.04));
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, p.w * 0.55, p.w * SQ * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  // box rim under box rim: at every pizza's depth the board's edge, lit on its lip, its shadow under it
  for (let j = 0; j < 26; j++) {
    const d = depthOf(j) + STEP * 0.5;
    const q = INNER.map((p) => down(p, d));
    const s = sAt(d);
    ctx.strokeStyle = rgba('#1a0c04', 0.55);
    ctx.lineWidth = 3.2 * s;
    polyPath(q.map((p) => [p[0], p[1] + 1.6 * s]))(ctx);
    ctx.stroke();
    ctx.strokeStyle = rgba('#ffd890', 0.85 * Math.sqrt(s));
    ctx.lineWidth = 1.4 * s;
    polyPath(q)(ctx);
    ctx.stroke();
  }
  // the rim: the board's four cut edges, lit on the lamp's side, the gold from below on their inner lips
  const rimPath = (c: Ctx) => {
    c.beginPath();
    c.moveTo(...FL);
    c.lineTo(...FR);
    c.lineTo(...NR);
    c.lineTo(...NL);
    c.closePath();
    c.moveTo(...INNER[0]);
    c.lineTo(...INNER[3]);
    c.lineTo(...INNER[2]);
    c.lineTo(...INNER[1]);
    c.closePath();
  };
  ctx.fillStyle = '#e2bc86';
  rimPath(ctx);
  ctx.fill();
  ctx.strokeStyle = rgba('#2a160a', 0.8);
  ctx.lineWidth = CARD_LINE * 0.6;
  polyPath(RIM)(ctx);
  ctx.stroke();
  ctx.strokeStyle = rgba(GOLD, 0.6);
  ctx.lineWidth = 1.6;
  polyPath(INNER)(ctx);
  ctx.stroke();
}

const smoothstep = (a: number, b: number, x: number) => {
  const u = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return u * u * (3 - 2 * u);
};
/** A closed polygon added to the current path. */
function polyTo(ctx: Ctx, pts: P[]): void {
  ctx.moveTo(...pts[0]);
  for (const p of pts.slice(1)) ctx.lineTo(...p);
  ctx.closePath();
}

/** The ∞ (a lemniscate) at (x, y), `w` wide, stroked in `col`. */
function infinity(ctx: Ctx, x: number, y: number, w: number, col: string, lw: number, a = 1): void {
  ctx.save();
  ctx.strokeStyle = rgba(col, a);
  ctx.lineWidth = lw;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let i = 0; i <= 64; i++) {
    const t = (i / 64) * Math.PI * 2;
    const d = 1 + Math.sin(t) ** 2;
    ctx.lineTo(x + ((w / 2) * Math.cos(t)) / d, y + ((w / 2) * Math.sin(t) * Math.cos(t)) / d);
  }
  ctx.stroke();
  ctx.restore();
}

/** A pizza hanging in the shaft at depth d: its shadow on the light below it, the pizza, the gold from the deep on its
 *  underside's edge. */
function hanging(ctx: Ctx, d: number): void {
  const p = pizzaAt(d);
  const h = p.w * SQ;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = rgba(GOLD, 0.35);
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + h * 0.1, p.w * 0.52, h * 0.52, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  pizzaSolid(ctx, PIZZA, p.x, p.y, p.w, SQ, { thick: 0.1, under: GOLD, underA: 0.75 });
}

const pizzaBox = (j: number): Box => {
  const p = pizzaAt(depthOf(j));
  return { x: p.x - p.w * 0.62, y: p.y - p.w * SQ * 0.62, w: p.w * 1.24, h: p.w * SQ * 1.3 };
};

export const BOTTOMLESS_CARD: CardSceneSpec = {
  id: 'bottomless',
  frame: 'full',
  motion: 'tilt',
  focus: { x: 280, y: 200, r: 108 },
  textures: ['wood', 'paper'],
  budget: 3.75 * 1048576,
  layers: [
    {
      // the pass, and the box with its endless shaft
      id: 'pass',
      depth: 1,
      draw(ctx, r) {
        pass(ctx, r);
        box(ctx, r);
      },
    },
    // the pizzas hanging down the shaft, the deepest first (sprites: they rise up it), each at its own depth
    ...Array.from({ length: N }, (_, i) => {
      const j = N - 1 - i;
      return {
        id: `p${j}`,
        // (one depth for them all: as each climbs to the place of the one above, it keeps its tilt, so the loop holds)
        depth: 0.6,
        motion: 'sprite' as const,
        box: pizzaBox(j),
        draw(ctx: Ctx) {
          hanging(ctx, depthOf(j));
        },
      };
    }),
    {
      // the shaft's dark and its glow over the pizzas in it: deeper, darker, then gold
      id: 'deep',
      depth: 0.9,
      box: { x: INNER[3][0], y: INNER[0][1], w: INNER[2][0] - INNER[3][0], h: INNER[2][1] - INNER[0][1] },
      draw(ctx) {
        ctx.save();
        polyPath(INNER)(ctx);
        ctx.clip();
        const sh = ctx.createRadialGradient(V[0], V[1], 0, V[0], V[1], 140);
        sh.addColorStop(0, rgba('#1a0a02', 0));
        sh.addColorStop(0.3, rgba('#2a1004', 0.18));
        sh.addColorStop(0.6, rgba('#1a0a02', 0.12));
        sh.addColorStop(1, rgba('#1a0a02', 0));
        ctx.fillStyle = sh;
        ctx.fillRect(0, 0, W, H);
        ctx.globalCompositeOperation = 'lighter';
        glowAt(ctx, V[0], V[1], 80, GOLD, 0.5);
        glowAt(ctx, V[0], V[1], 150, '#ff9a3a', 0.18);
        ctx.restore();
      },
    },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'full' }, 0.02, '#ffd8a0', 0.08, SPLIT),
  shade: cardVignette({ frame: 'full' }, 0.6, '#0a0406', 0.42),
};

/** Seconds for each pizza to climb to the place of the one above it. */
const RISE = 1.5;
const smooth = (u: number) => u * u * (3 - 2 * u);

registerCardScene(BOTTOMLESS_CARD, (k) => {
  const ps = Array.from({ length: N }, (_, j) => {
    const s = k.sprite(`p${j}`);
    const p = pizzaAt(depthOf(j));
    s.pivot = [p.x, p.y];
    return { s, home: p };
  });
  const fx = liveAll(
    embersLive({ x: V[0], y: V[1] + 10, w: 220, h: 240, n: 24, col: GOLD, wind: 0 }),
    twinkles({ x: 280, y: 214, rx: 200, ry: 128, every: [0.2, 0.5], size: [3, 6], col: '#fff0c0' }),
  );
  let glow = 0;
  return {
    update(dt, t) {
      fx.update(dt, k.calm);
      if (k.calm) return;
      const u = (t % RISE) / RISE;
      // (an easing that keeps moving: they climb steadily, a little surge in the middle of each step)
      const e = u * 0.6 + smooth(u) * 0.4;
      for (let j = 0; j < N; j++) {
        const { s, home } = ps[j];
        // the top one rises out of the box past the rim and fades; the rest each climb to the place above
        const d = j === 0 ? D0 - e * STEP * 0.9 : depthOf(j) - e * STEP;
        const p = pizzaAt(d);
        const k2 = p.w / home.w;
        s.x = p.x - home.x;
        s.y = p.y - home.y;
        s.scaleX = k2;
        s.scaleY = k2;
        s.alpha = j === 0 ? 1 - smooth(Math.min(1, u * 1.15)) : j === N - 1 ? smooth(Math.min(1, u * 2)) : 1;
      }
      glow = Math.sin(t * 1.3) * 0.5 + Math.sin(t * 2.9) * 0.2;
    },
    draw(ctx, t) {
      // the deep's gold breathing up out of the box
      glowFast(ctx, V[0], V[1], 70, GOLD, 0.1 + glow * 0.07);
      fx.draw(ctx, t);
    },
  };
});
