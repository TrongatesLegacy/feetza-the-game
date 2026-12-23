// Pawn Shop's card (Rare: a still, an ambient that never stops and one beat on top; re-pitched 2026-12-23, PS-t2, the
// two tickets). The card lets you sell two toppings and two pizzas a shop where you could sell one, so: the
// pawnbroker's counter at night, seen from the customer's side, and on it two pizzas you've just sold him, each on its
// board with a pawn ticket hanging off the handle, both stamped SOLD in red. Two sales where there was one, read at a
// glance: two pizzas, two SOLD tickets.
//
// It is plainly a pawnshop: the brass grille over the counter with its arched hatch, the PAWNBROKER board on it with the
// three gilded balls hanging under it, and through the bars the back wall's shelves of pawned things (a mantel clock, a
// trumpet, a camera, a radio, a guitar on the wall), a WE BUY sign and a regulator clock with its pendulum.
//
// Lit with the kit's lighting pass (keyLight): the one light is a lamp over the counter just above the frame, warm
// gold, a soft cone down through the hatch onto the two pizzas and the tickets; the shop falls away into a deep plum
// dark, a cool fill from the wet street behind us.
//
// Far to near: the back wall, its goods and the clock's case, the grille, the board and the balls, the lamp's cone (the
// world); the pendulum (a sprite that swings), the bars in front of it (a small still layer over it); the counter, the
// boards and the pizzas; the two tickets, each a face and a back (sprites that sway and spin). Live: the ambient (all
// loop: the pendulum, the tickets swaying in the draught, steam off the pizzas, dust in the cone) and the beat on top
// (each ticket in turn spins a full turn and lands SOLD side out with a gold flash: one sale, two).
//
// The loop wraps by construction: everything is a whole number of cycles of the loop's phase (the pendulum three, the
// tickets' sway two and three, the steam and the dust whole crossings), the spins are whole turns eased from rest to
// rest, and nothing starts or stops at the loop point.

import { CARD_LINE, type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { type R, beam, glowAt, glowFast, solid } from '../../art/scene/kit';
import { surface } from '../../art/scene/paint';
import { RARE_BUDGET, type RareAmbient, ambientMotes, rareLive, rise } from '../../art/scene/rare';
import { texture } from '../../art/scene/texture';
import { GOLD, GOLD_COL, twinkle } from '../../art/scene/treasure';
import { type Ctx, rgba } from '../../art/util';
import { type CardLive, registerCardScene } from '../../game/cardArt';
import { pizzaOnTable } from './cardBits';

const W = 560;
const H = 300;
const TAU = Math.PI * 2;
const INK = '#0c0608';

/** The counter: its top's back edge (where it meets the grille), its front edge, the brass lip and the panel below. */
const CT = 124;
const CF = 184;
const LIP = 192;
/** The grille: its top rail, its bars' spacing and width, the hatch (an arch: its sides and spring line, its top). */
const RAIL = 50;
const BAR_DX = 22;
const BAR_W = 5;
const HATCH = { x0: 172, x1: 388, spring: 100, top: 64 };
/** The two pizzas on their boards: centres, width. */
const PZ = [
  { x: 204, y: 150, id: 'pepperoni' },
  { x: 356, y: 150, id: 'margherita' },
] as const;
const PW = 136;
/** The tickets: where each hangs from its board's handle (the string's knot), its size. */
const TK = [
  { x: 186, y: 190, n: 41 },
  { x: 374, y: 190, n: 42 },
] as const;
const TW = 108;
const TH = 56;
/** The string from the knot to the ticket's top. */
const STR = 7;
/** The regulator clock on the back wall: its case and its pendulum's pivot, rod and bob. */
const CLK = { x: 474, y0: 14, y1: 122, w: 52 };
const PEND = { x: 474, y: 64, len: 42, bob: 7 };
const WINDOW = { x: CLK.x - 17, y: 60, w: 34, h: 58 };

/** The one light: the lamp over the counter, just above the frame. */
const L = keyLight({ x: 280, y: -36, col: '#ffb450', reach: 300, dark: '#0e0610', fill: '#34365e', hot: '#fff0d0' });
/** The wet street behind us: a cool fill on the near faces. */
const STREET = { x: 280, y: 420, col: '#7a90d8', a: 0.25, reach: 420, rim: 0.4, rimW: 2 };

type P = Path2D | CanvasRenderingContext2D;

/** The bars' x positions (all of them; the hatch is cut out of them where they're drawn). */
const BARS = Array.from({ length: Math.ceil(W / BAR_DX) + 1 }, (_, i) => 11 + i * BAR_DX);

/** The hatch's opening: the arch over the counter. */
function hatchPath(p: P): void {
  const { x0, x1, spring, top } = HATCH;
  const cx = (x0 + x1) / 2;
  p.moveTo(x0, CT + 2);
  p.lineTo(x0, spring);
  p.ellipse(cx, spring, (x1 - x0) / 2, spring - top, 0, Math.PI, 0);
  p.lineTo(x1, CT + 2);
  p.closePath();
}

// ——— the back wall ———

/** One pawned thing on a shelf, standing on (x, y). */
function good(c: Ctx, kind: number, x: number, y: number): void {
  const o = { line: CARD_LINE * 0.7, ink: INK, depth: 0.3 };
  if (kind === 0) {
    // a mantel clock: an arched case, a cream dial
    solid(c, (p) => {
      p.moveTo(x - 15, y);
      p.lineTo(x - 15, y - 18);
      p.quadraticCurveTo(x, y - 34, x + 15, y - 18);
      p.lineTo(x + 15, y);
      p.closePath();
    }, { x: x - 16, y: y - 34, w: 32, h: 34 }, 'wood', '#6a3a1c', o);
    solid(c, (p) => p.arc(x, y - 16, 8, 0, TAU), { x: x - 8, y: y - 24, w: 16, h: 16 }, 'enamel', '#efe2c0', { ...o, line: CARD_LINE * 0.5 });
    c.strokeStyle = INK;
    c.lineWidth = 1.2;
    c.beginPath();
    c.moveTo(x, y - 16);
    c.lineTo(x + 1, y - 22);
    c.moveTo(x, y - 16);
    c.lineTo(x + 4, y - 14);
    c.stroke();
  } else if (kind === 1) {
    // a trumpet lying on its side, its bell towards us
    solid(c, (p) => {
      p.moveTo(x - 26, y - 6);
      p.lineTo(x + 6, y - 7);
      p.lineTo(x + 20, y - 15);
      p.lineTo(x + 20, y + 1);
      p.lineTo(x + 6, y - 3);
      p.lineTo(x - 26, y - 3);
      p.closePath();
    }, { x: x - 27, y: y - 16, w: 48, h: 18 }, GOLD, '#c89030', o);
    for (const vx of [-12, -6, 0]) {
      c.fillStyle = '#e8c070';
      c.fillRect(x + vx, y - 12, 3, 6);
    }
  } else if (kind === 2) {
    // a camera: a body, a lens
    solid(c, (p) => p.rect(x - 14, y - 18, 28, 18), { x: x - 14, y: y - 18, w: 28, h: 18 }, 'leather', '#2a2228', o);
    solid(c, (p) => p.arc(x + 1, y - 9, 6.5, 0, TAU), { x: x - 6, y: y - 16, w: 14, h: 14 }, 'chrome', '#9aa0aa', { ...o, line: CARD_LINE * 0.5 });
    c.fillStyle = '#1a2030';
    c.beginPath();
    c.arc(x + 1, y - 9, 3.4, 0, TAU);
    c.fill();
  } else if (kind === 3) {
    // a valve radio: a rounded cabinet, its dial lit
    solid(c, (p) => {
      p.moveTo(x - 18, y);
      p.lineTo(x - 18, y - 16);
      p.quadraticCurveTo(x - 18, y - 26, x, y - 26);
      p.quadraticCurveTo(x + 18, y - 26, x + 18, y - 16);
      p.lineTo(x + 18, y);
      p.closePath();
    }, { x: x - 18, y: y - 26, w: 36, h: 26 }, 'wood', '#7a4a22', o);
    c.fillStyle = '#e8c890';
    c.fillRect(x - 11, y - 19, 22, 6);
    c.fillStyle = '#3a2412';
    for (let i = 0; i < 4; i++) c.fillRect(x - 11 + i * 6, y - 10, 3, 7);
  } else {
    // a vase
    solid(c, (p) => {
      p.moveTo(x - 5, y);
      p.quadraticCurveTo(x - 14, y - 12, x - 5, y - 22);
      p.lineTo(x - 4, y - 28);
      p.lineTo(x + 4, y - 28);
      p.lineTo(x + 5, y - 22);
      p.quadraticCurveTo(x + 14, y - 12, x + 5, y);
      p.closePath();
    }, { x: x - 12, y: y - 28, w: 24, h: 28 }, 'enamel', '#3a6a7a', o);
  }
}

/** The back wall: dark green damask, two shelves of pawned things, a WE BUY sign, a guitar, the regulator clock. */
function backWall(ctx: Ctx, r: R): void {
  L.lit(ctx, { x: 0, y: 0, w: W, h: CT + 4 }, (c) => {
    surface(c, r, { x: 0, y: 0, w: W, h: CT + 4 }, '#1a2c22', { vary: 0.4, cells: 4, seed: 11 });
    // the damask's stripes
    for (let x = 6; x < W; x += 28) {
      c.fillStyle = rgba('#3a5a40', 0.25);
      c.fillRect(x, 0, 10, CT);
      for (let y = 10; y < CT; y += 24) {
        c.fillStyle = rgba('#5a7a58', 0.18);
        c.beginPath();
        c.ellipse(x + 5, y, 3, 6, 0, 0, TAU);
        c.fill();
      }
    }
    // the shelves: dark oak boards on brackets, their goods
    for (const [y, x0, x1] of [
      [64, 0, 420],
      [112, 0, 440],
    ] as const) {
      solid(c, (p) => p.rect(x0, y, x1 - x0, 6), { x: x0, y, w: x1 - x0, h: 6 }, 'wood', '#4a2a14', { line: CARD_LINE * 0.7, ink: INK, depth: 0.3 });
      c.fillStyle = rgba('#000000', 0.35);
      c.fillRect(x0, y + 6, x1 - x0, 5);
    }
    const goods: [number, number, number][] = [
      [0, 30, 64],
      [3, 84, 64],
      [4, 136, 64],
      [2, 196, 64],
      [1, 262, 64],
      [0, 334, 64],
      [3, 390, 64],
      [2, 22, 112],
      [4, 64, 112],
      [1, 140, 112],
      [3, 212, 112],
      [0, 298, 112],
      [4, 352, 112],
      [2, 410, 112],
    ];
    for (const [k, x, y] of goods) good(c, k, x, y);
    // the WE BUY sign: an enamel plate on the wall, seen through the hatch over the counter
    solid(c, (p) => {
      p.roundRect(178, 94, 76, 22, 4);
    }, { x: 178, y: 94, w: 76, h: 22 }, 'enamel', '#b8282a', { line: CARD_LINE * 0.8, ink: INK, depth: 0.2 });
    c.strokeStyle = rgba('#fff0d0', 0.8);
    c.lineWidth = 1.4;
    c.strokeRect(181.5, 97.5, 69, 15);
    c.font = '800 14px Fredoka, sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = '#fff4dc';
    c.fillText('WE BUY', 216, 105.5);
    // the guitar on the wall at the left, between the shelves' ends
    c.save();
    c.translate(452, 40);
    c.rotate(0.12);
    solid(c, (p) => p.rect(-3, -36, 6, 46), { x: -4, y: -36, w: 8, h: 46 }, 'wood', '#3a2010', { line: CARD_LINE * 0.6, ink: INK, depth: 0.3 });
    c.restore();
    // the regulator clock: a tall walnut case, a dial, the pendulum's glass
    const { x, y0, y1, w } = CLK;
    solid(c, (p) => {
      p.moveTo(x - w / 2, y1);
      p.lineTo(x - w / 2, y0 + 16);
      p.lineTo(x, y0);
      p.lineTo(x + w / 2, y0 + 16);
      p.lineTo(x + w / 2, y1);
      p.closePath();
    }, { x: x - w / 2, y: y0, w, h: y1 - y0 }, 'wood', '#5a2e14', { line: CARD_LINE * 0.8, ink: INK, depth: 0.2 });
    solid(c, (p) => p.arc(x, 40, 16, 0, TAU), { x: x - 16, y: 24, w: 32, h: 32 }, 'enamel', '#f2e6c4', { line: CARD_LINE * 0.6, ink: INK, depth: 0.2 });
    c.strokeStyle = INK;
    c.lineWidth = 1.4;
    c.beginPath();
    c.moveTo(x, 40);
    c.lineTo(x - 2, 29);
    c.moveTo(x, 40);
    c.lineTo(x + 8, 43);
    c.stroke();
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU;
      c.fillStyle = INK;
      c.fillRect(x + Math.cos(a) * 12.5 - 0.8, 40 + Math.sin(a) * 12.5 - 0.8, 1.6, 1.6);
    }
    // its glass: dark inside, the case's back
    c.fillStyle = '#1a0c08';
    c.fillRect(WINDOW.x, WINDOW.y, WINDOW.w, WINDOW.h);
    c.fillStyle = rgba('#5a3018', 0.5);
    c.fillRect(WINDOW.x + 3, WINDOW.y + 3, WINDOW.w - 6, WINDOW.h - 6);
    texture(c, 'wood', (q) => q.rect(0, 0, W, CT + 4), { x: 0, y: 0, w: W, h: CT + 4 }, { scale: 90, alpha: 0.18, map: 'c' });
  }, { a: 0.75, rim: 0.5, rimW: 2, shadeK: 0.5 });
  // the back of the shop is further off: a warm haze over it
  ctx.fillStyle = rgba('#1a0a14', 0.36);
  ctx.fillRect(0, 0, W, CT + 4);
  // the WE BUY sign catching the lamp: the shop's offer, the clearest thing on the wall
  glowAt(ctx, 216, 105, 52, '#ff7a50', 0.18, 0.5);
  ctx.font = '800 14px Fredoka, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = rgba('#fff4dc', 0.7);
  ctx.fillText('WE BUY', 216, 105.5);
}

/** The pendulum, hanging at rest from its pivot (the sprite turns it). */
function pendulum(ctx: Ctx): void {
  const { x, y, len, bob } = PEND;
  ctx.strokeStyle = '#a07a30';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x, y + len);
  ctx.stroke();
  solid(ctx, (p) => p.arc(x, y + len, bob, 0, TAU), { x: x - bob, y: y + len - bob, w: bob * 2, h: bob * 2 }, GOLD, GOLD_COL.body, { line: CARD_LINE * 0.6, ink: GOLD_COL.ink, depth: 0.2 });
  ctx.fillStyle = rgba('#fff4c0', 0.8);
  ctx.beginPath();
  ctx.arc(x - 2, y + len - 2.5, 2, 0, TAU);
  ctx.fill();
}

/** The bars in front of a box (all of them, or only those inside `clip`), brass, lit from above. */
function bars(ctx: Ctx, clip?: { x: number; y: number; w: number; h: number }): void {
  ctx.save();
  if (clip) {
    ctx.beginPath();
    ctx.rect(clip.x, clip.y, clip.w, clip.h);
    ctx.clip();
  } else {
    // (the hatch cut out of them)
    const q = new Path2D();
    q.rect(0, 0, W, H);
    hatchPath(q);
    ctx.clip(q, 'evenodd');
  }
  for (const x of BARS) {
    if (clip && (x + BAR_W < clip.x || x - BAR_W > clip.x + clip.w)) continue;
    const g = ctx.createLinearGradient(x - BAR_W / 2, 0, x + BAR_W / 2, 0);
    g.addColorStop(0, '#3a2408');
    g.addColorStop(0.35, '#c89238');
    g.addColorStop(0.6, '#7a5018');
    g.addColorStop(1, '#2a1404');
    ctx.fillStyle = INK;
    ctx.fillRect(x - BAR_W / 2 - 1, RAIL, BAR_W + 2, CT - RAIL);
    ctx.fillStyle = g;
    ctx.fillRect(x - BAR_W / 2, RAIL, BAR_W, CT - RAIL);
  }
  ctx.restore();
}

/** The grille: its rails, the hatch's brass frame, the bars; the board over the hatch, the three balls under it. */
function grille(ctx: Ctx): void {
  bars(ctx);
  L.lit(ctx, { x: 0, y: 0, w: W, h: CT + 6 }, (c) => {
    // the top rail and the hatch's frame: a brass moulding
    solid(c, (p) => p.rect(0, RAIL - 6, W, 8), { x: 0, y: RAIL - 6, w: W, h: 8 }, GOLD, '#b88a34', { line: CARD_LINE * 0.8, ink: GOLD_COL.ink, depth: 0 });
    c.save();
    c.lineJoin = 'round';
    for (const [w, col] of [
      [9, GOLD_COL.ink],
      [6, '#c8963a'],
      [2, '#ffe6a0'],
    ] as const) {
      c.strokeStyle = col;
      c.lineWidth = w;
      c.beginPath();
      const { x0, x1, spring, top } = HATCH;
      c.moveTo(x0, CT);
      c.lineTo(x0, spring);
      c.ellipse((x0 + x1) / 2, spring, (x1 - x0) / 2, spring - top, 0, Math.PI, 0);
      c.lineTo(x1, CT);
      c.stroke();
    }
    c.restore();
    // the board over the hatch: black lacquer, PAWNBROKER in gold leaf
    solid(c, (p) => p.roundRect(196, 36, 168, 26, 4), { x: 196, y: 36, w: 168, h: 26 }, 'enamel', '#1a1014', { line: CARD_LINE, ink: INK, depth: 0 });
    c.strokeStyle = rgba(GOLD_COL.body, 0.9);
    c.lineWidth = 1.4;
    c.strokeRect(201, 40, 158, 18);
    c.font = '800 15px Fredoka, sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = rgba('#2a1404', 0.8);
    c.fillText('PAWNBROKER', 281, 50.5);
    c.fillStyle = '#ffe39a';
    c.fillText('PAWNBROKER', 280, 49.5);
  }, { a: 1.2, rim: 0.8, rimW: 2, shadeK: 0.7, also: [STREET] });
  // the three balls hung under the board, in the hatch's arch
  ctx.strokeStyle = GOLD_COL.ink;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(280, 62);
  ctx.lineTo(280, 70);
  ctx.moveTo(266, 70);
  ctx.lineTo(267, 76);
  ctx.moveTo(294, 70);
  ctx.lineTo(293, 76);
  ctx.moveTo(280, 70);
  ctx.lineTo(280, 88);
  ctx.stroke();
  ctx.fillStyle = GOLD_COL.body;
  ctx.fillRect(262, 68, 36, 3);
  for (const [x, y] of [
    [267, 84],
    [293, 84],
    [280, 100],
  ] as const) gildBall(ctx, x, y, 10);
}

/** A small gilded ball: deep amber, the lamp blazing on its crown, a hard white spark. */
function gildBall(ctx: Ctx, x: number, y: number, rad: number): void {
  const g = ctx.createRadialGradient(x - rad * 0.2, y - rad * 0.45, rad * 0.1, x, y, rad);
  g.addColorStop(0, '#fff2b8');
  g.addColorStop(0.35, '#f0b840');
  g.addColorStop(0.75, '#a0600c');
  g.addColorStop(1, '#4a2404');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, rad, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = GOLD_COL.ink;
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = rgba('#ffffff', 0.9);
  ctx.beginPath();
  ctx.ellipse(x - rad * 0.25, y - rad * 0.5, rad * 0.22, rad * 0.13, -0.5, 0, TAU);
  ctx.fill();
}

function world(ctx: Ctx, r: R): void {
  backWall(ctx, r);
  grille(ctx);
  L.surround(ctx, 0.85);
  // the lamp's cone down through the hatch onto the counter
  beam(ctx, [222, -10, 338, -10], [150, CF, 410, CF], '#ffc878', 0.16);
  L.bloom(ctx, 0.3, 110);
}

/** The bars in front of the pendulum's glass, and the glass's sheen over it. */
function clockGlass(ctx: Ctx): void {
  bars(ctx, WINDOW);
  const g = ctx.createLinearGradient(WINDOW.x, WINDOW.y, WINDOW.x + WINDOW.w, WINDOW.y + WINDOW.h);
  g.addColorStop(0, rgba('#c8d0ff', 0.14));
  g.addColorStop(0.4, rgba('#c8d0ff', 0));
  g.addColorStop(0.7, rgba('#ffffff', 0.07));
  g.addColorStop(1, rgba('#ffffff', 0));
  ctx.fillStyle = g;
  ctx.fillRect(WINDOW.x, WINDOW.y, WINDOW.w, WINDOW.h);
}

// ——— the counter ———

/** A round pizza board seen from the counter's height, its handle out over the counter's edge to the ticket's knot. */
function board(ctx: Ctx, x: number, y: number, kx: number, ky: number): void {
  const bw = PW + 22;
  const bh = bw * 0.32;
  const by = y + 6;
  L.contact(ctx, x + 4, by + bh * 0.3, bw * 0.5, bh * 0.35, 0.7);
  // the handle: from under the board out over the counter's edge to the knot, a hole at its end for the string
  const hx = x + (kx - x) * 0.5;
  const hy = by + bh * 0.3;
  const a = Math.atan2(ky - hy, kx - hx);
  const d = Math.hypot(kx - hx, ky - hy);
  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(a);
  solid(ctx, (p) => p.roundRect(-4, -8, d + 10, 16, 8), { x: -4, y: -8, w: d + 10, h: 16 }, 'wood', '#c8925a', { line: CARD_LINE * 0.8, ink: INK, depth: 0 });
  // the lamp on its top edge, its underside in shade
  ctx.fillStyle = rgba('#ffd8a0', 0.55);
  ctx.fillRect(0, -6.5, d + 4, 2.2);
  ctx.fillStyle = rgba('#2a1008', 0.35);
  ctx.fillRect(0, 3, d + 4, 4);
  ctx.fillStyle = '#1a0c06';
  ctx.beginPath();
  ctx.arc(d, 0, 3.2, 0, TAU);
  ctx.fill();
  ctx.restore();
  // the board: its edge's thickness, then its face
  L.lit(ctx, { x: x - bw / 2 - 4, y: by - bh / 2 - 4, w: bw + 8, h: bh + 14 }, (c) => {
    solid(c, (p) => p.ellipse(x, by + 5, bw / 2, bh / 2, 0, 0, TAU), { x: x - bw / 2, y: by - bh / 2 + 5, w: bw, h: bh }, 'wood', '#7a4a22', { line: CARD_LINE, ink: INK, depth: 0 });
    solid(c, (p) => p.ellipse(x, by, bw / 2, bh / 2, 0, 0, TAU), { x: x - bw / 2, y: by - bh / 2, w: bw, h: bh }, 'wood', '#c08a4c', { line: CARD_LINE * 0.8, ink: INK, depth: 0 });
    texture(c, 'wood', (q) => q.ellipse(x, by, bw / 2, bh / 2, 0, 0, TAU), { x: x - bw / 2, y: by - bh / 2, w: bw, h: bh }, { scale: 70, alpha: 0.35, map: 'c' });
  }, { a: 1.2, rim: 0.6, rimW: 2, shadeK: 0.75, also: [STREET] });
}

/** The counter: a polished oak top in the lamp's pool, a brass-capped edge, a mahogany panel; the boards and pizzas. */
function counter(ctx: Ctx, r: R): void {
  L.lit(ctx, { x: 0, y: CT, w: W, h: H - CT }, (c) => {
    surface(c, r, { x: 0, y: CT, w: W, h: CF - CT }, '#7a4a24', { vary: 0.5, cells: 4, seed: 3 });
    texture(c, 'wood', (q) => q.rect(0, CT, W, CF - CT), { x: 0, y: CT, w: W, h: CF - CT }, { scale: 110, alpha: 0.5, map: 'c' });
    // worn pale where the deals slide across, in front of the hatch
    const wg = c.createRadialGradient(280, CF - 18, 10, 280, CF - 18, 170);
    wg.addColorStop(0, rgba('#e0a868', 0.35));
    wg.addColorStop(1, rgba('#e0a868', 0));
    c.fillStyle = wg;
    c.fillRect(0, CT, W, CF - CT);
    // the panel under the edge: raised mahogany fields
    solid(c, (p) => p.rect(0, LIP, W, H - LIP), { x: 0, y: LIP, w: W, h: H - LIP }, 'wood', '#3a1a10', { line: CARD_LINE, ink: INK, depth: 0 });
    for (let x = -40; x < W; x += 150) {
      solid(c, (p) => p.roundRect(x + 14, LIP + 16, 122, H - LIP - 6, 3), { x: x + 14, y: LIP + 16, w: 122, h: H - LIP - 6 }, 'wood', '#4a2414', { line: CARD_LINE * 0.6, ink: INK, depth: 0 });
    }
    texture(c, 'wood', (q) => q.rect(0, LIP, W, H - LIP), { x: 0, y: LIP, w: W, h: H - LIP }, { scale: 90, alpha: 0.4, map: 'c' });
  }, { a: 1.3, rim: 0.6, rimW: 2, shadeK: 0.6, also: [STREET] });
  // the counter's back edge against the grille: a dark crevice
  ctx.fillStyle = rgba('#000000', 0.45);
  ctx.fillRect(0, CT, W, 3);
  // the brass edge
  L.lit(ctx, { x: 0, y: CF - 2, w: W, h: LIP - CF + 6 }, (c) => {
    solid(c, (p) => p.rect(0, CF, W, LIP - CF), { x: 0, y: CF, w: W, h: LIP - CF }, GOLD, '#c08a30', { line: CARD_LINE * 0.8, ink: GOLD_COL.ink, depth: 0 });
    c.fillStyle = rgba('#fff0c0', 0.6);
    c.fillRect(0, CF + 1, W, 1.5);
  }, { a: 1.2, rim: 0.4, rimW: 1.5, shadeK: 0.7 });
  // the lamp's pool on the top
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, CT, W, CF - CT);
  ctx.clip();
  L.pool(ctx, 280, CT + 30, 240, 46, 0.4);
  ctx.restore();
  // and spilling over the edge onto the panel's top
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, LIP, W, H - LIP);
  ctx.clip();
  L.pool(ctx, 280, LIP + 4, 300, 44, 0.22);
  ctx.restore();
  // the two boards and their pizzas
  for (const [i, p] of PZ.entries()) {
    board(ctx, p.x, p.y, TK[i].x, TK[i].y);
    L.lit(ctx, { x: p.x - PW / 2 - 4, y: p.y - PW * 0.2, w: PW + 8, h: PW * 0.4 }, (c) => pizzaOnTable(c, p.id, p.x, p.y, PW, 0.32), { a: 1.15, rim: 0.6, rimW: 2, shadeK: 0.9 });
    L.pool(ctx, p.x, p.y - 2, PW * 0.42, PW * 0.13, 0.16);
  }
}

// ——— the tickets ———

/** A ticket's outline (around its own top centre at 0, 0): a pawn ticket, its corners clipped. */
function ticketPath(p: P): void {
  const w = TW / 2;
  p.moveTo(-w + 6, 0);
  p.lineTo(w - 6, 0);
  p.lineTo(w, 6);
  p.lineTo(w, TH - 4);
  p.quadraticCurveTo(w, TH, w - 4, TH);
  p.lineTo(-w + 4, TH);
  p.quadraticCurveTo(-w, TH, -w, TH - 4);
  p.lineTo(-w, 6);
  p.closePath();
}

/** One ticket hanging from its knot at (kx, ky): the string, the card, and (face) the red SOLD stamp, (back) the
 *  pawnbroker's printed terms. */
function ticket(ctx: Ctx, kx: number, ky: number, n: number, face: boolean): void {
  // its shadow on the panel behind, down and a little right
  ctx.save();
  ctx.translate(kx + 4, ky + STR + 6);
  ctx.fillStyle = rgba('#0a0406', 0.4);
  ctx.beginPath();
  ticketPath(ctx);
  ctx.fill();
  ctx.restore();
  // the string, from the knot to the ticket's eyelet
  ctx.strokeStyle = '#e8d8b0';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(kx, ky);
  ctx.lineTo(kx - 1, ky + STR + 5);
  ctx.moveTo(kx, ky);
  ctx.lineTo(kx + 1, ky + STR + 5);
  ctx.stroke();
  const box = { x: -TW / 2, y: 0, w: TW, h: TH };
  L.lit(ctx, { x: kx - TW / 2, y: ky + STR, w: TW, h: TH }, (c) => {
    c.save();
    c.translate(kx, ky + STR);
    solid(c, (p) => ticketPath(p), box, 'canvas', face ? '#fffaf0' : '#f4e8cc', { line: CARD_LINE * 0.8, ink: '#2a1408', depth: 0 });
    texture(c, 'paper', (q) => ticketPath(q), box, { scale: 80, alpha: 0.14, map: 'c' });
    // the perforation under the stub
    c.strokeStyle = rgba('#6a4a28', 0.6);
    c.lineWidth = 1;
    c.setLineDash([2, 2]);
    c.beginPath();
    c.moveTo(-TW / 2 + 4, 13);
    c.lineTo(TW / 2 - 4, 13);
    c.stroke();
    c.setLineDash([]);
    c.restore();
  }, { a: 1.6, reach: 420, rim: 0.6, rimW: 1.5, shadeK: 1 });
  ctx.save();
  ctx.translate(kx, ky + STR);
  // the eyelet
  ctx.fillStyle = '#b8862c';
  ctx.beginPath();
  ctx.arc(0, 6, 3.2, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#2a1408';
  ctx.beginPath();
  ctx.arc(0, 6, 1.5, 0, TAU);
  ctx.fill();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (face) {
    // the ticket's number on the stub
    ctx.font = '800 9px Fredoka, sans-serif';
    ctx.fillStyle = '#4a3018';
    ctx.fillText(`No. ${n}`, -TW / 2 + 18, 7);
    // the stamp: red ink, a box round the word, a little skewed, the ink patchy
    ctx.save();
    ctx.translate(1, 36);
    ctx.rotate(-0.1);
    ctx.strokeStyle = '#d0141a';
    ctx.fillStyle = '#d0141a';
    ctx.lineWidth = 2.8;
    ctx.strokeRect(-44, -16, 88, 32);
    ctx.font = '800 31px Fredoka, sans-serif';
    ctx.fillText('SOLD', 0, 1.5);
    ctx.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 26; i++) {
      ctx.fillStyle = rgba('#000000', 0.35);
      ctx.beginPath();
      ctx.arc(-42 + ((i * 37) % 84), -14 + ((i * 23) % 30), 0.8 + (i % 3) * 0.6, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  } else {
    // the back: the pawnbroker's terms in small print
    ctx.font = '800 9px Fredoka, sans-serif';
    ctx.fillStyle = '#5a3a1c';
    ctx.fillText('PAWN TICKET', 0, 22);
    ctx.fillStyle = rgba('#5a3a1c', 0.5);
    for (let i = 0; i < 4; i++) ctx.fillRect(-32, 30 + i * 4.5, 64 - (i % 2) * 14, 1.4);
  }
  ctx.restore();
}

const tkBox = (i: number) => ({ x: TK[i].x - TW / 2 - 6, y: TK[i].y - 4, w: TW + 18, h: STR + TH + 14 });

export const PAWNSHOP_CARD: CardSceneSpec = {
  id: 'pawnshop',
  frame: 'window',
  motion: 'idle',
  focus: { x: 280, y: 172, r: 150 },
  budget: RARE_BUDGET,
  textures: ['wood', 'paper'],
  layers: [
    { id: 'world', draw: (ctx, r) => world(ctx, r) },
    { id: 'counter', draw: (ctx, r) => counter(ctx, r) },
    { id: 'pend', motion: 'sprite', box: { x: WINDOW.x, y: WINDOW.y, w: WINDOW.w, h: WINDOW.h }, draw: (ctx) => pendulum(ctx) },
    { id: 'glass', box: { x: WINDOW.x, y: WINDOW.y, w: WINDOW.w, h: WINDOW.h }, draw: (ctx) => clockGlass(ctx) },
    { id: 'tagL', motion: 'sprite', box: tkBox(0), draw: (ctx) => ticket(ctx, TK[0].x, TK[0].y, TK[0].n, true) },
    { id: 'tagLb', motion: 'sprite', liveOnly: true, box: tkBox(0), draw: (ctx) => ticket(ctx, TK[0].x, TK[0].y, TK[0].n, false) },
    { id: 'tagR', motion: 'sprite', box: tkBox(1), draw: (ctx) => ticket(ctx, TK[1].x, TK[1].y, TK[1].n, true) },
    { id: 'tagRb', motion: 'sprite', liveOnly: true, box: tkBox(1), draw: (ctx) => ticket(ctx, TK[1].x, TK[1].y, TK[1].n, false) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.16, cool: 0.36, sat: 0.24 }),
  shade: L.shade({ w: W, h: H }, 0.5),
};

// ——— the motion ———

/** The loop (s), the beat's start and its length. */
const LOOP = 6;
const AT = 1.6;
const DUR = 2.8;
/** Each ticket's spin in the beat (its start and end, in the beat's progress), and when its flash peaks. */
const SPIN = [
  [0.04, 0.36],
  [0.4, 0.72],
] as const;

/** Eased from rest to rest: 0 → 1, no speed at either end. */
const ease = (x: number): number => (x <= 0 ? 0 : x >= 1 ? 1 : 0.5 - 0.5 * Math.cos(x * Math.PI));

/** A fixed hash of (i, j) in 0…1 (the ambient never draws crand). */
const h01 = (i: number, j: number): number => {
  const v = Math.sin(i * 127.1 + j * 311.7) * 43758.5453;
  return v - Math.floor(v);
};

/** The ambient (all loop, under the beat): the pendulum swinging (three beats a loop), each ticket swaying on its
 *  string in the draught from the door (two and three cycles a loop, out of step with each other), steam curling up
 *  off the two pizzas, dust drifting down the lamp's cone. */
function pawnAmbient(k: CardLive): RareAmbient {
  const pend = k.sprite('pend');
  pend.pivot = [PEND.x, PEND.y];
  const tags = [
    [k.sprite('tagL'), k.sprite('tagLb')],
    [k.sprite('tagR'), k.sprite('tagRb')],
  ] as const;
  for (const [i, pair] of tags.entries()) for (const s of pair) s.pivot = [TK[i].x, TK[i].y];
  const motes = ambientMotes({
    box: { x: 196, y: 0, w: 168, h: CT - 6 },
    n: 22,
    down: true,
    a: 0.5,
    size: [0.7, 1.5],
    calm: k.calm,
    // (lit inside the cone only)
    lit: (x, y) => Math.max(0, 1 - Math.abs(x - 280) / (58 + y * 0.35)),
  });
  /** The steam: wisps rising off each pizza, each crossing its rise a whole number of times a loop. */
  const wisps = Array.from({ length: k.calm ? 4 : 10 }, (_, i) => ({
    pz: i % 2,
    dx: (h01(i, 1) - 0.5) * PW * 0.6,
    f0: h01(i, 2),
    c: 1 + Math.floor(h01(i, 3) * 2),
    ph: h01(i, 4) * TAU,
    w: 5 + h01(i, 5) * 5,
  }));
  return {
    update(p) {
      pend.rotation = 0.14 * Math.sin(TAU * 3 * p);
      for (const [i, pair] of tags.entries()) {
        const sway = 0.05 * Math.sin(TAU * 2 * p + i * 2.1) + 0.025 * Math.sin(TAU * 3 * p + 0.7 + i * 1.3);
        for (const s of pair) s.rotation = sway;
      }
    },
    draw(ctx, p, u) {
      motes.draw?.(ctx, p, u);
      // the steam: soft curls, faded in at the cheese and out as they rise
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      for (const w of wisps) {
        const f = (w.f0 + w.c * p) % 1;
        const P0 = PZ[w.pz];
        const x0 = P0.x + w.dx;
        const y0 = P0.y - 4;
        const y = y0 - f * 70;
        const x = x0 + Math.sin(TAU * p * 2 + w.ph + f * 4) * (4 + f * 8);
        const a = 0.14 * Math.sin(Math.PI * f) ** 1.5;
        if (a < 0.01) continue;
        ctx.strokeStyle = rgba('#fff0dc', a);
        ctx.lineWidth = w.w * (0.6 + f);
        ctx.beginPath();
        ctx.moveTo(x, y + 8);
        ctx.quadraticCurveTo(x + Math.sin(w.ph + TAU * p * 2) * 5, y, x - 2, y - 10);
        ctx.stroke();
      }
      ctx.restore();
    },
  };
}

registerCardScene(
  PAWNSHOP_CARD,
  rareLive({
    loop: LOOP,
    at: AT,
    dur: DUR,
    sprites: { tagL: 1, tagLb: 0, tagR: 1, tagRb: 0 },
    ambient: pawnAmbient,
    setup(k) {
      const tags = [
        [k.sprite('tagL'), k.sprite('tagLb')],
        [k.sprite('tagR'), k.sprite('tagRb')],
      ] as const;
      let u0 = -1;
      return {
        beat(u) {
          u0 = u;
          // each ticket spins a whole turn about its string, rest to rest: its face while it faces us, its back when
          // it's turned away, squeezed to its edge between
          for (const [i, [face, back]] of tags.entries()) {
            const [a, b] = SPIN[i];
            const th = TAU * ease((u - a) / (b - a));
            const c = Math.cos(th);
            face.scaleX = back.scaleX = Math.max(0.02, Math.abs(c));
            face.alpha = c >= 0 ? 1 : 0;
            back.alpha = c >= 0 ? 0 : 1;
          }
        },
        rest() {
          u0 = -1;
        },
        draw(ctx) {
          const u = u0;
          if (u < 0) return;
          // as each lands SOLD side out: a gold flash on it, a ring, coins' glints, its pizza warmed
          for (const [i, [, b]] of SPIN.entries()) {
            const q = (u - b + 0.06) / 0.3;
            if (q <= 0 || q >= 1) continue;
            const f = rise(q, 0.2) * (1 - rise(q - 0.2, 0.8));
            const x = TK[i].x;
            const y = TK[i].y + STR + TH * 0.62;
            glowFast(ctx, x, y, 80, '#ffc860', 0.35 * f);
            glowFast(ctx, x, y, 26, '#fff6dc', 0.55 * f);
            glowFast(ctx, PZ[i].x, PZ[i].y, 90, '#ffb848', 0.22 * f);
            ctx.strokeStyle = rgba('#fff0c0', 0.6 * f);
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.ellipse(x, y, 34 + q * 40, 20 + q * 24, 0, 0, TAU);
            ctx.stroke();
            for (let j = 0; j < 4; j++) {
              const a = -Math.PI / 2 + (j - 1.5) * 0.7;
              const d = 30 + q * 34;
              twinkle(ctx, x + Math.cos(a) * d * 1.3, y + Math.sin(a) * d, 9 * f, f, q * 2 + j);
            }
          }
        },
      };
    },
  }),
);
