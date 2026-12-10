// Sacrifice's card (Legendary: full art, layered, tilting; no foot: the deal is between you and the idol). Face to
// face with it in the Devil's parlour (cardParlour.ts): a great stone idol's head fills the card, its eyes lit gold in
// the shadow of its brow; offered up before it on a gold stand, the pizza grows back its lost slice in gold under a
// dome of shield; and the offering that pays for it burns low in a brass bowl, the fresh crust you gave up (every
// pizza regrows slices and gains a shield each wave; the fresh-pizza bonus shrinks). Far to near: the wall (depth 1),
// the idol (depth 0.7), the candles, the bowl and its fire, the stand and the pizza, the regrowing slice (a sprite:
// it pulses), the shield (a sprite of light: it breathes). Embers rise off the offering, sparkles gather round the
// slice.

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { embersLive, liveAll, twinkles } from '../../art/scene/cardLive';
import { type PathFn, type R, SPLIT, castShadow, glowAt, groundShadow, rim, solid, within } from '../../art/scene/kit';
import { flameShape } from '../../art/scene/props';
import { surface } from '../../art/scene/paint';
import { type Ctx, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';
import { cakeStand, pizzaCut } from './cardKitchen';
import { BRASS, H, candleBox, candlestick, parlour, scaledAt } from './cardParlour';

const IDOL = { x: 236, y: 540, h: 470 };
const STAND = { x: 410, y: 400, w: 176, h: 110 };
const PIE = { x: STAND.x, y: STAND.y - STAND.h - 4, w: 160 };
/** The slice growing back (radians round the squashed pie). */
const GONE: [number, number][] = [[0.3, 1.5]];
const BOWL = { x: 92, y: 384, k: 1.4 };
const CANDLE = { x: 504, y: 250, h: 54 };
const GOLD = '#ffd860';

/** A great stone head (the idol): long-faced and long-eared, heavy-browed, its lips set, weathered and lichened, its
 *  foot at (x, y), `h` tall. */
function idol(ctx: Ctx, r: R, x: number, y: number, h: number): void {
  const k = h / 170;
  const P = (dx: number, dy: number): [number, number] => [x + dx * k, y + dy * k];
  const box = { x: x - 70 * k, y: y - 172 * k, w: 140 * k, h: 172 * k };
  const head: PathFn = (c) => {
    c.beginPath();
    c.moveTo(...P(-56, 0));
    c.lineTo(...P(-54, -50));
    // the long ear down the left side
    c.bezierCurveTo(...P(-66, -60), ...P(-68, -110), ...P(-58, -122));
    c.bezierCurveTo(...P(-62, -150), ...P(-52, -166), ...P(-38, -168));
    c.lineTo(...P(40, -170));
    c.bezierCurveTo(...P(54, -166), ...P(64, -150), ...P(60, -122));
    c.bezierCurveTo(...P(70, -110), ...P(68, -60), ...P(56, -50));
    c.lineTo(...P(58, 0));
    c.closePath();
  };
  castShadow(ctx, head, 12, 18, 0.55);
  solid(ctx, head, box, 'stone', '#8a8274', { line: 2.4, depth: 0, texA: 0.12 });
  within(ctx, head, () => {
    surface(ctx, r, box, '#8a8274', { over: true, vary: 0.15, cells: 14, mottle: 0.12, strokes: 0.25, strokeAng: Math.PI / 2, grain: 0.14, grainKind: 'stone' });
    // its form: the candle's light on its left, its right falling into the dark, the top of the head lit
    const g = ctx.createLinearGradient(x - 60 * k, 0, x + 60 * k, 0);
    g.addColorStop(0, rgba('#ffd8a8', 0.22));
    g.addColorStop(0.45, rgba('#000000', 0));
    g.addColorStop(1, rgba('#0a0404', 0.6));
    ctx.fillStyle = g;
    ctx.fillRect(box.x, box.y, box.w, box.h);
    // the brow: a heavy ridge, lit along its top, the eye sockets sunk deep under it
    ctx.fillStyle = rgba('#fff0d8', 0.22);
    ctx.beginPath();
    ctx.ellipse(...P(0, -126), 56 * k, 9 * k, 0, Math.PI, 0);
    ctx.fill();
    for (const sd of [-1, 1]) {
      const [ex, ey] = P(sd * 24, -104);
      const sg = ctx.createRadialGradient(ex, ey, 0, ex, ey, 24 * k);
      sg.addColorStop(0, rgba('#0a0404', 0.85));
      sg.addColorStop(0.7, rgba('#0a0404', 0.6));
      sg.addColorStop(1, rgba('#0a0404', 0));
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.ellipse(ex, ey, 24 * k, 15 * k, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // the long nose: its ridge lit, its right side shaded, a broad base with its nostrils
    ctx.fillStyle = rgba('#ffe8c8', 0.3);
    ctx.beginPath();
    ctx.moveTo(...P(-4, -118));
    ctx.lineTo(...P(-16, -60));
    ctx.quadraticCurveTo(...P(-10, -52), ...P(-2, -54));
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = rgba('#120806', 0.55);
    ctx.beginPath();
    ctx.moveTo(...P(2, -118));
    ctx.lineTo(...P(18, -60));
    ctx.quadraticCurveTo(...P(10, -50), ...P(-2, -54));
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = rgba('#120806', 0.7);
    for (const sd of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(...P(sd * 9, -55), 4 * k, 2.4 * k, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // the lips: set hard, the upper overhanging, the chin under
    ctx.fillStyle = rgba('#120806', 0.55);
    ctx.beginPath();
    ctx.ellipse(...P(0, -34), 24 * k, 4.5 * k, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = rgba('#ffe8c8', 0.18);
    ctx.beginPath();
    ctx.ellipse(...P(-4, -40), 22 * k, 4 * k, 0, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = rgba('#120806', 0.3);
    ctx.beginPath();
    ctx.ellipse(...P(2, -14), 30 * k, 8 * k, 0, 0, Math.PI);
    ctx.fill();
    // cracks and lichen: the stone's age
    ctx.strokeStyle = rgba('#2a1e18', 0.55);
    ctx.lineWidth = 1.4 * k;
    ctx.beginPath();
    ctx.moveTo(...P(30, -168));
    ctx.lineTo(...P(24, -150));
    ctx.lineTo(...P(32, -138));
    ctx.moveTo(...P(-40, -20));
    ctx.lineTo(...P(-30, -6));
    ctx.lineTo(...P(-36, 0));
    ctx.stroke();
    for (let i = 0; i < 14; i++) {
      ctx.fillStyle = rgba(r() < 0.5 ? '#6a7a4a' : '#8a8a5a', 0.25);
      ctx.beginPath();
      ctx.ellipse(...P(-50 + r() * 100, -160 + r() * 150), (3 + r() * 6) * k, (2 + r() * 4) * k, r() * 3, 0, Math.PI * 2);
      ctx.fill();
    }
  });
  rim(ctx, head, 0.4, 2.5, '#ffc890');
  // the eyes lit gold in the shadow of the brow
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const sd of [-1, 1]) {
    const [ex, ey] = P(sd * 24, -102);
    glowAt(ctx, ex, ey, 26 * k, GOLD, 0.55);
    ctx.fillStyle = rgba('#fff4c0', 0.95);
    ctx.beginPath();
    ctx.ellipse(ex, ey, 9 * k, 3.4 * k, 0, 0, Math.PI * 2);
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
  focus: { x: 300, y: 270, r: 150 },
  budget: 4.75 * 1048576,
  layers: [
    {
      id: 'wall',
      depth: 1,
      draw(ctx, r) {
        parlour(ctx, r, { lit: [IDOL.x + 40, 220], glow: '#ffb060', glowA: 0.3, paper: '#3a1410', rail: null });
      },
    },
    {
      // the idol, close
      id: 'idol',
      depth: 0.7,
      box: { x: IDOL.x - 190, y: 40, w: 380, h: H - 40 },
      draw(ctx, r) {
        idol(ctx, r, IDOL.x, IDOL.y, IDOL.h);
      },
    },
    {
      id: 'candle',
      depth: 0.5,
      box: candleBox(CANDLE.x, CANDLE.y, CANDLE.h),
      draw(ctx) {
        candlestick(ctx, CANDLE.x, CANDLE.y, CANDLE.h);
      },
    },
    {
      // the offering burning in its bowl
      id: 'bowl',
      depth: 0.36,
      box: { x: BOWL.x - 110, y: BOWL.y - 190, w: 220, h: 210 },
      draw(ctx) {
        scaledAt(ctx, BOWL.x, BOWL.y, BOWL.k, () => bowl(ctx, BOWL.x, BOWL.y));
      },
    },
    {
      // the pizza on its gold stand before the idol, a slice still missing
      id: 'pie',
      depth: 0.3,
      box: { x: STAND.x - 130, y: PIE.y - 60, w: 260, h: STAND.y - PIE.y + 80 },
      draw(ctx) {
        cakeStand(ctx, STAND.x, STAND.y, STAND.w, STAND.h);
        pizzaCut(ctx, 'margherita', PIE.x, PIE.y, PIE.w, 0.3, GONE);
      },
    },
    {
      // the slice growing back: its shape in gold where it's gone, glowing (it pulses)
      id: 'regrow',
      depth: 0.28,
      motion: 'sprite',
      box: { x: PIE.x - 110, y: PIE.y - 50, w: 220, h: 90 },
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
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.restore();
        }
        glowAt(ctx, PIE.x + 30, PIE.y + 10, 90, GOLD, 0.45, 0.5);
      },
    },
    {
      // the shield over it: a dome of light (it breathes)
      id: 'shield',
      depth: 0.24,
      motion: 'sprite',
      blend: 'lighter',
      box: { x: PIE.x - 130, y: PIE.y - 140, w: 260, h: 170 },
      draw(ctx) {
        const rx = 118;
        const ry = 124;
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
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(PIE.x, PIE.y, rx, ry, 0, Math.PI, 0);
        ctx.stroke();
        // a glint across the top of the dome
        ctx.strokeStyle = rgba('#ffffff', 0.55);
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.ellipse(PIE.x, PIE.y, rx * 0.82, ry * 0.86, 0, Math.PI * 1.2, Math.PI * 1.45);
        ctx.stroke();
        ctx.restore();
      },
    },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'full' }, 0.03, '#ffd8a0', 0.1, SPLIT),
  shade: cardVignette({ frame: 'full' }, 0.55, '#08040a', 0.45),
};

registerCardScene(SACRIFICE_CARD, (k) => {
  const rg = k.sprite('regrow');
  const sh = k.sprite('shield');
  rg.pivot = [PIE.x, PIE.y];
  sh.pivot = [PIE.x, PIE.y];
  const fx = liveAll(
    embersLive({ x: BOWL.x, y: BOWL.y - 80, w: 60, h: 220, n: 14 }),
    twinkles({ x: PIE.x + 30, y: PIE.y + 8, rx: 50, ry: 16, every: [0.15, 0.35], size: [3, 7] }),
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
