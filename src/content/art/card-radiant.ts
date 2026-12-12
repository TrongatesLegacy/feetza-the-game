// Radiant Crust's card (Epic: a window, always moving): the lido (the Epic gate, RA1). An open-air lido at noon, low on
// the hot tiled deck: the sun is a pizza, huge in the top left, its cheese bubbling, its glow pouring down. Five
// sunbathing feet sit on their loungers in a row from far to near, toes to us, on striped towels, and each is pinker
// than the one behind it the nearer it is to the pizza's glow: the far ones pale under a parasol, the nearest
// lobster-red, steaming. As the loop goes the nearest cooks: redder, steam curling off it, until it hops up off its
// lounger, flips over in the air to do its other side and lands back with a puff; then it starts to colour again.
// Around them: the pool's turquoise glitter on the right with its lane ropes and a rubber ring bobbing, parasols, a
// white deco pavilion and a high board across the water, palms, the heat wobbling over the tiles.
//
// Far to near: the sky and the pizza sun, the pavilion and palms, the pool, the deck; live: the sun's glow and
// bubbling, the feet (the near one's colour and flip), the steam, the pool's glints and the ring, the heat shimmer.

import { type CardSceneSpec, CARD_LINE, cardGrade, cardVignette } from '../../art/scene/card';
import { cardCache } from '../../art/scene/cardCache';
import { loopRate } from '../../art/scene/cardLive';
import { type R, glowAt, glowFast, groundShadow, solid } from '../../art/scene/kit';
import { type FootLight, type LitFoot, drawLegOn, drawLitFoot, legTop, litFootSteps } from '../../art/scene/litFoot';
import { surface } from '../../art/scene/paint';
import { cloud } from '../../art/scene/sky';
import { texture } from '../../art/scene/texture';
import { twinkle } from '../../art/scene/treasure';
import { STANCES } from '../../art/style/figure';
import { pose } from '../../art/style/kit';
import { type Ctx, makeCanvas, mix, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const C = cardCache('radiant');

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
const hash = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};
const INK = '#2a1a14';

// ——— the deck in perspective: X across, Z into the picture, the eye a unit above the tiles ———

const HZ = 126;
const VPX = 280;
const FOC = 180;
/** (X runs to our left: the pool on the left under the sun, the loungers on the right.) */
const G = (X: number, Z: number, Y = 0): [number, number] => [VPX - (FOC * X) / Z, HZ + (FOC * (1 - Y)) / Z];

/** The pizza sun. */
const SUN = { x: 124, y: 74, r: 70 };
/** The pool's near edge, at X (the deck to its left). */
const POOL_X = 1.0;
/** The sunbathers, far to near: their foot, place, and how cooked (0 pale … 1 lobster). */
const BATHERS = [
  { id: 'garlicgary', X: 0.5, Z: 3.7, heat: 0 },
  { id: 'clara', X: -0.05, Z: 3.05, heat: 0.25 },
  { id: 'bob', X: -0.55, Z: 2.5, heat: 0.5 },
  { id: 'patty', X: -1.0, Z: 2.05, heat: 0.75 },
  { id: 'baby', X: -1.38, Z: 1.72, heat: 1 },
] as const;
/** A lounger's length (its foot end at the bather's Z). */
const LOUNGER = 1.0;
const footW = (Z: number) => 150 / Z;
/** From this bather on (the near two) the legs run up out of the card; the far ones' fade. */
const GROUNDED = 0;
/** The sun's flare: its heat rolls down over the row and the near one sizzles. */
const FLARE = { at: 2.2 };
const STILL_T = 2.75;

// ——— the still world ———

function sky(ctx: Ctx, r: R): void {
  const g = ctx.createLinearGradient(0, 0, 0, HZ);
  g.addColorStop(0, '#2a8ae8');
  g.addColorStop(0.7, '#6ac0f4');
  g.addColorStop(1, '#bfe8fa');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, HZ + 4);
  cloud(ctx, r, 430, 34, 110, 20, { lit: '#ffffff', body: '#eef4fa', shadow: '#b8cce0', sunX: 100, sunY: 20, rim: 0.7, kind: 'cumulus', a: 0.95 });
  cloud(ctx, r, 520, 70, 70, 14, { lit: '#ffffff', body: '#e8f0f8', shadow: '#b0c4dc', sunX: 100, sunY: 20, rim: 0.7, kind: 'cumulus', a: 0.8 });
}

/** The pizza sun, painted once: a huge pepperoni pizza blazing, its crust a ring of fire-gold, the cheese white-hot at
 *  its heart, blistered, a corona of heat round it. Its bubbling and its rays are live. */
function pizzaSun(ctx: Ctx, r: R): void {
  const { x, y, r: R0 } = SUN;
  glowAt(ctx, x, y, R0 * 2.4, '#fff2b0', 0.35);
  glowAt(ctx, x, y, R0 * 1.5, '#ffd060', 0.4);
  // the crust
  const g = ctx.createRadialGradient(x - R0 * 0.2, y - R0 * 0.2, R0 * 0.2, x, y, R0);
  g.addColorStop(0, '#fff8d8');
  g.addColorStop(0.8, '#ffd070');
  g.addColorStop(0.93, '#f0a038');
  g.addColorStop(1, '#c8701e');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, R0, 0, TAU);
  ctx.fill();
  // the cheese inside the crust: hot, blistered, sauce peeping at its edge
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, R0 * 0.86, 0, TAU);
  ctx.clip();
  const cg = ctx.createRadialGradient(x - R0 * 0.25, y - R0 * 0.2, 0, x, y, R0 * 0.86);
  cg.addColorStop(0, '#fffef0');
  cg.addColorStop(0.6, '#fff0a8');
  cg.addColorStop(1, '#ffc050');
  ctx.fillStyle = cg;
  ctx.fillRect(x - R0, y - R0, R0 * 2, R0 * 2);
  for (let i = 0; i < 26; i++) {
    const a = r() * TAU;
    const d = Math.sqrt(r()) * R0 * 0.8;
    ctx.fillStyle = rgba('#e8902a', 0.3);
    ctx.beginPath();
    ctx.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, 3 + r() * 6, 0, TAU);
    ctx.fill();
  }
  // pepperoni, glowing like sunspots
  for (const [px, py, pr] of [[-0.4, -0.15, 0.17], [0.15, -0.45, 0.15], [0.38, 0.2, 0.16], [-0.1, 0.42, 0.14], [-0.5, 0.35, 0.12], [0.1, 0.05, 0.13]] as const) {
    const cx = x + px * R0;
    const cy = y + py * R0;
    const rr = pr * R0;
    const pg = ctx.createRadialGradient(cx - rr * 0.3, cy - rr * 0.3, 0, cx, cy, rr);
    pg.addColorStop(0, '#ff8a4a');
    pg.addColorStop(1, '#c8301a');
    ctx.fillStyle = pg;
    ctx.beginPath();
    ctx.arc(cx, cy, rr, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = rgba('#8a1a0a', 0.5);
    ctx.lineWidth = 1.4;
    ctx.stroke();
    // its cupped rim catching the light, grease shining in it, its shadow side
    ctx.strokeStyle = rgba('#ffb890', 0.8);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(cx, cy, rr * 0.85, Math.PI * 0.95, Math.PI * 1.6);
    ctx.stroke();
    ctx.fillStyle = rgba('#5a0a04', 0.35);
    ctx.beginPath();
    ctx.arc(cx + rr * 0.15, cy + rr * 0.15, rr * 0.8, 0, Math.PI);
    ctx.fill();
    ctx.fillStyle = rgba('#fff4e0', 0.85);
    ctx.beginPath();
    ctx.ellipse(cx - rr * 0.35, cy - rr * 0.35, rr * 0.22, rr * 0.12, -0.6, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
  ctx.strokeStyle = rgba('#a8501a', 0.7);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, R0 * 0.86, 0, TAU);
  ctx.stroke();
  // the crust's bubbles
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * TAU + r() * 0.2;
    ctx.fillStyle = rgba('#fff0c0', 0.6);
    ctx.beginPath();
    ctx.arc(x + Math.cos(a) * R0 * 0.93, y + Math.sin(a) * R0 * 0.93, 3 + r() * 3, 0, TAU);
    ctx.fill();
  }
}

/** Across the pool: a white deco pavilion with blue bands and round windows, the high board, palms, the far wall's
 *  bunting, all bleached in the noon haze. */
function pavilion(ctx: Ctx, r: R): void {
  const yb = HZ + 2;
  // the pavilion
  const px0 = 330;
  const px1 = 560;
  surface(ctx, r, { x: px0, y: yb - 50, w: px1 - px0, h: 52 }, '#f4f0e8', { vary: 0.3, strokes: 0.15, seed: 3 });
  ctx.fillStyle = '#4a9ad8';
  ctx.fillRect(px0, yb - 40, px1 - px0, 3);
  ctx.fillRect(px0, yb - 12, px1 - px0, 3);
  // its round tower
  surface(ctx, r, { x: 430, y: yb - 84, w: 50, h: 86 }, '#f8f4ec', { vary: 0.3, seed: 4 });
  ctx.fillStyle = '#4a9ad8';
  ctx.fillRect(430, yb - 84, 50, 5);
  ctx.fillStyle = rgba('#a8b8c8', 0.4);
  ctx.fillRect(462, yb - 84, 18, 86);
  for (const wx of [352, 380, 404, 500, 528]) {
    ctx.fillStyle = '#5a8ab8';
    ctx.beginPath();
    ctx.arc(wx, yb - 26, 5, 0, TAU);
    ctx.fill();
  }
  ctx.strokeStyle = rgba(INK, 0.5);
  ctx.lineWidth = 0.8;
  ctx.strokeRect(px0, yb - 50, px1 - px0, 52);
  ctx.strokeRect(430, yb - 84, 50, 86);
  // the high board: a white tower with a ladder and its board out over the water
  ctx.strokeStyle = '#e8eef4';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(392, yb);
  ctx.lineTo(392, yb - 70);
  ctx.moveTo(404, yb);
  ctx.lineTo(404, yb - 70);
  ctx.stroke();
  ctx.lineWidth = 1;
  for (let y = yb - 6; y > yb - 70; y -= 7) {
    ctx.beginPath();
    ctx.moveTo(392, y);
    ctx.lineTo(404, y);
    ctx.stroke();
  }
  ctx.fillStyle = '#4a9ad8';
  ctx.fillRect(372, yb - 72, 36, 4);
  // palms behind
  for (const [x, h, s] of [[312, 70, 1], [548, 86, 1.1], [500, 60, 0.8]] as const) palm(ctx, r, x, yb, h, s);
  // the far deck's edge: a white kerb
  ctx.fillStyle = '#f8f8f4';
  ctx.fillRect(0, yb - 2, W, 4);
}

function palm(ctx: Ctx, r: R, x: number, y: number, h: number, s: number): void {
  ctx.strokeStyle = '#8a6a4a';
  ctx.lineWidth = 4 * s;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo(x + 8 * s, y - h * 0.6, x + 4 * s, y - h);
  ctx.stroke();
  for (let i = 0; i < 7; i++) {
    const a = -Math.PI / 2 + (i - 3) * 0.5 + (r() - 0.5) * 0.2;
    const l = 30 * s;
    const ex = x + 4 * s + Math.cos(a) * l;
    const ey = y - h + Math.sin(a) * l * 0.6 + 10 * s;
    ctx.strokeStyle = mix('#3a8a3a', '#6ab84a', r());
    ctx.lineWidth = 4 * s;
    ctx.beginPath();
    ctx.moveTo(x + 4 * s, y - h);
    ctx.quadraticCurveTo((x + ex) / 2 + 4 * s, y - h - 10 * s, ex, ey);
    ctx.stroke();
  }
}

/** The deck and the pool: the tiles in perspective (white and sky blue, hot and bright under the sun), the pool's
 *  turquoise on the right with its tiled edge, lane ropes, the black lane lines wobbling on its floor. */
function deck(ctx: Ctx, r: R): void {
  ctx.fillStyle = '#f4efe4';
  ctx.fillRect(0, HZ, W, H - HZ);
  // tiles
  for (let Z = 1; Z < 14; Z *= 1.16) {
    const Z1 = Z * 1.16;
    for (let X = -4; X < POOL_X; X += 0.28) {
      const a = G(X, Z1);
      const b = G(Math.min(POOL_X, X + 0.28), Z1);
      const c = G(Math.min(POOL_X, X + 0.28), Z);
      const d = G(X, Z);
      const odd = (Math.round(X / 0.28) + Math.round(Math.log(Z) / Math.log(1.16))) % 2;
      ctx.fillStyle = odd ? '#fbf8f0' : '#bfdcec';
      ctx.beginPath();
      ctx.moveTo(...a);
      ctx.lineTo(...b);
      ctx.lineTo(...c);
      ctx.lineTo(...d);
      ctx.closePath();
      ctx.fill();
    }
  }
  surface(ctx, r, { x: 0, y: HZ, w: W, h: H - HZ }, '#f0e8d8', { over: true, vary: 0.2, mottle: 0.2, strokes: 0.05, seed: 8 });
  // the sun's warmth lying on the deck on the left, under the pizza
  const [gx] = G(BATHERS[BATHERS.length - 1].X, 1.7);
  const sg = ctx.createRadialGradient(gx, H, 0, gx, H, 320);
  sg.addColorStop(0, rgba('#ffc070', 0.35));
  sg.addColorStop(1, rgba('#ffc070', 0));
  ctx.fillStyle = sg;
  ctx.fillRect(0, HZ, W, H - HZ);
  // the pool
  const pool = (c: Ctx) => {
    c.moveTo(...G(POOL_X, 14));
    c.lineTo(-10, HZ + 2);
    c.lineTo(-10, H + 10);
    c.lineTo(...G(POOL_X, 0.9));
    c.closePath();
  };
  ctx.save();
  ctx.beginPath();
  pool(ctx);
  ctx.clip();
  const pg = ctx.createLinearGradient(0, HZ, 0, H);
  pg.addColorStop(0, '#6ad8e8');
  pg.addColorStop(1, '#18a0c8');
  ctx.fillStyle = pg;
  ctx.fillRect(0, HZ, W, H - HZ);
  texture(ctx, 'caustics', pool, { x: -10, y: HZ, w: 300, h: H - HZ }, { blend: 'screen', alpha: 0.4, scale: 70 });
  // the lane lines on its floor, wobbling
  ctx.strokeStyle = rgba('#0a4a6a', 0.35);
  ctx.lineWidth = 4;
  for (const X of [1.4, 2.4, 3.4]) {
    ctx.beginPath();
    for (let Z = 1; Z < 14; Z *= 1.1) {
      const [x, y] = G(X, Z);
      const wob = Math.sin(Z * 3 + X) * 2;
      if (Z === 1) ctx.moveTo(x + wob, y);
      else ctx.lineTo(x + wob, y);
    }
    ctx.stroke();
  }
  // lane ropes: floats in red and white
  for (const X of [1.9, 2.9]) {
    for (let Z = 1; Z < 14; Z *= 1.06) {
      const [x, y] = G(X, Z, 0.02);
      const rr = 5 / Z;
      ctx.fillStyle = Math.round(Math.log(Z) / Math.log(1.06)) % 4 < 2 ? '#e8302a' : '#ffffff';
      ctx.beginPath();
      ctx.ellipse(x, y, rr * 1.6, rr, 0, 0, TAU);
      ctx.fill();
    }
  }
  ctx.restore();
  // its edge: white coping along the deck, a blue tile band down inside
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(...G(POOL_X, 14));
  ctx.lineTo(...G(POOL_X, 0.9));
  ctx.stroke();
  ctx.strokeStyle = '#2a6ab8';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(...G(POOL_X + 0.03, 14, -0.05));
  ctx.lineTo(...G(POOL_X + 0.03, 0.9, -0.05));
  ctx.stroke();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(...G(POOL_X - 0.02, 14));
  ctx.lineTo(...G(POOL_X - 0.02, 0.9));
  ctx.stroke();
  // the pool ladder near
  const [lx, ly] = G(POOL_X + 0.05, 1.25);
  ctx.strokeStyle = '#c8d0dc';
  ctx.lineWidth = 3;
  for (const dx of [0, 22]) {
    ctx.beginPath();
    ctx.moveTo(lx + dx, ly + 20);
    ctx.lineTo(lx + dx, ly - 30);
    ctx.quadraticCurveTo(lx + dx - 4, ly - 44, lx + dx - 16, ly - 38);
    ctx.stroke();
  }
}

/** On the deck between the pool and the loungers: wet footprints from the pool's edge, a bottle of sun lotion, a
 *  folded towel. */
function deckProps(ctx: Ctx): void {
  for (let i = 0; i < 7; i++) {
    const u = i / 6;
    const X = 0.95 - u * 1.15 + (i % 2 ? 0.08 : -0.08);
    const Z = 1.25 + u * 1.0;
    const [x, y] = G(X, Z);
    const s = 1 / Z;
    ctx.fillStyle = rgba('#9ab8c8', 0.55 * (1 - u * 0.5));
    ctx.beginPath();
    ctx.ellipse(x, y, 7 * s * 1.6, 3.2 * s * 1.6, 0, 0, TAU);
    ctx.fill();
    for (let k = 0; k < 4; k++) {
      ctx.beginPath();
      ctx.arc(x - 8 * s * 1.6 + k * 5 * s * 1.6, y - 6 * s * 1.6, 1.6 * s * 1.6, 0, TAU);
      ctx.fill();
    }
  }
  // the sun lotion: a tall orange bottle, its cap, a sun on its label
  const [bx, by] = G(0.42, 1.32);
  groundShadow(ctx, bx + 6, by, 12, 3, 0.4, '#3a2a4a');
  solid(ctx, (c) => c.roundRect(bx - 9, by - 40, 18, 40, 6), { x: bx - 9, y: by - 40, w: 18, h: 40 }, 'plastic', '#ff9a2a', { line: CARD_LINE * 0.8, ink: INK });
  solid(ctx, (c) => c.roundRect(bx - 6, by - 50, 12, 11, 3), { x: bx - 6, y: by - 50, w: 12, h: 11 }, 'plastic', '#ffffff', { line: CARD_LINE * 0.7, ink: INK });
  ctx.fillStyle = '#ffe060';
  ctx.beginPath();
  ctx.arc(bx, by - 22, 5, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 7px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SPF 50', bx, by - 9);
}

/** A parasol on its pole: a striped canopy seen from below and to the side, its shade on the deck. */
function parasol(ctx: Ctx, X: number, Z: number, cols: [string, string]): void {
  const [bx, by] = G(X, Z);
  const [tx, ty] = G(X, Z, 2.2);
  const rr = 120 / Z;
  // its shade on the tiles (the sun high on the left: just right of the pole)
  ctx.fillStyle = rgba('#5a6a8a', 0.28);
  ctx.beginPath();
  ctx.ellipse(bx + rr * 0.3, by + 4 / Z, rr * 0.9, rr * 0.22, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = '#e8e8e8';
  ctx.lineWidth = Math.max(1.5, 5 / Z);
  ctx.beginPath();
  ctx.moveTo(bx, by);
  ctx.lineTo(tx, ty);
  ctx.stroke();
  // the canopy: eight panels
  for (let i = 0; i < 8; i++) {
    const a0 = Math.PI + (i / 8) * Math.PI;
    const a1 = Math.PI + ((i + 1) / 8) * Math.PI;
    ctx.fillStyle = i % 2 ? cols[0] : cols[1];
    ctx.beginPath();
    ctx.moveTo(tx, ty - rr * 0.28);
    ctx.lineTo(tx + Math.cos(a0) * rr, ty + rr * 0.1 + Math.sin(a0) * rr * 0.1);
    ctx.quadraticCurveTo(tx + Math.cos((a0 + a1) / 2) * rr * 1.02, ty + rr * 0.18, tx + Math.cos(a1) * rr, ty + rr * 0.1 + Math.sin(a1) * rr * 0.1);
    ctx.closePath();
    ctx.fill();
  }
  ctx.strokeStyle = INK;
  ctx.lineWidth = Math.max(0.8, 2 / Z);
  ctx.beginPath();
  ctx.moveTo(tx - rr, ty + rr * 0.1);
  ctx.quadraticCurveTo(tx, ty - rr * 0.5, tx + rr, ty + rr * 0.1);
  ctx.stroke();
  // the sun through its top: a warm glow on the left panels
  ctx.fillStyle = rgba('#fff8d0', 0.25);
  ctx.beginPath();
  ctx.moveTo(tx, ty - rr * 0.28);
  ctx.lineTo(tx - rr, ty + rr * 0.1);
  ctx.lineTo(tx, ty + rr * 0.18);
  ctx.closePath();
  ctx.fill();
}

/** A lounger seen lengthways from its head end (the sunbather's view down it): a white frame on its legs, its seat a
 *  slatted bed with a striped towel along it, running from near us (Zn) to its foot end (Zf). */
function lounger(ctx: Ctx, X: number, Zf: number, towel: [string, string]): void {
  const Zn = Zf - LOUNGER;
  const hw = 0.27;
  const Y = 0.3;
  const q = (x0: number, x1: number, z0: number, z1: number, y = Y): [number, number][] => [G(x0, z0, y), G(x1, z0, y), G(x1, z1, y), G(x0, z1, y)];
  const fill = (pts: [number, number][], col: string, line = true) => {
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
    ctx.fillStyle = col;
    ctx.fill();
    if (line) {
      ctx.strokeStyle = INK;
      ctx.lineWidth = Math.max(0.8, (CARD_LINE * 0.9) / Zf);
      ctx.stroke();
    }
  };
  // its shadow on the tiles (the sun high on the left: a little to the right)
  fill(q(X - hw + 0.06, X + hw + 0.12, Zn + 0.05, Zf + 0.05, 0), rgba('#4a5a8a', 0.3), false);
  // legs
  ctx.strokeStyle = '#8a92a4';
  for (const [dx, z] of [[-hw, Zf], [hw, Zf], [-hw, Zn + 0.1], [hw, Zn + 0.1]] as const) {
    const [x0, y0] = G(X + dx * 0.9, z, 0);
    const [, y1] = G(X + dx * 0.9, z, Y);
    ctx.lineWidth = Math.max(1, 6 / z);
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x0, y1);
    ctx.stroke();
  }
  // the back, raised at the far end behind the bather, the towel draped over it
  const back: [number, number][] = [G(X - hw, Zf, Y), G(X + hw, Zf, Y), G(X + hw * 0.92, Zf + 0.32, Y + 0.62), G(X - hw * 0.92, Zf + 0.32, Y + 0.62)];
  fill(back, '#eef0f4');
  for (let i = 0; i < 7; i++) {
    if (i % 2) continue;
    const u0 = i / 7;
    const u1 = (i + 1) / 7;
    const at = (u: number, v: number): [number, number] => {
      const [ax, ay] = back[0];
      const [bx, by] = back[1];
      const [cx, cy] = back[2];
      const [dx, dy] = back[3];
      const x0 = ax + (bx - ax) * u;
      const y0 = ay + (by - ay) * u;
      const x1 = dx + (cx - dx) * u;
      const y1 = dy + (cy - dy) * u;
      return [x0 + (x1 - x0) * v, y0 + (y1 - y0) * v];
    };
    fill([at(u0, 0), at(u1, 0), at(u1, 0.95), at(u0, 0.95)], towel[1], false);
  }
  // the bed's side, then its top with the towel's stripes running along it
  fill([G(X - hw, Zn, Y), G(X - hw, Zf, Y), G(X - hw, Zf, Y - 0.1), G(X - hw, Zn, Y - 0.1)], '#a8b0c0');
  fill([G(X - hw, Zn, Y), G(X + hw, Zn, Y), G(X + hw, Zn, Y - 0.1), G(X - hw, Zn, Y - 0.1)], '#c8d0dc');
  fill(q(X - hw, X + hw, Zn, Zf), '#f8f8f4');
  const n = 7;
  for (let i = 0; i < n; i++) {
    const x0 = X - hw * 0.84 + (i / n) * hw * 1.68;
    const x1 = X - hw * 0.84 + ((i + 1) / n) * hw * 1.68;
    fill(q(x0, x1, Zn - 0.05, Zf - 0.04, Y + 0.005), i % 2 ? towel[0] : towel[1], false);
  }
  // the towel's shade on the far side (the light from the left)
  fill(q(X + hw * 0.5, X + hw * 0.84, Zn - 0.05, Zf - 0.04, Y + 0.006), rgba('#3a2a5a', 0.12), false);
  // the frame's near end, bright
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = Math.max(1, 4 / Zn);
  ctx.beginPath();
  ctx.moveTo(...G(X - hw, Zn, Y));
  ctx.lineTo(...G(X + hw, Zn, Y));
  ctx.stroke();
}

// ——— the live parts ———

/** The noon light on a foot lying toes up (the key from the pizza sun up on the left). */
const NOON: FootLight = {
  key: { from: [-0.7, -0.7], lit: '#fffaf0', shade: '#9a8ab0' },
  wash: '#fffaf6',
  bounce: { col: '#c8e8f4', a: 0.2 },
  rims: [{ from: [-0.8, -0.6], col: '#fff0c0', a: 0.9, w: 3 }],
};

/** Sunburn laid over a painted foot: its colour pushed to pink and on to lobster red, keeping its light and shade. */
function burn(f: LitFoot, heat: number): LitFoot {
  if (heat <= 0) return f;
  const x = f.canvas.getContext('2d')!;
  const [keep, kx] = makeCanvas(f.canvas.width, f.canvas.height);
  kx.drawImage(f.canvas, 0, 0);
  x.save();
  x.globalCompositeOperation = 'source-atop';
  x.fillStyle = rgba(mix('#ff9a8a', '#ff4a30', heat), 0.12 + heat * 0.3);
  x.fillRect(0, 0, f.canvas.width, f.canvas.height);
  x.globalCompositeOperation = 'multiply';
  x.fillStyle = mix('#ffffff', '#ffc8b8', heat);
  x.fillRect(0, 0, f.canvas.width, f.canvas.height);
  // (only where the foot is)
  x.globalCompositeOperation = 'destination-in';
  x.drawImage(keep, 0, 0);
  x.restore();
  return f;
}

interface Parts {
  feet: LitFoot[];
  /** The near one at its sizzle: lobster, toes curled tight. */
  sizzle: LitFoot;
}
const partsC = C.slot<Parts>();
function* partsSteps(): Generator<void, Parts> {
  if (partsC.v) return partsC.v;
  const feet: LitFoot[] = [];
  for (const [i, b] of BATHERS.entries()) {
    const f = yield* litFootSteps(b.id, STANCES.rest.pose, footW(b.Z), { leg: i >= GROUNDED ? 60 : 110, light: i >= GROUNDED ? NOON : { ...NOON, fade: [380, 300] } });
    feet.push(burn(i >= GROUNDED ? legTop(f) : f, b.heat));
    yield;
  }
  const near = BATHERS[BATHERS.length - 1];
  const sizzle = burn(legTop(yield* litFootSteps(near.id, pose({ curl: 0.6, wiggle: [0.5, -0.35, 0.35, -0.35, 0.45] }), footW(near.Z), { leg: 60, light: NOON })), 1.15);
  return (partsC.v = { feet, sizzle });
}
function partsAt(): Parts {
  if (partsC.v) return partsC.v;
  const g = partsSteps();
  let r = g.next();
  while (!r.done) r = g.next();
  return r.value;
}

/** The sun's flare: 0 … 1 … 0 round FLARE.at, and how far its heat has come down the row (0 the near end … 1 the far). */
function flareAt(t: number): number {
  return sstep(FLARE.at - 0.6, FLARE.at, t) * (1 - sstep(FLARE.at + 0.4, FLARE.at + 2.6, t));
}

/** The sun's live layer: its glow breathing, rays turning, the cheese bubbling, the flare. */
function sunLive(ctx: Ctx, t: number): void {
  const { x, y, r: R0 } = SUN;
  const br = 0.5 + 0.5 * Math.sin(t * w(2));
  const fl = flareAt(t);
  glowFast(ctx, x, y, R0 * (1.6 + fl * 0.8), '#fff4c0', 0.25 + br * 0.15 + fl * 0.35);
  // rays: soft wedges turning slowly, longer in the flare
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU + t * w(0.125);
    const l = R0 * (1.5 + 0.25 * Math.sin(t * w(3) + i) + fl * 0.8);
    ctx.fillStyle = rgba('#fff0b0', 0.1 + fl * 0.12);
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a - 0.05) * R0, y + Math.sin(a - 0.05) * R0);
    ctx.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
    ctx.lineTo(x + Math.cos(a + 0.05) * R0, y + Math.sin(a + 0.05) * R0);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  // its heat pouring down on the near loungers: a warm wedge of light, brighter in the flare
  const [nx, ny] = G(BATHERS[BATHERS.length - 1].X, BATHERS[BATHERS.length - 1].Z);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const bg = ctx.createLinearGradient(x, y, nx, ny);
  bg.addColorStop(0, rgba('#fff0b0', 0.22 + fl * 0.25));
  bg.addColorStop(1, rgba('#ffb060', 0.04 + fl * 0.12));
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.moveTo(x + R0 * 0.5, y + R0 * 0.6);
  ctx.lineTo(nx - 120, ny + 10);
  ctx.lineTo(nx + 140, ny - 30);
  ctx.lineTo(x + R0 * 0.9, y + R0 * 0.1);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  // bubbles rising and popping in the cheese
  for (let i = 0; i < 9; i++) {
    const ph = ((t / LOOP) * (2 + (i % 3)) + hash(i)) % 1;
    const a = hash(i + 4) * TAU;
    const d = Math.sqrt(hash(i + 9)) * R0 * 0.7;
    const bx = x + Math.cos(a) * d;
    const by = y + Math.sin(a) * d;
    const rr = 2 + Math.sin(ph * Math.PI) * 6;
    ctx.fillStyle = rgba('#fffef0', 0.8 * Math.sin(ph * Math.PI));
    ctx.strokeStyle = rgba('#e8902a', 0.6 * Math.sin(ph * Math.PI));
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(bx, by, rr, 0, TAU);
    ctx.fill();
    ctx.stroke();
  }
  // the heat coming down off it in the flare: wavering bands sweeping down over the loungers
  if (fl > 0.02) {
    const k = sstep(FLARE.at - 0.2, FLARE.at + 1.6, t);
    for (let i = 0; i < 3; i++) {
      const rr = R0 * 1.1 + (k * 300 + i * 30);
      ctx.strokeStyle = rgba('#fff0a0', 0.35 * fl * (1 - k * 0.6));
      ctx.lineWidth = 6 - i * 1.5;
      ctx.beginPath();
      for (let a = 0.1; a <= 1.5; a += 0.05) {
        const wob = Math.sin(a * 18 + t * w(6) + i) * 4;
        const px = x + Math.cos(a) * (rr + wob);
        const py = y + Math.sin(a) * (rr + wob) * 0.8;
        if (a === 0.1) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }
  }
}

/** Steam curling off a cooked foot. */
function steamOff(ctx: Ctx, x: number, y: number, wd: number, amt: number, t: number, n = 4): void {
  if (amt <= 0.02) return;
  ctx.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const ph = ((t / LOOP) * 4 + i / n) % 1;
    const sx = x + (hash(i + 3) - 0.5) * wd * 0.7;
    const sy = y - ph * wd * 0.5;
    const a = 0.7 * amt * Math.sin(ph * Math.PI);
    // a wisp: a curl rising and thinning, a few strokes each finer and fainter
    const len = wd * (0.5 + ph * 0.5);
    const seg = 6;
    for (let k = 0; k < seg; k++) {
      const u0 = k / seg;
      const u1 = (k + 1) / seg;
      const px = (u: number) => sx + Math.sin(u * 5 + ph * 6 + i) * wd * 0.12 * (0.4 + u);
      const py = (u: number) => sy - u * len;
      ctx.strokeStyle = rgba('#ffffff', a * (1 - u0 * 0.8));
      ctx.lineWidth = Math.max(0.8, wd * 0.09 * (1 - u0 * 0.7));
      ctx.beginPath();
      ctx.moveTo(px(u0), py(u0));
      ctx.lineTo(px(u1), py(u1));
      ctx.stroke();
    }
  }
}

/** A sunbather: its foot at the lounger's far end, toes up to the sky, its leg lying along the towel towards us. */
function bather(ctx: Ctx, P2: Parts, i: number, t: number): void {
  const b = BATHERS[i];
  const wd = footW(b.Z);
  const [x, yHeel] = G(b.X, b.Z - 0.45, 0.3);
  const fh = wd * 1.18;
  const near = i === BATHERS.length - 1;
  // its sizzle (the near one): a jolt as the heat hits, toes curling, a hop
  const sz = near ? sstep(FLARE.at + 0.3, FLARE.at + 0.45, t) * (1 - sstep(FLARE.at + 1.4, FLARE.at + 2.2, t)) : 0;
  const hop = near && t > FLARE.at + 0.35 && t < FLARE.at + 0.95 ? Math.sin(((t - FLARE.at - 0.35) / 0.6) * Math.PI) * 10 : 0;
  const shake = sz > 0.5 ? Math.sin(t * 50) * 0.02 : 0;
  const bask = Math.sin(t * w(1) + i * 1.3) * 0.012;
  const st = { tilt: bask + shake, sx: 1 + sz * 0.06, sy: 1 - sz * 0.05, lift: 0 };
  // (its sole's contact up at the top: the foot drawn turned half round, toes to the sky)
  // (standing on its towel, its leg running up out of the card as the game's feet do; the far ones' legs fade)
  const y = yHeel - hop;
  void fh;
  groundShadow(ctx, x + wd * 0.15, yHeel + 2, wd * 0.32, wd * 0.05, 0.3, '#3a2a4a');
  if (i >= GROUNDED) drawLegOn(ctx, P2.feet[i], st, x, y, wd, wd, 400);
  drawLitFoot(ctx, P2.feet[i], st, x, y, wd);
  if (near && sz > 0) {
    ctx.globalAlpha = sz;
    drawLitFoot(ctx, P2.sizzle, st, x, y, wd);
    ctx.globalAlpha = 1;
  }
  // steam off the cooked ones, puffing up in the flare's heat as it reaches each
  const reach = flareAt(t - (BATHERS.length - 1 - i) * 0.15);
  const heat = b.heat;
  steamOff(ctx, x, y - wd * 0.6, wd * (near ? 1.3 : 1), sat(heat - 0.35) * (near ? 1.3 : 0.9) + reach * heat * 0.6 + sz * 0.8, t + i * 0.7, near ? 7 : 3);
  // the near one's sizzle: a burst of steam and little heat marks
  if (near && sz > 0.05) {
    for (let k = 0; k < 6; k++) {
      const a = -Math.PI / 2 + (k - 2.5) * 0.45;
      const d = wd * (0.55 + sz * 0.3);
      ctx.strokeStyle = rgba('#ffffff', 0.8 * sz);
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(a) * d * 0.8, y - wd * 0.45 + Math.sin(a) * d * 0.8);
      ctx.lineTo(x + Math.cos(a) * d, y - wd * 0.45 + Math.sin(a) * d);
      ctx.stroke();
    }
  }
}

/** Props by the near lounger: flip-flops on the tiles, a cocktail with its paper umbrella. */
function props(ctx: Ctx, t: number): void {
  const [fx, fy] = G(-1.55, 1.25);
  for (const dx of [0, 22]) {
    ctx.save();
    ctx.translate(fx + dx, fy + (dx ? 4 : 0));
    ctx.rotate(dx ? 0.15 : -0.1);
    ctx.fillStyle = '#ff5a8a';
    ctx.beginPath();
    ctx.ellipse(0, 0, 9, 20, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.strokeStyle = '#2a8ae8';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-7, 2);
    ctx.lineTo(0, -10);
    ctx.lineTo(7, 2);
    ctx.stroke();
    ctx.restore();
  }
  // the cocktail on the tiles between the near loungers
  const [cx, cy] = G(-0.62, 1.3);
  groundShadow(ctx, cx + 4, cy, 12, 3, 0.4, '#3a2a4a');
  ctx.fillStyle = rgba('#ff8a3a', 0.85);
  ctx.beginPath();
  ctx.moveTo(cx - 10, cy - 34);
  ctx.lineTo(cx + 10, cy - 34);
  ctx.lineTo(cx + 2, cy - 18);
  ctx.lineTo(cx - 2, cy - 18);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx, cy - 18);
  ctx.lineTo(cx, cy - 2);
  ctx.moveTo(cx - 8, cy);
  ctx.lineTo(cx + 8, cy);
  ctx.stroke();
  // its umbrella, turning a little in the breeze
  const tw = Math.sin(t * w(1)) * 0.2;
  ctx.save();
  ctx.translate(cx + 6, cy - 40);
  ctx.rotate(0.4 + tw);
  ctx.fillStyle = '#3ab89a';
  ctx.beginPath();
  ctx.moveTo(-12, 2);
  ctx.quadraticCurveTo(0, -12, 12, 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, 14);
  ctx.stroke();
  ctx.restore();
}

/** The pool's life: glints dancing, a rubber ring bobbing. */
function poolLife(ctx: Ctx, t: number): void {
  for (let i = 0; i < 14; i++) {
    const ph = (t / LOOP * 3 + hash(i)) % 1;
    const X = POOL_X + 0.3 + hash(i + 7) * 3.4;
    const Z = 1.1 + hash(i + 11) * 6;
    const [x, y] = G(X, Z);
    if (x < 0) continue;
    twinkle(ctx, x, y, (10 / Z) * Math.sin(ph * Math.PI), Math.sin(ph * Math.PI), 0, '#ffffff');
  }
  const [rx, ry] = G(1.5, 2.1);
  const bob = Math.sin(t * w(1)) * 3;
  const rot = Math.sin(t * w(1) + 1) * 0.1;
  ctx.save();
  ctx.translate(rx, ry + bob);
  ctx.rotate(rot);
  ctx.lineWidth = 10;
  ctx.strokeStyle = '#ff5a8a';
  ctx.beginPath();
  ctx.ellipse(0, 0, 26, 9, 0, 0, TAU);
  ctx.stroke();
  ctx.lineWidth = 10;
  ctx.strokeStyle = '#ffffff';
  ctx.setLineDash([12, 14]);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.ellipse(0, 0, 31, 13, 0, 0, TAU);
  ctx.ellipse(0, 0, 21, 5, 0, 0, TAU);
  ctx.stroke();
  ctx.restore();
}

/** The heat wobbling up off the tiles in the sun. */
function shimmer(ctx: Ctx, t: number): void {
  ctx.strokeStyle = rgba('#ffffff', 0.18);
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 7; i++) {
    const ph = (t / LOOP * 2 + i / 7) % 1;
    const x0 = 30 + i * 40;
    const y = 250 - ph * 90;
    ctx.globalAlpha = Math.sin(ph * Math.PI);
    ctx.beginPath();
    for (let k = 0; k <= 8; k++) {
      const x = x0 + k * 4;
      const yy = y + Math.sin(k * 1.4 + t * w(4) + i) * 2;
      if (k) ctx.lineTo(x, yy);
      else ctx.moveTo(x, yy);
    }
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function scene(ctx: Ctx, P2: Parts, t: number): void {
  sunLive(ctx, t);
  poolLife(ctx, t);
  // far to near: each lounger and its sunbather, a parasol shading the far ones
  const towels: [string, string][] = [['#f8f4ec', '#4a9ad8'], ['#f8f4ec', '#f8b830'], ['#f8f4ec', '#3ab89a'], ['#f8f4ec', '#e85a8a'], ['#f8f4ec', '#e8402a']];
  BATHERS.forEach((b, i) => {
    if (i === 2) parasol(ctx, b.X - 0.42, b.Z + 0.75, ['#ffffff', '#4a9ad8']);
    lounger(ctx, b.X, b.Z, towels[i]);
    bather(ctx, P2, i, t);
  });
  props(ctx, t);
  shimmer(ctx, t);
}

export const RADIANT_CARD: CardSceneSpec = {
  id: 'radiant',
  frame: 'window',
  motion: 'moving',
  focus: { x: 350, y: 165, r: 110 },
  budget: 2.25 * 1048576,
  textures: ['caustics'],
  layers: [
    { id: 'world', draw: (ctx, r) => {
      sky(ctx, r);
      // (the pavilion off to the right, behind the loungers; the sky over the pool clear for the sun)
      pavilion(ctx, r);
      pizzaSun(ctx, r);
      deck(ctx, r);
      deckProps(ctx);
    } },
    { id: 'moment', stillOnly: true, motion: 'sprite', draw: (ctx) => scene(ctx, partsAt(), STILL_T) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'window' }, 0.0, '#fff8ec', 0.04, { warm: '#ffc070', cool: '#4aa0d8', a: 0.1 }),
  shade: cardVignette({ frame: 'window' }, 0.25, '#3a2010', 0.5),
};

registerCardScene(RADIANT_CARD, (k) => {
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

