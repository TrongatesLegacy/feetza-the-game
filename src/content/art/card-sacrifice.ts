// Sacrifice's card (Legendary: full art, layered, tilting; no foot: the deal is between you and the idol). The Devil's
// parlour (cardParlour.ts) laid as an altar: a great stone idol's head stands on the black velvet between two
// candles, its eyes lit; before it the pizza on its plate grows back its lost slices in gold light under a dome of
// shield; and the offering that pays for it burns in a brass bowl at its side, the fresh crust you gave up (every
// pizza regrows slices and gains a shield each wave; the fresh-pizza bonus shrinks). Far to near: the wall (depth 1),
// the idol, the candles, the table, the bowl and its fire, the pizza, the shield (a sprite of light: it breathes),
// the regrowing slices (a sprite of light: they pulse). Embers rise off the offering, sparkles gather round the slices.

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { embersLive, liveAll, twinkles } from '../../art/scene/cardLive';
import { type PathFn, type R, SPLIT, castShadow, glowAt, groundShadow, rim, solid, within } from '../../art/scene/kit';
import { flameShape } from '../../art/scene/props';
import { surface } from '../../art/scene/paint';
import { type Ctx, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';
import { pizzaCut, plate } from './cardKitchen';
import { BRASS, H, TOP, W, boxAround, candleBox, candlestick, dealTable, parlour } from './cardParlour';

const IDOL = { x: 280, y: 190, h: 170 };
const PIE = { x: 280, y: 200, w: 128 };
/** The slices growing back (radians round the squashed pie). */
const GONE: [number, number][] = [[0.3, 1.5]];
const BOWL = { x: 112, y: 200 };
const GOLD = '#ffd860';

/** A great stone head (the idol): long-faced, heavy-browed, its lips set, weathered, standing on the altar at (x, y). */
function idol(ctx: Ctx, r: R, x: number, y: number, h: number): void {
  const k = h / 170;
  const P = (dx: number, dy: number): [number, number] => [x + dx * k, y + dy * k];
  const head: PathFn = (c) => {
    c.beginPath();
    c.moveTo(...P(-62, 0));
    c.lineTo(...P(-58, -60));
    c.bezierCurveTo(...P(-64, -100), ...P(-56, -150), ...P(-40, -166));
    c.lineTo(...P(42, -168));
    c.bezierCurveTo(...P(58, -150), ...P(64, -100), ...P(58, -60));
    c.lineTo(...P(62, 0));
    c.closePath();
  };
  castShadow(ctx, head, 10, 14, 0.5);
  solid(ctx, head, { x: x - 62 * k, y: y - 168 * k, w: 124 * k, h: 168 * k }, 'stone', '#7a7266', { line: 2.2, depth: 0 });
  within(ctx, head, () => {
    surface(ctx, r, { x: x - 64 * k, y: y - 170 * k, w: 128 * k, h: 170 * k }, '#7a7266', { over: true, vary: 0.4, cells: 5, mottle: 0.35, strokes: 0.2, strokeAng: Math.PI / 2, grain: 0.35, grainKind: 'stone' });
    // the brow's deep shadow over the eyes, the long nose's shade, the lips
    ctx.fillStyle = rgba('#120a08', 0.7);
    ctx.beginPath();
    ctx.ellipse(...P(-24, -104), 20 * k, 11 * k, 0, 0, Math.PI * 2);
    ctx.ellipse(...P(24, -104), 20 * k, 11 * k, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = rgba('#fff0d8', 0.2);
    ctx.fillRect(...P(-50, -126), 100 * k, 6 * k);
    // the nose: a long wedge, lit on its left
    ctx.fillStyle = rgba('#1a1008', 0.45);
    ctx.beginPath();
    ctx.moveTo(...P(2, -110));
    ctx.lineTo(...P(14, -54));
    ctx.lineTo(...P(-2, -50));
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = rgba('#ffe8c8', 0.25);
    ctx.beginPath();
    ctx.moveTo(...P(-2, -110));
    ctx.lineTo(...P(-16, -54));
    ctx.lineTo(...P(-2, -50));
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = rgba('#120a08', 0.75);
    ctx.lineWidth = 3 * k;
    ctx.beginPath();
    ctx.moveTo(...P(-22, -34));
    ctx.quadraticCurveTo(...P(0, -38), ...P(22, -34));
    ctx.stroke();
    // its far side in shade
    const g = ctx.createLinearGradient(x - 60 * k, 0, x + 64 * k, 0);
    g.addColorStop(0, rgba('#ffe0b0', 0.12));
    g.addColorStop(0.55, rgba('#000000', 0));
    g.addColorStop(1, rgba('#0a0404', 0.5));
    ctx.fillStyle = g;
    ctx.fillRect(x - 64 * k, y - 170 * k, 128 * k, 170 * k);
  });
  rim(ctx, head, 0.4, 2, '#ffc890');
  // the eyes lit gold in the shadow of the brow
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const sd of [-1, 1]) {
    const [ex, ey] = P(sd * 24, -102);
    glowAt(ctx, ex, ey, 22 * k, GOLD, 0.5);
    ctx.fillStyle = rgba('#fff4c0', 0.9);
    ctx.beginPath();
    ctx.ellipse(ex, ey, 8 * k, 3 * k, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** The offering bowl on its foot, brass, a fire in it and the crust burning. */
function bowl(ctx: Ctx, x: number, y: number): void {
  groundShadow(ctx, x + 4, y + 1, 40, 5, 0.6);
  const body: PathFn = (c) => {
    c.beginPath();
    c.moveTo(x - 42, y - 40);
    c.quadraticCurveTo(x - 38, y - 12, x - 10, y - 10);
    c.lineTo(x - 14, y);
    c.lineTo(x + 14, y);
    c.lineTo(x + 10, y - 10);
    c.quadraticCurveTo(x + 38, y - 12, x + 42, y - 40);
    c.closePath();
  };
  solid(ctx, body, { x: x - 42, y: y - 40, w: 84, h: 40 }, 'chrome', BRASS, { line: 1.6, depth: 0, formSize: 8 });
  rim(ctx, body, 0.5, 2, '#ffe0a0');
  // the crust on the coals, charring
  ctx.fillStyle = '#6a3410';
  ctx.beginPath();
  ctx.ellipse(x, y - 42, 30, 7, -0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2a1006';
  ctx.beginPath();
  ctx.ellipse(x + 6, y - 42, 18, 4, -0.1, 0, Math.PI * 2);
  ctx.fill();
  glowAt(ctx, x, y - 50, 70, '#ff8a2a', 0.5);
  flameShape(ctx, x - 12, y - 40, 22, 44, undefined, -0.1);
  flameShape(ctx, x + 10, y - 40, 18, 34, undefined, 0.15);
  flameShape(ctx, x, y - 40, 26, 56);
}

export const SACRIFICE_CARD: CardSceneSpec = {
  id: 'sacrifice',
  frame: 'full',
  motion: 'tilt',
  focus: { x: 250, y: 130, r: 104 },
  budget: 4.75 * 1048576,
  layers: [
    {
      id: 'wall',
      depth: 1,
      draw(ctx, r) {
        parlour(ctx, r, { lit: [IDOL.x, 120], glow: '#ffb060', glowA: 0.3, paper: '#3a1410' });
      },
    },
    {
      id: 'idol',
      depth: 0.7,
      box: { x: IDOL.x - 90, y: 0, w: 180, h: TOP + 14 },
      draw(ctx, r) {
        idol(ctx, r, IDOL.x, IDOL.y, IDOL.h);
      },
    },
    {
      id: 'candles',
      depth: 0.5,
      box: boxAround(candleBox(400, 194, 52), candleBox(486, 196, 64)),
      draw(ctx) {
        candlestick(ctx, 400, 194, 52);
        candlestick(ctx, 486, 196, 64);
      },
    },
    {
      id: 'table',
      depth: 0.4,
      box: { x: 0, y: TOP - 4, w: W, h: H - TOP + 4 },
      draw(ctx, r) {
        dealTable(ctx, r, IDOL.x, { cloth: '#120a10', glow: '#ffc070' });
      },
    },
    {
      // the offering burning in its bowl
      id: 'bowl',
      depth: 0.34,
      box: { x: BOWL.x - 70, y: 90, w: 140, h: 120 },
      draw(ctx) {
        bowl(ctx, BOWL.x, BOWL.y);
      },
    },
    {
      // the pizza on its plate before the idol, a slice still missing
      id: 'pie',
      depth: 0.3,
      box: { x: PIE.x - 100, y: PIE.y - 50, w: 200, h: 80 },
      draw(ctx) {
        plate(ctx, PIE.x, PIE.y + 2, PIE.w * 1.3, 0.3);
        pizzaCut(ctx, 'margherita', PIE.x, PIE.y, PIE.w, 0.3, GONE);
      },
    },
    {
      // the slices growing back: their shape in gold where they're gone, glowing (it pulses)
      id: 'regrow',
      depth: 0.28,
      motion: 'sprite',
      box: { x: PIE.x - 90, y: PIE.y - 40, w: 180, h: 70 },
      draw(ctx) {
        for (const [a0, a1] of GONE) {
          ctx.save();
          ctx.beginPath();
          ctx.moveTo(PIE.x, PIE.y);
          ctx.ellipse(PIE.x, PIE.y, PIE.w * 0.5, PIE.w * 0.15, 0, a0, a1);
          ctx.closePath();
          ctx.fillStyle = rgba('#e8a828', 0.75);
          ctx.fill();
          ctx.strokeStyle = rgba('#fff6d0', 0.95);
          ctx.lineWidth = 1.6;
          ctx.stroke();
          ctx.restore();
        }
        glowAt(ctx, PIE.x + 24, PIE.y + 8, 70, GOLD, 0.45, 0.5);
      },
    },
    {
      // the shield over it: a dome of light (it breathes)
      id: 'shield',
      depth: 0.24,
      motion: 'sprite',
      blend: 'lighter',
      box: { x: PIE.x - 100, y: PIE.y - 110, w: 200, h: 130 },
      draw(ctx) {
        const rx = 92;
        const ry = 96;
        ctx.save();
        const g = ctx.createRadialGradient(PIE.x, PIE.y, ry * 0.5, PIE.x, PIE.y, ry);
        g.addColorStop(0, rgba('#8ad0ff', 0));
        g.addColorStop(0.85, rgba('#8ad0ff', 0.12));
        g.addColorStop(1, rgba('#c8ecff', 0.35));
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.ellipse(PIE.x, PIE.y, rx, ry, 0, Math.PI, 0);
        ctx.ellipse(PIE.x, PIE.y, rx, rx * 0.28, 0, 0, Math.PI);
        ctx.fill();
        ctx.strokeStyle = rgba('#e0f4ff', 0.6);
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.ellipse(PIE.x, PIE.y, rx, ry, 0, Math.PI, 0);
        ctx.stroke();
        // a glint across the top of the dome
        ctx.strokeStyle = rgba('#ffffff', 0.55);
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(PIE.x, PIE.y, rx * 0.82, ry * 0.86, 0, Math.PI * 1.2, Math.PI * 1.45);
        ctx.stroke();
        ctx.restore();
      },
    },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'full' }, 0.03, '#ffd8a0', 0.1, SPLIT),
  shade: cardVignette({ frame: 'full' }, 0.6, '#08040a', 0.42),
};

registerCardScene(SACRIFICE_CARD, (k) => {
  const rg = k.sprite('regrow');
  const sh = k.sprite('shield');
  rg.pivot = [PIE.x, PIE.y];
  sh.pivot = [PIE.x, PIE.y];
  const fx = liveAll(
    embersLive({ x: BOWL.x, y: BOWL.y - 50, w: 40, h: 140, n: 12 }),
    twinkles({ x: PIE.x + 24, y: PIE.y + 6, rx: 40, ry: 14, every: [0.15, 0.35], size: [3, 6] }),
  );
  return {
    update(dt, t) {
      const p = Math.sin(t * 2.2) * 0.5 + 0.5;
      rg.alpha = 0.55 + p * 0.45;
      sh.alpha = 0.75 + Math.sin(t * 1.2) * 0.2;
      sh.scaleX = 1 + Math.sin(t * 1.2) * 0.015;
      sh.scaleY = sh.scaleX;
      fx.update(dt, k.calm);
    },
    draw(ctx, t) {
      fx.draw(ctx, t);
    },
  };
});
