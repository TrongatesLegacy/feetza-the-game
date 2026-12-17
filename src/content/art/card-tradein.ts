// Trade-In's card (Epic: a window, always moving; selling run 3, 2026-12-16, the gate's TI1, the hermit crab). The card
// takes 25% off the next topping you buy after a sale, so: a trade-in, nature's own. Low at the display table of a
// seaside shell shop at golden hour, the harbour blue through the window behind: a hermit crab drags its chipped,
// barnacled old shell in, taps the polished pink conch on the table (its price tag: 25% OFF), climbs out of the old one
// (soft, pink and shy), backs into the new one and trundles off with it; the old shell, its tag flipped to SOLD, slides
// off into the TRADE-INS basket, and a fresh conch is set down in the sun for the next one.
//
// Lit with the kit's lighting pass (keyLight): a low sunbeam through a window out of the picture to the left, gold,
// raking across the table; the shop falls away into a warm brown dark, the harbour's blue the cool fill. The conch's lip
// glows pink where the sun comes through it.
//
// Loop (6.5 s, the crab on the table for most of it): the crab walks in in its old shell (0-1.5), taps the conch
// twice (1.5-2.1), climbs out and the SOLD tag flips onto the old shell (2.1-2.7), holds there between the two, shy
// (2.7-3.2: the still at 3), turns round (3.2-3.4) and backs into the conch (3.4-3.85), turns with it (3.85-4.15) and
// walks off right (4.15-5.2); the old shell slides into the basket (4.4-5.45) and a fresh conch is set down with a
// glint (5.3-6.1). Motes drift in the beam the whole loop.
//
// Far to near: the shop (shelves, the window onto the harbour), the beam, the table and its quiet trays, the basket's
// back (all still); live (top): the shells, the crab, the tags, the basket's front, the glints and motes. The still is a
// still-only sprite of the scene at 3 s.

import { CARD_LINE, type CardSceneSpec } from '../../art/scene/card';
import { cardCache } from '../../art/scene/cardCache';
import { keyLight } from '../../art/scene/keyLight';
import { type R, glowFast, solid } from '../../art/scene/kit';
import { shaft } from '../../art/scene/light';
import { surface } from '../../art/scene/paint';
import { texture } from '../../art/scene/texture';
import { twinkle } from '../../art/scene/treasure';
import { type Ctx, makeCanvas, mix, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const C = cardCache('tradein');

const W = 560;
const H = 300;
const LOOP = 6.5;
const TAU = Math.PI * 2;
const INK = '#1a0c08';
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

/** The table: its back edge and its front edge (a thin band: the window and the harbour carry the top). */
const TB = 198;
const TF = 282;
/** Where the old shell sits (its base's middle) and the conch. */
const OLD = { x: 186, y: 252 };
const CONCH = { x: 416, y: 250 };
/** The basket at the left the old shells go into. */
const BASKET = { x: 64, y: 286, w: 118 };
/** The still. */
const STILL_T = 3;
/** The crab's size (its parts are drawn at 1 and scaled). */
const CS = 1.8;

/** The one light: the low sun through a window out of the picture to the left, gold. */
const L = keyLight({ x: 170, y: 40, col: '#ffb24a', reach: 330, dark: '#140a08', fill: '#3a4a7a', hot: '#fff2d6' });
/** The harbour's blue through the back window: a cool rim on the far sides. */
const SEA = { x: 470, y: 60, col: '#7aa8e8', a: 0.4, reach: 420, rim: 0.7, rimW: 2.5 };

type P = Path2D | CanvasRenderingContext2D;

// ——— the shop ———

function shop(ctx: Ctx, r: R): void {
  // the back wall: tongue-and-groove boards, a warm brown going to dark
  surface(ctx, r, { x: 0, y: 0, w: W, h: TB + 4 }, '#6a4a34', { vary: 0.5, cells: 4, strokes: 1, strokeAng: Math.PI / 2, warm: '#9a6a40', cool: '#2a1c20', seed: 3 });
  texture(ctx, 'wood', (c) => c.rect(0, 0, W, TB + 4), { x: 0, y: 0, w: W, h: TB + 4 }, { scale: 90, alpha: 0.35, map: 'c' });
  ctx.strokeStyle = rgba('#1a0c08', 0.6);
  ctx.lineWidth = 1.4;
  for (let x = 8; x < W; x += 26) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, TB);
    ctx.stroke();
  }
  // the window onto the harbour: sky going to evening, the water, a quay wall, boats with masts, a far headland
  const WX0 = 250;
  const WX1 = 536;
  const WY0 = 18;
  const WY1 = 176;
  ctx.save();
  ctx.beginPath();
  ctx.rect(WX0, WY0, WX1 - WX0, WY1 - WY0);
  ctx.clip();
  const sky = ctx.createLinearGradient(0, WY0, 0, 110);
  sky.addColorStop(0, '#2a4a9a');
  sky.addColorStop(0.55, '#6a8ad0');
  sky.addColorStop(1, '#f0c8a8');
  ctx.fillStyle = sky;
  ctx.fillRect(WX0, WY0, WX1 - WX0, 100);
  // a bank of cumulus lit gold on the side toward the low sun behind us, blue-grey underneath
  for (const [cx, cy, cw] of [[290, 56, 46], [370, 44, 60], [470, 60, 50], [520, 38, 34]] as const) {
    for (let j = 0; j < 5; j++) {
      const bx = cx - cw / 2 + (j / 4) * cw;
      const br = cw * (0.26 + 0.14 * Math.sin(j * 1.7 + cx));
      ctx.fillStyle = '#8a8ab8';
      ctx.beginPath();
      ctx.arc(bx, cy + 4, br, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#ffe2c4';
      ctx.beginPath();
      ctx.arc(bx - br * 0.2, cy - br * 0.15, br * 0.85, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = '#9a98c0';
    ctx.fillRect(cx - cw / 2 - 4, cy + 4, cw + 8, 8);
  }
  // the headland
  ctx.fillStyle = '#5a6a8a';
  ctx.beginPath();
  ctx.moveTo(WX0, 110);
  ctx.quadraticCurveTo(WX0 + 90, 84, WX0 + 170, 104);
  ctx.lineTo(WX1, 108);
  ctx.lineTo(WX1, 112);
  ctx.lineTo(WX0, 112);
  ctx.closePath();
  ctx.fill();
  // a white lighthouse-less harbour town along it, lit by the low sun
  for (let i = 0; i < 9; i++) {
    const hx = WX0 + 20 + i * 18 + hash(i) * 6;
    ctx.fillStyle = mix('#f0d8c0', '#d0b0a8', hash(i + 4));
    ctx.fillRect(hx, 96 - hash(i + 9) * 8, 12, 14);
  }
  // the water: deep blue with the sky's light laid across it in streaks
  const sea = ctx.createLinearGradient(0, 110, 0, WY1);
  sea.addColorStop(0, '#4a6ab8');
  sea.addColorStop(1, '#1a2a6a');
  ctx.fillStyle = sea;
  ctx.fillRect(WX0, 110, WX1 - WX0, WY1 - 110);
  for (let i = 0; i < 40; i++) {
    ctx.fillStyle = rgba(i % 3 ? '#c8d8ff' : '#ffd8a0', 0.2 + r() * 0.35);
    ctx.fillRect(WX0 + r() * (WX1 - WX0), 114 + r() * 60, 6 + r() * 22, 1.4);
  }
  // two boats at their moorings, their hulls catching the sun
  for (const [bx, by, s, col] of [
    [330, 140, 1, '#d84a3a'],
    [452, 128, 0.7, '#3a7ac8'],
  ] as const) {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(bx - 30 * s, by);
    ctx.lineTo(bx + 30 * s, by);
    ctx.lineTo(bx + 22 * s, by + 10 * s);
    ctx.lineTo(bx - 24 * s, by + 10 * s);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#f4ead8';
    ctx.fillRect(bx - 10 * s, by - 10 * s, 18 * s, 10 * s);
    ctx.fillStyle = '#3a2a2a';
    ctx.fillRect(bx - 1, by - 46 * s, 2, 46 * s);
    ctx.fillStyle = rgba('#1a2a5a', 0.4);
    ctx.fillRect(bx - 26 * s, by + 11 * s, 48 * s, 4 * s);
  }
  // the quay's edge at the bottom of the view
  ctx.fillStyle = '#8a7a70';
  ctx.fillRect(WX0, WY1 - 14, WX1 - WX0, 14);
  ctx.restore();
  // the window's frame and its glazing bars: painted wood, rimmed by the sea's light
  for (const [x, y, w, h] of [
    [WX0 - 10, WY0 - 10, WX1 - WX0 + 20, 12],
    [WX0 - 10, WY1, WX1 - WX0 + 20, 14],
    [WX0 - 10, WY0 - 10, 12, WY1 - WY0 + 24],
    [WX1 - 2, WY0 - 10, 12, WY1 - WY0 + 24],
    [(WX0 + WX1) / 2 - 4, WY0, 8, WY1 - WY0],
    [WX0, (WY0 + WY1) / 2 - 3, WX1 - WX0, 6],
  ] as const)
    solid(ctx, (p) => p.rect(x, y, w, h), { x, y, w, h }, 'wood', '#e8e0d0', { line: CARD_LINE * 0.8, ink: INK, depth: 0.1 });
  // a fishing net hung at the window's left with two starfish in it, and a cork float
  ctx.strokeStyle = rgba('#c8a878', 0.5);
  ctx.lineWidth = 1;
  for (let i = 0; i < 8; i++) {
    ctx.beginPath();
    ctx.moveTo(180 + i * 8, 10);
    ctx.quadraticCurveTo(196 + i * 6, 80, 186 + i * 9, 140);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(176, 18 + i * 16);
    ctx.quadraticCurveTo(210, 26 + i * 16, 244, 18 + i * 16);
    ctx.stroke();
  }
  for (const [sx, sy, s] of [[200, 60, 13], [224, 110, 10]] as const) {
    ctx.fillStyle = '#e8803a';
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const rr = i % 2 ? s * 0.42 : s;
      const a = (i / 10) * TAU - Math.PI / 2;
      ctx.lineTo(sx + Math.cos(a) * rr, sy + Math.sin(a) * rr);
    }
    ctx.closePath();
    ctx.fill();
  }
  // shelves at the left: jars of little shells and a sand dollar, quiet in the dark
  for (const y of [70, 140]) {
    solid(ctx, (p) => p.rect(0, y, 150, 7), { x: 0, y, w: 150, h: 7 }, 'wood', '#7a5a3a', { line: CARD_LINE * 0.7, ink: INK, depth: 0.2 });
    for (let i = 0; i < 4; i++) {
      const jx = 14 + i * 34;
      ctx.fillStyle = rgba('#8aa8b0', 0.3);
      ctx.beginPath();
      ctx.roundRect(jx, y - 28, 22, 28, 5);
      ctx.fill();
      ctx.fillStyle = mix('#c89878', '#a87858', hash(i + y));
      ctx.beginPath();
      ctx.roundRect(jx + 2, y - 14, 18, 13, 4);
      ctx.fill();
      for (let k = 0; k < 4; k++) {
        ctx.fillStyle = mix('#f0d8c0', '#e8a890', hash(k + i * 7 + y));
        ctx.beginPath();
        ctx.arc(jx + 5 + k * 4, y - 12 + (k % 2) * 3, 2.4, 0, TAU);
        ctx.fill();
      }
      ctx.strokeStyle = rgba('#fff4e0', 0.5);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(jx + 4, y - 24);
      ctx.lineTo(jx + 4, y - 6);
      ctx.stroke();
      ctx.fillStyle = '#4a3a2a';
      ctx.fillRect(jx - 1, y - 32, 24, 5);
    }
  }
}

/** The sunbeam from the window out of the picture to the left, across the shop to the table, motes in it. */
function beam(ctx: Ctx, r: R): void {
  shaft(ctx, r, [-40, 0, 110, 0], [170, TF, 470, TF], '#ffc870', 0.42, { streaks: 4, motes: 26 });
}

/** The table: a scrubbed top in perspective, the sun laid across it, the front edge; trays of little shells at the back. */
function table(ctx: Ctx, r: R): void {
  const top = (p: P) => {
    p.moveTo(-10, TB);
    p.lineTo(W + 10, TB);
    p.lineTo(W + 10, TF);
    p.lineTo(-10, TF);
    p.closePath();
  };
  L.lit(ctx, { x: 0, y: TB - 2, w: W, h: H - TB + 2 }, (c) => {
    c.save();
    c.beginPath();
    top(c);
    c.clip();
    surface(c, r, { x: 0, y: TB, w: W, h: TF - TB }, '#b08a60', { vary: 0.4, cells: 5, strokes: 1.4, strokeAng: 0, warm: '#d8a868', cool: '#5a4a50', seed: 11 });
    texture(c, 'wood', (q) => top(q), { x: 0, y: TB, w: W, h: TF - TB }, { scale: 110, alpha: 0.5, map: 'c' });
    // its boards running away from us, the joints converging
    for (let i = -8; i <= 8; i++) {
      c.strokeStyle = rgba('#2a1408', 0.45);
      c.lineWidth = 1.2;
      c.beginPath();
      c.moveTo(W / 2 + i * 42, TB);
      c.lineTo(W / 2 + i * 70, TF);
      c.stroke();
    }
    // sand and a few grains scattered on it
    for (let i = 0; i < 120; i++) {
      c.fillStyle = rgba(i % 3 ? '#e8d0a0' : '#7a5a3a', 0.4);
      c.fillRect(r() * W, TB + r() * (TF - TB), 1.4, 1.4);
    }
    c.restore();
    // the front edge: a rounded nosing, then the apron in shade
    solid(c, (p) => p.rect(-10, TF, W + 20, 8), { x: -10, y: TF, w: W + 20, h: 8 }, 'wood', '#9a7048', { line: CARD_LINE * 0.8, ink: INK, depth: 0 });
    solid(c, (p) => p.rect(-10, TF + 8, W + 20, H - TF), { x: -10, y: TF + 8, w: W + 20, h: H - TF }, 'wood', '#5a3a26', { line: CARD_LINE * 0.8, ink: INK, depth: 0 });
  }, { a: 1, rim: 0.5, rimW: 2, shadeK: 0.8, also: [{ ...SEA, a: 0.25 }] });
  // the sun where it lands on the table
  L.pool(ctx, 330, 248, 230, 34, 0.5);
  // the beam's hard edge raking across the boards
  L.pool(ctx, 360, 244, 150, 10, 0.3);
  // the quiet trays of little shells at the table's back, each with its price
  for (const [tx, ty] of [[300, 206], [480, 208]] as const) {
    solid(ctx, (p) => p.rect(tx - 40, ty - 6, 80, 12), { x: tx - 40, y: ty - 6, w: 80, h: 12 }, 'wood', '#6a4a30', { line: CARD_LINE * 0.7, ink: INK, depth: 0.1 });
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = mix('#f4dcc8', '#d89a80', hash(i + tx));
      ctx.beginPath();
      ctx.ellipse(tx - 30 + i * 12, ty - 7, 6, 4, 0, Math.PI, TAU);
      ctx.fill();
    }
  }
  // the basket's back rim (its front is drawn over the shells going in)
  basketBack(ctx);
}

function basketBack(ctx: Ctx): void {
  const { x, y, w } = BASKET;
  L.lit(ctx, { x: x - w / 2 - 4, y: y - 64, w: w + 8, h: 30 }, (c) => {
    solid(c, (p) => p.ellipse(x, y - 50, w / 2, 12, 0, Math.PI, TAU), { x: x - w / 2, y: y - 62, w, h: 14 }, 'wood', '#8a6a3a', { line: CARD_LINE, ink: INK, depth: 0 });
    c.fillStyle = '#2a1608';
    c.beginPath();
    c.ellipse(x, y - 50, w / 2 - 6, 8, 0, 0, TAU);
    c.fill();
  }, { a: 1, rim: 0.8, rimW: 2, shadeK: 0.8 });
}

// ——— the moving parts, painted once (prepare) ———

interface Part {
  c: HTMLCanvasElement;
  /** Its origin in the canvas (card units) and its size. */
  ox: number;
  oy: number;
  w: number;
  h: number;
}

/** Paint something at the origin into its own canvas (box: its extent round the origin), lit by the card's light as if
 *  standing at `at` (so a moving part keeps the right side lit). */
function part(box: { x: number; y: number; w: number; h: number }, at: [number, number], paint: (c: Ctx) => void, o: { a?: number; rim?: number } = {}): Part {
  const [c, g] = makeCanvas(box.w, box.h);
  g.translate(-box.x - at[0], -box.y - at[1]);
  L.lit(g, { x: at[0] + box.x, y: at[1] + box.y, w: box.w, h: box.h }, (q) => {
    q.save();
    q.translate(at[0], at[1]);
    paint(q);
    q.restore();
  }, { a: o.a ?? 1.25, rim: o.rim ?? 1.4, rimW: 3.5, shadeK: 1, also: [{ ...SEA, rim: 0.8 }] });
  return { c, ox: -box.x, oy: -box.y, w: box.w, h: box.h };
}

/** A thing's shadows on the table: a tight dark contact under it, and its cast thrown long to the right, away from
 *  the low sun at the left (w: its width at the base). */
function ground(ctx: Ctx, P: Parts, x: number, y: number, w: number, a = 1): void {
  put(ctx, P.shadow, x + w * 0.42, y + 5, { sx: (w / 80) * 1.9, sy: 1.25, a: 0.7 * a });
  put(ctx, P.shadow, x, y + 2, { sx: (w / 80) * 1.05, sy: 0.7, a });
  put(ctx, P.shadow, x, y + 2, { sx: (w / 80) * 0.8, sy: 0.5, a });
  put(ctx, P.shadow, x + w * 0.06, y + 1, { sx: (w / 80) * 0.6, sy: 0.3, a });
}

function put(ctx: Ctx, p: Part, x: number, y: number, o: { sx?: number; sy?: number; rot?: number; a?: number } = {}): void {
  ctx.save();
  ctx.translate(x, y);
  if (o.rot) ctx.rotate(o.rot);
  ctx.scale(o.sx ?? 1, o.sy ?? 1);
  if (o.a !== undefined) ctx.globalAlpha *= o.a;
  ctx.drawImage(p.c, -p.ox, -p.oy, p.w, p.h);
  ctx.restore();
}

/** The old shell: a chipped, worn whelk, its spire up to the left, its mouth to the right; barnacles and weed on it. */
function oldShell(c: Ctx): void {
  const body = (p: P) => {
    p.moveTo(-60, -4);
    p.quadraticCurveTo(-70, -40, -46, -64);
    p.lineTo(-66, -96);
    p.quadraticCurveTo(-36, -86, -14, -74);
    p.quadraticCurveTo(30, -78, 50, -44);
    p.quadraticCurveTo(62, -20, 50, 0);
    p.quadraticCurveTo(0, 8, -60, -4);
    p.closePath();
  };
  solid(c, body, { x: -70, y: -98, w: 134, h: 106 }, 'stone', '#a89078', { line: CARD_LINE, ink: INK, depth: 0 });
  texture(c, 'stone', (q) => body(q), { x: -70, y: -98, w: 134, h: 106 }, { scale: 70, alpha: 0.4, map: 'c' });
  c.save();
  c.beginPath();
  body(c);
  c.clip();
  // its spiral ridges and faded brown bands
  for (let i = 0; i < 5; i++) {
    c.strokeStyle = rgba('#4a3424', 0.55);
    c.lineWidth = 2.2;
    c.beginPath();
    c.moveTo(-66 + i * 6, -92 + i * 18);
    c.quadraticCurveTo(-10 + i * 6, -86 + i * 22, 56, -54 + i * 16);
    c.stroke();
    c.strokeStyle = rgba('#6a4a30', 0.3);
    c.lineWidth = 6;
    c.beginPath();
    c.moveTo(-60 + i * 6, -82 + i * 18);
    c.quadraticCurveTo(-6 + i * 6, -78 + i * 22, 56, -46 + i * 16);
    c.stroke();
  }
  // weed: green-grey along its foot
  const wg = c.createLinearGradient(0, -30, 0, 4);
  wg.addColorStop(0, rgba('#4a6a3a', 0));
  wg.addColorStop(1, rgba('#4a6a3a', 0.6));
  c.fillStyle = wg;
  c.fillRect(-70, -30, 134, 36);
  c.restore();
  // a chip out of its lip, the pale inside showing
  c.fillStyle = '#e8d0c0';
  c.beginPath();
  c.moveTo(48, -40);
  c.lineTo(58, -30);
  c.lineTo(52, -22);
  c.lineTo(44, -30);
  c.closePath();
  c.fill();
  c.strokeStyle = INK;
  c.lineWidth = 1.2;
  c.stroke();
  // the mouth: dark inside, a worn pearly rim
  c.fillStyle = '#2a1410';
  c.beginPath();
  c.ellipse(40, -18, 14, 16, -0.3, 0, TAU);
  c.fill();
  c.strokeStyle = '#d8b8a0';
  c.lineWidth = 3;
  c.beginPath();
  c.ellipse(40, -18, 14, 16, -0.3, -1.2, 2.2);
  c.stroke();
  // barnacles: little volcano cones in clusters
  for (const [bx, by, s] of [[-30, -70, 9], [-16, -62, 6], [-40, -58, 6], [10, -64, 8], [22, -54, 5], [-46, -30, 7], [-4, -76, 5], [30, -40, 6]] as const) {
    const g = c.createRadialGradient(bx - s * 0.4, by - s * 0.5, 0.5, bx, by, s * 1.1);
    g.addColorStop(0, '#fffaf0');
    g.addColorStop(0.6, '#d8d0c0');
    g.addColorStop(1, '#8a8070');
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(bx - s, by + s * 0.5);
    c.lineTo(bx - s * 0.45, by - s * 0.7);
    c.lineTo(bx + s * 0.45, by - s * 0.7);
    c.lineTo(bx + s, by + s * 0.5);
    c.closePath();
    c.fill();
    c.strokeStyle = INK;
    c.lineWidth = 1.1;
    c.stroke();
    c.fillStyle = '#3a2a22';
    c.beginPath();
    c.ellipse(bx, by - s * 0.65, s * 0.42, s * 0.2, 0, 0, TAU);
    c.fill();
    c.strokeStyle = rgba('#5a4a3a', 0.6);
    c.lineWidth = 0.8;
    c.beginPath();
    c.moveTo(bx - s * 0.2, by - s * 0.5);
    c.lineTo(bx - s * 0.4, by + s * 0.4);
    c.moveTo(bx + s * 0.2, by - s * 0.5);
    c.lineTo(bx + s * 0.4, by + s * 0.4);
    c.stroke();
  }
  // a dull, chalky bloom of wear over its back
  c.fillStyle = rgba('#d8c8b0', 0.25);
  c.beginPath();
  c.ellipse(-10, -60, 34, 14, -0.3, 0, TAU);
  c.fill();
  // its spire's tip broken off
  c.fillStyle = '#5a4434';
  c.beginPath();
  c.ellipse(-64, -94, 4, 3, 0.5, 0, TAU);
  c.fill();
}

/** The new conch: polished pink and cream, knobs round its spire (to the right), its flared lip to the left, glossy
 *  rose inside where the crab goes in. */
function conch(c: Ctx): void {
  // the body whorl, the stepped spire running up to the right
  const body = (p: P) => {
    p.moveTo(-54, -2);
    p.quadraticCurveTo(20, 12, 52, -20);
    p.lineTo(64, -40);
    p.lineTo(90, -68);
    p.lineTo(56, -62);
    p.lineTo(44, -74);
    p.quadraticCurveTo(0, -98, -36, -86);
    p.quadraticCurveTo(-66, -70, -64, -36);
    p.closePath();
  };
  const bb = { x: -68, y: -100, w: 162, h: 114 };
  solid(c, body, bb, 'enamel', '#ffc2b0', { line: CARD_LINE, ink: INK, depth: 0 });
  c.save();
  c.beginPath();
  body(c);
  c.clip();
  // coral bands spiralling round the whorl, dabs of brown mottle on them
  for (let i = 0; i < 4; i++) {
    c.strokeStyle = rgba('#e07a6a', 0.5);
    c.lineWidth = 7;
    c.beginPath();
    c.moveTo(-60, -84 + i * 22);
    c.quadraticCurveTo(10, -78 + i * 22, 90, -66 + i * 14);
    c.stroke();
    for (let j = 0; j < 8; j++) {
      c.fillStyle = rgba('#a04a34', 0.35);
      c.beginPath();
      c.ellipse(-48 + j * 17 + i * 4, -82 + i * 22 + j * 1.2, 4, 2, 0.3, 0, TAU);
      c.fill();
    }
  }
  // roundness: the sun's sheen along the shoulder, a rosy dark underneath
  const sh = c.createLinearGradient(0, -96, 0, 10);
  sh.addColorStop(0, rgba('#fffaf0', 0.55));
  sh.addColorStop(0.3, rgba('#fffaf0', 0));
  sh.addColorStop(0.65, rgba('#7a2030', 0));
  sh.addColorStop(1, rgba('#7a2030', 0.5));
  c.fillStyle = sh;
  c.fillRect(bb.x, bb.y, bb.w, bb.h);
  c.fillStyle = rgba('#ffffff', 0.75);
  c.beginPath();
  c.ellipse(4, -84, 26, 3.5, -0.12, 0, TAU);
  c.fill();
  c.restore();
  // hard speculars where the sun catches the polish
  c.fillStyle = '#ffffff';
  for (const [hx, hy, hr] of [[-14, -80, 3], [24, -76, 2.2], [52, -46, 2]] as const) {
    c.beginPath();
    c.ellipse(hx, hy, hr * 1.8, hr, -0.2, 0, TAU);
    c.fill();
  }
  // the spire's steps
  c.strokeStyle = rgba(INK, 0.75);
  c.lineWidth = 1.5;
  c.beginPath();
  for (const [x0, y0, x1, y1] of [[56, -62, 60, -36], [68, -64, 70, -48], [78, -66, 79, -58]] as const) {
    c.moveTo(x0, y0);
    c.lineTo(x1, y1);
  }
  c.stroke();
  // rounded knobs along its shoulder
  for (const [kx, ky, ks] of [[-26, -88, 6], [-4, -94, 7], [18, -90, 7], [36, -80, 6]] as const) {
    const g = c.createRadialGradient(kx - 2, ky - 4, 1, kx, ky, ks * 1.4);
    g.addColorStop(0, '#fff8ee');
    g.addColorStop(0.6, '#ffd2c0');
    g.addColorStop(1, '#d88070');
    c.fillStyle = g;
    c.beginPath();
    c.ellipse(kx, ky - 2, ks, ks * 1.15, 0, 0, TAU);
    c.fill();
    c.strokeStyle = INK;
    c.lineWidth = CARD_LINE * 0.7;
    c.stroke();
  }
  // the mouth, open toward the crab: a flared cream lip round a glossy pink throat going deep rose
  const lip = (p: P) => p.ellipse(-36, -40, 30, 40, 0.18, 0, TAU);
  c.save();
  c.beginPath();
  lip(c);
  const lg = c.createLinearGradient(-66, -80, -6, 0);
  lg.addColorStop(0, '#fff2e6');
  lg.addColorStop(1, '#ffc6b8');
  c.fillStyle = lg;
  c.fill();
  c.lineWidth = CARD_LINE;
  c.strokeStyle = INK;
  c.stroke();
  c.restore();
  c.save();
  c.beginPath();
  c.ellipse(-32, -40, 20, 31, 0.18, 0, TAU);
  const tg = c.createRadialGradient(-38, -52, 2, -28, -36, 34);
  tg.addColorStop(0, '#ffd6dc');
  tg.addColorStop(0.35, '#ff8aa2');
  tg.addColorStop(0.75, '#c83a60');
  tg.addColorStop(1, '#4a0c20');
  c.fillStyle = tg;
  c.fill();
  c.lineWidth = 1.4;
  c.strokeStyle = rgba('#6a1430', 0.8);
  c.stroke();
  c.clip();
  // the glaze: a long gleam down the throat
  c.fillStyle = rgba('#ffffff', 0.9);
  c.beginPath();
  c.ellipse(-44, -52, 3.5, 15, 0.2, 0, TAU);
  c.fill();
  c.restore();
  // fine growth lines on the lip
  c.strokeStyle = rgba('#c06a6a', 0.45);
  c.lineWidth = 1;
  for (let i = 0; i < 4; i++) {
    c.beginPath();
    c.ellipse(-36, -40, 30 - i * 2.4, 40 - i * 2.4, 0.18, 2.2, 4.6);
    c.stroke();
  }
}

/** A shop tag on a string: a little card with its price (or SOLD) in marker. */
function tagPart(text: string, red: boolean): Part {
  const w = text.length > 4 ? 74 : 58;
  const [c, g] = makeCanvas(w + 8, 34);
  g.translate(4, 4);
  g.fillStyle = red ? '#d8382a' : '#f6ead0';
  g.strokeStyle = INK;
  g.lineWidth = 1.4;
  g.beginPath();
  g.moveTo(10, 0);
  g.lineTo(w, 0);
  g.lineTo(w, 26);
  g.lineTo(10, 26);
  g.lineTo(0, 13);
  g.closePath();
  g.fill();
  g.stroke();
  g.fillStyle = red ? '#ffffff' : INK;
  g.font = `800 ${text.length > 4 ? 15 : 16}px Fredoka, sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, (w + 10) / 2, 14);
  g.fillStyle = '#5a3a2a';
  g.beginPath();
  g.arc(7, 13, 2.2, 0, TAU);
  g.fill();
  return { c, ox: 4 + 7, oy: 4 + 13, w: w + 8, h: 34 };
}

/** The crab's front: its carapace, eyes on stalks, feelers and claws (facing right; flipped to face left). */
function crabFront(c: Ctx): void {
  // the small claw (back) and the big claw (front), each a rounded pincer on a jointed arm
  const claw = (x: number, y: number, s: number, col: string) => {
    solid(c, (p) => p.ellipse(x - 6 * s, y + 4 * s, 7 * s, 5 * s, -0.4, 0, TAU), { x: x - 14 * s, y: y - 2 * s, w: 16 * s, h: 12 * s }, 'enamel', mix(col, '#7a2a1a', 0.2), { line: CARD_LINE * 0.8, ink: INK, depth: 0 });
    solid(c, (p) => {
      p.moveTo(x - 4 * s, y - 8 * s);
      p.quadraticCurveTo(x + 18 * s, y - 16 * s, x + 22 * s, y - 2 * s);
      p.lineTo(x + 10 * s, y - 1 * s);
      p.lineTo(x + 22 * s, y + 4 * s);
      p.quadraticCurveTo(x + 14 * s, y + 14 * s, x - 4 * s, y + 8 * s);
      p.closePath();
    }, { x: x - 6 * s, y: y - 18 * s, w: 30 * s, h: 34 * s }, 'enamel', col, { line: CARD_LINE * 0.9, ink: INK, depth: 0 });
    // its bumps and pale tips
    c.fillStyle = rgba('#fff0e0', 0.6);
    for (const [dx, dy] of [[6, -8], [12, -9], [2, -4]] as const) {
      c.beginPath();
      c.arc(x + dx * s, y + dy * s, 1.4 * s, 0, TAU);
      c.fill();
    }
    c.fillStyle = '#fff4e8';
    c.beginPath();
    c.arc(x + 21 * s, y - 1.5 * s, 1.8 * s, 0, TAU);
    c.fill();
  };
  claw(10, -6, 0.8, '#e0603a');
  // the carapace: a rounded orange-red shield, speckled
  const cara = (p: P) => {
    p.moveTo(-20, 0);
    p.quadraticCurveTo(-22, -26, 0, -28);
    p.quadraticCurveTo(22, -26, 20, 0);
    p.quadraticCurveTo(0, 8, -20, 0);
    p.closePath();
  };
  solid(c, cara, { x: -24, y: -30, w: 48, h: 38 }, 'enamel', '#e8683a', { line: CARD_LINE, ink: INK, depth: 0 });
  c.fillStyle = rgba('#fff0d8', 0.55);
  for (let i = 0; i < 9; i++) {
    c.beginPath();
    c.arc(-12 + (i % 3) * 11 + (i > 5 ? 4 : 0), -20 + Math.floor(i / 3) * 7, 1.6, 0, TAU);
    c.fill();
  }
  // its core shadow on the side away from the sun
  c.save();
  c.beginPath();
  cara(c);
  c.clip();
  const cs = c.createLinearGradient(-20, 0, 22, 0);
  cs.addColorStop(0, rgba('#ffd890', 0.25));
  cs.addColorStop(0.45, rgba('#5a1408', 0));
  cs.addColorStop(1, rgba('#5a1408', 0.55));
  c.fillStyle = cs;
  c.fillRect(-24, -30, 48, 38);
  c.restore();
  // its shell's gloss: a hard highlight across the top, a dark rim underneath
  c.fillStyle = rgba('#ffffff', 0.75);
  c.beginPath();
  c.ellipse(-4, -22, 9, 2.6, -0.2, 0, TAU);
  c.fill();
  c.strokeStyle = rgba('#5a1408', 0.55);
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(-17, -1);
  c.quadraticCurveTo(0, 6, 17, -1);
  c.stroke();
  // the eyes on their stalks, black with a glint, looking ahead
  for (const [ex, ey, lean] of [[-6, -46, -0.2], [10, -48, 0.15]] as const) {
    c.strokeStyle = INK;
    c.lineWidth = 5;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(ex * 0.6, -24);
    c.quadraticCurveTo(ex + lean * 10, -34, ex, ey);
    c.stroke();
    c.strokeStyle = '#f08a50';
    c.lineWidth = 3;
    c.stroke();
    c.fillStyle = '#120808';
    c.beginPath();
    c.ellipse(ex + 1, ey - 2, 5.5, 6.5, 0, 0, TAU);
    c.fill();
    c.fillStyle = '#ffffff';
    c.beginPath();
    c.arc(ex + 3, ey - 4.5, 2, 0, TAU);
    c.fill();
  }
  // feelers
  c.strokeStyle = '#c84a2a';
  c.lineWidth = 1.2;
  c.beginPath();
  c.moveTo(14, -22);
  c.quadraticCurveTo(40, -50, 48, -36);
  c.moveTo(16, -20);
  c.quadraticCurveTo(46, -34, 54, -22);
  c.stroke();
  claw(16, 4, 1.15, '#ee6c3c');
}

/** The crab's soft tail, out of its shell: a pale pink curl (facing right: it trails off to the left). */
function crabTail(c: Ctx): void {
  const tail = (p: P) => {
    p.moveTo(-14, -22);
    p.bezierCurveTo(-46, -34, -72, -20, -66, 0);
    p.bezierCurveTo(-62, 14, -40, 12, -42, 2);
    p.bezierCurveTo(-44, -6, -54, -4, -52, 2);
    p.bezierCurveTo(-36, 6, -18, 4, -10, -2);
    p.closePath();
  };
  solid(c, tail, { x: -72, y: -36, w: 66, h: 52 }, 'skin', '#f8b0a8', { line: CARD_LINE, ink: INK, depth: 0 });
  c.strokeStyle = rgba('#c06a6a', 0.5);
  c.lineWidth = 1.2;
  for (let i = 0; i < 4; i++) {
    c.beginPath();
    c.arc(-38 - i * 6, -12 + i * 2, 12 - i, -1.2, 0.6);
    c.stroke();
  }
}

/** The basket's front: woven wicker, a card label TRADE-INS on it. */
function basketFront(c: Ctx): void {
  const w = BASKET.w;
  const body = (p: P) => {
    p.moveTo(-w / 2, -50);
    p.quadraticCurveTo(0, -36, w / 2, -50);
    p.lineTo(w / 2 - 10, 0);
    p.quadraticCurveTo(0, 8, -w / 2 + 10, 0);
    p.closePath();
  };
  solid(c, body, { x: -w / 2, y: -52, w, h: 60 }, 'wood', '#b08a50', { line: CARD_LINE, ink: INK, depth: 0 });
  c.save();
  c.beginPath();
  body(c);
  c.clip();
  for (let y = -48; y < 6; y += 7) {
    for (let x = -w / 2; x < w / 2; x += 12) {
      const off = (Math.round((y + 48) / 7) % 2) * 6;
      c.fillStyle = rgba('#5a3a1a', 0.45);
      c.fillRect(x + off, y, 6, 6);
      c.fillStyle = rgba('#f0d8a0', 0.25);
      c.fillRect(x + off + 1, y + 1, 4, 1.5);
    }
  }
  c.restore();
  solid(c, (p) => p.ellipse(0, -50, w / 2, 7, 0, 0, Math.PI), { x: -w / 2, y: -52, w, h: 10 }, 'wood', '#c8a060', { line: CARD_LINE, ink: INK, depth: 0 });
  // the label
  c.save();
  c.translate(0, -22);
  c.rotate(-0.05);
  c.fillStyle = '#f6ead0';
  c.strokeStyle = INK;
  c.lineWidth = 1.2;
  c.fillRect(-36, -10, 72, 20);
  c.strokeRect(-36, -10, 72, 20);
  c.fillStyle = INK;
  c.font = `800 12px Fredoka, sans-serif`;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText('TRADE-INS', 0, 1);
  c.restore();
}

interface Parts {
  old: Part;
  conch: Part;
  conchFlip: Part;
  front: Part;
  tail: Part;
  basket: Part;
  tagOff: Part;
  tagSold: Part;
  shadow: Part;
}

const parts = C.slot<Parts>();

function* partsSteps(): Generator<void, Parts> {
  if (parts.v) return parts.v;
  const old = part({ x: -76, y: -104, w: 146, h: 116 }, [OLD.x, OLD.y], oldShell);
  yield;
  const co = part({ x: -74, y: -106, w: 170, h: 120 }, [CONCH.x, CONCH.y], conch, { a: 1.4 });
  yield;
  const cf = part({ x: -96, y: -106, w: 170, h: 120 }, [CONCH.x, CONCH.y], (c) => {
    c.scale(-1, 1);
    conch(c);
  }, { a: 1.4 });
  yield;
  const front = part({ x: -30 * CS, y: -60 * CS, w: 96 * CS, h: 86 * CS }, [300, 240], (c) => {
    c.scale(CS, CS);
    crabFront(c);
  }, { a: 1.3 });
  yield;
  const tail = part({ x: -76 * CS, y: -40 * CS, w: 72 * CS, h: 60 * CS }, [300, 240], (c) => {
    c.scale(CS, CS);
    crabTail(c);
  }, { a: 1.3 });
  yield;
  const basket = part({ x: -BASKET.w / 2 - 4, y: -58, w: BASKET.w + 8, h: 70 }, [BASKET.x, BASKET.y], basketFront, { a: 0.9 });
  yield;
  // a soft contact shadow to lay under anything on the table
  const [sc, sg] = makeCanvas(80, 24);
  const g = sg.createRadialGradient(40, 12, 2, 40, 12, 40);
  g.addColorStop(0, rgba(L.dark, 0.85));
  g.addColorStop(0.5, rgba(L.dark, 0.4));
  g.addColorStop(1, rgba(L.dark, 0));
  sg.setTransform(1, 0, 0, 0.3, 0, 8.4);
  sg.fillStyle = g;
  sg.fillRect(0, 0, 80, 80);
  const shadow: Part = { c: sc, ox: 40, oy: 12, w: 80, h: 24 };
  parts.v = { old, conch: co, conchFlip: cf, front, tail, basket, tagOff: tagPart('25% OFF', false), tagSold: tagPart('SOLD', true), shadow };
  return parts.v;
}

function partsAt(): Parts {
  const g = partsSteps();
  let r = g.next();
  while (!r.done) r = g.next();
  return r.value;
}

// ——— the loop ———

/** Walking legs under the crab's carapace at (x, y) (y the table): `side` +1 its legs ahead (to the right of the body
 *  when facing right), -1 behind; three, jointed, banded, stepping with `ph`. */
function legs(ctx: Ctx, x: number, y: number, dir: number, ph: number, s = 1, side = 1): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(dir * s * CS, s * CS);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let i = 0; i < 3; i++) {
    const a = ph + i * 2.1 + (side < 0 ? 1 : 0);
    const lift = Math.max(0, Math.sin(a)) * 4;
    const reach = Math.cos(a) * 4;
    const hx = side * (4 + i * 3);
    const kx = side * (14 + i * 7) + reach;
    const fx = side * (19 + i * 9) + reach * 1.3;
    const ky = -20 + i * 1.5 - lift;
    for (const [col, w] of [
      [INK, 5.4],
      [i % 2 ? '#d8582e' : '#e8683a', 3.2],
    ] as const) {
      ctx.strokeStyle = col;
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.moveTo(hx, -12);
      ctx.lineTo(kx, ky);
      ctx.lineTo(fx, -lift);
      ctx.stroke();
    }
    // a pale band at the knee and a dark tip
    ctx.fillStyle = '#fff0e0';
    ctx.beginPath();
    ctx.arc(kx, ky, 1.6, 0, TAU);
    ctx.fill();
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(fx, -lift, 1.4, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

/** Where everything is at t. */
interface State {
  /** The old shell: where its base is, its alpha (sliding into the basket), whether the SOLD tag shows (0…1 flip). */
  old: { x: number; y: number; rot: number; sold: number; on: boolean };
  /** The conch: shown (0…1 pop), where, which way it faces (1 its mouth to the left, -1 turned to go off right, through 0
   *  edge-on as it turns). */
  conch: { pop: number; x: number; y: number; face: number; bob: number };
  /** The crab: in which shell ('old', 'conch'), or out (its front and tail), where, facing, stepping. */
  crab: { mode: 'none' | 'old' | 'out' | 'in'; x: number; y: number; dir: number; ph: number; reach: number; into: number; squash: number };
}

function stateAt(t: number): State {
  const s: State = {
    old: { x: OLD.x, y: OLD.y, rot: 0, sold: 1, on: true },
    conch: { pop: 1, x: CONCH.x, y: CONCH.y, face: 1, bob: 0 },
    crab: { mode: 'none', x: 0, y: 0, dir: 1, ph: 0, reach: 0, into: 0, squash: 0 },
  };
  // 0-1.5: the crab walks in in its old shell (no tag on it yet); 1.5-2.1 it taps the conch
  if (t < 2.4) s.old.sold = 0;
  if (t < 2.1) {
    const k = sstep(0, 1.5, t);
    s.old.x = lerp(-170, OLD.x, k);
    s.old.y = OLD.y - Math.abs(Math.sin(t * 12)) * 2 * (k < 1 ? 1 : 0);
    s.crab = { mode: 'old', x: s.old.x + 40, y: OLD.y, dir: 1, ph: t * 12, reach: t > 1.5 ? Math.max(0, Math.sin((t - 1.5) * Math.PI * 6.6)) : 0, into: 0, squash: 0 };
  }
  // 2.1-2.7: it climbs out (the SOLD tag flips on 2.4-2.7) and holds between the two, shy (2.7-3.2); it turns round
  // (3.2-3.4) and backs into the conch (3.4-3.85); its legs still while it holds
  if (t >= 2.4 && t < 2.7) s.old.sold = sstep(2.4, 2.7, t);
  if (t >= 2.1 && t < 3.85) {
    const k = sstep(2.1, 2.7, t);
    const x = lerp(OLD.x + 40, 284, k);
    const back = sstep(3.4, 3.85, t);
    s.crab = {
      mode: 'out',
      x: lerp(x, CONCH.x - 30, back),
      y: OLD.y,
      dir: 1 - 2 * sstep(3.2, 3.4, t),
      ph: 10 * Math.min(t, 2.7) + 10 * Math.max(0, t - 3.2),
      reach: 0,
      into: back,
      squash: t > 2.7 && t < 3.2 ? Math.sin(((t - 2.7) / 0.5) * TAU) * 0.04 : 0,
    };
  }
  // 3.85-4.15 the turn (the conch, the crab in it, through edge-on); 4.15-5.2 it walks off right with it
  if (t >= 3.85 && t < 5.2) {
    const k = sstep(4.15, 5.2, t);
    s.conch.face = Math.cos(sstep(3.85, 4.15, t) * Math.PI);
    s.conch.x = lerp(CONCH.x, 680, k);
    s.conch.bob = Math.abs(Math.sin(t * 11)) * 2 * (k > 0 && k < 1 ? 1 : 0);
    s.crab = { mode: 'in', x: s.conch.x, y: CONCH.y, dir: -s.conch.face, ph: t * 11, reach: 0, into: 1, squash: t < 4.15 ? Math.sin(((t - 3.85) / 0.3) * Math.PI) * 0.06 : 0 };
  }
  // 5.3-6.1: a fresh conch is set down with a glint
  if (t >= 5.2) s.conch.pop = sstep(5.3, 6.1, t);
  // 4.4-5.45: the old shell, SOLD, slides off into the basket and drops in
  if (t >= 4.4) {
    const k = sstep(4.4, 5.3, t);
    s.old.x = lerp(OLD.x, BASKET.x + 6, k);
    s.old.y = OLD.y - Math.sin(k * Math.PI) * 10 + sstep(5.15, 5.45, t) * 60;
    s.old.rot = -k * 0.5;
    s.old.on = t < 5.45;
  }
  return s;
}

function scene(ctx: Ctx, P: Parts, t: number): void {
  const s = stateAt(t);
  // the old shell (and the crab in it), the conch: contact shadows, then the shells, the crab, the tags
  if (s.old.on) {
    ground(ctx, P, s.old.x - 4, OLD.y + 1, 118, 1 - sat((t - 5.15) / 0.3));
    if (s.crab.mode === 'old') {
      legs(ctx, s.crab.x + 6, s.crab.y + 2, 1, s.crab.ph, 0.85, -1);
      legs(ctx, s.crab.x + 10, s.crab.y + 2, 1, s.crab.ph + 1, 0.85, 1);
    }
    put(ctx, P.old, s.old.x, s.old.y, { rot: s.old.rot });
    if (s.crab.mode === 'old') {
      put(ctx, P.front, s.crab.x + 8 + s.crab.reach * 16, s.crab.y - 16, { rot: -s.crab.reach * 0.2 });
    }
    if (s.old.sold > 0) {
      // the SOLD tag flipping on, on its string from the spire
      const fx = s.old.x - 50;
      const fy = s.old.y - 84;
      ctx.strokeStyle = '#6a4a2a';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(fx, fy);
      ctx.lineTo(fx + 4, fy + 14);
      ctx.stroke();
      put(ctx, P.tagSold, fx + 4, fy + 14, { sx: s.old.sold, rot: 0.3 + s.old.rot });
    }
  }
  if (s.conch.pop > 0) {
    const pop = s.conch.pop;
    const sc = 0.6 + 0.4 * pop + Math.sin(pop * Math.PI) * 0.08;
    ground(ctx, P, s.conch.x, CONCH.y + 1, 140 * sc, pop);
    const f = s.conch.face;
    if (s.crab.mode === 'in') legs(ctx, s.conch.x - 44 * f, CONCH.y + 2, -f, s.crab.ph, 0.85, 1);
    glowFast(ctx, s.conch.x - 34 * f, s.conch.y - 42, 60, '#ff8aa0', 0.26 * pop * Math.abs(f));
    put(ctx, f < 0 ? P.conchFlip : P.conch, s.conch.x, s.conch.y - s.conch.bob, { sx: sc * Math.abs(f) * (1 - s.crab.squash), sy: sc * (1 + s.crab.squash), a: pop });
    if (s.crab.mode === 'in') put(ctx, P.front, s.conch.x - 46 * f, CONCH.y - 18 - s.conch.bob, { sx: -f * 0.85, sy: 0.85 });
    // its 25% OFF tag on its string from the spire (it stays with it when carried off)
    const ax = s.conch.x + 18 * f;
    const ay = s.conch.y - 94 - s.conch.bob;
    const sw = Math.sin((t / LOOP) * TAU * 2) * 0.08 + (pop < 1 ? (1 - pop) * 0.5 : 0);
    ctx.save();
    ctx.globalAlpha *= pop;
    ctx.strokeStyle = '#6a4a2a';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(ax + 14 * f, ay - 6);
    ctx.stroke();
    put(ctx, P.tagOff, ax + 14 * f, ay - 6, { rot: 0.2 + sw });
    ctx.restore();
    if (pop < 1) twinkle(ctx, CONCH.x - 20, CONCH.y - 70, 26 * Math.sin(pop * Math.PI), Math.sin(pop * Math.PI));
  }
  // the crab out of its shell: its tail curled behind it, its legs, its front
  if (s.crab.mode === 'out') {
    const { x, y, dir, into } = s.crab;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1 + s.crab.squash, 1 - s.crab.squash);
    ctx.translate(-x, -y);
    ground(ctx, P, x, y + 1, 96);
    // its tail out of the old shell (fading in as it climbs out); backing in, the tail goes first into the conch's mouth
    // (hidden behind the lip, so drawn fading)
    put(ctx, P.tail, x + 3 + dir, y - 8, { sx: dir * 0.72, sy: 0.72, a: Math.min(sat((t - 2.1) / 0.2), 1 - sstep(0.2, 0.6, into)) });
    legs(ctx, x + 6 * dir, y + 2, dir, s.crab.ph, 0.85, -1);
    legs(ctx, x + 10 * dir, y + 2, dir, s.crab.ph + 1, 0.85, 1);
    // the conch's lip closing over the tail as the crab settles in (the conch itself is drawn above, behind the crab)
    if (into > 0.85) put(ctx, P.conch, CONCH.x, CONCH.y, { a: (into - 0.85) / 0.15 });
    // the front settles to where it sits in the conch's mouth, over the lip
    const sk = sstep(0.6, 1, into);
    put(ctx, P.front, lerp(x + 8 * dir, CONCH.x - 46, sk), lerp(y - 16, CONCH.y - 18, sk), { sx: dir * lerp(1, 0.85, sk), sy: lerp(1, 0.85, sk) });
    ctx.restore();
  }
  // the basket's front over the shells going into it
  put(ctx, P.basket, BASKET.x, BASKET.y);
}

/** Motes drifting in the beam (a function of t: the same a loop later). */
function motesLive(ctx: Ctx, t: number): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 22; i++) {
    const ph = (t / LOOP + hash(i)) % 1;
    const u = hash(i + 7);
    const x = lerp(-20, 170, u) + ph * 300 + Math.sin(ph * TAU * 2 + i) * 8;
    const y = lerp(10, 60, hash(i + 3)) + ph * 200;
    const a = Math.sin(ph * Math.PI) * 0.7;
    glowFast(ctx, x, y, 3 + hash(i + 11) * 3, '#ffe2a8', a);
  }
  ctx.restore();
}

function world(ctx: Ctx, r: R): void {
  shop(ctx, r);
  // the shelves at the left fall back into the shop's dark
  const dk = ctx.createLinearGradient(0, 0, 190, 0);
  dk.addColorStop(0, rgba(L.dark, 0.55));
  dk.addColorStop(1, rgba(L.dark, 0));
  ctx.fillStyle = dk;
  ctx.fillRect(0, 0, 190, TB);
  // the harbour view held down a little, so the beam and the crab stay the brightest things
  ctx.fillStyle = rgba('#1a1030', 0.2);
  ctx.fillRect(240, 8, 306, 182);
  L.surround(ctx, 1);
  beam(ctx, r);
  table(ctx, r);
}

export const TRADEIN_CARD: CardSceneSpec = {
  id: 'tradein',
  frame: 'window',
  motion: 'moving',
  focus: { x: 300, y: 190, r: 120 },
  budget: 2.25 * 1048576,
  textures: ['wood', 'stone'],
  layers: [
    { id: 'world', draw: (ctx, r) => world(ctx, r) },
    { id: 'moment', stillOnly: true, motion: 'sprite', draw: (ctx) => scene(ctx, partsAt(), STILL_T) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.34, cool: 0.34, sat: 0.24 }),
  shade: L.shade({ w: W, h: H }, 0.66),
};

registerCardScene(TRADEIN_CARD, (k) => {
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
      motesLive(ctx, t);
      scene(ctx, partsAt(), t);
    },
  };
});
