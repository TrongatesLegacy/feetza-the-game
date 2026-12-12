// Pizza Party's card (Legendary: full art, layered, tilting). The concept gate's pick (run 8, "the bouncy castle"): a
// summer garden party at dusk, seen from the open front of a bouncy castle, low, looking in across its floor. Its
// inflated pillars with their turret crowns and domes stand against the apple trees, fairy lights strung between
// them; netting between the pillars shows the lawn and the sunset behind. Three pizzas in party hats bounce on the
// glossy blue floor. Barefoot Bob's foot comes down out of the sky over the middle one, winds up and stomps: the middle pie squashes
// flat into a dip in the floor (half the stomp), the floor heaves and a ripple runs out across it (its seams riding
// the wave), reaches the two neighbours and flings them up, half as high (the stomp shared: half on the middle pie, a quarter on each neighbour); the castle shudders, the
// middle pie's hat flies off and comes back down on it, confetti. Everyone bounces, settles, and bounces on.
//
// Far to near: the sky (1), the garden and its trees (0.85), the fairy lights (0.8), the castle's back (0.6, a sprite:
// it shudders), the floor, its sill and the lawn in front of it (0.4); live (0.4): the floor's seams and the wave's light,
// the pies and their hats, Bob and his reflection, the balloons, confetti, the lights twinkling. Reduced motion: the still (the
// stomp: the middle pie flattened in its dip, the ripple on its way out, the neighbours lifting).
//
// One loop, 6 s: bouncing; Bob comes down and winds up; the stomp; the ripple; the neighbours flung; the bounce; settling.

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { loopRate } from '../../art/scene/cardLive';
import { SPLIT, glowAt, glowFast } from '../../art/scene/kit';
import { lay, noiseMask } from '../../art/scene/paint';
import { skyFill, stars } from '../../art/scene/sky';
import { type RGB, skyEnv, tubeH, vinyl } from '../../art/scene/vinyl';
import { vnoise } from '../../art/style/kit';
import { STANCES } from '../../art/style/figure';
import { type Ctx, makeCanvas, mix, rgba, rng } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';
import { footIn, pizzaSolid } from './cardBits';
import { partyHat } from './cardKitchen';
import { cardCache } from '../../art/scene/cardCache';

const C = cardCache('pizzaparty');

const W = 560;
const H = 600;
const LOOP = 6;
const w = (rate: number) => loopRate(LOOP, rate);
const sat = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const sstep = (a: number, b: number, x: number) => {
  const t = sat((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const rgbOf = (h: string): RGB => {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

// ——— the castle's ground plane: x right, z away (1 at the card's foot), heights in the same units ———

const VPX = 280;
const HOR = 100;
const K = 460;
const gy = (z: number) => HOR + K / z;
const gx = (X: number, z: number) => VPX + (X * K) / z;
/** Floor z under a screen y. */
const zAt = (y: number) => K / Math.max(1, y - HOR);
/** The back wall's depth, the pies' depth, the sill's. */
const ZB = 4;
const ZP = 2.8;
const BACK_Y = gy(ZB);
const SILL_Y = 512;
/** The pillars across the back (x on the card), their body's radius. */
const PILLARS = [-2.15, -0.95, 0.95, 2.15].map((X) => gx(X, ZB));
const PR = 27;
const PIL_TOP = 92;
const CROWN_TOP = 66;
const MERLON_TOP = 54;
const DOME_TOP = 4;
const RAIL_Y = 104;
const BOLSTER = { y: BACK_Y - 19, r: 19 };

/** The three pies (pepperoni in the middle), across the floor at ZP. */
const PIES = [
  { X: -1.0, id: 'margherita', hat: '#3ab0e8', stripe: '#fff4d8' },
  { X: 0, id: 'pepperoni', hat: '#e8344a', stripe: '#ffe27a' },
  { X: 1.0, id: 'margherita', hat: '#58c85a', stripe: '#fff4d8' },
];
const PIE_W = 0.8 * (K / ZP);
const PARTY = ['#e8344a', '#ffc83a', '#3ab0e8', '#58c85a', '#b85ae8', '#ff8a2a'];

// ——— the timeline ———

const T = { wind: 1.35, drop: 1.72, hit: 1.9 };
/** How fast the ripple runs out over the floor (world units a second). */
const SPEED = 3;

/** The stomp's wave in the floor at (X, z): the dip under the middle pie springing back, and a ripple running out
 *  (world units up). Nothing before the stomp, nothing by the loop's end. */
function wave(X: number, z: number, t: number): number {
  // (the castle never quite still: a slow swell rolling through the floor as the pies bounce)
  const swell = 0.012 * Math.sin(X * 2.1 + t * w(2.1)) * Math.sin(z * 1.6 - t * w(1.05));
  return swell + stomp(X, z, t);
}
function stomp(X: number, z: number, t: number): number {
  const tau = t - T.hit;
  if (tau <= 0) return 0;
  const end = 1 - sstep(3.2, 3.9, tau);
  const d = Math.hypot(X, (z - ZP) * 1.1);
  const spring = tau < 0.09 ? tau / 0.09 : Math.exp(-(tau - 0.09) * 2.6) * Math.cos((tau - 0.09) * 8.5);
  const dip = -0.26 * Math.exp(-((d / 0.42) ** 2)) * spring;
  const R = SPEED * tau;
  const amp = 0.16 * Math.exp(-tau * 1.1) * sat(tau / 0.12);
  const ring = amp * (Math.exp(-(((d - R) / 0.2) ** 2)) - 0.6 * Math.exp(-(((d - R + 0.36) / 0.18) ** 2)));
  // (a second, smaller ring as the dip rebounds)
  const R2 = SPEED * (tau - 0.45);
  const ring2 = tau > 0.45 ? 0.04 * Math.exp(-(tau - 0.45) * 1.2) * Math.exp(-(((d - R2) / 0.2) ** 2)) : 0;
  return (dip + ring + ring2) * end;
}

/** A pie at its moment: lifted (world units), squashed (0 … 1), how far its hat is off it (0 on … 1 at the top of its
 *  flight), its hat's spin. */
function pieAt(i: number, t: number): { lift: number; squash: number; hat: number; spin: number } {
  const tau = t - T.hit;
  const hop = (a: number, b: number, h: number) => (tau > a && tau < b ? h * Math.sin(((tau - a) / (b - a)) * Math.PI) : 0);
  const land = (at: number, s: number) => s * Math.max(0, 1 - Math.abs(tau - at) / 0.08);
  // idle: little hops on the castle's give, each its own phase, stilled round the stomp
  const calmAround = 1 - sstep(-0.5, -0.2, tau) * (1 - sstep(2.2, 3.0, tau));
  const idle = Math.max(0, Math.sin(t * w(8.4) + i * 2.1)) ** 1.5 * 0.035 * calmAround;
  if (i === 1) {
    const lift = hop(0.38, 1.05, 0.7) + hop(1.08, 1.46, 0.16) + hop(1.48, 1.7, 0.05);
    const flat = tau > 0 && tau < 0.42 ? (tau < 0.06 ? tau / 0.06 : 1 - sstep(0.24, 0.42, tau)) * 0.7 : 0;
    const squash = flat + land(1.06, 0.26) + land(1.47, 0.1);
    // (its hat flung off at the stomp, up and over, back on it as it lands the last time)
    const hu = tau > 0 && tau < 1.6 ? sat(tau / 1.6) : 0;
    return { lift: lift + idle, squash, hat: hu, spin: hu * Math.PI * 4 };
  }
  // the neighbours: the ripple reaches them (the floor's wave lifts them with it), then they're flung half as high
  const lift = hop(0.34, 0.92, 0.35) + hop(0.95, 1.24, 0.08);
  const squash = land(0.32, 0.26) + land(0.93, 0.14);
  return { lift: lift + idle, squash, hat: 0, spin: 0 };
}

/** Bob: his sole's height over the middle pie (screen units up from its top) and his stance. */
function bobAt(t: number): { y: number; stomp: boolean; stretch: number } {
  const tau = t - T.hit;
  const hover = 62;
  const gone = 440;
  const bob = Math.sin(t * w(3.2)) * 4;
  // coming down into the card from above (from 5.0 s round the loop's end to 0.75 s), settling into a hover
  const inU = t >= 5 ? (t - 5) / 1.75 : t < 0.75 ? (t + 1) / 1.75 : -1;
  if (inU >= 0) {
    const e = 1 - Math.pow(1 - inU, 3);
    const settle = Math.sin(sat((inU - 0.7) / 0.3) * Math.PI) * 8;
    return { y: gone + (hover - gone) * e - settle, stomp: false, stretch: 0 };
  }
  if (t < T.wind) return { y: hover + bob * sstep(0.75, 1.0, t), stomp: false, stretch: 0 };
  if (t < T.drop) {
    // the wind-up: up, stretched, toes spread
    const u = sstep(T.wind, T.drop, t);
    return { y: hover + bob * (1 - u) + 30 * Math.sin(u * Math.PI * 0.5), stretch: u, stomp: false };
  }
  if (tau < 0) {
    // the drop: eased in, faster and faster
    const u = (t - T.drop) / (T.hit - T.drop);
    return { y: (hover + 30) * (1 - u * u), stretch: 1 - u, stomp: false };
  }
  // in the dip, then thrown up by the castle and away off the top of the card
  const sink = tau < 0.4 ? -Math.sin((tau / 0.4) * Math.PI * 0.5) * 10 * (1 - sstep(0.3, 0.4, tau)) : 0;
  const u = sat((tau - 0.36) / 1.1);
  const up = tau > 0.36 ? gone * (1 - Math.pow(1 - u, 2.2)) : 0;
  return { y: Math.max(0, sink + up), stomp: tau < 0.42, stretch: tau > 0.36 ? 0.6 * Math.sin(u * Math.PI) : 0 };
}

// ——— the world ———

/** The dusk sky over the garden: violet overhead, the sunset low behind the castle, a few stars. */
function sky(ctx: Ctx, r: () => number): void {
  skyFill(ctx, { x: 0, y: 0, w: W, h: HOR + 60 }, [
    [0, '#1c1c4e'],
    [0.35, '#4a3270'],
    [0.62, '#a8507a'],
    [0.82, '#f08a5a'],
    [1, '#ffcf8a'],
  ]);
  stars(ctx, r, { x: 0, y: 0, w: W, h: 50 }, 18);
  glowAt(ctx, 230, HOR + 10, 260, '#ffb070', 0.5, 0.4);
  glowAt(ctx, 230, HOR + 4, 90, '#fff0c0', 0.55, 0.5);
  // thin cloud streaks lit from under by the set sun
  for (let i = 0; i < 7; i++) {
    const y = 26 + r() * 60;
    const x = r() * W;
    const wd = 90 + r() * 160;
    ctx.fillStyle = rgba(mix('#6a3a6a', '#ffb88a', sat((y - 20) / 70)), 0.35 + r() * 0.2);
    ctx.beginPath();
    ctx.ellipse(x, y, wd / 2, 2 + r() * 3, -0.02, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = rgba('#ffd0a0', 0.25);
    ctx.beginPath();
    ctx.ellipse(x + 6, y + 1.5, wd * 0.4, 1, -0.02, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** One apple tree: a trunk, a crown of leaf clusters (dark against the sky, warm where the lights catch them), apples. */
function tree(ctx: Ctx, r: () => number, cx: number, cy: number, rad: number, base: number): void {
  // trunk and a couple of limbs
  ctx.strokeStyle = '#2a1a22';
  ctx.lineCap = 'round';
  ctx.lineWidth = rad * 0.16;
  ctx.beginPath();
  ctx.moveTo(cx + rad * 0.05, base);
  ctx.quadraticCurveTo(cx - rad * 0.12, (base + cy) / 2, cx, cy + rad * 0.2);
  ctx.stroke();
  ctx.lineWidth = rad * 0.07;
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(cx, cy + rad * 0.35);
    ctx.quadraticCurveTo(cx + s * rad * 0.3, cy + rad * 0.1, cx + s * rad * 0.55, cy - rad * 0.05);
    ctx.stroke();
  }
  // the crown: many clusters, far ones darker, each lit on its underside by the lights and rimmed by the sunset
  for (let i = 0; i < 150; i++) {
    const a = r() * Math.PI * 2;
    const d = Math.sqrt(r()) * rad;
    const x = cx + Math.cos(a) * d * 1.15;
    const y = cy + Math.sin(a) * d * 0.72;
    const s = rad * (0.1 + r() * 0.12);
    const low = sat((y - cy) / rad + 0.4);
    const g = ctx.createRadialGradient(x - s * 0.2, y + s * 0.3, 0, x, y, s);
    g.addColorStop(0, mix('#3a4a2a', '#8a7a3a', low * 0.6));
    g.addColorStop(0.7, mix('#1e2a24', '#3a3424', low * 0.5));
    g.addColorStop(1, rgba('#141c1e', 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(x, y, s, s * 0.8, r() * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  // leaves against the sky at the crown's edge (small, dark, lit at their tips)
  for (let i = 0; i < 160; i++) {
    const a = r() * Math.PI * 2;
    const x = cx + Math.cos(a) * rad * (1.05 + r() * 0.12) * 1.1;
    const y = cy + Math.sin(a) * rad * (0.95 + r() * 0.1) * 0.7;
    ctx.fillStyle = r() < 0.2 ? rgba('#ffb87a', 0.4) : rgba('#16201e', 0.9);
    ctx.beginPath();
    ctx.ellipse(x, y, 2.4, 1.3, r() * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  // apples, lit warm on their lower side
  for (let i = 0; i < 16; i++) {
    const a = r() * Math.PI * 2;
    const d = Math.sqrt(r()) * rad * 0.9;
    const x = cx + Math.cos(a) * d * 1.1;
    const y = cy + Math.sin(a) * d * 0.7;
    const s = 3 + r() * 1.6;
    const g = ctx.createRadialGradient(x - s * 0.3, y + s * 0.3, 0, x, y, s);
    g.addColorStop(0, '#ff7a52');
    g.addColorStop(0.6, '#b8282a');
    g.addColorStop(1, '#4a0e18');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, s, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** The garden behind the castle: a hedge and the house's lit window far off, the lawn running to it, two apple trees. */
function garden(ctx: Ctx, r: () => number): void {
  // the lawn, going away to the hedge, the sunset on it far off
  const lg = ctx.createLinearGradient(0, HOR, 0, BACK_Y);
  lg.addColorStop(0, '#6a5a4a');
  lg.addColorStop(0.15, '#3a4a32');
  lg.addColorStop(1, '#1e2a1e');
  ctx.fillStyle = lg;
  ctx.fillRect(0, HOR - 2, W, BACK_Y - HOR + 4);
  lay(ctx, noiseMask(9, 21, { cover: 0.5, soft: 0.4, col: '#121a12' }), { x: 0, y: HOR + 6, w: W, h: BACK_Y - HOR }, 0.5);
  // the hedge along the far edge, and a house's window and a lantern on the terrace
  ctx.fillStyle = '#1a2018';
  ctx.beginPath();
  ctx.moveTo(0, HOR + 4);
  for (let x = 0; x <= W; x += 8) ctx.lineTo(x, HOR - 6 - Math.abs(Math.sin(x * 0.07)) * 5 - r() * 3);
  ctx.lineTo(W, HOR + 6);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = rgba('#ffb070', 0.35);
  for (let x = 0; x <= W; x += 6) ctx.fillRect(x, HOR - 7 - Math.abs(Math.sin(x * 0.07)) * 5, 3, 1);
  // the trees, left and right, their trunks standing on the lawn behind the castle
  tree(ctx, r, 70, 42, 108, 158);
  tree(ctx, r, 492, 30, 118, 150);
  tree(ctx, r, 300, 64, 60, 132);
  // strings of lights wound through the trees: warm points (out of focus, they bloom into discs)
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const [cx, cy, rad, n] of [
    [70, 42, 100, 26],
    [492, 30, 110, 28],
    [300, 64, 55, 12],
  ] as [number, number, number, number][]) {
    for (let i = 0; i < n; i++) {
      const a = r() * Math.PI * 2;
      const d = Math.sqrt(r()) * rad;
      const x = cx + Math.cos(a) * d * 1.1;
      const y = cy + Math.sin(a) * d * 0.7;
      const col = BULB_COLS[i % BULB_COLS.length];
      glowAt(ctx, x, y, 7 + r() * 5, col, 0.5, 1);
      ctx.fillStyle = rgba(mix(col, '#ffffff', 0.4), 0.8);
      ctx.beginPath();
      ctx.arc(x, y, 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

/** Paint something on a canvas of its own and lay it in out of focus (blurred `px` units). */
function blurred(ctx: Ctx, px: number, paint: (g: Ctx) => void): void {
  const m = ctx.getTransform();
  const [c, g] = makeCanvas(ctx.canvas.width, ctx.canvas.height);
  g.setTransform(m);
  paint(g);
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.filter = `blur(${px * Math.hypot(m.a, m.b)}px)`;
  ctx.drawImage(c, 0, 0);
  ctx.restore();
}

// ——— fairy lights ———

/** The strings of lights: each a swag between two points (sag), and its bulbs along it. */
const STRINGS: { a: [number, number]; b: [number, number]; sag: number; n: number }[] = [
  { a: [-10, 40], b: [PILLARS[1], CROWN_TOP + 4], sag: 26, n: 9 },
  { a: [PILLARS[1], CROWN_TOP + 4], b: [PILLARS[2], CROWN_TOP + 4], sag: 30, n: 11 },
  { a: [PILLARS[2], CROWN_TOP + 4], b: [W + 10, 30], sag: 24, n: 9 },
  { a: [20, 6], b: [200, 30], sag: 18, n: 7 },
  { a: [340, 26], b: [550, 10], sag: 16, n: 8 },
];
const BULB_COLS = ['#fff2c0', '#ffd27a', '#ff9a6a', '#fff2c0', '#a8e0ff', '#ffe08a'];
const swag = (s: (typeof STRINGS)[number], u: number): [number, number] => [s.a[0] + (s.b[0] - s.a[0]) * u, s.a[1] + (s.b[1] - s.a[1]) * u + Math.sin(u * Math.PI) * s.sag];
const BULBS: { x: number; y: number; col: string; far: boolean }[] = STRINGS.flatMap((s, si) =>
  Array.from({ length: s.n }, (_, i) => {
    const [x, y] = swag(s, (i + 0.5) / s.n);
    return { x, y: y + 3, col: BULB_COLS[(i + si * 2) % BULB_COLS.length], far: si >= 3 };
  }),
);
function lights(ctx: Ctx): void {
  for (const s of STRINGS) {
    ctx.strokeStyle = rgba('#1a1418', 0.85);
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let u = 0; u <= 1.001; u += 0.05) ctx.lineTo(...swag(s, u));
    ctx.stroke();
  }
  for (const b of BULBS) {
    const s = b.far ? 0.7 : 1;
    glowAt(ctx, b.x, b.y, 16 * s, b.col, 0.45, 1);
    ctx.fillStyle = mix(b.col, '#ffffff', 0.5);
    ctx.beginPath();
    ctx.ellipse(b.x, b.y, 2 * s, 2.8 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

// ——— the castle ———

/** Its back: the bolster along the floor's far edge, the rail between the pillars (vinyl), the netting. */
function castleBack(ctx: Ctx): void {
  const env = skyEnv('#5a4a8a', '#ffb88a', '#2a3a2a', '#fff0c0', -0.2);
  const look = { light: [-0.5, -0.55, 0.68] as [number, number, number], lightCol: '#ffe8c8', lightA: 0.85, ambient: '#6a5a9a', ambientA: 0.55, env, gloss: 0.6, shine: 50, specA: 0.7, rim: [0.2, -0.6, -0.75] as [number, number, number], rimCol: '#ffc890', rimA: 0.7 };
  const red = rgbOf('#d8262a');
  const yel = rgbOf('#ffc21a');
  // the netting between the pillars: a diamond mesh, sagging a little, dark, the light through it
  ctx.save();
  ctx.strokeStyle = rgba('#141018', 0.75);
  ctx.lineWidth = 0.9;
  for (let i = 0; i < PILLARS.length - 1; i++) {
    const x0 = PILLARS[i] + PR - 2;
    const x1 = PILLARS[i + 1] - PR + 2;
    const y0 = RAIL_Y + 4;
    const y1 = BOLSTER.y - 6;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x0, y0, x1 - x0, y1 - y0);
    ctx.clip();
    const step = 9;
    for (let d = -(y1 - y0); d < x1 - x0 + (y1 - y0); d += step) {
      ctx.beginPath();
      ctx.moveTo(x0 + d, y0);
      ctx.lineTo(x0 + d + (y1 - y0), y1);
      ctx.moveTo(x0 + d, y1);
      ctx.lineTo(x0 + d + (y1 - y0), y0);
      ctx.stroke();
    }
    ctx.restore();
    // the net's binding along its edges
    ctx.strokeStyle = rgba('#e8e0d8', 0.55);
    ctx.lineWidth = 1.6;
    ctx.strokeRect(x0, y0, x1 - x0, y1 - y0);
    ctx.strokeStyle = rgba('#141018', 0.75);
    ctx.lineWidth = 0.9;
  }
  ctx.restore();
  // the bolster along the back and the rail between the pillars
  vinyl(ctx, { x: 0, y: RAIL_Y - 10, w: W, h: BACK_Y - RAIL_Y + 12 }, (x, y) => {
    const v = (y - BOLSTER.y) / BOLSTER.r;
    if (Math.abs(v) < 1.05) {
      const seam = Math.max(0, 1 - Math.abs(((x + 20) % 46) - 23) / 2.6);
      const hh = tubeH(v, BOLSTER.r) * (1 - 0.12 * seam);
      return { a: sat((1 - Math.abs(v)) * BOLSTER.r + 0.5), col: yel, h: hh, ao: 1 - 0.35 * seam - 0.3 * sat(v) };
    }
    const vr = (y - RAIL_Y) / 7;
    if (Math.abs(vr) < 1.1 && x > PILLARS[0] && x < PILLARS[3]) return { a: sat((1 - Math.abs(vr)) * 7 + 0.5), col: red, h: tubeH(vr, 7), ao: 1 };
    return null;
  }, look);
}

/** The pillars: inflated columns pinched into rings, a crown with merlons, an onion dome with gores, a finial. */
function pillars(ctx: Ctx): void {
  const env = skyEnv('#5a4a8a', '#ffb88a', '#2a3a2a', '#fff0c0', -0.2);
  const cols = [rgbOf('#d8262a'), rgbOf('#ffc21a'), rgbOf('#2a6ad8')];
  for (let pi = 0; pi < PILLARS.length; pi++) {
    const cx = PILLARS[pi];
    const bodyA = pi % 2 ? cols[1] : cols[0];
    const bodyB = pi % 2 ? cols[0] : cols[1];
    vinyl(ctx, { x: cx - PR * 1.3, y: DOME_TOP - 8, w: PR * 2.6, h: BACK_Y - DOME_TOP + 10 }, (x, y) => {
      const u = x - cx;
      let rr = 0;
      let col = bodyA;
      let ao = 1;
      if (y > PIL_TOP) {
        // the body: rings pinched every 30 units, alternating colours, darker at the foot
        const seg = (BACK_Y - y) / 30;
        const f = seg - Math.floor(seg);
        const pinch = Math.max(0, 1 - Math.min(f, 1 - f) / 0.12);
        rr = PR * (1 - 0.07 * pinch);
        col = Math.floor(seg) % 2 ? bodyB : bodyA;
        ao = 1 - 0.3 * pinch - 0.4 * sat((y - BACK_Y + 16) / 16);
      } else if (y > CROWN_TOP) {
        // the crown: wider, its bottom rolled in
        const f = (y - CROWN_TOP) / (PIL_TOP - CROWN_TOP);
        rr = PR * (1.22 - 0.2 * Math.pow(sat((f - 0.75) / 0.25), 2));
        col = cols[2];
        ao = 1 - 0.25 * sat((f - 0.8) / 0.2);
      } else if (y > MERLON_TOP) {
        // the merlons: three teeth across the front (and the gaps between)
        const q = (u / (PR * 1.22) + 1) * 2.5;
        const fr = q - Math.floor(q);
        const tooth = Math.floor(q) % 2 === 0;
        if (!tooth) return null;
        const top = MERLON_TOP + Math.pow(Math.abs(fr - 0.5) * 2, 3) * 4;
        if (y < top) return null;
        rr = PR * 1.22;
        col = cols[2];
      } else if (y > DOME_TOP) {
        // the dome: an onion, gored in two colours, a finial on top
        const s = (MERLON_TOP - y) / (MERLON_TOP - DOME_TOP);
        rr = PR * 1.05 * Math.sin(Math.PI * Math.pow(s, 0.85)) * (1 + 0.25 * (1 - s)) * (s < 0.15 ? 0.82 + s * 1.2 : 1);
        if (s > 0.92) rr = Math.max(rr, 3.2);
        const gore = Math.floor((Math.asin(Math.max(-1, Math.min(1, u / Math.max(1, rr)))) / Math.PI + 0.5) * 6);
        col = s > 0.92 ? rgbOf('#ffd84a') : gore % 2 ? cols[0] : cols[1];
        ao = 1 - 0.3 * sat(1 - s / 0.12);
      }
      if (rr <= 0) return null;
      const a = sat(rr - Math.abs(u) + 0.5);
      if (a <= 0) return null;
      return { a, col, h: tubeH(u / rr, rr, 0.15), ao };
    }, { light: [-0.5, -0.55, 0.68], lightCol: '#ffe8c8', lightA: 0.85, ambient: '#6a5a9a', ambientA: 0.55, env, gloss: 0.6, shine: 50, specA: 0.75, rim: [0.25, -0.6, -0.75], rimCol: '#ffc890', rimA: 0.8 });
  }
}

// ——— the floor ———

/** The floor's vinyl, lit, with the wave's shape at time t (the still's moment) or flat (the live base). */
function floor(ctx: Ctx, t: number | null): void {
  const env = (up: number, side: number): RGB => {
    // (what the floor sees: the castle's red and yellow low down, the dusk sky above)
    if (up < 0.18) return [210 + side * 20, 90, 60];
    return up < 0.45 ? [240, 150, 110] : [110, 90, 160];
  };
  const blue = rgbOf('#2c66d8');
  vinyl(ctx, { x: 0, y: BACK_Y - 1, w: W, h: SILL_Y - BACK_Y + 8 }, (x, y) => {
    const z = zAt(y);
    const X = ((x - VPX) * z) / K;
    const th = Math.atan((y - HOR) / K);
    // a few broad wrinkles, the vinyl's sheen varying
    const wr = 0.9 * (vnoise(X * 3, z * 2.2, 5) - 0.5) * (K / z) * 0.01;
    // each panel between the seams blown up into a pillow
    const pu = cellOf(X, CELL_X);
    const pv = cellOf(z, CELL_Z);
    const puff = 0.075 * Math.pow(Math.sin(Math.PI * pu), 0.55) * Math.pow(Math.sin(Math.PI * pv), 0.55) * (K / z);
    const hw = t === null ? 0 : wave(X, z, t) * (K / z);
    const ao = (1 - 0.45 * sat(1 - (y - BACK_Y) / 26)) * (1 - 0.35 * sat((y - SILL_Y + 20) / 20));
    const tint = 0.92 + 0.16 * vnoise(X * 1.3, z * 0.9, 9);
    return { a: sat(y - BACK_Y + 1), col: [blue[0] * tint, blue[1] * tint, blue[2] * tint], h: wr + hw + puff, n: [0, -Math.cos(th), Math.sin(th)], ao: ao * (0.82 + 0.18 * Math.min(1, puff / 3)) };
  }, { light: [-0.45, -0.7, 0.55], lightCol: '#ffe8c8', lightA: 0.8, ambient: '#5a5a9a', ambientA: 0.5, env, gloss: 0.35, shine: 12, specA: 0.45 });
}

/** Where v falls between the nearest two of `at` (ascending; 0 … 1). */
function cellOf(v: number, at: number[]): number {
  for (let i = 0; i < at.length - 1; i++) if (v >= at[i] && v <= at[i + 1]) return (v - at[i]) / (at[i + 1] - at[i]);
  return 0.5;
}

/** Everything over the floor (the sky, the garden, the lights, the castle) reflected in its gloss: upside down about
 *  the back wall's foot (where the castle stands, so its pillars run straight down into their reflections), strong at
 *  the grazing far end, blurring and fading towards us; then the floor's own colour over it, darker near us. */
function floorReflection(ctx: Ctx, upper: HTMLCanvasElement): void {
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, BACK_Y, W, SILL_Y - BACK_Y);
  ctx.clip();
  // (in bands: each further from the line blurrier and fainter)
  const bands = [
    [0, 70, 0.3, 1.8],
    [70, 150, 0.18, 3],
    [150, 230, 0.1, 4],
    [230, 300, 0.05, 5],
  ];
  for (const [a, b, al, bl] of bands) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, BACK_Y + a, W, b - a + 1);
    ctx.clip();
    ctx.translate(0, BACK_Y * 2);
    ctx.scale(1, -1);
    ctx.globalAlpha = al;
    ctx.filter = `blur(${bl * (Math.hypot(ctx.getTransform().a, ctx.getTransform().b) || 1)}px)`;
    ctx.drawImage(upper, 0, 0, W, BACK_Y);
    ctx.restore();
  }
  ctx.filter = 'none';
  ctx.restore();
  // the vinyl's own blue through it, more of it near us (less grazing), and the dusk falling off towards us
  const g = ctx.createLinearGradient(0, BACK_Y, 0, SILL_Y);
  g.addColorStop(0, rgba('#1e4ab8', 0.1));
  g.addColorStop(0.5, rgba('#1e4ab8', 0.3));
  g.addColorStop(1, rgba('#0e2470', 0.55));
  ctx.fillStyle = g;
  ctx.fillRect(0, BACK_Y, W, SILL_Y - BACK_Y);
}

/** The seams stitched across and along the floor, riding the wave at time t. */
const SEAM_Z = [3.55, 3.1, 2.65, 2.2, 1.8, 1.45, 1.18];
const SEAM_X = [-2.5, -1.9, -1.3, -0.65, 0, 0.65, 1.3, 1.9, 2.5];
/** The panels' edges, ascending (the pillows between them). */
const CELL_X = [-3.1, ...SEAM_X, 3.1];
const CELL_Z = [1, ...SEAM_Z.slice().reverse(), ZB];
function seams(ctx: Ctx, t: number): void {
  const pt = (X: number, z: number): [number, number] => [gx(X, z), gy(z) - wave(X, z, t) * (K / z)];
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, BACK_Y + 1, W, SILL_Y - BACK_Y - 4);
  ctx.clip();
  ctx.lineCap = 'round';
  // (a seam: the soft valley between two pillows, and its stitching, a dashed thread along it)
  const line = (pts: [number, number][], wd: number) => {
    const path = new Path2D();
    for (const p of pts) path.lineTo(p[0], p[1]);
    ctx.strokeStyle = rgba('#081238', 0.22);
    ctx.lineWidth = wd * 2.6;
    ctx.stroke(path);
    ctx.strokeStyle = rgba('#06102e', 0.45);
    ctx.lineWidth = wd * 0.9;
    ctx.stroke(path);
    ctx.setLineDash([wd * 1.6, wd * 1.4]);
    ctx.strokeStyle = rgba('#e8f0ff', 0.4);
    ctx.lineWidth = Math.max(0.5, wd * 0.35);
    ctx.stroke(path);
    ctx.setLineDash([]);
  };
  for (const z of SEAM_Z) {
    const pts: [number, number][] = [];
    for (let X = -3.2; X <= 3.2; X += 0.1) pts.push(pt(X, z));
    line(pts, Math.max(0.8, 3.2 / z));
  }
  for (const X of SEAM_X) {
    const pts: [number, number][] = [];
    for (let z = ZB; z >= 1.05; z -= 0.08) pts.push(pt(X, z));
    line(pts, 1.4);
  }
  ctx.restore();
}

/** The wave's light on the floor: its slopes facing the lamp brighter, away darker, a glint along the crest (soft
 *  light over the vinyl, worked out on a small grid and drawn up). */
const shadeCv = C.slot<[HTMLCanvasElement, Ctx]>();
const shadeImg = C.slot<ImageData>();
function waveLight(ctx: Ctx, t: number): void {
  const tau = t - T.hit;
  if (tau <= 0 || tau > 3.9) return;
  // (a coarse grid, drawn up smooth; its pixels kept from frame to frame)
  const gw = 72;
  const gh = 40;
  if (!shadeCv.v) {
    shadeCv.v = makeCanvas(gw, gh);
    shadeImg.v = shadeCv.v[1].createImageData(gw, gh);
  }
  const [cv, cx] = shadeCv.v;
  const img = shadeImg.v!;
  const d = img.data;
  const y0 = BACK_Y;
  const y1 = SILL_Y;
  for (let j = 0; j < gh; j++) {
    const y = y0 + ((j + 0.5) / gh) * (y1 - y0);
    const z = zAt(y);
    const e = 0.02 * z;
    for (let i = 0; i < gw; i++) {
      const X = ((((i + 0.5) / gw) * W - VPX) * z) / K;
      const h0 = stomp(X, z, t);
      const dX = (stomp(X + e, z, t) - h0) / e;
      const dZ = (stomp(X, z + e, t) - h0) / e;
      // (rising away from us faces the lamp behind us: a sheen; facing away: shade)
      const s = Math.max(-1, Math.min(1, dZ * 2.4 - dX * 1.2));
      const p = (j * gw + i) * 4;
      const v = s > 0 ? 255 : 0;
      d[p] = s > 0 ? 170 : 6;
      d[p + 1] = s > 0 ? 205 : 14;
      d[p + 2] = v > 0 ? 255 : 48;
      d[p + 3] = (s > 0 ? s * 0.45 : -s * 0.42) * 255;
    }
  }
  cx.putImageData(img, 0, 0);
  ctx.save();
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(cv, 0, y0, W, y1 - y0);
  ctx.restore();
}

/** Balloons lying on the floor near us, at its edges: they bob as the ripple passes under them. */
const BALLOONS = [
  { X: -0.74, z: 1.6, r: 0.095, col: '#e8344a' },
  { X: -0.66, z: 1.26, r: 0.085, col: '#ffc21a' },
  { X: 0.72, z: 1.42, r: 0.095, col: '#3ab0e8' },
];
const balloonCache = C.map<number, HTMLCanvasElement>();
function balloonImg(i: number): HTMLCanvasElement {
  const got = balloonCache.get(i);
  if (got) return got;
  const b = BALLOONS[i];
  const rad = b.r * (K / b.z);
  const res = 2;
  const S = Math.ceil(rad * 2.6);
  const [c, x] = makeCanvas(S * res, S * res);
  x.scale(res, res);
  const col = rgbOf(b.col);
  const env = skyEnv('#6a5a9a', '#ffb88a', '#1e3a9a', '#fff0c0', -0.2);
  const cx0 = S / 2;
  const cy0 = S / 2;
  vinyl(x, { x: 0, y: 0, w: S, h: S }, (px, py) => {
    const u = (px - cx0) / rad;
    const v = (py - cy0) / (rad * 1.08);
    const q = u * u + v * v;
    if (q > 1.02) {
      // the knot at its foot
      const kq = ((px - cx0) / (rad * 0.14)) ** 2 + ((py - cy0 - rad * 1.12) / (rad * 0.12)) ** 2;
      if (kq > 1) return null;
      return { a: sat((1 - kq) * 4), col, h: Math.sqrt(Math.max(0, 1 - kq)) * rad * 0.12, ao: 0.8 };
    }
    return { a: sat((1 - Math.sqrt(q)) * rad + 0.5), col, h: Math.sqrt(Math.max(0, 1 - q)) * rad, ao: 1 - 0.25 * sat(v) };
  }, { light: [-0.45, -0.6, 0.66], lightCol: '#ffe8c8', lightA: 0.8, ambient: '#5a4a9a', ambientA: 0.5, env, gloss: 0.75, shine: 70, specA: 1, rim: [0.25, -0.6, -0.75], rimCol: '#ffc890', rimA: 0.7 });
  balloonCache.set(i, c);
  return c;
}
function balloons(ctx: Ctx, t: number): void {
  BALLOONS.forEach((b, i) => {
    const img = balloonImg(i);
    const S = img.width / 2;
    const wz = K / b.z;
    const x = gx(b.X, b.z);
    const fy = gy(b.z) - wave(b.X, b.z, t) * wz;
    // (lifted by the crest, a little hop after it, a lazy roll)
    const tau = t - T.hit;
    const arrive = Math.hypot(b.X, (b.z - ZP) * 1.1) / SPEED;
    const u = tau - arrive;
    const hop = (u > 0 && u < 0.55 ? Math.sin((u / 0.55) * Math.PI) * 0.2 * wz : 0) + Math.max(0, Math.sin(t * w(2.1) + i * 2.4)) ** 2 * 3;
    const roll = Math.sin(t * w(1.1) + i * 2) * 0.08 + (u > 0 && u < 1.2 ? Math.sin(u * 7) * 0.15 * (1 - u / 1.2) : 0);
    const rad = b.r * wz;
    ctx.fillStyle = rgba('#050a30', 0.5 / (1 + hop / 30));
    ctx.beginPath();
    ctx.ellipse(x + 4, fy + 1, rad * 0.9, rad * 0.22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.translate(x, fy - hop - rad * 1.05);
    ctx.rotate(roll);
    ctx.drawImage(img, -S / 2, -S / 2, S, S);
    ctx.restore();
  });
}

/** The inflated sill along the castle's open front, and the lawn in front of it (dusk, a pair of flip-flops). */
function sill(ctx: Ctx, r: () => number): void {
  const env = skyEnv('#5a4a8a', '#ffb88a', '#2a3a2a', '#fff0c0', -0.2);
  const red = rgbOf('#d8262a');
  const cy = SILL_Y + 20;
  // the lawn under it
  const lg = ctx.createLinearGradient(0, cy, 0, H);
  lg.addColorStop(0, '#16201a');
  lg.addColorStop(1, '#22301e');
  ctx.fillStyle = lg;
  ctx.fillRect(0, cy, W, H - cy);
  for (let i = 0; i < 420; i++) {
    const x = r() * W;
    const y = cy + 18 + r() * (H - cy);
    ctx.strokeStyle = r() < 0.2 ? rgba('#c8b070', 0.35) : rgba('#3a5030', 0.7);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (r() - 0.5) * 4, y - 5 - r() * 7);
    ctx.stroke();
  }
  // a pair of flip-flops left on the grass
  for (const [fx, fy, rot, col] of [
    [92, 566, -0.3, '#ff6a9a'],
    [124, 574, 0.2, '#ff6a9a'],
  ] as [number, number, number, string][]) {
    ctx.save();
    ctx.translate(fx, fy);
    ctx.rotate(rot);
    ctx.fillStyle = rgba('#0a0e0a', 0.45);
    ctx.beginPath();
    ctx.ellipse(3, 3, 10, 18, 0, 0, Math.PI * 2);
    ctx.fill();
    const g = ctx.createLinearGradient(-9, 0, 9, 0);
    g.addColorStop(0, mix(col, '#ffffff', 0.25));
    g.addColorStop(1, mix(col, '#2a0a1a', 0.4));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(0, 0, 9, 17, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#fff4e0';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-6, 2);
    ctx.lineTo(0, -9);
    ctx.lineTo(6, 2);
    ctx.stroke();
    ctx.restore();
  }
  // the sill: a fat red tube across the front, pinched into sections
  vinyl(ctx, { x: 0, y: SILL_Y - 4, w: W, h: 50 }, (x, y) => {
    const v = (y - cy) / 21;
    if (Math.abs(v) > 1.05) return null;
    const seam = Math.max(0, 1 - Math.abs(((x + 40) % 92) - 46) / 3);
    return { a: sat((1 - Math.abs(v)) * 21 + 0.5), col: red, h: tubeH(v, 21) * (1 - 0.1 * seam), ao: 1 - 0.3 * seam - 0.25 * sat(v) };
  }, { light: [-0.45, -0.6, 0.66], lightCol: '#ffe8c8', lightA: 0.75, ambient: '#5a4a8a', ambientA: 0.45, env, gloss: 0.6, shine: 50, specA: 0.7, rim: [0.2, -0.7, -0.6], rimCol: '#ffc890', rimA: 0.5 });
  // its shadow on the grass
  const sg = ctx.createLinearGradient(0, cy + 18, 0, cy + 34);
  sg.addColorStop(0, rgba('#05080a', 0.6));
  sg.addColorStop(1, rgba('#05080a', 0));
  ctx.fillStyle = sg;
  ctx.fillRect(0, cy + 18, W, 16);
}

// ——— the pies, their hats, Bob ———

/** A pie painted once (its top in relief, its crust's edge), its hat apart. */
/** (Live, the pies come from their own sprites, decoded from the packs: their tops in relief cost up to 180 ms to paint,
 *  too long for a slice of going live.) */
type Img = CanvasImageSource & { width: number; height: number };
const pieCache = C.map<string, Img>();
const PIE_IDS = [...new Set(PIES.map((p) => p.id))];
const PIE_BOX = { x: 0, y: 0, w: Math.ceil(PIE_W * 1.1), h: Math.ceil(PIE_W * 0.5) };
function pieImg(id: string): Img {
  const got = pieCache.get(id);
  if (got) return got;
  const res = 2;
  const [c, x] = makeCanvas(Math.ceil(PIE_W * 1.1 * res), Math.ceil(PIE_W * 0.5 * res));
  x.scale(res, res);
  pizzaSolid(x, id, PIE_W * 0.55, PIE_W * 0.2, PIE_W, 0.3, { thick: 0.09 });
  pieCache.set(id, c);
  return c;
}
const hatCache = C.map<number, HTMLCanvasElement>();
const HAT_H = 46;
function hatImg(i: number): HTMLCanvasElement {
  const got = hatCache.get(i);
  if (got) return got;
  const res = 2;
  const [c, x] = makeCanvas(60 * res, 66 * res);
  x.scale(res, res);
  partyHat(x, 30, 58, HAT_H, PIES[i].hat, PIES[i].stripe, 0);
  hatCache.set(i, c);
  return c;
}
/** Where a pie stands on the floor (its middle's x, the floor under it, riding the wave). */
const pieBase = (i: number, t: number): [number, number] => {
  const X = PIES[i].X;
  return [gx(X, ZP), gy(ZP) - wave(X, ZP, t) * (K / ZP)];
};

function drawPie(ctx: Ctx, i: number, t: number): void {
  const s = pieAt(i, t);
  const [x, fy] = pieBase(i, t);
  const lift = s.lift * (K / ZP);
  const img = pieImg(PIES[i].id);
  const iw = PIE_W * 1.1;
  const ih = PIE_W * 0.5;
  const sy = 1 - s.squash * 0.55;
  const sx = 1 + s.squash * (i === 1 ? 0.4 : 0.22);
  // (its foot on the image: the crust's underside)
  const foot = PIE_W * 0.2 + PIE_W * 0.3 * 0.5 + PIE_W * 0.09;
  // its shadow on the floor, smaller and softer as it rises
  const sh = 1 / (1 + lift / 30);
  // (the dent it makes in the vinyl, and its shadow: a soft one and a dark core where it touches)
  ctx.fillStyle = rgba('#081038', 0.3 * sh);
  ctx.beginPath();
  ctx.ellipse(x + 4, fy + 3, PIE_W * 0.58 * sx, PIE_W * 0.13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = rgba('#040820', 0.6 * sh * sh);
  ctx.beginPath();
  ctx.ellipse(x + 4, fy + 1, PIE_W * 0.46 * sx * (0.6 + 0.4 * sh), PIE_W * 0.07 * (0.6 + 0.4 * sh), 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(x, fy - lift);
  ctx.scale(sx, sy);
  ctx.drawImage(img, -iw / 2, -foot, iw, ih);
  ctx.restore();
  // its hat: on its top (lagging a hair, a spring), or flying off and back on
  const topY = fy - lift - (foot - PIE_W * 0.2) * sy;
  const hi = hatImg(i);
  const lag = Math.sin(t * w(8.4) + i * 2.1 - 0.6) * 0.06;
  ctx.save();
  if (s.hat > 0) {
    const u = s.hat;
    const hx = x - 4 + Math.sin(u * Math.PI) * 30;
    const hy = topY - Math.sin(u * Math.PI) * 150 + 2 + s.squash * 6;
    ctx.translate(hx, hy);
    const rest = (i - 1) * 0.12 + lag;
    ctx.rotate(Math.sin(s.spin) * 0.8 * Math.sin(u * Math.PI) + rest);
  } else {
    ctx.translate(x - 4, topY + 2 + s.squash * 6);
    ctx.rotate((i - 1) * 0.12 + lag + s.squash * (i === 1 ? 0.3 : -0.2));
    ctx.scale(1 + s.squash * 0.15, 1 - s.squash * 0.35);
  }
  ctx.drawImage(hi, -30, -58, 60, 66);
  ctx.restore();
}

/** Bob's foot, painted once a stance (his leg running up off the card), his sole's contact at (0, 0). */
const BOB_W = 108;
/** Texels a unit Bob is painted at: he's drawn at about his own size, so a texel a unit is all a card at full size shows. */
const BOB_RES = 1;
const bobCache = C.map<string, { img: HTMLCanvasElement; ox: number; oy: number }>();
function bobImg(stomp: boolean): { img: HTMLCanvasElement; ox: number; oy: number } {
  const key = stomp ? 'stomp' : 'poised';
  const got = bobCache.get(key);
  if (got) return got;
  const res = BOB_RES;
  const cw = BOB_W * 1.6;
  const ch = 460;
  const [c, x] = makeCanvas(cw * res, ch * res);
  x.scale(res, res);
  const ox = cw / 2;
  const oy = ch - 30;
  footIn(x, 'bob', stomp ? STANCES.stomp : { ...STANCES.poised, lift: 0 }, ox, oy, BOB_W, (g) => {
    // the porch lamp behind us on his front, the cool of the dusk on his far side
    const lg = g.createLinearGradient(ox - BOB_W * 0.6, 0, ox + BOB_W * 0.6, 0);
    lg.addColorStop(0, rgba('#2a2060', 0.25));
    lg.addColorStop(0.22, rgba('#ffe0b0', 0.3));
    lg.addColorStop(0.55, rgba('#000000', 0));
    lg.addColorStop(1, rgba('#1a1450', 0.45));
    g.fillStyle = lg;
    g.fillRect(0, 0, cw, ch);
  }, { leg: 420, rim: { from: [0.6, -1], col: '#ffc890', a: 0.7, w: 3 } });
  const out = { img: c, ox, oy };
  bobCache.set(key, out);
  return out;
}
/** A copy of an image's foot end that fades out upwards from its sole (at y `sole`, texels) over `fade` texels: a
 *  reflection shows only the foot (cut to the rows it shows: `y0`, the first row it keeps). */
const reflCache = C.map<HTMLCanvasElement, { c: HTMLCanvasElement; y0: number }>();
function reflOf(img: HTMLCanvasElement, sole: number, fade: number): { c: HTMLCanvasElement; y0: number } {
  const got = reflCache.get(img);
  if (got) return got;
  const y0 = Math.max(0, Math.floor(sole - fade));
  const [c, x] = makeCanvas(img.width, img.height - y0);
  x.drawImage(img, 0, -y0);
  x.globalCompositeOperation = 'destination-in';
  const g = x.createLinearGradient(0, sole - fade - y0, 0, sole - y0);
  g.addColorStop(0, rgba('#000000', 0));
  g.addColorStop(1, rgba('#000000', 1));
  x.fillStyle = g;
  x.fillRect(0, 0, c.width, c.height);
  const out = { c, y0 };
  reflCache.set(img, out);
  return out;
}
function drawBob(ctx: Ctx, t: number, refl: boolean): void {
  const s = bobAt(t);
  const [x, fy] = pieBase(1, t);
  const top = fy - PIE_W * 0.14;
  const im = bobImg(s.stomp);
  const sy = 1 + s.stretch * 0.05 - (s.stomp ? 0.04 : 0);
  if (refl) {
    // his reflection in the floor's gloss, upside down under him (only the foot: it fades before the leg)
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, fy, W, SILL_Y - fy - 4);
    ctx.clip();
    ctx.translate(x, fy + (fy - top) + s.y);
    ctx.scale(1 - s.stretch * 0.03, -sy);
    ctx.globalAlpha = 0.16;
    const rf = reflOf(im.img, im.oy * BOB_RES, 100 * BOB_RES);
    ctx.drawImage(rf.c, -im.ox, -im.oy + rf.y0 / BOB_RES, rf.c.width / BOB_RES, rf.c.height / BOB_RES);
    ctx.restore();
    return;
  }
  // his shadow on the pie and the floor, darker as he comes down
  const near = sat(1 - s.y / 160);
  ctx.fillStyle = rgba('#0a0a28', 0.35 * near);
  ctx.beginPath();
  ctx.ellipse(x + 6, fy - 4, BOB_W * 0.38 * (0.6 + 0.4 * near), BOB_W * 0.09, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(x, top - s.y);
  ctx.scale(1 - s.stretch * 0.03, sy);
  ctx.drawImage(im.img, -im.ox, -im.oy, im.img.width / BOB_RES, im.img.height / BOB_RES);
  ctx.restore();
}

/** Confetti thrown up by the stomp, fluttering down (a function of time: the same every loop). */
const CONF = Array.from({ length: 30 }, (_, i) => {
  const r = rng(400 + i);
  return { a: -Math.PI / 2 + (r() - 0.5) * 2.4, v: 160 + r() * 170, s: 3 + r() * 3.5, spin: r() * 6, sv: 5 + r() * 8, col: PARTY[i % PARTY.length], sway: r() * 6 };
});
function confetti(ctx: Ctx, t: number): void {
  const tau = t - T.hit - 0.05;
  if (tau <= 0 || tau > 3.6) return;
  const [x0, y0] = pieBase(1, T.hit);
  for (const c of CONF) {
    // (thrown out, dragged to a stop, then fluttering down)
    const k = 1 - Math.exp(-tau * 3.2);
    const x = x0 + Math.cos(c.a) * c.v * k * 0.32 + Math.sin(tau * 3 + c.sway) * 6 * sat(tau - 0.4);
    const y = y0 - 30 + Math.sin(c.a) * c.v * k * 0.36 + Math.max(0, tau - 0.3) * 38;
    const a = sat(tau / 0.08) * (1 - sstep(2.8, 3.6, tau));
    const spin = c.spin + tau * c.sv;
    ctx.save();
    ctx.globalAlpha = a;
    ctx.translate(x, y);
    ctx.rotate(spin);
    ctx.fillStyle = c.col;
    const f = Math.abs(Math.cos(spin * 1.3));
    ctx.fillRect(-c.s / 2, (-c.s / 2) * f, c.s, c.s * f);
    ctx.restore();
  }
}

/** Confetti that already came down, lying on the floor (painted). */
function floorConfetti(ctx: Ctx, r: () => number): void {
  for (let i = 0; i < 70; i++) {
    const z = 1.15 + r() * 2.6;
    const X = (r() - 0.5) * 5;
    const x = gx(X, z);
    const y = gy(z);
    if (y > SILL_Y - 4) continue;
    const s = 9 / z;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, 0.45);
    ctx.rotate(r() * 6);
    ctx.fillStyle = rgba(PARTY[i % PARTY.length], 0.85);
    ctx.fillRect(-s / 2, -s / 2, s, s);
    ctx.restore();
  }
}

/** Everything that moves, at time t (the still's moment uses it too). */
function moment(ctx: Ctx, t: number, still = false): void {
  // (the still is one instant made of three: the stomp landing, the ripple half way out, the neighbours flung)
  const tf = still ? T.hit + 0.36 : t;
  const tp = (i: number) => (!still ? t : i === 1 ? T.hit + 0.16 : T.hit + 0.6);
  seams(ctx, tf);
  waveLight(ctx, tf);
  balloons(ctx, tf);
  drawBob(ctx, still ? T.hit + 0.16 : t, true);
  for (const i of [0, 2, 1]) drawPie(ctx, i, tp(i));
  // (the confetti behind him: thrown out round him, not over him)
  confetti(ctx, still ? T.hit + 0.75 : t);
  drawBob(ctx, still ? T.hit + 0.16 : t, false);
}

// ——— the card ———

const upperCv = C.slot<HTMLCanvasElement>();
/** Everything over the floor on a canvas of its own (for the floor's reflection; let go once painted). */
function upperImg(): HTMLCanvasElement {
  if (upperCv.v) return upperCv.v;
  const [c, x] = makeCanvas(W, Math.ceil(BACK_Y));
  sky(x, rng(11));
  garden(x, rng(12));
  lights(x);
  castleBack(x);
  pillars(x);
  upperCv.v = c;
  return c;
}

export const PIZZA_PARTY_CARD: CardSceneSpec = {
  id: 'pizzaparty',
  frame: 'full',
  motion: 'tilt',
  focus: { x: 280, y: 214, r: 100 },
  // (the list row: the foot down on the pizza, the party round it)
  row: { x: 120, y: 140, w: 300, h: 200 },
  // (5.5: Bob's two stances and their reflections, the hats and balloons its live code paints, 1.3 MB, counted
  // since run 10)
  budget: 5.5 * 1048576,
  layers: [
    { id: 'sky', depth: 1, box: { x: 0, y: 0, w: W, h: HOR + 60 }, draw: (ctx, r) => sky(ctx, r) },
    { id: 'garden', depth: 0.85, box: { x: 0, y: 0, w: W, h: BACK_Y + 4 }, draw: (ctx, r) => blurred(ctx, 1.6, (g) => garden(g, r)) },
    { id: 'lights', depth: 0.8, motion: 'sprite', box: { x: -20, y: -10, w: W + 40, h: 130 }, draw: (ctx) => lights(ctx) },
    {
      // the castle's back (a sprite: it shudders at the stomp)
      id: 'castle',
      depth: 0.6,
      motion: 'sprite',
      box: { x: 0, y: 0, w: W, h: BACK_Y + 2 },
      draw: (ctx) => {
        castleBack(ctx);
        pillars(ctx);
      },
    },
    {
      id: 'floor',
      depth: 0.4,
      box: { x: 0, y: BACK_Y - 2, w: W, h: H - BACK_Y + 2 },
      draw: (ctx, r) => {
        floor(ctx, null);
        floorReflection(ctx, upperImg());
        floorConfetti(ctx, r);
        sill(ctx, r);
      },
    },
    {
      // the stomp, for the still (the live drawing replaces it)
      id: 'moment', stillOnly: true,
      depth: 0.4,
      motion: 'sprite',
      box: { x: 0, y: -40, w: W, h: SILL_Y + 40 },
      draw: (ctx) => {
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, BACK_Y - 1, W, SILL_Y - BACK_Y);
        ctx.clip();
        floor(ctx, T.hit + 0.36);
        floorReflection(ctx, upperImg());
        ctx.restore();
        upperCv.v = null;
        moment(ctx, 0, true);
      },
    },
    // each pie painted apart for the live code (it draws them where the wave has them)
    ...PIE_IDS.map((id) => ({ id: `pie-${id}`, depth: 0.4, motion: 'sprite' as const, liveOnly: true, box: PIE_BOX, draw: (ctx: Ctx) => ctx.drawImage(pieImg(id), PIE_BOX.x, PIE_BOX.y, PIE_BOX.w, PIE_BOX.h) })),
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'full' }, 0.1, '#ffb8a0', 0.08, SPLIT),
  shade: cardVignette({ frame: 'full' }, 0.45, '#0a0614', 0.5),
};

registerCardScene(PIZZA_PARTY_CARD, (k) => {
  const still = k.sprite('moment');
  still.visible = k.calm;
  const castle = k.sprite('castle');
  const strings = k.sprite('lights');
  strings.pivot = [W / 2, 20];
  castle.pivot = [W / 2, BACK_Y];
  let t = 0;
  return {
    loop: LOOP,
    // (what it paints for itself, a slice at a time in idle moments before it first moves: src/ui/cardArt.ts)
    *prepare() {
      for (let i = 0; i < PIES.length; i++) {
        // (its pie: its own sprite, decoded)
        pieCache.set(PIES[i].id, k.image(`pie-${PIES[i].id}`).img as Img);
        hatImg(i);
        yield;
      }
      bobImg(false);
      yield;
      bobImg(true);
      yield;
      for (let i = 0; i < BALLOONS.length; i++) balloonImg(i);
    },
    update(_dt, time) {
      still.visible = k.calm;
      t = ((time % LOOP) + LOOP) % LOOP;
      // the castle shudders at the stomp, and when the middle pie lands
      const tau = t - T.hit;
      const sh = tau > 0 ? Math.exp(-tau * 3.2) * Math.sin(tau * 15) * (1 - sstep(2.5, 3.2, tau)) : 0;
      // the strings of lights swaying in the evening air, jolted by the stomp
      strings.rotation = Math.sin(t * w(0.9)) * 0.006 + sh * 0.01;
      strings.y = Math.sin(t * w(1.3) + 1) * 1.2 + sh * 2;
      castle.scaleY = 1 - 0.035 * sh;
      castle.scaleX = 1 + 0.012 * sh;
    },
    draw(ctx) {
      if (k.calm) return;
      // the fairy lights twinkling
      ctx.save();
      ctx.translate(...k.shift(0.8));
      ctx.globalCompositeOperation = 'lighter';
      BULBS.forEach((b, i) => {
        const a = 0.5 + 0.5 * Math.sin(t * w(2 + (i % 5) * 0.7) + i * 1.7);
        if (a > 0.15) glowFast(ctx, b.x, b.y, b.far ? 8 : 12, b.col, 0.4 * a * a);
      });
      ctx.restore();
      ctx.save();
      ctx.translate(...k.shift(0.4));
      moment(ctx, t);
      ctx.restore();
    },
  };
});
