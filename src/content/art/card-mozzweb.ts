// Mozzarella Web's card (Epic: a window, always moving): the washing line (the Epic gate, MZ3). A narrow Italian alley
// on a sunny morning, from low on the cobbles looking up between the houses: ochre and terracotta fronts with green
// shutters, iron balconies with geraniums, the strip of blue sky between the eaves, the sunlit piazza at the far end.
// Strung across the alley from balcony to balcony, the washing lines are strings of mozzarella, pale and glossy, and
// on them, pegged up by their toes with the sheets and a shirt, hang three feet like laundry: Toe-Sock Tina and the
// Sweaty Sock on the near line, Barefoot Bob on the far one. The cheese is stretchy, so they bounce, slow and heavy,
// each out of step with the others, the strings sagging and springing, a toe wriggling now and then to get free; the
// sheets lift in the breeze, a drip falls. Below, the cobbles in the sun and shade, and a cat in a doorway watching
// them go up and down.
//
// Far to near: the sky, the far piazza, the houses' fronts, the cobbles, the cat's doorway; live: the lines (sagging
// and springing), the feet and the washing on them, the cat's tail and eyes, the drip, the sheets, a pigeon.

import { type CardSceneSpec, CARD_LINE, cardGrade, cardVignette } from '../../art/scene/card';
import { cardCache } from '../../art/scene/cardCache';
import { loopRate } from '../../art/scene/cardLive';
import { type R, castShadow, glowAt, groundShadow, solid } from '../../art/scene/kit';
import { type FootLight, type LitFoot, drawLitFoot, litFootSteps } from '../../art/scene/litFoot';
import { surface } from '../../art/scene/paint';
import { cloud } from '../../art/scene/sky';
import { texture } from '../../art/scene/texture';
import { STANCES } from '../../art/style/figure';
import { pose } from '../../art/style/kit';
import { type Ctx, mix, rgba, shade } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const C = cardCache('mozzweb');

const W = 560;
const H = 300;
const LOOP = 8;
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
const INK = '#2a1a14';

// ——— the alley in perspective: X across (the fronts at ±HALF), Y up from the eye, z into the picture ———

const VP = { x: 280, y: 196 };
const F = 220;
const HALF = 1.45;
const GROUND = -0.48;
const ROOF = 1.9;
const FAR = 7.5;
const P = (X: number, Y: number, z: number): [number, number] => [VP.x + (F * X) / z, VP.y - (F * Y) / z];

/** The washing lines: across the alley at depth z and height Y (their ends on the balconies' rails), their sag. */
const LINES = [
  { z: 1.32, Y: 0.95, sag: 34, phase: 0 },
  { z: 2.3, Y: 1.0, sag: 20, phase: 1.7 },
  { z: 3.6, Y: 0.7, sag: 12, phase: 3.1 },
] as const;
/** The feet on the lines: which line, where along it (0 left … 1 right), their size and their bounce's offset. */
const HUNG = [
  { id: 'tina', line: 0, u: 0.31, w: 96, ph: 0 },
  { id: 'bob', line: 0, u: 0.69, w: 100, ph: 2.7 },
  { id: 'sock', line: 1, u: 0.5, w: 76, ph: 5.1 },
] as const;
/** The still: the near feet low on their stretch, the far one up. */
const STILL_T = 2.2;

// ——— the still world ———

function sky(ctx: Ctx, r: R): void {
  const g = ctx.createLinearGradient(0, 0, 0, VP.y);
  g.addColorStop(0, '#3a8ae8');
  g.addColorStop(0.6, '#7ab8f4');
  g.addColorStop(1, '#cfe6fa');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, VP.y + 10);
  cloud(ctx, r, 300, 24, 120, 24, { lit: '#ffffff', body: '#e8f0fa', shadow: '#a8c0dc', sunX: 520, sunY: -40, rim: 0.6, kind: 'cumulus', a: 0.95 });
  cloud(ctx, r, 250, 64, 70, 14, { lit: '#ffffff', body: '#e0ecf8', shadow: '#b0c4dc', sunX: 520, sunY: -40, rim: 0.6, kind: 'cumulus', a: 0.8 });
}

/** The far end: a sunlit piazza, a church's warm front and a bit of its campanile, a fountain's glint. */
function piazza(ctx: Ctx, r: R): void {
  const [x0, yr] = P(-HALF, ROOF, FAR);
  const [x1, yg] = P(HALF, GROUND, FAR);
  surface(ctx, r, { x: x0 - 6, y: yr - 20, w: x1 - x0 + 12, h: yg - yr + 20 }, '#f4d8a4', { vary: 0.4, strokes: 0.2, seed: 21 });
  ctx.fillStyle = '#e8c48a';
  ctx.beginPath();
  ctx.moveTo(x0 + 6, yg - 14);
  ctx.lineTo(x0 + 6, yr + 10);
  ctx.lineTo((x0 + x1) / 2, yr - 6);
  ctx.lineTo(x1 - 6, yr + 10);
  ctx.lineTo(x1 - 6, yg - 14);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = rgba(INK, 0.5);
  ctx.lineWidth = 0.8;
  ctx.stroke();
  // its rose window and door
  ctx.fillStyle = '#8a5a3a';
  ctx.beginPath();
  ctx.arc((x0 + x1) / 2, yr + 20, 6, 0, TAU);
  ctx.fill();
  ctx.fillRect((x0 + x1) / 2 - 5, yg - 30, 10, 16);
  // the campanile behind, over the roofs
  ctx.fillStyle = '#e0b07a';
  ctx.fillRect(x1 - 18, yr - 46, 14, 40);
  ctx.fillStyle = '#b8603a';
  ctx.beginPath();
  ctx.moveTo(x1 - 20, yr - 46);
  ctx.lineTo(x1 - 11, yr - 60);
  ctx.lineTo(x1 - 2, yr - 46);
  ctx.fill();
  ctx.fillStyle = '#5a3a2a';
  ctx.fillRect(x1 - 14, yr - 40, 6, 8);
  // the piazza's sun on its stones
  ctx.fillStyle = '#fff0c8';
  ctx.fillRect(x0, yg - 14, x1 - x0, 14);
  glowAt(ctx, (x0 + x1) / 2, yg - 8, 40, '#fff4d0', 0.5);
}

interface Front {
  side: -1 | 1;
  col: string;
  z0: number;
  z1: number;
}
const FRONTS: Front[] = [
  { side: -1, col: '#e8a860', z0: 0.6, z1: 2.6 },
  { side: -1, col: '#d87a58', z0: 2.6, z1: 4.6 },
  { side: -1, col: '#ecc078', z0: 4.6, z1: FAR },
  { side: 1, col: '#d8906a', z0: 0.6, z1: 2.2 },
  { side: 1, col: '#f0c890', z0: 2.2, z1: 4.0 },
  { side: 1, col: '#c86a50', z0: 4.0, z1: FAR },
];

/** A quad on a house front (side ±1) between depths z0–z1 and heights y0–y1. */
function frontQuad(ctx: Ctx, side: number, z0: number, z1: number, y0: number, y1: number): void {
  const X = side * HALF;
  const a = P(X, y0, z0);
  const b = P(X, y0, z1);
  const c = P(X, y1, z1);
  const d = P(X, y1, z0);
  ctx.moveTo(a[0], a[1]);
  ctx.lineTo(b[0], b[1]);
  ctx.lineTo(c[0], c[1]);
  ctx.lineTo(d[0], d[1]);
  ctx.closePath();
}

/** The houses up both sides: plaster in warm colours, the sun on the right-hand fronts' upper floors and the left in
 *  shade, green shutters, iron balconies with geraniums, the eaves' dark edge against the sky. */
function houses(ctx: Ctx, r: R): void {
  for (const f of FRONTS) {
    const lit = f.side > 0;
    ctx.save();
    ctx.beginPath();
    frontQuad(ctx, f.side, f.z0, f.z1, GROUND, ROOF);
    ctx.clip();
    const [xa] = P(f.side * HALF, 0, f.z0);
    const [xb] = P(f.side * HALF, 0, f.z1);
    const bx = Math.min(xa, xb);
    const bw = Math.abs(xb - xa);
    surface(ctx, r, { x: bx - 4, y: -20, w: bw + 8, h: 340 }, lit ? f.col : shade(f.col, -0.18), { vary: 0.6, mottle: 0.45, strokes: 0.3, seed: Math.round(f.z0 * 10) });
    texture(ctx, 'stone', (c) => frontQuad(c, f.side, f.z0, f.z1, GROUND, ROOF), { x: bx - 4, y: -20, w: bw + 8, h: 340 }, { scale: 80, alpha: 0.2 });
    // the sun: on the right-hand fronts high up, a slanting edge of shadow below; the left in the shade with sky bounce
    if (lit) {
      ctx.fillStyle = rgba('#fff0c0', 0.28);
      ctx.beginPath();
      frontQuad(ctx, f.side, f.z0, f.z1, 0.25, ROOF);
      ctx.fill();
    } else {
      ctx.fillStyle = rgba('#6a8ac8', 0.16);
      ctx.fillRect(bx - 4, -20, bw + 8, 340);
    }
    // grime at the foot of the wall
    const [, gy] = P(0, GROUND, f.z0);
    const gg = ctx.createLinearGradient(0, gy - 50, 0, gy);
    gg.addColorStop(0, rgba('#3a2a1a', 0));
    gg.addColorStop(1, rgba('#3a2a1a', 0.35));
    ctx.fillStyle = gg;
    ctx.fillRect(bx - 4, gy - 60, bw + 8, 70);
    // windows with green shutters, two floors and the ground floor's door
    const n = Math.max(1, Math.round((f.z1 - f.z0) / 0.9));
    for (let i = 0; i < n; i++) {
      const zc = lerp(f.z0, f.z1, (i + 0.5) / n);
      const dz = ((f.z1 - f.z0) / n) * 0.26;
      for (const [y0, y1] of [[0.55, 1.05], [1.3, 1.72]] as const) {
        ctx.fillStyle = '#3a2418';
        ctx.beginPath();
        frontQuad(ctx, f.side, zc - dz, zc + dz, y0, y1);
        ctx.fill();
        ctx.fillStyle = rgba('#6a90b8', 0.4);
        ctx.beginPath();
        frontQuad(ctx, f.side, zc - dz * 0.8, zc + dz * 0.8, y0 + 0.04, y1 - 0.04);
        ctx.fill();
        // the shutters folded back either side
        for (const s of [-1, 1]) {
          ctx.fillStyle = lit ? '#3a8a5a' : '#2a6a48';
          ctx.beginPath();
          frontQuad(ctx, f.side, zc + s * dz, zc + s * dz * 1.7, y0, y1);
          ctx.fill();
          ctx.strokeStyle = rgba('#1a3a28', 0.6);
          ctx.lineWidth = 0.7;
          ctx.stroke();
        }
      }
    }
    ctx.restore();
    // the eaves: a dark terracotta edge with its shadow, against the sky
    const e0 = P(f.side * HALF, ROOF, f.z0);
    const e1 = P(f.side * HALF, ROOF, f.z1);
    const e2 = P(f.side * (HALF - 0.12), ROOF + 0.06, f.z1);
    const e3 = P(f.side * (HALF - 0.12), ROOF + 0.06, f.z0);
    ctx.fillStyle = '#9a4a30';
    ctx.beginPath();
    ctx.moveTo(...e0);
    ctx.lineTo(...e1);
    ctx.lineTo(...e2);
    ctx.lineTo(...e3);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = CARD_LINE * 0.7;
    ctx.stroke();
    // the joint between two houses
    const j0 = P(f.side * HALF, GROUND, f.z1);
    const j1 = P(f.side * HALF, ROOF, f.z1);
    ctx.strokeStyle = rgba('#3a2418', 0.45);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(...j0);
    ctx.lineTo(...j1);
    ctx.stroke();
  }
  // the lines' balconies: an iron rail and a slab jutting out at each line's ends, geraniums in pots
  for (const L of LINES) for (const side of [-1, 1] as const) balcony(ctx, r, side, L.z, L.Y);
}

function balcony(ctx: Ctx, r: R, side: -1 | 1, z: number, Y: number): void {
  const X0 = side * HALF;
  const X1 = side * (HALF - 0.32);
  const za = z - 0.22;
  const zb = z + 0.22;
  const slab: [number, number][] = [P(X0, Y - 0.06, za), P(X1, Y - 0.06, za), P(X1, Y - 0.06, zb), P(X0, Y - 0.06, zb)];
  // its slab, its shadow on the wall
  ctx.fillStyle = rgba('#2a1a10', 0.3);
  ctx.beginPath();
  const sh: [number, number][] = [P(X0, Y - 0.06, za), P(X0, Y - 0.3, za + 0.1), P(X0, Y - 0.3, zb + 0.1), P(X0, Y - 0.06, zb)];
  sh.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.fill();
  ctx.fillStyle = '#c8b090';
  ctx.beginPath();
  slab.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = CARD_LINE * 0.6;
  ctx.stroke();
  // the rail: posts and a top bar
  ctx.strokeStyle = '#1e1a1a';
  ctx.lineWidth = Math.max(0.8, 3 / z);
  const top = (zz: number) => P(X1, Y + 0.22, zz);
  ctx.beginPath();
  ctx.moveTo(...P(X0, Y + 0.22, za));
  ctx.lineTo(...top(za));
  ctx.lineTo(...top(zb));
  ctx.lineTo(...P(X0, Y + 0.22, zb));
  ctx.stroke();
  ctx.lineWidth = Math.max(0.6, 1.6 / z);
  for (let i = 0; i <= 6; i++) {
    const zz = lerp(za, zb, i / 6);
    ctx.beginPath();
    ctx.moveTo(...P(X1, Y - 0.06, zz));
    ctx.lineTo(...top(zz));
    ctx.stroke();
  }
  // geraniums along it: pots and red flowers spilling over
  for (let i = 0; i < 3; i++) {
    const zz = lerp(za + 0.05, zb - 0.05, i / 2);
    const [x, y] = P(X1 + side * 0.06, Y + 0.1, zz);
    const s = 18 / z;
    ctx.fillStyle = '#b8603a';
    ctx.fillRect(x - s * 0.4, y - s * 0.1, s * 0.8, s * 0.55);
    for (let k = 0; k < 7; k++) {
      ctx.fillStyle = k < 4 ? mix('#2a6a2a', '#4a9a3a', r()) : mix('#e8283a', '#ff5a5a', r());
      ctx.beginPath();
      ctx.arc(x + (r() - 0.5) * s * 1.1, y - s * 0.2 - r() * s * 0.5, s * (k < 4 ? 0.28 : 0.18), 0, TAU);
      ctx.fill();
    }
  }
}

/** The cobbles: rounded setts in rows towards the far end, worn shiny in the middle, the sun's band across them, a
 *  gutter down the centre. */
function cobbles(ctx: Ctx, r: R): void {
  const [, yFar] = P(0, GROUND, FAR);
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(...P(-HALF, GROUND, FAR));
  ctx.lineTo(...P(HALF, GROUND, FAR));
  ctx.lineTo(...P(HALF, GROUND, 0.5));
  ctx.lineTo(...P(-HALF, GROUND, 0.5));
  ctx.closePath();
  ctx.clip();
  ctx.fillStyle = '#6a5a4a';
  ctx.fillRect(0, yFar, W, H - yFar);
  for (let z = FAR; z > 0.55; z -= 0.09 * z) {
    const dz = 0.09 * z;
    for (let X = -HALF; X < HALF; X += 0.16) {
      const xo = X + (Math.round(z * 10) % 2 ? 0.08 : 0) + (r() - 0.5) * 0.02;
      const [x0, y0] = P(xo, GROUND, z);
      const [x1, y1] = P(xo + 0.14, GROUND, z - dz * 0.85);
      const cw = Math.abs(x1 - x0);
      const ch = Math.abs(y1 - y0);
      if (cw < 1) continue;
      const lit = Math.abs(xo) < 0.6 ? 0.15 : 0;
      ctx.fillStyle = mix(mix('#8a7864', '#a89478', r()), '#c8b090', lit);
      ctx.beginPath();
      ctx.ellipse((x0 + x1) / 2, (y0 + y1) / 2, cw * 0.48, ch * 0.46, 0, 0, TAU);
      ctx.fill();
      // its lit top and a glint on the worn ones
      ctx.fillStyle = rgba('#fff0d0', 0.25 + lit);
      ctx.beginPath();
      ctx.ellipse((x0 + x1) / 2 - cw * 0.08, (y0 + y1) / 2 - ch * 0.12, cw * 0.28, ch * 0.2, 0, 0, TAU);
      ctx.fill();
    }
  }
  // the sun's band across the alley (from the gap above the right-hand roofs), the shade either side
  ctx.fillStyle = rgba('#ffe8b0', 0.22);
  ctx.beginPath();
  ctx.moveTo(...P(-HALF, GROUND, 2.4));
  ctx.lineTo(...P(HALF, GROUND, 1.6));
  ctx.lineTo(...P(HALF, GROUND, 1.05));
  ctx.lineTo(...P(-HALF, GROUND, 1.5));
  ctx.closePath();
  ctx.fill();
  const g = ctx.createLinearGradient(0, yFar, 0, H);
  g.addColorStop(0, rgba('#f8e0b0', 0.25));
  g.addColorStop(1, rgba('#2a1a10', 0.3));
  ctx.fillStyle = g;
  ctx.fillRect(0, yFar, W, H - yFar);
  ctx.restore();
}

/** The greengrocer's on the right, near: its window glowing warm under a striped awning, crates of tomatoes, lemons
 *  and artichokes out on the cobbles, a drainpipe down the wall. */
function shop(ctx: Ctx, r: R): void {
  const X = HALF;
  // the window: dark glass, the shop's warm light inside, the alley's sky in its upper panes, a frame
  ctx.fillStyle = '#3a2418';
  ctx.beginPath();
  frontQuad(ctx, 1, 1.0, 1.9, GROUND + 0.2, 0.42);
  ctx.fill();
  const [wx0, wy0] = P(X, 0.4, 1.05);
  const [wx1, wy1] = P(X, GROUND + 0.22, 1.85);
  const g = ctx.createLinearGradient(0, wy0, 0, wy1);
  g.addColorStop(0, '#8ab0d8');
  g.addColorStop(0.35, '#f8d080');
  g.addColorStop(1, '#c87a3a');
  ctx.fillStyle = g;
  ctx.beginPath();
  frontQuad(ctx, 1, 1.05, 1.85, GROUND + 0.24, 0.38);
  ctx.fill();
  // shelves of produce glimpsed inside
  for (let i = 0; i < 14; i++) {
    const zz = lerp(1.1, 1.8, r());
    const yy = lerp(GROUND + 0.3, 0.1, r());
    const [x, y] = P(X, yy, zz);
    ctx.fillStyle = ['#e83a2a', '#f8d030', '#6aa83a', '#ff8a30'][i % 4];
    ctx.beginPath();
    ctx.arc(x, y, 3.2, 0, TAU);
    ctx.fill();
  }
  ctx.strokeStyle = '#2a5a3a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  frontQuad(ctx, 1, 1.05, 1.85, GROUND + 0.24, 0.38);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(...P(X, GROUND + 0.24, 1.45));
  ctx.lineTo(...P(X, 0.38, 1.45));
  ctx.stroke();
  ctx.fillStyle = rgba('#ffffff', 0.25);
  ctx.beginPath();
  frontQuad(ctx, 1, 1.12, 1.25, 0.0, 0.36);
  ctx.fill();
  void wx0;
  void wx1;
  // the awning: green and cream stripes sloping out over the window, a scalloped edge
  const n = 9;
  for (let i = 0; i < n; i++) {
    const za = lerp(0.95, 1.95, i / n);
    const zb = lerp(0.95, 1.95, (i + 1) / n);
    const q = [P(X, 0.62, za), P(X, 0.62, zb), P(X - 0.34, 0.44, zb), P(X - 0.34, 0.44, za)];
    ctx.fillStyle = i % 2 ? '#f4ecd8' : '#2a8a4a';
    ctx.beginPath();
    q.forEach(([x, y], k) => (k ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
    ctx.fill();
    // its scallop
    const [x0, y0] = q[3];
    const [x1, y1] = q[2];
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo((x0 + x1) / 2, (y0 + y1) / 2 + 9, x1, y1);
    ctx.closePath();
    ctx.fill();
  }
  ctx.strokeStyle = INK;
  ctx.lineWidth = CARD_LINE * 0.7;
  ctx.beginPath();
  ctx.moveTo(...P(X - 0.34, 0.44, 0.95));
  ctx.lineTo(...P(X - 0.34, 0.44, 1.95));
  ctx.stroke();
  // its shadow on the wall under it
  ctx.fillStyle = rgba('#2a1408', 0.25);
  ctx.beginPath();
  frontQuad(ctx, 1, 0.95, 1.95, 0.25, 0.6);
  ctx.fill();
  // crates of produce out front on the cobbles
  const crates = [
    { z: 1.15, col: '#e8402a' },
    { z: 1.4, col: '#f8d030' },
    { z: 1.65, col: '#7ab840' },
  ];
  for (const c of crates) {
    const zb = c.z + 0.2;
    const Xi = X - 0.36;
    const top = GROUND + 0.2;
    const front: [number, number][] = [P(Xi, GROUND, c.z), P(Xi, GROUND, zb), P(Xi, top, zb), P(Xi, top, c.z)];
    const lid: [number, number][] = [P(Xi, top, c.z), P(Xi, top, zb), P(X - 0.02, top, zb), P(X - 0.02, top, c.z)];
    groundShadow(ctx, (front[0][0] + front[1][0]) / 2 - 8, front[0][1] + 2, 22 / c.z, 4 / c.z, 0.45, '#1a0c06');
    for (const [poly, col] of [[front, '#c89858'], [lid, '#5a3a20']] as const) {
      ctx.fillStyle = col;
      ctx.beginPath();
      poly.forEach(([x, y], k) => (k ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    // slats
    ctx.strokeStyle = rgba('#7a5028', 0.8);
    for (const v of [0.33, 0.66]) {
      ctx.beginPath();
      ctx.moveTo(...P(Xi, GROUND + 0.2 * v, c.z));
      ctx.lineTo(...P(Xi, GROUND + 0.2 * v, zb));
      ctx.stroke();
    }
    // the produce heaped on top
    for (let i = 0; i < 9; i++) {
      const [x, y] = P(lerp(Xi + 0.02, X - 0.04, r()), top + 0.02, lerp(c.z + 0.02, zb - 0.02, r()));
      const rr = 7 / c.z;
      ctx.fillStyle = c.col;
      ctx.beginPath();
      ctx.arc(x, y - rr * 0.5, rr, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = rgba(INK, 0.6);
      ctx.lineWidth = 0.8;
      ctx.stroke();
      ctx.fillStyle = rgba('#ffffff', 0.5);
      ctx.beginPath();
      ctx.arc(x - rr * 0.3, y - rr * 0.8, rr * 0.3, 0, TAU);
      ctx.fill();
    }
  }
  // the drainpipe
  const [px0, py0] = P(X - 0.03, GROUND, 0.85);
  const [px1, py1] = P(X - 0.03, ROOF, 0.85);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(px0, py0);
  ctx.lineTo(px1, py1);
  ctx.stroke();
  ctx.strokeStyle = '#8a6a5a';
  ctx.lineWidth = 6;
  ctx.stroke();
  ctx.strokeStyle = rgba('#e8c8b0', 0.7);
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(px0 - 1.5, py0);
  ctx.lineTo(px1 - 1.5, py1);
  ctx.stroke();
}

/** A puddle in the cobbles, the sky lying in it. */
function puddle(ctx: Ctx): void {
  const [x, y] = P(0.28, GROUND, 1.5);
  const g = ctx.createLinearGradient(0, y - 8, 0, y + 8);
  g.addColorStop(0, '#5a8ad8');
  g.addColorStop(1, '#a8d0f4');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(x, y, 46, 9, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = rgba('#3a2a1a', 0.6);
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = rgba('#ffffff', 0.7);
  ctx.beginPath();
  ctx.ellipse(x - 12, y - 2, 16, 2, 0, 0, TAU);
  ctx.fill();
}

/** The cat's doorway on the left, low and near: an arched door left open, the dark inside, a stone step. */
function doorway(ctx: Ctx, r: R): void {
  const a = P(-HALF, GROUND, 1.2);
  const b = P(-HALF, GROUND, 1.75);
  const c = P(-HALF, 0.55, 1.75);
  const d = P(-HALF, 0.55, 1.2);
  ctx.fillStyle = '#1a1210';
  ctx.beginPath();
  ctx.moveTo(...a);
  ctx.lineTo(...b);
  ctx.lineTo(...c);
  ctx.quadraticCurveTo((c[0] + d[0]) / 2, Math.min(c[1], d[1]) - 22, ...d);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#c8a878';
  ctx.lineWidth = 4;
  ctx.stroke();
  // the door, open against the wall, green
  ctx.fillStyle = '#2a6a48';
  ctx.beginPath();
  ctx.moveTo(...a);
  ctx.lineTo(a[0] - 18, a[1] + 8);
  ctx.lineTo(d[0] - 18, d[1] - 2);
  ctx.lineTo(...d);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = CARD_LINE * 0.7;
  ctx.stroke();
  // the step
  ctx.fillStyle = '#b8a080';
  ctx.beginPath();
  ctx.moveTo(a[0], a[1]);
  ctx.lineTo(b[0], b[1]);
  ctx.lineTo(b[0] + 14, b[1] + 4);
  ctx.lineTo(a[0] + 26, a[1] + 10);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  void r;
}

// ——— the live parts ———

const SUN: FootLight = {
  key: { from: [0.7, -0.7], lit: '#fff4e0', shade: '#7a6a98' },
  wash: '#fff8f0',
  bounce: { col: '#e8b880', a: 0.25 },
  rims: [{ from: [0.8, -0.6], col: '#ffe0a0', a: 0.9, w: 3 }, { from: [-0.8, 0.2], col: '#5a3a6a', a: 0.5, w: 2.5 }],
};

interface Parts {
  feet: LitFoot[];
  /** Wriggling (toes curling up to get free). */
  wrig: LitFoot[];
}
const partsC = C.slot<Parts>();
function* partsSteps(): Generator<void, Parts> {
  if (partsC.v) return partsC.v;
  const feet: LitFoot[] = [];
  const wrig: LitFoot[] = [];
  for (const h of HUNG) {
    feet.push(yield* litFootSteps(h.id, STANCES.rest.pose, h.w, { leg: 50, light: SUN, res: 1 }));
    yield;
    wrig.push(yield* litFootSteps(h.id, pose({ curl: -0.5, wiggle: [0.5, -0.4, 0.4, -0.4, 0.5] }), h.w, { leg: 50, light: SUN, res: 1 }));
    yield;
  }
  return (partsC.v = { feet, wrig });
}
function partsAt(): Parts {
  if (partsC.v) return partsC.v;
  const g = partsSteps();
  let r = g.next();
  while (!r.done) r = g.next();
  return r.value;
}

/** How far a hung foot has stretched its line down at t (units), and how fast (for the cheese strands' thinning): a
 *  slow, heavy bounce, each out of step; now and then it wriggles and drops a little more. */
function bounceAt(i: number, t: number): { d: number; v: number; wrig: number } {
  const h = HUNG[i];
  const a = t * w(1) + h.ph;
  const d = Math.sin(a) * 9 + Math.sin(a * 2 + 1) * 2.5;
  const v = Math.cos(a);
  // a wriggle once a loop, at its own time
  const wt = (((t + h.ph * 1.3) % LOOP) + LOOP) % LOOP;
  const wrig = sstep(0, 0.2, wt) * (1 - sstep(0.9, 1.3, wt));
  return { d: d + wrig * 6, v, wrig };
}

/** A line at t: its ends on the balcony rails and its sag (pulled down where its feet hang). */
function linePts(li: number, t: number): [number, number][] {
  const L = LINES[li];
  const [x0, y0] = P(-HALF + 0.3, L.Y + 0.2, L.z);
  const [x1, y1] = P(HALF - 0.3, L.Y + 0.2, L.z);
  const pts: [number, number][] = [];
  const hung = HUNG.map((h, i) => ({ h, i })).filter((x) => x.h.line === li);
  for (let k = 0; k <= 32; k++) {
    const u = k / 32;
    let y = lerp(y0, y1, u) + Math.sin(u * Math.PI) * (L.sag + Math.sin(t * w(1) + L.phase) * 2);
    for (const { h, i } of hung) {
      const b = bounceAt(i, t);
      const dd = Math.max(0, 1 - Math.abs(u - h.u) / 0.5);
      y += (12 + b.d) * dd * dd * (3 - 2 * dd);
    }
    pts.push([lerp(x0, x1, u), y]);
  }
  return pts;
}
const along = (pts: [number, number][], u: number): [number, number] => {
  const f = u * (pts.length - 1);
  const i = Math.min(pts.length - 2, Math.floor(f));
  const k = f - i;
  return [lerp(pts[i][0], pts[i + 1][0], k), lerp(pts[i][1], pts[i + 1][1], k)];
};

/** A string of mozzarella: a soft pale rope, glossy on top, its shadow side warm, a thin strand peeling off here and
 *  there. */
function cheeseLine(ctx: Ctx, pts: [number, number][], z: number, t: number): void {
  // (the far lines kept heavier than true perspective would make them, so they carry at small sizes)
  const wd = 13 / z ** 0.7;
  const path = () => {
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  };
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  path();
  ctx.strokeStyle = rgba('#6a4818', 0.9);
  ctx.lineWidth = wd + 2.4;
  ctx.stroke();
  ctx.strokeStyle = '#f0d088';
  ctx.lineWidth = wd;
  ctx.stroke();
  // (lumps along it where it's thicker, melted cheese pooling)
  for (let k = 0; k < 9; k++) {
    const [x, y] = along(pts, 0.06 + k * 0.11 + hash(k + z) * 0.03);
    ctx.fillStyle = '#f6dc9a';
    ctx.beginPath();
    ctx.ellipse(x, y + wd * 0.12, wd * 0.95, wd * 0.66, 0, 0, TAU);
    ctx.fill();
  }
  ctx.save();
  ctx.translate(0, -wd * 0.2);
  path();
  ctx.strokeStyle = '#fff6d8';
  ctx.lineWidth = wd * 0.36;
  ctx.stroke();
  ctx.restore();
  // drips: strings of cheese hanging off it, stretching and swaying, a blob at the end of each
  for (let k = 0; k < 7; k++) {
    const u = 0.08 + hash(k + z * 10) * 0.84;
    const [x, y] = along(pts, u);
    const ph = (t / LOOP + hash(k + 30)) % 1;
    const len = ((8 + hash(k + 4) * 16) * (0.7 + 0.3 * Math.sin(ph * TAU))) / z * 1.8;
    const sw = Math.sin(t * w(1) + k) * 3;
    ctx.strokeStyle = rgba('#6a4818', 0.7);
    ctx.lineWidth = Math.max(1, wd * 0.32) + 1.4;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + sw * 0.5, y + len * 0.6, x + sw, y + len);
    ctx.stroke();
    ctx.strokeStyle = '#f4d890';
    ctx.lineWidth = Math.max(1, wd * 0.32);
    ctx.stroke();
    ctx.fillStyle = '#f6dc9a';
    ctx.beginPath();
    ctx.arc(x + sw, y + len, Math.max(1.2, wd * 0.34), 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#fffbe8';
    ctx.beginPath();
    ctx.arc(x + sw - wd * 0.1, y + len - wd * 0.1, Math.max(0.5, wd * 0.12), 0, TAU);
    ctx.fill();
  }
}

/** A clothes peg: a little wooden clip at (x, y), turned a. */
function peg(ctx: Ctx, x: number, y: number, s: number, a: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(a);
  ctx.scale(s, s);
  solid(ctx, (c) => c.roundRect(-3.5, -11, 7, 22, 2.5), { x: -4, y: -11, w: 8, h: 22 }, 'wood', '#d8b078', { line: 1.2, ink: INK });
  ctx.fillStyle = '#8a8a90';
  ctx.fillRect(-4.2, -2, 8.4, 3);
  ctx.restore();
}

/** A hung foot: hanging from the line by cheese strands stuck round the top of its leg (pegged on as well), the way
 *  a sock hangs by its cuff; the strands stretch as it bounces down and thicken as it comes up; it swings a little, its
 *  toes wriggling now and then. */
function hungFoot(ctx: Ctx, P2: Parts, i: number, t: number): void {
  const h = HUNG[i];
  const L = LINES[h.line];
  const pts = linePts(h.line, t);
  const [x, y] = along(pts, h.u);
  const b = bounceAt(i, t);
  const swing = Math.sin(t * w(1) + h.ph + 0.8) * 0.06 + b.wrig * Math.sin(t * 24) * 0.04;
  const k = h.w / 220;
  const drop = (24 + b.d * 1.6) * k * 2.2;
  const f = b.wrig > 0.5 ? P2.wrig[i] : P2.feet[i];
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(swing);
  // the strands from the line down to the leg's top, thinner the longer they're pulled
  ctx.lineCap = 'round';
  for (let s = 0; s < 5; s++) {
    const sx = (s - 2) * 22 * k;
    const ex = sx * 1.2;
    const lw = Math.max(1.4, (13 - drop * 0.1) * k * 1.6);
    ctx.strokeStyle = rgba('#6a4818', 0.85);
    ctx.lineWidth = lw + 1.8;
    ctx.beginPath();
    ctx.moveTo(sx, 0);
    ctx.quadraticCurveTo(sx * 0.6, drop * 0.5, ex, drop + 6 * k);
    ctx.stroke();
    ctx.strokeStyle = '#f2d48c';
    ctx.lineWidth = lw;
    ctx.stroke();
    ctx.strokeStyle = rgba('#fff8e0', 0.8);
    ctx.lineWidth = lw * 0.3;
    ctx.stroke();
  }
  // the foot, upright, its leg's top at the strands' ends
  drawLitFoot(ctx, f, { tilt: 0, sx: 1, sy: 1, lift: 0 }, 0, drop + f.oy / f.k, h.w);
  // the cheese wrapped round the top of its leg, glossy, a drip off it
  const cw = 64 * k;
  ctx.fillStyle = '#f4d88e';
  ctx.strokeStyle = rgba('#6a4818', 0.85);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-cw, drop);
  ctx.quadraticCurveTo(-cw - 6 * k, drop + 26 * k, -cw * 0.6, drop + 30 * k);
  ctx.quadraticCurveTo(-cw * 0.3, drop + 44 * k, 0, drop + 30 * k);
  ctx.quadraticCurveTo(cw * 0.5, drop + 38 * k, cw, drop + 28 * k);
  ctx.quadraticCurveTo(cw + 6 * k, drop + 6 * k, cw, drop - 2 * k);
  ctx.quadraticCurveTo(0, drop - 10 * k, -cw, drop);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = rgba('#ffffff', 0.75);
  ctx.beginPath();
  ctx.ellipse(-cw * 0.35, drop + 6 * k, cw * 0.4, 5 * k, -0.05, 0, TAU);
  ctx.fill();
  ctx.restore();
  // the pegs on the line, either side
  peg(ctx, x - 40 * k, y + 2, 1.5 / (L.z * 0.7), -0.15);
  peg(ctx, x + 40 * k, y + 2, 1.5 / (L.z * 0.7), 0.15);
}

/** A slice of pizza pegged up by its crust, tip down, swinging; its cheese pulled out into the line on both sides
 *  (where the washing lines come from), a drip of cheese off its tip. */
function hangSlice(ctx: Ctx, li: number, u: number, t: number): void {
  const pts = linePts(li, t);
  const [x, y] = along(pts, u);
  const z = LINES[li].z;
  const s = 1 / z;
  const sw = Math.sin(t * w(1) + 1.2) * 0.08;
  ctx.save();
  ctx.translate(x, y + 2);
  ctx.rotate(sw);
  ctx.scale(s * 1.32, s * 1.32);
  const wd = 64;
  const ln = 88;
  const body = (c: Ctx) => {
    c.moveTo(-wd / 2, 6);
    c.quadraticCurveTo(0, 12, wd / 2, 6);
    c.lineTo(3, ln);
    c.quadraticCurveTo(0, ln + 4, -3, ln);
    c.closePath();
  };
  castShadow(ctx, body, 6, 8, 0.3, '#3a2010');
  solid(ctx, body, { x: -wd / 2, y: 0, w: wd, h: ln + 6 }, 'plastic', '#f6c848', { line: CARD_LINE * 1.1, ink: INK, spec: false });
  // sauce showing at the edges, cheese melting over, pepperoni
  ctx.save();
  ctx.beginPath();
  body(ctx);
  ctx.clip();
  ctx.fillStyle = rgba('#d8401a', 0.5);
  ctx.fillRect(-wd / 2, 0, 6, ln);
  ctx.fillRect(wd / 2 - 6, 0, 6, ln);
  for (const [px, py, pr] of [[-10, 26, 9], [10, 46, 8], [-2, 66, 6]] as const) {
    ctx.fillStyle = '#b82a18';
    ctx.beginPath();
    ctx.arc(px, py, pr, 0, TAU);
    ctx.fill();
    ctx.fillStyle = rgba('#ff9a80', 0.6);
    ctx.beginPath();
    ctx.arc(px - pr * 0.3, py - pr * 0.3, pr * 0.35, 0, TAU);
    ctx.fill();
  }
  ctx.fillStyle = rgba('#fffbe0', 0.5);
  ctx.beginPath();
  ctx.ellipse(-12, 30, 5, 18, 0.15, 0, TAU);
  ctx.fill();
  ctx.restore();
  // the crust along the top, a puffed golden roll
  solid(ctx, (c) => c.roundRect(-wd / 2 - 3, -4, wd + 6, 14, 7), { x: -wd / 2 - 3, y: -4, w: wd + 6, h: 14 }, 'wood', '#d8963e', { line: CARD_LINE * 1.1, ink: INK });
  // a string of cheese dripping off its tip, stretching and letting go (the next oozing in as the last one goes: it
  // fades in, not on in a frame, at the loop point and halfway)
  const ph = (t / LOOP) * 2 % 1;
  const dl = 10 + ph * 26;
  const da = sstep(0, 0.06, ph) * (1 - sstep(0.8, 1, ph));
  ctx.strokeStyle = rgba('#f8eed0', da);
  ctx.lineWidth = 3.4 - ph * 2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, ln);
  ctx.lineTo(0, ln + dl);
  ctx.stroke();
  ctx.fillStyle = rgba('#f8eed0', da);
  ctx.beginPath();
  ctx.arc(0, ln + dl, 3.4, 0, TAU);
  ctx.fill();
  ctx.restore();
  peg(ctx, x - 22 * s * 1.32, y + 2, 1.5 * s, -0.12);
  peg(ctx, x + 22 * s * 1.32, y + 2, 1.5 * s, 0.12);
}

/** A sheet pegged on a line, between u0 and u1, lifting in the breeze. */
function sheet(ctx: Ctx, li: number, u0: number, u1: number, col: string, t: number, len: number): void {
  const pts = linePts(li, t);
  const z = LINES[li].z;
  const n = 10;
  const top: [number, number][] = [];
  for (let i = 0; i <= n; i++) top.push(along(pts, lerp(u0, u1, i / n)));
  const lift = Math.sin(t * w(1) + li * 2) * 0.5 + 0.5;
  const hem = top.map(([x, y], i) => {
    const u = i / n;
    return [x + Math.sin(u * 5 + t * w(2)) * 3 + lift * 8, y + len / z - Math.sin(u * Math.PI) * lift * 8 / z + Math.sin(u * 7 + t * w(1)) * 3 / z] as [number, number];
  });
  const path = (c: Ctx) => {
    top.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    for (let i = hem.length - 1; i >= 0; i--) c.lineTo(hem[i][0], hem[i][1]);
    c.closePath();
  };
  ctx.save();
  ctx.beginPath();
  path(ctx);
  // (a flat fill and a shaded strip down its far side: no gradient made a frame)
  ctx.fillStyle = col;
  ctx.fill();
  ctx.strokeStyle = rgba(INK, 0.7);
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.clip();
  // folds: soft vertical shading that moves
  for (let i = 1; i < 5; i++) {
    const u = i / 5 + Math.sin(t * w(1) + i) * 0.03;
    const [x] = along(pts, lerp(u0, u1, u));
    ctx.fillStyle = rgba('#3a3a6a', 0.1);
    ctx.fillRect(x - 3, 0, 6, H);
  }
  // its far side in shade, the sun through it
  ctx.fillStyle = rgba('#3a3a6a', 0.12);
  ctx.fillRect((top[0][0] + top[n][0]) / 2, 0, W, H);
  ctx.fillStyle = rgba('#fff8e0', 0.2);
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
  for (const u of [u0 + 0.01, u1 - 0.01]) {
    const [x, y] = along(pts, u);
    peg(ctx, x, y + 2, 1 / z, 0);
  }
}

/** The cat in the doorway: sitting, its head turning to follow the bouncing feet, its tail flicking. */
function cat(ctx: Ctx, t: number): void {
  const [dx, dy] = P(-HALF + 0.12, GROUND, 1.45);
  const x = dx + 30;
  const y = dy + 2;
  const look = Math.sin(t * w(1) + 0.4) * 0.15;
  groundShadow(ctx, x + 4, y, 22, 4, 0.5, '#1a0c08');
  // the tail, flicking round on the step
  const tf = Math.sin(t * w(3)) * 0.5 + Math.sin(t * w(5)) * 0.2;
  ctx.strokeStyle = INK;
  ctx.lineCap = 'round';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(x + 12, y - 4);
  ctx.quadraticCurveTo(x + 32, y - 2, x + 34 + tf * 8, y - 16 - tf * 6);
  ctx.stroke();
  ctx.strokeStyle = '#e88a3a';
  ctx.lineWidth = 4.6;
  ctx.stroke();
  // its body: a ginger loaf sitting up
  const body = (c: Ctx) => {
    c.moveTo(x - 16, y);
    c.quadraticCurveTo(x - 20, y - 26, x - 6, y - 34);
    c.lineTo(x + 8, y - 34);
    c.quadraticCurveTo(x + 20, y - 24, x + 16, y);
    c.closePath();
  };
  solid(ctx, body, { x: x - 20, y: y - 36, w: 40, h: 38 }, 'fur', '#e8903a', { line: CARD_LINE * 0.8, ink: INK });
  // stripes
  ctx.strokeStyle = rgba('#a8501a', 0.8);
  ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(x - 14, y - 10 - i * 7);
    ctx.quadraticCurveTo(x - 8, y - 12 - i * 7, x - 6, y - 8 - i * 7);
    ctx.stroke();
  }
  // its head, turned up at the washing
  ctx.save();
  ctx.translate(x + 1, y - 40);
  ctx.rotate(look);
  const head = (c: Ctx) => {
    c.ellipse(0, 0, 14, 12, 0, 0, TAU);
  };
  solid(ctx, head, { x: -14, y: -12, w: 28, h: 24 }, 'fur', '#f0a048', { line: CARD_LINE * 0.8, ink: INK });
  for (const s of [-1, 1]) {
    ctx.fillStyle = '#e8903a';
    ctx.beginPath();
    ctx.moveTo(s * 12, -4);
    ctx.lineTo(s * 12, -18);
    ctx.lineTo(s * 3, -10);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.4;
    ctx.stroke();
    // eyes looking up
    ctx.fillStyle = '#c8e060';
    ctx.beginPath();
    ctx.ellipse(s * 5, -2, 3.2, 3.6, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#1a1010';
    ctx.beginPath();
    ctx.ellipse(s * 5 + look * 4, -3.5, 1.2, 2.6, 0, 0, TAU);
    ctx.fill();
  }
  ctx.fillStyle = '#e8708a';
  ctx.beginPath();
  ctx.moveTo(-1.6, 3);
  ctx.lineTo(1.6, 3);
  ctx.lineTo(0, 5);
  ctx.fill();
  ctx.restore();
}

/** A drip of whey falling from a hung foot to the cobbles, a little splat. */
function drip(ctx: Ctx, t: number): void {
  const ph = (t / LOOP) * 2 % 1;
  const h = HUNG[1];
  const pts = linePts(h.line, t);
  const [x, y] = along(pts, h.u);
  const y0 = y + h.w * 1.3;
  const [, yg] = P(0.28, GROUND, 1.5);
  const k = sstep(0.1, 0.5, ph);
  const yy = lerp(y0, yg, k * k);
  if (ph < 0.5) {
    ctx.fillStyle = rgba('#fff8e0', 0.9);
    ctx.beginPath();
    ctx.ellipse(x + 6, yy, 2.4, 3.4, 0, 0, TAU);
    ctx.fill();
  } else if (ph < 0.7) {
    const s = (ph - 0.5) / 0.2;
    ctx.strokeStyle = rgba('#fff8e0', 0.8 * (1 - s));
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(x + 6, yg, 3 + s * 10, 1 + s * 3, 0, 0, TAU);
    ctx.stroke();
  }
}

/** The hung feet's shadows on the cobbles below (the sun nearly overhead), firmer as they bounce down. */
function shadows(ctx: Ctx, t: number): void {
  HUNG.forEach((h, i) => {
    const L = LINES[h.line];
    const [x] = along(linePts(h.line, t), h.u);
    const X = ((x - VP.x) * L.z) / F;
    const [sx, sy] = P(X + 0.12, GROUND, L.z + 0.15);
    const b = bounceAt(i, t);
    groundShadow(ctx, sx, sy, (h.w * 0.42) / (L.z * 0.75), 5 / L.z, 0.28 + b.d * 0.008, '#2a1408');
  });
}

function scene(ctx: Ctx, P2: Parts, t: number): void {
  shadows(ctx, t);
  // far to near: the far line's washing, Bob's line, the near line with its feet
  const far = linePts(2, t);
  cheeseLine(ctx, far, LINES[2].z, t);
  sheet(ctx, 2, 0.1, 0.36, '#f4f0e8', t, 110);
  sheet(ctx, 2, 0.62, 0.86, '#e8a0b0', t, 100);
  cheeseLine(ctx, linePts(1, t), LINES[1].z, t);
  sheet(ctx, 1, 0.04, 0.3, '#8ac0e8', t, 150);
  hungFoot(ctx, P2, 2, t);
  sheet(ctx, 1, 0.7, 0.96, '#f8f4ec', t, 160);
  cat(ctx, t);
  drip(ctx, t);
  cheeseLine(ctx, linePts(0, t), LINES[0].z, t);
  sheet(ctx, 0, 0.86, 0.99, '#fbf8f0', t, 130);
  hangSlice(ctx, 0, 0.11, t);
  hungFoot(ctx, P2, 0, t);
  hungFoot(ctx, P2, 1, t);
}

export const MOZZWEB_CARD: CardSceneSpec = {
  id: 'mozzweb',
  frame: 'window',
  motion: 'moving',
  focus: { x: 280, y: 130, r: 110 },
  budget: 2.25 * 1048576,
  textures: ['stone'],
  layers: [
    { id: 'world', draw: (ctx, r) => {
      sky(ctx, r);
      piazza(ctx, r);
      houses(ctx, r);
      cobbles(ctx, r);
      puddle(ctx);
      shop(ctx, r);
      doorway(ctx, r);
    } },
    { id: 'moment', stillOnly: true, motion: 'sprite', draw: (ctx) => scene(ctx, partsAt(), STILL_T) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'window' }, 0.0, '#fff6e8', 0.04, { warm: '#ffc080', cool: '#6a90d0', a: 0.12 }),
  shade: cardVignette({ frame: 'window' }, 0.3, '#2a1408', 0.5),
};

registerCardScene(MOZZWEB_CARD, (k) => {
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
