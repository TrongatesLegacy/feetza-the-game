// Bottomless Pizza's card (Legendary: full art, layered, tilting). Looking down into an open FEETZA box on the
// Trattoria's dark walnut pass, and the box has no bottom: its cardboard walls run on down for ever, box rim under box
// rim, warming band by band from the lamp's shadow under the rim to amber, gold and white-hot, and down the middle of it
// turns a corkscrew of pizzas (one free counter pizza every 10 waves, always): one spiral centred on the deep, filling
// the opening, each pizza a little smaller and a little further round than the one above (a steady fall-off: the same
// ratio a pizza, a third of the size a turn, so its arm winds in clear of the turn outside it), five kinds in turn.
// Each is a solid seen from above:
// its baked edge showing on the side towards the deep and lit gold by it, its toppings lit from there, its shadow on
// the one below. Far to near: the pass and the box with its endless shaft (depth 1), the spiral (its pizzas at their
// own depths: the deep ones slide with the box, the top ones less), the glow.
//
// Motion: the whole spiral turns and sinks, a screw going down for ever: every pizza goes round the shaft and down it,
// turning with it (its toppings go round), shrinking as it goes, past the box rims that stay put, until the gold takes
// it; a new one comes into the top turn. The kinds go round with their pizzas, so a frame never looks like the last.
// Gold motes spiral down with it, sparkles on the rim, the glow breathes. Reduced motion: the still.
//
// (The spiral is drawn by the live code from each kind's baked pizza, `k.image()`, in depth order every frame: sprites
// in a fixed stack can't change places. Below the top turns it's one baked sprite that turns and shrinks by a pizza's
// step, with the same sprite a step back fading up over it as the step goes, so each step ends on exactly what the next
// starts from: its light never pulses. The motion loops every 9.5 s: ten steps, the five kinds twice round.)

import { CARD_LINE, type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { liveAll, spiralLive, twinkles, loopRate } from '../../art/scene/cardLive';
import { type Box, type R, SPLIT, glowAt, glowFast, polyPath, solid, within } from '../../art/scene/kit';
import { surface } from '../../art/scene/paint';
import { bump, texture as tex } from '../../art/scene/texture';
import { type Ctx, makeCanvas, mix, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';
import { reliefTop } from './cardBits';
import { H, W } from './cardShop';
import { cardCache } from '../../art/scene/cardCache';

const C = cardCache('bottomless');

type P = [number, number];
/** The box's rim seen from above (its outer top edges): far left, far right, near right, near left. */
const RIM: [P, P, P, P] = [
  [66, 20],
  [494, 20],
  [506, 402],
  [54, 402],
];
/** The cardboard's thickness at the rim. */
const WALL = 8;
/** The opening's inner corners (the rim less the cardboard). */
const INNER: [P, P, P, P] = [
  [RIM[0][0] + WALL, RIM[0][1] + WALL * 0.8],
  [RIM[1][0] - WALL, RIM[1][1] + WALL * 0.8],
  [RIM[2][0] - WALL, RIM[2][1] - WALL * 0.8],
  [RIM[3][0] + WALL, RIM[3][1] - WALL * 0.8],
];
/** Where the shaft runs to (the deep, in the light): a little below the opening's middle, as we look down from in
 *  front of the box (so the far wall shows more than the near one). */
const V: P = [280, 230];
/** The spiral: a pizza every step down, each Q the size of the one above and DTH further round; at the rim (u = −1) its
 *  pizzas are PW wide, RAD from the shaft's middle; seen from above a little in front (SQ). */
const Q = 0.875;
const DTH = 0.72;
const TH0 = -1.58;
const RAD = 176;
const PW = 140;
const SQ = 0.88;
/** The kinds, in turn down the spiral; the deep (from UD on, too small to tell apart) are all the first. */
const KINDS = ['pepperoni', 'margherita', 'funghi', 'veggie', 'hawaiian'] as const;
const UD = 11;
const UMAX = 31;
/** A seen pizza's image is this many times its width (its shadow round it). */
const PAD = 1.3;
const CARD = '#c89a62';
const GOLD = '#ffcf6a';
/** The deep's light on a pizza going down into it: warmer than the glow itself. */
const DEEP_GOLD = '#ff9c30';
const DIM = '#120604';

/** The shaft's size at depth u (1 at the rim, u = −1). */
const sig = (u: number) => Q ** (u + 1);
/** A point of the rim taken down the shaft to depth u. */
const down = (p: P, u: number): P => [V[0] + (p[0] - V[0]) * sig(u), V[1] + (p[1] - V[1]) * sig(u)];
/** The pizza at depth u: its centre, its turn round the shaft, its width. Above the rim (u < −1) it's dropping in
 *  from over our heads: bigger and further out the higher it is, out of the card at u = −2. */
function at(u: number): { x: number; y: number; th: number; w: number } {
  const th = TH0 + u * DTH;
  const s = sig(u) * (u < -1 ? 1 + 2.2 * smoothstep(-1, -2, u) : 1);
  return { x: V[0] + Math.cos(th) * RAD * s, y: V[1] + Math.sin(th) * RAD * s * SQ, th, w: PW * s };
}
/** How the lamp's light leaves a pizza going down, and the deep's gold takes over. */
const dimAt = (u: number) => 0.3 * smoothstep(1, 5, u) * (1 - smoothstep(5, 13, u));
const goldAt = (u: number) => 0.7 * smoothstep(2, 15, u);
/** A pizza's strength at depth u: dropping in, and handing over to the deep sprite. */
const inAt = (u: number) => smoothstep(-2, -1.2, u);
const outAt = (u: number) => 1 - smoothstep(UD - 2, UD, u);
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


/** The box: its shadow on the pass, the lid lying open behind it, the front's edge, the rim's four edges of board; and
 *  the shaft: its four walls running down for ever, darkening under the rim and then warming down into the gold, box
 *  rim under box rim every few pizzas (they stay put as the spiral sinks past them). */
function box(ctx: Ctx, r: R): void {
  const [FL, FR, NR, NL] = RIM;
  // its shadow, thrown down and to the right by the lamp
  ctx.save();
  ctx.filter = 'blur(10px)';
  ctx.fillStyle = rgba('#050201', 0.6);
  polyPath([
    [FL[0] + 10, FL[1] + 10],
    [FR[0] + 18, FR[1] + 12],
    [NR[0] + 20, NR[1] + 36],
    [NL[0] + 14, NL[1] + 32],
  ])(ctx);
  ctx.fill();
  ctx.restore();
  // the lid, folded back flat behind the box: its inside up, the ∞ printed on it
  const lid = polyPath([FL, FR, [FR[0] + 8, -40], [FL[0] - 8, -40]]);
  board(ctx, r, lid, { x: FL[0] - 8, y: -40, w: FR[0] - FL[0] + 16, h: FL[1] + 40 }, '#d8ae78');
  within(ctx, lid, () => {
    infinity(ctx, 280, -6, 70, '#b02028', 6, 0.75);
    const g = ctx.createLinearGradient(0, FL[1], 0, -40);
    g.addColorStop(0, rgba('#000000', 0.35));
    g.addColorStop(0.3, rgba('#000000', 0));
    ctx.fillStyle = g;
    ctx.fillRect(FL[0] - 10, -40, FR[0] - FL[0] + 20, FL[1] + 40);
  });
  // the front's edge, just in view (we look down from in front of it), printed
  const FH = 18;
  const front = polyPath([NL, NR, [NR[0] - 1, NR[1] + FH], [NL[0] + 1, NL[1] + FH]]);
  board(ctx, r, front, { x: NL[0], y: NL[1], w: NR[0] - NL[0], h: FH }, mix(CARD, '#6a4428', 0.3));
  within(ctx, front, () => {
    ctx.font = "15px 'Lilita One', sans-serif";
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = rgba('#a81c26', 0.85);
    ctx.fillText('FEETZA', 280, NL[1] + FH * 0.55);
    infinity(ctx, 340, NL[1] + FH * 0.55, 16, '#a81c26', 2.4, 0.85);
    infinity(ctx, 220, NL[1] + FH * 0.55, 16, '#a81c26', 2.4, 0.85);
  });
  // the shaft's four walls, rim to the deep
  const deep = UMAX;
  const walls: { pts: P[]; lit: number }[] = [
    { pts: [INNER[0], INNER[1], down(INNER[1], deep), down(INNER[0], deep)], lit: 0.95 },
    { pts: [INNER[1], INNER[2], down(INNER[2], deep), down(INNER[1], deep)], lit: 1.05 },
    { pts: [INNER[3], INNER[0], down(INNER[0], deep), down(INNER[3], deep)], lit: 0.55 },
    { pts: [INNER[2], INNER[3], down(INNER[3], deep), down(INNER[2], deep)], lit: 0.42 },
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
  const band = (u0: number, u1: number) => {
    ctx.beginPath();
    polyTo(ctx, INNER.map((p) => down(p, u0)));
    polyTo(ctx, INNER.map((p) => down(p, u1)).reverse());
  };
  ctx.save();
  for (let u = -1; u < deep; u += 0.5) {
    ctx.fillStyle = rgba('#140802', 0.6 * Math.exp(-(u + 1) / 2.2));
    band(u, u + 0.5);
    ctx.fill('evenodd');
  }
  ctx.globalCompositeOperation = 'lighter';
  for (let u = -1; u < deep; u += 0.5) {
    const warm = smoothstep(1, 18, u);
    ctx.fillStyle = rgba(mix('#c8641a', '#ffc050', warm), 0.08 + warm * 0.42);
    band(u, u + 0.5);
    ctx.fill('evenodd');
  }
  polyPath(INNER)(ctx);
  ctx.clip();
  glowAt(ctx, V[0], V[1], 190, '#ff9a3a', 0.3);
  glowAt(ctx, V[0], V[1], 100, GOLD, 0.55);
  glowAt(ctx, V[0], V[1], 44, '#ffe7a0', 0.9);
  glowAt(ctx, V[0], V[1], 16, '#ffffff', 1);
  ctx.restore();
  // box rim under box rim, every three pizzas: the board's edge, lit on its lip, its shadow under it
  for (let u = 1; u < deep; u += 3) {
    const q = INNER.map((p) => down(p, u));
    const s = sig(u);
    ctx.strokeStyle = rgba('#1a0c04', 0.5);
    ctx.lineWidth = 5 * s;
    polyPath(q.map((p): P => [p[0] + (p[0] - V[0]) * 0.012, p[1] + (p[1] - V[1]) * 0.012]))(ctx);
    ctx.stroke();
    ctx.strokeStyle = rgba(mix('#e2bc86', '#ffe0a0', smoothstep(0, 16, u)), 0.6 * Math.sqrt(s));
    ctx.lineWidth = 2 * s;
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
  within(ctx, rimPath, () => {
    // (the lamp's side brighter, the far side of the board in its own shade)
    const g = ctx.createLinearGradient(FL[0], FL[1], NR[0], NR[1]);
    g.addColorStop(0, rgba('#fff0d0', 0.35));
    g.addColorStop(1, rgba('#3a2010', 0.35));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  });
  ctx.strokeStyle = rgba('#2a160a', 0.8);
  ctx.lineWidth = CARD_LINE * 0.6;
  polyPath(RIM)(ctx);
  ctx.stroke();
  ctx.strokeStyle = rgba(GOLD, 0.6);
  ctx.lineWidth = 1.6;
  polyPath(INNER)(ctx);
  ctx.stroke();
}

/** A pizza as seen down the shaft, made once a kind, PAD times its width: a solid from above, set out as if it were to
 *  the right of the shaft's middle (the live code turns it round the shaft, so these hold for every pizza): its
 *  shadow round it on what's below, its baked edge showing on its left (towards the deep, lit gold by it), its
 *  toppings lit from there, its far side in shade. */
const seens = C.map<string, HTMLCanvasElement>();
function seen(kind: string): HTMLCanvasElement {
  const had = seens.get(kind);
  if (had) return had;
  const S = 256;
  const D = S / PAD;
  const C = S / 2;
  const rp = D * 0.47;
  const [c, g] = makeCanvas(S, S);
  // its shadow on what's under it
  g.save();
  g.filter = 'blur(9px)';
  g.fillStyle = rgba('#0a0402', 0.6);
  g.beginPath();
  g.arc(C + 2, C + 2, rp * 1.05, 0, Math.PI * 2);
  g.fill();
  g.restore();
  // its edge: the crust's baked side, under the top and out past it towards the deep, lit by the gold from there
  const t = D * 0.06;
  const eg = g.createLinearGradient(C - rp - t, 0, C + rp, 0);
  eg.addColorStop(0, '#f0b45a');
  eg.addColorStop(0.18, '#b8682a');
  eg.addColorStop(0.6, '#7a3a12');
  eg.addColorStop(1, '#4a1e08');
  g.fillStyle = eg;
  g.beginPath();
  g.arc(C - t, C, rp * 0.985, 0, Math.PI * 2);
  g.fill();
  g.save();
  g.globalCompositeOperation = 'lighter';
  const gg = g.createRadialGradient(C - rp - t, C, 0, C - rp - t, C, rp * 0.9);
  gg.addColorStop(0, rgba(GOLD, 0.7));
  gg.addColorStop(1, rgba(GOLD, 0));
  g.fillStyle = gg;
  g.beginPath();
  g.arc(C - t, C, rp * 0.985, 0, Math.PI * 2);
  g.fill();
  g.restore();
  // (its bubbles and char along the side)
  g.fillStyle = rgba('#3a1606', 0.35);
  for (let i = 0; i < 9; i++) {
    const a = Math.PI * (0.62 + (i / 8) * 0.76);
    g.beginPath();
    g.ellipse(C - t * 0.5 + Math.cos(a) * rp, C + Math.sin(a) * rp * 0.98, t * 0.18, D * 0.012, a, 0, Math.PI * 2);
    g.fill();
  }
  // the top, its toppings' relief turned so their light comes from the deep's side
  g.save();
  g.translate(C, C);
  g.rotate(-Math.PI / 4);
  g.drawImage(reliefTop(kind), -D / 2, -D / 2, D, D);
  g.restore();
  // the deep's gold catching the crust's near rim, the far side falling into shade
  g.save();
  g.beginPath();
  g.arc(C, C, rp, 0, Math.PI * 2);
  g.clip();
  const sg = g.createLinearGradient(C - rp, 0, C + rp, 0);
  sg.addColorStop(0, rgba('#000000', 0));
  sg.addColorStop(0.5, rgba('#1a0a04', 0.08));
  sg.addColorStop(1, rgba('#1a0a04', 0.38));
  g.fillStyle = sg;
  g.fillRect(0, 0, S, S);
  g.globalCompositeOperation = 'lighter';
  g.filter = 'blur(2px)';
  g.strokeStyle = rgba(GOLD, 0.55);
  g.lineWidth = D * 0.04;
  g.beginPath();
  g.arc(C, C, rp * 0.97, Math.PI * 0.6, Math.PI * 1.4);
  g.stroke();
  g.restore();
  seens.set(kind, c);
  return c;
}

/** The kind of the pizza `label` places down the spiral (they go round in turn). */
const kindOf = (label: number) => KINDS[((label % KINDS.length) + KINDS.length) % KINDS.length];

/** How far back a pizza at depth u sits for the tilt: the top turn in front of the box, the deep with it. */
const depthAt = (u: number) => 1 - 0.3 * sig(u);

/** Pizza at depth u, drawn from its seen image: turned round the shaft with its place, the lamp's light leaving it and
 *  the deep's gold taking over the further down it is. `shift` slides it with the tilt for its depth. */
function drawPizza(ctx: Ctx, u: number, img: CanvasImageSource, alpha: number, shift?: (d: number) => [number, number]): void {
  const p = at(u);
  ctx.save();
  if (shift) ctx.translate(...shift(depthAt(u)));
  ctx.translate(p.x, p.y);
  ctx.scale(1, SQ);
  ctx.rotate(p.th);
  ctx.globalAlpha = alpha;
  const e = p.w * PAD;
  ctx.drawImage(img, -e / 2, -e / 2, e, e);
  const rr = p.w * 0.47;
  const d = dimAt(u);
  if (d > 0.01) {
    ctx.globalAlpha = d * alpha;
    ctx.fillStyle = DIM;
    ctx.beginPath();
    ctx.arc(0, 0, rr, 0, Math.PI * 2);
    ctx.fill();
  }
  const g = goldAt(u);
  if (g > 0.01) {
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = g * alpha;
    ctx.fillStyle = DEEP_GOLD;
    ctx.beginPath();
    ctx.arc(0, 0, rr * 1.06, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** The deep part of the spiral (from UD − 2 on, one kind), at rest. */
function deepCoil(ctx: Ctx): void {
  const img = seen(KINDS[0]);
  for (let u = UMAX; u >= UD - 2; u--) drawPizza(ctx, u, img, 1);
}
const DEEP_R = (RAD + (PW * PAD) / 2) * sig(UD - 2) + 6;
const DEEP_BOX: Box = { x: V[0] - DEEP_R, y: V[1] - DEEP_R, w: DEEP_R * 2, h: DEEP_R * 2 };

/** The spiral `f` of a step on (0…1) and `turned` whole steps on (the kinds go round with their pizzas): the deep part,
 *  then the top turns from the deepest up, then the deep's glow over them. */
function coil(ctx: Ctx, f: number, turned: number, img: (kind: string) => CanvasImageSource, deep: (ctx: Ctx, f: number) => void, shift?: (d: number) => [number, number], breath = 0): void {
  deep(ctx, f);
  for (let n = UD - 1; n >= -2; n--) {
    const u = n + f;
    const a = inAt(u) * outAt(u);
    if (a <= 0.004) continue;
    drawPizza(ctx, u, img(kindOf(n - turned)), a, shift);
  }
  ctx.save();
  if (shift) ctx.translate(...shift(1));
  glowFast(ctx, V[0], V[1], 90, GOLD, 0.3 + breath * 0.08);
  glowFast(ctx, V[0], V[1], 30, '#fff4d0', 0.55 + breath * 0.12);
  ctx.restore();
}

/** Where each kind's pizza is baked (anywhere in the frame: only the live code draws them): as big as the top turn
 *  shows them, so they're never stretched. */
const KIND_BOX = (i: number): Box => ({ x: 8 + (i % 3) * 182, y: 230 + Math.floor(i / 3) * 182, w: 180, h: 180 });

export const BOTTOMLESS_CARD: CardSceneSpec = {
  id: 'bottomless',
  frame: 'full',
  motion: 'tilt',
  focus: { x: 280, y: 214, r: 104 },
  textures: ['wood', 'paper'],
  budget: 4.25 * 1048576,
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
    {
      // the spiral at rest (the still's; live, the top drawing turns it)
      id: 'coil', stillOnly: true,
      depth: 0.85,
      motion: 'sprite',
      box: { x: INNER[3][0], y: INNER[0][1], w: INNER[2][0] - INNER[3][0], h: INNER[2][1] - INNER[0][1] },
      draw(ctx) {
        coil(ctx, 0, 0, seen, deepCoil);
      },
    },
    // what the live code draws the spiral from: its deep part, and each kind's pizza
    { id: 'deep', depth: 1, motion: 'sprite', liveOnly: true, box: DEEP_BOX, draw: deepCoil },
    ...KINDS.map((kind, i) => ({
      id: `k${i}`,
      motion: 'sprite' as const,
      liveOnly: true,
      box: KIND_BOX(i),
      draw(ctx: Ctx) {
        const b = KIND_BOX(i);
        ctx.drawImage(seen(kind), b.x, b.y, b.w, b.h);
      },
    })),
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'full' }, 0.02, '#ffd8a0', 0.08, SPLIT),
  shade: cardVignette({ frame: 'full' }, 0.6, '#0a0406', 0.42),
};

/** Seconds a pizza takes to sink one place down the spiral (it turns DTH as it does). */
const STEP = 0.95;

/** The card's loop (s): ten steps; every motion in it comes round exactly (seamless). */
const LOOP = 9.5;
const w = (rate: number) => loopRate(LOOP, rate);

registerCardScene(BOTTOMLESS_CARD, (k) => {
  const still = k.sprite('coil');
  still.visible = k.calm;
  const imgs = new Map(KINDS.map((kind, i) => [kind as string, k.image(`k${i}`).img]));
  const dp = k.image('deep');
  // (the deep turned and shrunk round the shaft's middle by g of a step, in the spiral's own unsquashed frame)
  const deepAt = (ctx: Ctx, g: number, a: number) => {
    ctx.save();
    ctx.translate(...k.shift(1));
    ctx.translate(V[0], V[1]);
    ctx.scale(1, SQ);
    ctx.rotate(g * DTH);
    ctx.scale(Q ** g, Q ** g);
    ctx.scale(1, 1 / SQ);
    ctx.translate(-V[0], -V[1]);
    ctx.globalAlpha = a;
    ctx.drawImage(dp.img, dp.box.x, dp.box.y, dp.box.w, dp.box.h);
    ctx.restore();
  };
  // the deep part f of a step on, and over it, fading up as the step goes, the same deep a step back (each pizza's
  // light baked for the place it's coming to): at the step's end it's the deep at rest, so the next step starts from
  // exactly what this one ends on (no pulse in its light once a step)
  const deep = (ctx: Ctx, f: number) => {
    deepAt(ctx, f, 1);
    if (f > 0) deepAt(ctx, f - 1, f);
  };
  const fx = liveAll(
    spiralLive({ x: V[0], y: V[1], rx: 200, ry: 200 * SQ, n: 30, turns: 0.9, col: GOLD, life: [3, 5], size: 1.8 }),
    twinkles({ x: 280, y: 214, rx: 215, ry: 190, every: [0.25, 0.6], size: [3, 6], col: '#fff0c0' }),
  );
  let breath = 0;
  return {
    loop: LOOP,
    update(dt, t) {
      fx.update(dt, k.calm);
      // (reduced motion: the still's spiral, at rest)
      still.visible = k.calm;
      breath = Math.sin(t * w(1.3)) * 0.5 + Math.sin(t * w(2.9)) * 0.2;
    },
    draw(ctx, t) {
      if (!k.calm) {
        const steps = t / STEP;
        const turned = Math.floor(steps);
        coil(ctx, steps - turned, turned, (kind) => imgs.get(kind)!, deep, k.shift, breath);
      }
      fx.draw(ctx, t);
    },
  };
});
