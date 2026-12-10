// Vow of Focus's card (Legendary: full art, layered, tilting; no foot in play: the vow is the picture). The Devil's
// parlour (cardParlour.ts) gone quiet, seen low and close: one tall candle in the middle of the floor burns perfectly
// still in a shaft of light from high above, its flame a clean white-gold blade; and everything it gave up is shut
// away round it in the dark: the Golden Foot under a dark glass cloche, the other candle snuffed, its snuffer still
// over the wick, a thread of smoke going up; the sealed vow lying at its foot (harder smacks and more for the crust at
// the end; no events and no golden feet). Far to near: the wall and the floor (depth 1), the shaft (a sprite of
// light: it breathes), what it gave up (depth 0.45), the candle (depth 0.3), its flame (a sprite of light: it breathes,
// barely), the vow. Motes drift in the shaft.

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { liveAll, motesLive } from '../../art/scene/cardLive';
import { type PathFn, SPLIT, castShadow, glowAt, groundShadow, solid } from '../../art/scene/kit';
import { shaft } from '../../art/scene/light';
import { glassPane } from '../../art/scene/props';
import { STANCES } from '../../art/style/figure';
import { type Ctx, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';
import { footIn } from './cardBits';
import { BRASS, H, W, candlestick, contract, parlour, parquet, scaledAt, wisps, CONTRACT_TEXTURES } from './cardParlour';

const FLOOR = 300;
const CANDLE = { x: 284, y: 396, h: 112 };
/** The wick (the stick is 39/40 of the candle's height tall, the candle its height on it); the flame drawn FK times
 *  its own size. */
const FLAME: [number, number] = [CANDLE.x, CANDLE.y - CANDLE.h * (39 / 40) - CANDLE.h - 2];
const FK = 2.1;
const CLOCHE = { x: 112, y: 360, w: 160, h: 170 };
const SNUFF = { x: 458, y: 356, h: 58 };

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
  focus: { x: 284, y: 250, r: 150 },
  budget: 5 * 1048576,
  textures: [...CONTRACT_TEXTURES],
  layers: [
    {
      id: 'room',
      depth: 1,
      draw(ctx, r) {
        parlour(ctx, r, { lit: [CANDLE.x, FLAME[1] + 40], glow: '#ffd890', glowA: 0.3, paper: '#241820', rail: 70 });
        parquet(ctx, r, FLOOR, CANDLE.x, '#2a1a14');
        glowAt(ctx, CANDLE.x, CANDLE.y, 200, '#ffd890', 0.25, 0.3);
      },
    },
    {
      // the shaft of light down onto the candle from high above (a sprite of light: it breathes)
      id: 'shaft',
      depth: 0.8,
      motion: 'sprite',
      blend: 'lighter',
      box: { x: CANDLE.x - 170, y: -24, w: 340, h: CANDLE.y + 44 },
      draw(ctx, r) {
        shaft(ctx, r, [CANDLE.x - 26, -24, CANDLE.x + 26, -24], [CANDLE.x - 150, CANDLE.y + 10, CANDLE.x + 150, CANDLE.y + 10], '#ffe9c8', 0.24, { streaks: 6, motes: 0 });
      },
    },
    {
      // what it gave up: the Golden Foot under glass, dimmed; the other candle snuffed, a thread of smoke
      id: 'given',
      depth: 0.45,
      box: { x: -24, y: 120, w: W + 48, h: CLOCHE.y + 30 - 120 },
      draw(ctx, r) {
        groundShadow(ctx, CLOCHE.x + 8, CLOCHE.y - 1, CLOCHE.w * 0.5, 9, 0.6);
        footIn(ctx, 'golden', { ...STANCES.rest }, CLOCHE.x, CLOCHE.y - 6, 124, (c) => {
          c.fillStyle = rgba('#0a0814', 0.4);
          c.fillRect(0, 0, W, H);
        }, { leg: 40 });
        cloche(ctx, CLOCHE.x, CLOCHE.y, CLOCHE.w, CLOCHE.h);
        candlestick(ctx, SNUFF.x, SNUFF.y, SNUFF.h, { lit: false });
        const top = SNUFF.y - SNUFF.h * (39 / 40) - SNUFF.h;
        wisps(ctx, r, SNUFF.x, top - 30, 3, 170, '#b8b0c0', 3, 0.45, 0.6);
        scaledAt(ctx, SNUFF.x, top - 2, 1.5, () => snuffer(ctx, SNUFF.x, top - 2));
      },
    },
    {
      // the one candle, burning
      id: 'candle',
      depth: 0.3,
      box: { x: CANDLE.x - 80, y: FLAME[1] - 20, w: 160, h: CANDLE.y + 30 - FLAME[1] },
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
      box: { x: FLAME[0] - 150, y: FLAME[1] - 190, w: 300, h: 250 },
      draw(ctx) {
        scaledAt(ctx, ...FLAME, FK, () => flame(ctx, ...FLAME));
      },
    },
    {
      // the vow, sealed, lying at its foot
      id: 'vow',
      depth: 0.2,
      box: { x: CANDLE.x - 140, y: CANDLE.y - 30, w: 300, h: 130 },
      draw(ctx, r) {
        ctx.save();
        ctx.translate(CANDLE.x + 10, CANDLE.y + 46);
        ctx.scale(1, 0.42);
        contract(ctx, r, 0, -20, 200, 130, -0.1, { seal: '#c89a2a' });
        ctx.restore();
      },
    },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'full' }, 0.04, '#ffe0b8', 0.08, SPLIT),
  shade: cardVignette({ frame: 'full' }, 0.58, '#06040a', 0.45),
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
  const fx = liveAll(motesLive({ box: { x: CANDLE.x - 150, y: 0, w: 300, h: CANDLE.y }, n: 24, lit: (x, y) => Math.max(0, 1 - Math.abs(x - CANDLE.x) / (26 + y * 0.3)) }));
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
