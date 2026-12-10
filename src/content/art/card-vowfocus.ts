// Vow of Focus's card (Legendary: full art, layered, tilting; no foot in play: the vow is the picture). The Devil's
// parlour (cardParlour.ts) gone quiet: one tall candle in the middle of the table burns perfectly still in a shaft of
// light, its flame a clean white-gold blade, the sealed vow lying before it; and everything it gave up is shut away
// round it: the Golden Foot under a dark glass cloche, and the other candle snuffed, its snuffer still over the wick,
// a thread of smoke going up (harder smacks and more for the crust at the end; no events and no golden feet). Far to
// near: the wall (depth 1), the shaft, the table, the cloche and the snuffed candle, the candle (its flame a sprite of
// light: it breathes, barely), the vow. Motes drift in the shaft.

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { liveAll, motesLive } from '../../art/scene/cardLive';
import { type PathFn, SPLIT, castShadow, glowAt, groundShadow, solid } from '../../art/scene/kit';
import { shaft } from '../../art/scene/light';
import { glassPane } from '../../art/scene/props';
import { STANCES } from '../../art/style/figure';
import { type Ctx, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';
import { footIn } from './cardBits';
import { BRASS, H, TOP, W, candlestick, contract, dealTable, parlour, wisps } from './cardParlour';

const CANDLE = { x: 280, y: 198, h: 68 };
/** The wick (the stick is 39/40 of the candle's height tall, the candle its height on it). */
const FLAME: [number, number] = [CANDLE.x, CANDLE.y - CANDLE.h * (39 / 40) - CANDLE.h - 2];
const CLOCHE = { x: 126, y: 198, w: 104, h: 112 };
const SNUFF = { x: 444, y: 198, h: 42 };

/** A glass cloche over something on the table, its knob on top, the room's light on its shoulder. */
function cloche(ctx: Ctx, x: number, y: number, w: number, h: number): void {
  const dome: PathFn = (c) => {
    c.beginPath();
    c.moveTo(x - w / 2, y);
    c.lineTo(x - w / 2, y - h * 0.55);
    c.bezierCurveTo(x - w / 2, y - h * 1.02, x + w / 2, y - h * 1.02, x + w / 2, y - h * 0.55);
    c.lineTo(x + w / 2, y);
    c.closePath();
  };
  glassPane(ctx, dome, { x: x - w / 2, y: y - h, w, h }, { sheen: 0.2, tint: rgba('#0a0a14', 0.5) });
  ctx.strokeStyle = rgba('#d8e8ff', 0.5);
  ctx.lineWidth = 1.4;
  dome(ctx);
  ctx.stroke();
  const knob: PathFn = (c) => {
    c.beginPath();
    c.arc(x, y - h * 0.9 - 5, 6, 0, Math.PI * 2);
  };
  solid(ctx, knob, { x: x - 6, y: y - h * 0.9 - 11, w: 12, h: 12 }, 'chrome', '#c8d0d8', { line: 1.2, depth: 0 });
}

/** A candle snuffer's cone over a dead wick: a brass cone on its long handle. */
function snuffer(ctx: Ctx, x: number, y: number): void {
  const cone: PathFn = (c) => {
    c.beginPath();
    c.moveTo(x - 9, y);
    c.lineTo(x - 3, y - 20);
    c.lineTo(x + 3, y - 20);
    c.lineTo(x + 9, y);
    c.closePath();
  };
  castShadow(ctx, cone, 4, 6, 0.4);
  solid(ctx, cone, { x: x - 9, y: y - 20, w: 18, h: 20 }, 'chrome', BRASS, { line: 1.2, depth: 0 });
  ctx.strokeStyle = BRASS;
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x + 2, y - 18);
  ctx.lineTo(x + 56, y - 70);
  ctx.stroke();
  ctx.strokeStyle = rgba('#3a2408', 0.8);
  ctx.lineWidth = 0.8;
  ctx.stroke();
}

export const VOW_FOCUS_CARD: CardSceneSpec = {
  id: 'vowfocus',
  frame: 'full',
  motion: 'tilt',
  focus: { x: 280, y: 118, r: 100 },
  budget: 4.75 * 1048576,
  layers: [
    {
      id: 'wall',
      depth: 1,
      draw(ctx, r) {
        parlour(ctx, r, { lit: [CANDLE.x, FLAME[1]], glow: '#ffd890', glowA: 0.3, paper: '#241820' });
      },
    },
    {
      // the shaft of light down onto the candle (a sprite of light: it breathes)
      id: 'shaft',
      depth: 0.8,
      motion: 'sprite',
      blend: 'lighter',
      box: { x: CANDLE.x - 140, y: 0, w: 280, h: TOP + 20 },
      draw(ctx, r) {
        shaft(ctx, r, [CANDLE.x - 18, 0, CANDLE.x + 18, 0], [CANDLE.x - 110, TOP + 10, CANDLE.x + 110, TOP + 10], '#ffe9c8', 0.26, { streaks: 5, motes: 0 });
      },
    },
    {
      id: 'table',
      depth: 0.4,
      box: { x: 0, y: TOP - 4, w: W, h: H - TOP + 4 },
      draw(ctx, r) {
        dealTable(ctx, r, CANDLE.x, { cloth: '#1a1420', glow: '#ffe0a8' });
      },
    },
    {
      // what it gave up: the Golden Foot under glass, dimmed; the other candle snuffed, a thread of smoke
      id: 'given',
      depth: 0.36,
      box: { x: 40, y: 20, w: 480, h: 190 },
      draw(ctx, r) {
        groundShadow(ctx, CLOCHE.x + 6, CLOCHE.y - 1, CLOCHE.w * 0.5, 6, 0.6);
        footIn(ctx, 'golden', { ...STANCES.rest }, CLOCHE.x, CLOCHE.y - 4, 74, (c) => {
          c.fillStyle = rgba('#0a0814', 0.45);
          c.fillRect(0, 0, W, H);
        }, { leg: 40 });
        cloche(ctx, CLOCHE.x, CLOCHE.y, CLOCHE.w, CLOCHE.h);
        candlestick(ctx, SNUFF.x, SNUFF.y, SNUFF.h, { lit: false });
        const top = SNUFF.y - SNUFF.h * (39 / 40) - SNUFF.h;
        wisps(ctx, r, SNUFF.x, top - 18, 2, 90, '#b8b0c0', 2, 0.4, 0.6);
        snuffer(ctx, SNUFF.x, top - 2);
      },
    },
    {
      // the one candle, burning
      id: 'candle',
      depth: 0.3,
      box: { x: CANDLE.x - 60, y: 0, w: 120, h: CANDLE.y + 10 },
      draw(ctx) {
        candlestick(ctx, CANDLE.x, CANDLE.y, CANDLE.h, { lit: false });
      },
    },
    {
      // its flame: a still white-gold blade (light: it breathes, barely)
      id: 'flame',
      depth: 0.28,
      motion: 'sprite',
      blend: 'lighter',
      box: { x: FLAME[0] - 70, y: FLAME[1] - 90, w: 140, h: 120 },
      draw(ctx) {
        flame(ctx, ...FLAME);
      },
    },
    {
      // the vow, sealed, lying before it
      id: 'vow',
      depth: 0.24,
      box: { x: CANDLE.x - 80, y: 150, w: 170, h: 80 },
      draw(ctx, r) {
        ctx.save();
        ctx.translate(CANDLE.x + 4, 202);
        ctx.scale(1, 0.42);
        contract(ctx, r, 0, -20, 120, 80, -0.08, { seal: '#c89a2a' });
        ctx.restore();
      },
    },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'full' }, 0.04, '#ffe0b8', 0.08, SPLIT),
  shade: cardVignette({ frame: 'full' }, 0.64, '#06040a', 0.42),
};

/** The candle's flame: tall and still, a white heart in a gold sheath, its halo. (x, y): the wick. */
function flame(ctx: Ctx, x: number, y: number): void {
  glowAt(ctx, x, y - 22, 66, '#ffc860', 0.45);
  glowAt(ctx, x, y - 20, 26, '#fff0c0', 0.6);
  for (const [w, h, col, a] of [
    [14, 44, '#ff9a2a', 0.7],
    [10, 38, '#ffd860', 0.85],
    [5.5, 30, '#ffffff', 0.95],
  ] as const) {
    ctx.fillStyle = rgba(col, a);
    ctx.beginPath();
    ctx.moveTo(x, y - h);
    ctx.bezierCurveTo(x + w * 0.4, y - h * 0.6, x + w * 0.6, y - h * 0.15, x, y);
    ctx.bezierCurveTo(x - w * 0.6, y - h * 0.15, x - w * 0.4, y - h * 0.6, x, y - h);
    ctx.fill();
  }
}

registerCardScene(VOW_FOCUS_CARD, (k) => {
  const fl = k.sprite('flame');
  const sh = k.sprite('shaft');
  fl.pivot = [...FLAME];
  sh.pivot = [CANDLE.x, 0];
  const fx = liveAll(motesLive({ box: { x: CANDLE.x - 100, y: 0, w: 200, h: TOP }, n: 18, lit: (x, y) => Math.max(0, 1 - Math.abs(x - CANDLE.x) / (20 + y * 0.5)) }));
  return {
    update(dt, t) {
      fl.scaleY = 1 + Math.sin(t * 1.1) * 0.02;
      fl.alpha = 0.95 + Math.sin(t * 0.9) * 0.05;
      sh.alpha = 0.85 + Math.sin(t * 0.6) * 0.1;
      fx.update(dt, k.calm);
    },
    draw(ctx, t) {
      fx.draw(ctx, t);
    },
  };
});
