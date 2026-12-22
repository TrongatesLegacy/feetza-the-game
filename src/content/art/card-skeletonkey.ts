// Skeleton Key's card (Rare: a still and one idle beat; the Rare pilot, 2026-12-14). The card opens chests with one
// fewer smack and halves the mimics, so the key and the chest it opens are the picture (Tron: the key the hero, no
// foot). Down in a ship's hold at night: curved hull planks and ribs in navy dark, moonlight falling through the hatch
// grating overhead, barrels and a coil of rope. In the middle a big iron-bound mahogany treasure chest stands with its
// lid thrown open, gold heaped inside, rubies and emeralds in it, and its gold light blazing up out of it over
// everything: the lid's inside, the hull, the deck. In its brass lock a big bone skeleton key, its bow a grinning
// skull in a ring with crossed bones, turned. Every few seconds the key clunks round again, the gold flares and a coin
// flips out.
//
// Lit with the kit's lighting pass (keyLight): the gold is the one light; the hold falls away into its navy dark, every
// form gets its gold rim, the moon through the grating a cool fill from the left.
//
// Far to near: the hold, the rays, the open lid, the gold and the chest's body (all still); the key (a sprite that
// turns on the keyhole). Live: the beat's flare, glints and the flipped coin (top).

import { CARD_LINE, type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { type R, glowAt, glowFast, solid } from '../../art/scene/kit';
import { shaft } from '../../art/scene/light';
import { surface } from '../../art/scene/paint';
import { RARE_BUDGET, ambientMotes, bump, flash, rareLive, spring } from '../../art/scene/rare';
import { texture } from '../../art/scene/texture';
import { coin, twinkle } from '../../art/scene/treasure';
import { type Ctx, mix, rgba } from '../../art/util';
import { type CardLive, registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
const TAU = Math.PI * 2;
const INK = '#0a0610';
/** Where the hull meets the deck. */
const FLOOR = 214;
/** The chest's front face (left, right, its top rim, its foot), the back of its opening, and the lid's hinge. */
const CH = { x0: 196, x1: 424, top: 158, bot: 266, back: 140 };
const CX = (CH.x0 + CH.x1) / 2;
/** The lid thrown open: its inside face from the hinge (CH.back) up to its rim. */
const LID = { top: 46, x0: 202, x1: 432 };
/** The keyhole, and the key's bow (its centre, its ring's radius) out in front of it, down and to the left. */
const HOLE = { x: CX, y: 206 };
const BOW = { x: CX - 98, y: 210, r: 38 };

/** The hatch's grating overhead (its left edge and width): the moon comes through it. */
const GRATE = { x: 44, w: 96 };
/** The moonlight's shaft from the grating down to the deck: its top edge (y, left, right) and its foot's. */
const SHAFT = { y0: 14, l0: GRATE.x + 4, r0: GRATE.x + GRATE.w - 4, y1: FLOOR + 40, l1: GRATE.x + 30, r1: GRATE.x + GRATE.w + 70 };

/** The one light: the gold heaped in the chest. */
/** The moon through the grating: a cool rim on the far sides of things. */
const MOON = { x: 92, y: 0, col: '#7a9aff', a: 0.5, reach: 420, rim: 0.7, rimW: 2.5 };
const L = keyLight({ x: CX, y: 132, col: '#ffb43a', reach: 215, dark: '#060818', fill: '#2c3a72', hot: '#fff6d8' });

type P = Path2D | CanvasRenderingContext2D;

// ——— the hold ———

function hold(ctx: Ctx, r: R): void {
  // the hull's inside: planks curving up towards the sides (we stand amidships), in a cold dark
  surface(ctx, r, { x: 0, y: 0, w: W, h: FLOOR + 6 }, '#2c2a3e', { vary: 0.5, cells: 5, strokes: 1.2, strokeAng: 0, warm: '#5a3a30', cool: '#1a1a34', mottle: 0.4, seed: 7 });
  texture(ctx, 'wood', (c) => c.rect(0, 0, W, FLOOR + 6), { x: 0, y: 0, w: W, h: FLOOR + 6 }, { scale: 120, alpha: 0.4, map: 'c' });
  for (let i = 0; i < 12; i++) {
    const y = 26 + i * 17;
    const bow = 14 + i * 0.6;
    ctx.strokeStyle = rgba('#05040c', 0.75);
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(0, y - bow);
    ctx.quadraticCurveTo(W / 2, y + bow * 0.6, W, y - bow);
    ctx.stroke();
    ctx.strokeStyle = rgba('#8a7a9a', 0.16);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, y - bow + 2);
    ctx.quadraticCurveTo(W / 2, y + bow * 0.6 + 2, W, y - bow + 2);
    ctx.stroke();
  }
  // the ribs: heavy curved frames rising out of the deck
  for (const x of [52, 150, 420, 520]) {
    const lean = (x - W / 2) * 0.12;
    const path = (p: P) => {
      p.moveTo(x - 13, FLOOR + 4);
      p.quadraticCurveTo(x - 16 - lean * 0.4, 100, x - 8 - lean, 18);
      p.lineTo(x + 12 - lean, 18);
      p.quadraticCurveTo(x + 6 - lean * 0.4, 100, x + 11, FLOOR + 4);
      p.closePath();
    };
    L.cast(ctx, path, [x, 120], 10, 8, 0.5);
    solid(ctx, path, { x: x - 30, y: 18, w: 54, h: FLOOR - 10 }, 'wood', '#4a3428', { line: CARD_LINE * 0.8, ink: INK, depth: 0.3 });
  }
  // the deck beams overhead and the hatch's grating, moonlit
  solid(ctx, (p) => p.rect(0, 0, W, 22), { x: 0, y: 0, w: W, h: 22 }, 'wood', '#2a2230', { line: CARD_LINE * 0.8, ink: INK, depth: 0.3 });
  const G = GRATE;
  ctx.fillStyle = '#2a3a66';
  ctx.fillRect(G.x, 0, G.w, 16);
  ctx.fillStyle = '#0c0c1a';
  for (let i = 0; i <= 6; i++) ctx.fillRect(G.x + i * (G.w / 6) - 2, 0, 4, 16);
  ctx.fillRect(G.x, 6, G.w, 3);
  glowAt(ctx, G.x + G.w / 2, 8, 60, '#8ab0ff', 0.3, 0.5);
  // moonlight falling through it in shafts, a cool pool on the deck
  shaft(ctx, r, [SHAFT.l0, SHAFT.y0, SHAFT.r0, SHAFT.y0], [SHAFT.l1, SHAFT.y1, SHAFT.r1, SHAFT.y1], '#8aaaf0', 0.3, { streaks: 5, motes: 14 });
  // the deck: worn planks running back to a point above the chest
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, FLOOR, W, H - FLOOR);
  ctx.clip();
  surface(ctx, r, { x: 0, y: FLOOR, w: W, h: H - FLOOR }, '#4a3a3a', { vary: 0.4, cells: 5, warm: '#6a4a30', cool: '#1a1a30', seed: 12 });
  texture(ctx, 'wood', (c) => c.rect(0, FLOOR, W, H - FLOOR), { x: 0, y: FLOOR, w: W, h: H - FLOOR }, { scale: 70, rot: Math.PI / 2, alpha: 0.4, map: 'c' });
  for (let i = -11; i <= 11; i++) {
    ctx.strokeStyle = rgba('#05040a', 0.7);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(CX + i * 26, FLOOR);
    ctx.lineTo(CX + i * 74, H);
    ctx.stroke();
  }
  // where the hull meets the deck
  const cg = ctx.createLinearGradient(0, FLOOR, 0, FLOOR + 14);
  cg.addColorStop(0, rgba('#020208', 0.7));
  cg.addColorStop(1, rgba('#020208', 0));
  ctx.fillStyle = cg;
  ctx.fillRect(0, FLOOR, W, 14);
  ctx.restore();
  goldPools(ctx);
  // the hold falls away into the dark from the chest
  L.surround(ctx, 1);
  // the deck's near corners quieter still
  for (const [cx, cy] of [[0, H], [W, H]] as const) {
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, 170);
    g.addColorStop(0, rgba('#03040c', 0.55));
    g.addColorStop(1, rgba('#03040c', 0));
    ctx.fillStyle = g;
    ctx.fillRect(cx - 170, cy - 170, 340, 170);
  }
  barrels(ctx);
  rope(ctx);
  // a few coins spilt on the deck in the gold's pool
  for (const [x, y, t, ro] of [[164, 276, 1.2, 0.3], [420, 280, 1.25, -0.4], [404, 288, 0.95, 0.9], [192, 290, 1.3, -0.2]] as const) {
    L.contact(ctx, x, y + 3, 9, 3, 0.7);
    coin(ctx, x, y, 8, { turn: t, rot: ro });
  }
}

/** The chest's gold pool on the deck in front of it and on the hull behind (added). */
function goldPools(ctx: Ctx): void {
  L.pool(ctx, CX, CH.bot + 6, 250, 40, 0.55);
  glowAt(ctx, CX, 70, 220, '#ff9a2a', 0.12, 0.7);
}

/** Two barrels on their ends at the right, lit gold on the side towards the chest. */
function barrels(ctx: Ctx): void {
  for (const [x, y, s] of [[500, FLOOR + 34, 1], [550, FLOOR + 20, 0.84]] as const) {
    const w = 52 * s;
    const h = 84 * s;
    const body = (p: P) => {
      p.moveTo(x - w * 0.42, y);
      p.bezierCurveTo(x - w * 0.56, y - h * 0.35, x - w * 0.56, y - h * 0.65, x - w * 0.42, y - h);
      p.lineTo(x + w * 0.42, y - h);
      p.bezierCurveTo(x + w * 0.56, y - h * 0.65, x + w * 0.56, y - h * 0.35, x + w * 0.42, y);
      p.closePath();
    };
    L.contact(ctx, x, y, w * 0.55, 7, 0.9);
    L.lit(ctx, { x: x - w * 0.6, y: y - h - 8, w: w * 1.2, h: h + 12 }, (c) => {
      solid(c, body, { x: x - w * 0.6, y: y - h, w: w * 1.2, h }, 'wood', '#7a5236', { line: CARD_LINE, ink: INK });
      for (const k of [0.16, 0.5, 0.84]) {
        const yy = y - h * k;
        const half = w * (0.42 + 0.14 * Math.sin(Math.PI * k));
        solid(c, (p) => p.rect(x - half, yy - 3.5, half * 2, 7), { x: x - half, y: yy - 4, w: half * 2, h: 8 }, 'iron', '#3a3a48', { line: CARD_LINE * 0.6, ink: INK });
      }
      c.fillStyle = '#5a3a24';
      c.beginPath();
      c.ellipse(x, y - h, w * 0.42, 6 * s, 0, 0, TAU);
      c.fill();
      c.strokeStyle = INK;
      c.lineWidth = CARD_LINE * 0.7;
      c.stroke();
    }, { a: 0.95, rimW: 3.5, rim: 1, also: [MOON] });
  }
}

/** A coil of rope on the deck at the left. */
function rope(ctx: Ctx): void {
  const x = 92;
  const y = 262;
  L.contact(ctx, x, y + 6, 46, 9, 0.85);
  L.lit(ctx, { x: x - 52, y: y - 30, w: 104, h: 50 }, (c) => {
    for (let i = 0; i < 5; i++) {
      const rx = 44 - i * 7;
      const yy = y - i * 4.5;
      c.strokeStyle = INK;
      c.lineWidth = 8;
      c.beginPath();
      c.ellipse(x, yy, rx, rx * 0.3, 0, 0, TAU);
      c.stroke();
      c.strokeStyle = '#a8865a';
      c.lineWidth = 5.4;
      c.stroke();
      c.strokeStyle = rgba('#4a3218', 0.7);
      c.lineWidth = 1;
      c.setLineDash([2, 3]);
      c.stroke();
      c.setLineDash([]);
    }
  }, { a: 0.9, rim: 1, also: [MOON] });
}

// ——— the chest ———

/** The chest's body: mahogany planks, iron straps and rim with rivets, brass corners, the lock plate; its right side in
 *  shade. Lit by the gold from above and behind its rim. */
function body(ctx: Ctx, r: R): void {
  const { x0, x1, top, bot } = CH;
  L.contact(ctx, CX + 6, bot + 2, (x1 - x0) * 0.62, 16, 1);
  L.cast(ctx, (p) => p.rect(x0, top, x1 - x0, bot - top), [CX, (top + bot) / 2], 14, 10, 0.5);
  L.lit(ctx, { x: x0 - 8, y: CH.back - 4, w: x1 - x0 + 34, h: bot - CH.back + 10 }, (c) => {
    // the right side, receding
    const side = (p: P) => {
      p.moveTo(x1, top);
      p.lineTo(x1 + 20, top - 14);
      p.lineTo(x1 + 20, bot - 12);
      p.lineTo(x1, bot);
      p.closePath();
    };
    solid(c, side, { x: x1, y: top - 14, w: 20, h: bot - top + 14 }, 'wood', '#4a1c16', { line: CARD_LINE, ink: INK });
    // the front: planks
    const front = (p: P) => p.rect(x0, top, x1 - x0, bot - top);
    solid(c, front, { x: x0, y: top, w: x1 - x0, h: bot - top }, 'wood', '#8a3422', { line: CARD_LINE, ink: INK });
    texture(c, 'wood', front, { x: x0, y: top, w: x1 - x0, h: bot - top }, { scale: 60, alpha: 0.5, map: 'c' });
    for (let y = top + 22; y < bot; y += 22) {
      c.strokeStyle = rgba('#200806', 0.75);
      c.lineWidth = 1.6;
      c.beginPath();
      c.moveTo(x0 + 2, y);
      c.lineTo(x1 - 2, y);
      c.stroke();
      c.strokeStyle = rgba('#ffb080', 0.18);
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(x0 + 2, y + 1.5);
      c.lineTo(x1 - 2, y + 1.5);
      c.stroke();
    }
    // the opening's back edge and its inside wall (behind the gold)
    c.fillStyle = '#3a1208';
    c.beginPath();
    c.moveTo(x0, top);
    c.lineTo(x0 + 8, CH.back);
    c.lineTo(x1 + 20, CH.back);
    c.lineTo(x1 + 20, top - 14);
    c.lineTo(x1, top);
    c.closePath();
    c.fill();
    // iron: the rim band, the foot band, two straps; rivets; brass corners
    const iron = (x: number, y: number, w: number, h: number) =>
      solid(c, (p) => p.rect(x, y, w, h), { x, y, w, h }, 'iron', '#2e3040', { line: CARD_LINE * 0.7, ink: INK });
    iron(x0 - 3, top - 2, x1 - x0 + 6, 12);
    iron(x0 - 3, bot - 12, x1 - x0 + 6, 12);
    for (const sx of [x0 + 34, x1 - 46]) iron(sx, top + 10, 12, bot - top - 22);
    for (const sx of [x0 + 40, x1 - 40]) for (let y = top + 22; y < bot - 14; y += 16) rivet(c, sx, y);
    for (let x = x0 + 10; x < x1; x += 20) {
      rivet(c, x, top + 4);
      rivet(c, x, bot - 6);
    }
    for (const [cx, sx] of [[x0, 1], [x1, -1]] as const) {
      for (const [cy, sy] of [[top - 2, 1], [bot, -1]] as const) {
        solid(c, (p) => {
          p.moveTo(cx - sx * 3, cy);
          p.lineTo(cx + sx * 22, cy);
          p.lineTo(cx - sx * 3, cy + sy * 22);
          p.closePath();
        }, { x: Math.min(cx - sx * 3, cx + sx * 22), y: Math.min(cy, cy + sy * 22), w: 25, h: 22 }, 'chrome', '#d8a040', { line: CARD_LINE * 0.6, ink: INK });
      }
    }
    lockPlate(c);
    // grime low on the front, worn edges
    const g = c.createLinearGradient(0, top, 0, bot);
    g.addColorStop(0, rgba('#1a0604', 0));
    g.addColorStop(0.35, rgba('#1a0604', 0.08));
    g.addColorStop(1, rgba('#12040a', 0.7));
    c.fillStyle = g;
    c.fillRect(x0, top + 10, x1 - x0, bot - top - 10);
    for (let i = 0; i < 26; i++) {
      c.fillStyle = rgba('#e8a070', 0.2);
      c.fillRect(x0 + r() * (x1 - x0), top + 12 + r() * (bot - top - 26), 2 + r() * 5, 1);
    }
  }, { a: 1.1, reach: 190, rim: 1, rimW: 3, cut: CH.bot - 20, also: [{ ...MOON, a: 0.25 }] });
  // the gold's light leaking out round the key in the keyhole
  glowAt(ctx, HOLE.x, HOLE.y + 2, 46, '#ffb43a', 0.55, 1.2);
  glowAt(ctx, HOLE.x, HOLE.y + 4, 14, '#fff0c0', 0.8, 1.6);
}

function rivet(c: Ctx, x: number, y: number): void {
  c.fillStyle = '#14141e';
  c.beginPath();
  c.arc(x, y, 2.4, 0, TAU);
  c.fill();
  c.fillStyle = '#d8c8b0';
  c.beginPath();
  c.arc(x - 0.6, y - 0.8, 1, 0, TAU);
  c.fill();
}

/** The brass lock plate (a shield with scalloped edges) and its keyhole, dark where the key goes in. */
function lockPlate(c: Ctx): void {
  const { x, y } = HOLE;
  c.save();
  c.translate(x, y);
  c.scale(1.15, 1.15);
  c.translate(-x, -y);
  const plate = (p: P) => {
    p.moveTo(x - 26, y - 34);
    p.quadraticCurveTo(x, y - 44, x + 26, y - 34);
    p.lineTo(x + 26, y + 6);
    p.quadraticCurveTo(x + 24, y + 30, x, y + 40);
    p.quadraticCurveTo(x - 24, y + 30, x - 26, y + 6);
    p.closePath();
  };
  solid(c, plate, { x: x - 26, y: y - 44, w: 52, h: 84 }, 'chrome', '#e0a83a', { line: CARD_LINE, ink: INK });
  c.strokeStyle = rgba('#6a3a08', 0.6);
  c.lineWidth = 1.4;
  c.beginPath();
  c.moveTo(x - 20, y - 28);
  c.quadraticCurveTo(x, y - 36, x + 20, y - 28);
  c.lineTo(x + 20, y + 4);
  c.quadraticCurveTo(x + 18, y + 24, x, y + 33);
  c.quadraticCurveTo(x - 18, y + 24, x - 20, y + 4);
  c.closePath();
  c.stroke();
  for (const [rx, ry] of [[-18, -26], [18, -26], [0, 30]] as const) rivet(c, x + rx, y + ry);
  // the keyhole, the key's shaft going into it (its socket dark)
  c.fillStyle = '#05030a';
  c.beginPath();
  c.arc(x, y - 6, 7.5, 0, TAU);
  c.fill();
  c.beginPath();
  c.moveTo(x - 4.5, y - 3);
  c.lineTo(x + 4.5, y - 3);
  c.lineTo(x + 7, y + 16);
  c.lineTo(x - 7, y + 16);
  c.closePath();
  c.fill();
  c.restore();
}

/** The gold in the chest: a heap of coins standing up over the rim, a goblet, a string of pearls, rubies and emeralds;
 *  the gold's light blazing up in rays, its glow over the rim. */
function rays(ctx: Ctx, r: R): void {
  // rays fanning up out of the chest (behind the lid)
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 11; i++) {
    const a = -Math.PI / 2 + (i - 5) * 0.2 + (r() - 0.5) * 0.08;
    const len = 210 + r() * 80;
    const wdt = 0.05 + r() * 0.05;
    const g = ctx.createLinearGradient(CX, 140, CX + Math.cos(a) * len, 140 + Math.sin(a) * len);
    g.addColorStop(0, rgba('#ffd27a', 0.42));
    g.addColorStop(1, rgba('#ff9a2a', 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(CX + Math.cos(a - 1.2) * 60, 146);
    ctx.lineTo(CX + Math.cos(a - wdt) * len, 140 + Math.sin(a - wdt) * len);
    ctx.lineTo(CX + Math.cos(a + wdt) * len, 140 + Math.sin(a + wdt) * len);
    ctx.lineTo(CX + Math.cos(a + 1.2) * 60, 146);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function gold(ctx: Ctx, r: R): void {
  L.bloom(ctx, 0.48, 100);
  // the heap: coins clipped to the opening's sides, standing up over the front rim
  ctx.save();
  ctx.beginPath();
  ctx.rect(CH.x0 + 4, 60, CH.x1 - CH.x0 + 12, CH.top + 4 - 60);
  ctx.clip();
  ctx.fillStyle = '#7a3a06';
  ctx.beginPath();
  ctx.ellipse(CX + 6, CH.top + 2, (CH.x1 - CH.x0) / 2, 50, 0, Math.PI, 0);
  ctx.fill();
  const pts: [number, number][] = [];
  for (let i = 0; i < 95; i++) {
    const u = (r() - 0.5) * 2;
    const hgt = Math.sqrt(Math.max(0, 1 - u * u)) * 48 * (0.3 + r() * 0.7);
    pts.push([CX + 6 + u * (CH.x1 - CH.x0) * 0.47, CH.top + 4 - hgt]);
  }
  pts.sort((a, b) => a[1] - b[1]);
  for (const [x, y] of pts) coin(ctx, x, y, 8 + r() * 3, { turn: 0.5 + r() * 0.9, rot: (r() - 0.5) * 1.2, glint: 1 });
  // a goblet and pearls, gems
  goblet(ctx, CX + 64, CH.top - 36);
  ctx.strokeStyle = '#f4f0ff';
  ctx.lineWidth = 3.4;
  ctx.setLineDash([0.1, 5]);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(CX - 96, CH.top - 6);
  ctx.quadraticCurveTo(CX - 64, CH.top - 50, CX - 18, CH.top - 26);
  ctx.stroke();
  ctx.setLineDash([]);
  for (const [x, y, col] of [[CX - 40, CH.top - 34, '#e8203a'], [CX + 24, CH.top - 44, '#18c070'], [CX - 78, CH.top - 18, '#2a6aff'], [CX + 100, CH.top - 14, '#e8203a'], [CX - 4, CH.top - 16, '#a040ff']] as const) gem(ctx, x, y, col);
  ctx.restore();
  // the glow over the rim and the hot heart of it
  glowAt(ctx, CX, CH.top - 24, 150, '#ffc050', 0.3, 0.35);
  glowAt(ctx, CX - 10, CH.top - 40, 50, '#fff4c8', 0.35, 0.5);
}

function goblet(ctx: Ctx, x: number, y: number): void {
  solid(ctx, (p) => {
    p.moveTo(x - 13, y - 22);
    p.quadraticCurveTo(x - 12, y - 4, x - 2, y);
    p.lineTo(x - 2, y + 12);
    p.lineTo(x - 9, y + 16);
    p.lineTo(x + 9, y + 16);
    p.lineTo(x + 2, y + 12);
    p.lineTo(x + 2, y);
    p.quadraticCurveTo(x + 12, y - 4, x + 13, y - 22);
    p.closePath();
  }, { x: x - 13, y: y - 22, w: 26, h: 38 }, 'chrome', '#f0b840', { line: CARD_LINE * 0.7, ink: '#4a2604' });
  gem(ctx, x, y - 12, '#18c070', 3.4);
}

function gem(ctx: Ctx, x: number, y: number, col: string, s = 5.5): void {
  ctx.fillStyle = mix(col, '#000000', 0.45);
  ctx.beginPath();
  ctx.moveTo(x, y - s);
  ctx.lineTo(x + s, y);
  ctx.lineTo(x, y + s * 0.9);
  ctx.lineTo(x - s, y);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = col;
  ctx.beginPath();
  ctx.moveTo(x, y - s * 0.7);
  ctx.lineTo(x + s * 0.6, y);
  ctx.lineTo(x, y + s * 0.5);
  ctx.lineTo(x - s * 0.6, y);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(x - s * 0.3, y - s * 0.4, s * 0.3, s * 0.3);
  glowAt(ctx, x, y, s * 2.2, col, 0.35);
}

/** The lid thrown open: its inside face (planks and iron straps) blazing gold from the treasure below, darkening up to
 *  its rim, the rim's iron band and the hasp hanging from it. */
function lid(ctx: Ctx, r: R): void {
  const { top, x0, x1 } = LID;
  const face = (p: P) => {
    p.moveTo(x0 + 6, CH.back + 2);
    p.lineTo(x0, top + 26);
    p.quadraticCurveTo((x0 + x1) / 2, top - 16, x1, top + 26);
    p.lineTo(x1 - 6, CH.back + 2);
    p.closePath();
  };
  const box = { x: x0 - 4, y: top - 12, w: x1 - x0 + 8, h: CH.back - top + 16 };
  L.cast(ctx, face, [(x0 + x1) / 2, 90], 12, 10, 0.45);
  solid(ctx, face, box, 'wood', '#5a2418', { line: CARD_LINE, ink: INK });
  texture(ctx, 'wood', face, box, { scale: 60, alpha: 0.45, map: 'c' });
  ctx.save();
  ctx.beginPath();
  face(ctx);
  ctx.clip();
  for (let y = top + 8; y < CH.back; y += 20) {
    ctx.strokeStyle = rgba('#1a0604', 0.7);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(x0, y + 10 - ((y - top) / (CH.back - top)) * 10);
    ctx.quadraticCurveTo((x0 + x1) / 2, y - 14 + ((y - top) / (CH.back - top)) * 14, x1, y + 10 - ((y - top) / (CH.back - top)) * 10);
    ctx.stroke();
  }
  // the gold's light on it: blazing at the hinge, dying away up to the rim
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createLinearGradient(0, CH.back, 0, top - 10);
  g.addColorStop(0, rgba('#ffc860', 0.7));
  g.addColorStop(0.4, rgba('#ff8a2a', 0.22));
  g.addColorStop(1, rgba('#ff6a1a', 0.04));
  ctx.fillStyle = g;
  ctx.fillRect(x0, top - 16, x1 - x0, CH.back - top + 20);
  ctx.globalCompositeOperation = 'source-over';
  // iron straps up the inside, lit along their lower edges
  for (const sx of [x0 + 40, x1 - 52]) {
    const strap = (p: P) => p.rect(sx, top, 12, CH.back - top);
    solid(ctx, strap, { x: sx, y: top, w: 12, h: CH.back - top }, 'iron', '#4a3a3a', { line: CARD_LINE * 0.6, ink: INK });
    for (let y = top + 18; y < CH.back - 6; y += 18) rivet(ctx, sx + 6, y);
    const sg = ctx.createLinearGradient(0, CH.back, 0, top);
    sg.addColorStop(0, rgba('#ffb040', 0.6));
    sg.addColorStop(1, rgba('#ffb040', 0));
    ctx.fillStyle = sg;
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillRect(sx, top, 12, CH.back - top);
    ctx.globalCompositeOperation = 'source-over';
  }
  ctx.restore();
  // the rim's iron band along the top, in shade, with the moon's cool rim on it
  const rim = (p: P) => {
    p.moveTo(x0 - 2, top + 26);
    p.quadraticCurveTo((x0 + x1) / 2, top - 16, x1 + 2, top + 26);
    p.lineTo(x1 + 2, top + 34);
    p.quadraticCurveTo((x0 + x1) / 2, top - 8, x0 - 2, top + 34);
    p.closePath();
  };
  solid(ctx, rim, { x: x0 - 2, y: top - 16, w: x1 - x0 + 4, h: 52 }, 'iron', '#262838', { line: CARD_LINE * 0.8, ink: INK });
  ctx.strokeStyle = rgba('#a8c0ff', 0.55);
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(x0 + 4, top + 22);
  ctx.quadraticCurveTo((x0 + x1) / 2, top - 19, x1 - 4, top + 22);
  ctx.stroke();
  // the hinges where it meets the body
  for (const sx of [x0 + 46, x1 - 46]) solid(ctx, (p) => p.rect(sx - 10, CH.back - 6, 20, 10), { x: sx - 10, y: CH.back - 6, w: 20, h: 10 }, 'iron', '#3a3446', { line: CARD_LINE * 0.6, ink: INK });
  for (let i = 0; i < 4; i++) twinkle(ctx, x0 + 30 + r() * (x1 - x0 - 60), CH.back - 6 - r() * 10, 5 + r() * 4, 0.7);
}

/** The key: a thick bone shaft going straight into the keyhole, two turned collars, its bow at the end (a bone ring
 *  round a grinning skull, crossed bones behind), old ivory lit gold from the chest above, rimmed gold on its top
 *  edges and cool by the moon below; a dark halo keeps it apart from the brass plate at small sizes. */
function key(ctx: Ctx): void {
  const { x, y, r: R0 } = BOW;
  const BONE = '#f2dca8';
  const INKB = '#2a1a0a';
  const sx0 = HOLE.x;
  const sy0 = HOLE.y - 6;
  const ang = Math.atan2(y - sy0, x - sx0);
  const len = Math.hypot(x - sx0, y - sy0);
  const box = { x: x - R0 - 30, y: sy0 - 56, w: sx0 - x + R0 + 44, h: y + R0 + 30 - sy0 + 56 };
  // its shadow on the chest's front, thrown down away from the light
  L.cast(ctx, (p) => {
    p.arc(x, y, R0 + 4, 0, TAU);
    p.moveTo(sx0, sy0 - 8);
    p.lineTo(x, y - 8);
    p.lineTo(x, y + 8);
    p.lineTo(sx0, sy0 + 8);
    p.closePath();
  }, [x, y], 14, 7, 0.8);
  const shape = (c: Ctx, grow: number, fill: boolean) => {
    // the outline of the whole key, grown by `grow` (a halo) or the key's own parts (fill)
    c.save();
    c.translate(sx0, sy0);
    c.rotate(ang);
    if (!fill) {
      c.beginPath();
      c.rect(-4 - grow, -8 - grow, len, 16 + grow * 2);
      for (const k of [0.32, 0.62]) c.ellipse(len * k, 0, 6 + grow, 12 + grow, 0, 0, TAU);
      c.fill();
    }
    c.restore();
    if (!fill) {
      c.beginPath();
      c.arc(x, y, R0 + grow, 0, TAU);
      c.fill();
      for (const a2 of [Math.PI / 4, -Math.PI / 4]) {
        c.save();
        c.translate(x, y);
        c.rotate(a2);
        const bl = R0 + 11;
        c.beginPath();
        c.rect(-bl, -5 - grow, bl * 2, 10 + grow * 2);
        for (const e of [-1, 1]) for (const f of [-1, 1]) c.arc(e * bl, f * 6, 7 + grow, 0, TAU);
        c.fill();
        c.restore();
      }
    }
  };
  // the dark halo, and the socket's shadow where the shaft goes in
  ctx.fillStyle = rgba('#0a0406', 0.6);
  shape(ctx, 3, false);
  ctx.fillStyle = rgba('#05020a', 0.85);
  ctx.beginPath();
  ctx.ellipse(sx0 + 2, sy0 + 2, 9, 12, 0, 0, TAU);
  ctx.fill();
  L.lit(ctx, box, (c) => {
    // the shaft
    c.save();
    c.translate(sx0, sy0);
    c.rotate(ang);
    solid(c, (p) => p.rect(-4, -8, len, 16), { x: -4, y: -8, w: len, h: 16 }, 'rubber', BONE, { line: CARD_LINE * 1.1, ink: INKB });
    // its round section: a lit top, a dark underside
    c.fillStyle = rgba('#fff8e0', 0.55);
    c.fillRect(0, -6, len - R0, 3);
    c.fillStyle = rgba('#5a3a18', 0.35);
    c.fillRect(0, 3, len - R0, 4);
    for (const k of [0.32, 0.62]) solid(c, (p) => p.ellipse(len * k, 0, 6, 12, 0, 0, TAU), { x: len * k - 6, y: -12, w: 12, h: 24 }, 'rubber', '#f6e6bc', { line: CARD_LINE * 0.9, ink: INKB });
    c.restore();
    // crossed bones behind the ring
    for (const a2 of [Math.PI / 4, -Math.PI / 4]) {
      c.save();
      c.translate(x, y);
      c.rotate(a2);
      const bl = R0 + 11;
      solid(c, (p) => {
        p.rect(-bl, -5, bl * 2, 10);
        for (const e of [-1, 1]) {
          p.moveTo(e * bl + 7, -6);
          p.arc(e * bl, -6, 7, 0, TAU);
          p.moveTo(e * bl + 7, 6);
          p.arc(e * bl, 6, 7, 0, TAU);
        }
      }, { x: -bl - 8, y: -14, w: bl * 2 + 16, h: 28 }, 'rubber', '#ead2a0', { line: CARD_LINE, ink: INKB });
      c.restore();
    }
    // the ring
    solid(c, (p) => {
      p.arc(x, y, R0, 0, TAU);
      p.moveTo(x + R0 - 8, y);
      p.arc(x, y, R0 - 8, 0, TAU, true);
    }, { x: x - R0, y: y - R0, w: R0 * 2, h: R0 * 2 }, 'rubber', BONE, { line: CARD_LINE * 1.1, ink: INKB });
    // the skull filling it
    const sk = R0 - 7;
    solid(c, (p) => {
      p.arc(x, y - 2, sk * 0.94, Math.PI * 0.85, Math.PI * 2.15);
      p.lineTo(x + sk * 0.52, y + sk * 0.76);
      p.lineTo(x - sk * 0.52, y + sk * 0.76);
      p.closePath();
    }, { x: x - sk, y: y - sk - 2, w: sk * 2, h: sk * 1.8 }, 'rubber', '#fbeccb', { line: CARD_LINE * 0.9, ink: INKB });
    c.fillStyle = '#140a04';
    for (const e of [-1, 1]) {
      c.beginPath();
      c.ellipse(x + e * sk * 0.38, y - 2, sk * 0.28, sk * 0.32, e * 0.2, 0, TAU);
      c.fill();
    }
    c.beginPath();
    c.moveTo(x, y + sk * 0.14);
    c.lineTo(x - 3.2, y + sk * 0.38);
    c.lineTo(x + 3.2, y + sk * 0.38);
    c.closePath();
    c.fill();
    c.strokeStyle = INKB;
    c.lineWidth = 1.3;
    c.beginPath();
    c.moveTo(x - sk * 0.44, y + sk * 0.52);
    c.lineTo(x + sk * 0.44, y + sk * 0.52);
    for (let i = -2; i <= 2; i++) {
      c.moveTo(x + i * sk * 0.17, y + sk * 0.44);
      c.lineTo(x + i * sk * 0.17, y + sk * 0.72);
    }
    c.stroke();
    // carved: a brow ridge over the sockets, cheekbones, the cranium's suture
    c.strokeStyle = rgba('#6a4a1a', 0.75);
    c.lineWidth = 1.1;
    c.beginPath();
    c.moveTo(x - sk * 0.7, y - sk * 0.3);
    c.quadraticCurveTo(x - sk * 0.38, y - sk * 0.48, x, y - sk * 0.3);
    c.quadraticCurveTo(x + sk * 0.38, y - sk * 0.48, x + sk * 0.7, y - sk * 0.3);
    c.moveTo(x - sk * 0.78, y + sk * 0.2);
    c.quadraticCurveTo(x - sk * 0.6, y + sk * 0.36, x - sk * 0.44, y + sk * 0.3);
    c.moveTo(x + sk * 0.78, y + sk * 0.2);
    c.quadraticCurveTo(x + sk * 0.6, y + sk * 0.36, x + sk * 0.44, y + sk * 0.3);
    c.moveTo(x, y - sk * 0.92);
    c.lineTo(x + 2, y - sk * 0.7);
    c.lineTo(x - 1, y - sk * 0.55);
    c.stroke();
    // age: hairline cracks and a stain in the bone
    c.strokeStyle = rgba('#7a5a2a', 0.5);
    c.lineWidth = 0.8;
    c.beginPath();
    c.moveTo(x - sk * 0.7, y - sk * 0.5);
    c.lineTo(x - sk * 0.5, y - sk * 0.3);
    c.lineTo(x - sk * 0.55, y - sk * 0.1);
    c.moveTo(x + R0 - 4, y + 8);
    c.lineTo(x + R0 - 7, y + 14);
    c.stroke();
    // gold glints in its sockets: the treasure's light
    c.fillStyle = '#ffd060';
    for (const e of [-1, 1]) {
      c.beginPath();
      c.arc(x + e * sk * 0.38 + 1, y - 3, 1.8, 0, TAU);
      c.fill();
    }
  }, { a: 1.6, reach: 360, rim: 1, rimW: 4, shadeK: 1, also: [{ ...MOON, a: 0.35, rim: 0.8 }] });
  // a gold rim along the top of the shaft and the ring (the chest's light), the moon cool along their undersides
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = rgba('#ffb840', 0.7);
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(x, y, R0 - 1.5, Math.PI * 1.15, Math.PI * 1.95);
  ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = rgba('#b8ccff', 0.5);
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(x, y, R0 - 1.5, Math.PI * 0.45, Math.PI * 0.9);
  ctx.stroke();
  // speculars: a hot streak along the shaft's top, the skull's dome, the ring's top
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.translate(sx0, sy0);
  ctx.rotate(ang);
  const sg = ctx.createLinearGradient(0, 0, len - R0, 0);
  sg.addColorStop(0, rgba('#fff4d0', 0.2));
  sg.addColorStop(0.5, rgba('#fff4d0', 0.75));
  sg.addColorStop(1, rgba('#fff4d0', 0.25));
  ctx.fillStyle = sg;
  ctx.fillRect(6, -5.5, len - R0 - 10, 2.2);
  ctx.restore();
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = rgba('#fff8e0', 0.6);
  ctx.beginPath();
  ctx.ellipse(x + R0 * 0.12, y - R0 * 0.5, R0 * 0.26, R0 * 0.1, 0.3, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = rgba('#ffd070', 0.95);
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.arc(x, y, R0 - 1.5, Math.PI * 1.2, Math.PI * 2.05);
  ctx.stroke();
  ctx.restore();
  twinkle(ctx, x + R0 * 0.5, y - R0 * 0.8, 10, 1);
}

function world(ctx: Ctx, r: R): void {
  hold(ctx, r);
  rays(ctx, r);
  lid(ctx, r);
  gold(ctx, r);
  body(ctx, r);
}

export const SKELETONKEY_CARD: CardSceneSpec = {
  id: 'skeletonkey',
  frame: 'window',
  motion: 'idle',
  focus: { x: 284, y: 170, r: 132 },
  budget: RARE_BUDGET,
  textures: ['wood'],
  layers: [
    { id: 'world', draw: (ctx, r) => world(ctx, r) },
    { id: 'key', motion: 'sprite', box: { x: BOW.x - BOW.r - 34, y: HOLE.y - 62, w: HOLE.x - BOW.x + BOW.r + 50, h: BOW.y + BOW.r + 40 - HOLE.y + 62 }, draw: (ctx) => key(ctx) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: L.grade({ w: W, h: H }),
  shade: L.shade({ w: W, h: H }, 0.55),
};

const sat = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);
/** A fixed hash of (i, j) in 0…1 (the ambient never draws crand). */
const h01 = (i: number, j: number): number => {
  const v = Math.sin(i * 127.1 + j * 311.7) * 43758.5453;
  return v - Math.floor(v);
};

/** How lit a speck of dust is in the moonlight's shaft at (x, y): soft at the shaft's sides, dimmer as it falls, gone
 *  by the deck and round the key's bow (it stands in the shaft's foot: no dust drawn over it). */
function moonlit(x: number, y: number): number {
  const t = (y - SHAFT.y0) / (SHAFT.y1 - SHAFT.y0);
  if (t <= 0 || t >= 1) return 0;
  const l = SHAFT.l0 + (SHAFT.l1 - SHAFT.l0) * t;
  const r = SHAFT.r0 + (SHAFT.r1 - SHAFT.r0) * t;
  const side = sat(Math.min(x - l, r - x) / 16);
  const deck = sat((FLOOR + 14 - y) / 26);
  const bow = sat((Math.hypot(x - BOW.x, y - BOW.y) - BOW.r - 10) / 14);
  return side * deck * bow * (1 - 0.45 * t);
}

/** The ambient (all loop, under the beat): dust sinking through the moonlight from the grating, cold specks drifting
 *  down the shaft; the heap's coins winking in the gold's light, a few at a time; and the gold's light breathing. */
function keyAmbient(k: CardLive) {
  const dust = ambientMotes({
    box: { x: SHAFT.l0 - 6, y: SHAFT.y0, w: SHAFT.r1 - SHAFT.l0 + 6, h: FLOOR - SHAFT.y0 + 10 },
    n: 54,
    down: true,
    cross: 2,
    size: [1.1, 2],
    col: '#d8e4ff',
    a: 0.95,
    lit: moonlit,
    calm: k.calm,
  });
  // where the coins catch the light: spots on the heap's dome, each winking once or twice a loop
  const NG = 14;
  const glints = Array.from({ length: k.calm ? 5 : NG }, (_, i) => {
    const u = -0.8 + (1.6 * (i + 0.5 * h01(i, 1))) / NG;
    return {
      x: CX + 6 + u * (CH.x1 - CH.x0) * 0.47,
      y: CH.top + 2 - Math.sqrt(1 - u * u) * 40 * (0.45 + 0.5 * h01(i, 2)),
      c: 2 + (i % 2),
      ph: (i * 0.618 + 0.2 * h01(i, 3)) % 1,
      s: 9 + h01(i, 4) * 5,
      rot: (h01(i, 5) - 0.5) * 0.5,
    };
    // (none on the goblet: it stands up out of the heap, in front of it)
  }).filter((g) => Math.hypot(g.x - (CX + 64), g.y - (CH.top - 26)) > 20);
  return {
    draw(ctx: Ctx, p: number) {
      dust.draw?.(ctx, p, -1);
      // the gold's light breathing (two slow swells a loop)
      glowFast(ctx, CX, CH.top - 22, 150, '#ffb43a', 0.05 + 0.05 * Math.sin(TAU * 2 * p));
      for (const g of glints) {
        const a = Math.max(0, Math.sin(TAU * (g.c * p + g.ph))) ** 4;
        if (a > 0.02) twinkle(ctx, g.x, g.y, g.s * (0.6 + 0.4 * a), a, g.rot);
      }
    },
  };
}

registerCardScene(
  SKELETONKEY_CARD,
  rareLive({
    loop: 5.5,
    at: 2.2,
    dur: 1.6,
    sprites: { key: 1 },
    ambient: keyAmbient,
    setup(k) {
      const keyS = k.sprite('key');
      keyS.pivot = [HOLE.x, HOLE.y - 6];
      let u0 = -1;
      return {
        beat(u) {
          u0 = u;
          // the key clunks round in the lock and back, ringing as it settles
          keyS.rotation = 0.4 * bump(u, 0.12) + 0.06 * spring(Math.max(0, u - 0.16) / 0.84, 3);
        },
        rest() {
          u0 = -1;
        },
        draw(ctx) {
          const u = u0;
          if (u < 0) return;
          // the gold flares as the key turns
          const f = flash(Math.max(0, u - 0.13), 0.5);
          glowFast(ctx, CX, CH.top - 18, 190, '#ffb43a', 0.45 * f);
          glowFast(ctx, CX, CH.top - 20, 70, '#fff4d0', 0.6 * f);
          // a coin flipped up out of the heap, turning, and back in
          const v = Math.max(0, Math.min(1, (u - 0.16) / 0.7));
          if (v > 0 && v < 1) {
            const cx = CX + 40 + v * 60;
            const cy = CH.top - 20 - Math.sin(v * Math.PI) * 90;
            glowFast(ctx, cx, cy, 26, '#ffd060', 0.4);
            coin(ctx, cx, cy, 10, { turn: 0.3 + Math.abs(Math.sin(v * 12)) * 1.1, rot: v * 4 });
          }
          // glints running over the heap
          for (let i = 0; i < 5; i++) {
            const g = bump(Math.max(0, Math.min(1, (u - 0.1 - i * 0.1) / 0.35)), 0.4);
            if (g > 0) twinkle(ctx, CX - 80 + i * 40, CH.top - 14 - (i % 2) * 14, 10, g);
          }
        },
      };
    },
  }),
);
