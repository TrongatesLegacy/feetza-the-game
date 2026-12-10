// All In's card (Legendary: full art, layered, tilting; no foot: the bet is the picture). Straight down onto the
// Devil's card table (cardParlour.ts), the whole card green baize under the lamp: every tip you own pushed into the
// middle in one great heap, the croupier's rake still on it from the push (fewer tips), and over it two red dice
// tumbling, both coming up six, a gold burst between them (harder smacks and more crits). Far to near: the baize, its
// tooled gold lines and the lamp's pool (depth 1), the rake (depth 0.5), the heap (depth 0.4), the dice's shadows,
// the burst (a sprite of light: it flares), the dice (a sprite: they tumble). Twinkles off the heap.

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { liveAll, twinkles } from '../../art/scene/cardLive';
import { strike } from '../../art/scene/fx';
import { type PathFn, type R, SPLIT, castShadow, glowAt, solid } from '../../art/scene/kit';
import { surface } from '../../art/scene/paint';
import { GOLD_COL, coin } from '../../art/scene/treasure';
import { texture } from '../../art/style/kit';
import { type Ctx, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';
import { H, W, die } from './cardParlour';

const HEAP = { x: 272, y: 300, r: 140 };
const DICE = { x: 284, y: 140 };
const BAIZE = '#1c5a3a';

/** The baize seen from above: green felt, a gold tooled oval and its arc of lettering, the lamp's pool on it. */
function baize(ctx: Ctx, r: R): void {
  const box = { x: -24, y: -24, w: W + 48, h: H + 48 };
  ctx.fillStyle = BAIZE;
  ctx.fillRect(box.x, box.y, box.w, box.h);
  surface(ctx, r, box, BAIZE, { over: true, vary: 0.3, cells: 6, mottle: 0.25, strokes: 0, grain: 0.3, grainKind: 'fleece' });
  texture(ctx, 'fleece', box, 0.35, 0.8);
  // the tooled lines: two ovals round the middle, gold, worn
  ctx.save();
  for (const [rx, ry, w] of [
    [250, 290, 2.4],
    [236, 274, 1],
  ] as const) {
    ctx.strokeStyle = rgba(GOLD_COL.body, 0.55);
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.ellipse(HEAP.x, HEAP.y - 40, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.font = "28px 'Lilita One', sans-serif";
  ctx.fillStyle = rgba(GOLD_COL.body, 0.5);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const word = 'ALL IN · ALL IN · ALL IN';
  for (let i = 0; i < word.length; i++) {
    const a = Math.PI * 0.62 + (i / (word.length - 1)) * Math.PI * 0.76 - Math.PI;
    ctx.save();
    ctx.translate(HEAP.x + Math.cos(a) * 214, HEAP.y - 40 + Math.sin(a) * 246);
    ctx.rotate(a + Math.PI / 2);
    ctx.fillText(word[i], 0, 0);
    ctx.restore();
  }
  ctx.restore();
  // the lamp's pool from above, the felt falling dark to the edges
  glowAt(ctx, HEAP.x, HEAP.y - 60, 300, '#fff0c0', 0.3, 1.05);
  const g = ctx.createRadialGradient(HEAP.x, HEAP.y - 60, 160, HEAP.x, HEAP.y - 60, 460);
  g.addColorStop(0, rgba('#02100a', 0));
  g.addColorStop(1, rgba('#02100a', 0.75));
  ctx.fillStyle = g;
  ctx.fillRect(box.x, box.y, box.w, box.h);
}

/** The croupier's rake, lying across the felt from the bottom right onto the heap: a long wooden pole, a brass head. */
function rake(ctx: Ctx): void {
  const [x0, y0] = [W + 30, H + 10];
  const [x1, y1] = [HEAP.x + 104, HEAP.y + 96];
  const a = Math.atan2(y1 - y0, x1 - x0);
  const nx = -Math.sin(a);
  const ny = Math.cos(a);
  const pole: PathFn = (c) => {
    c.beginPath();
    c.moveTo(x0 + nx * 6, y0 + ny * 6);
    c.lineTo(x1 + nx * 5, y1 + ny * 5);
    c.lineTo(x1 - nx * 5, y1 - ny * 5);
    c.lineTo(x0 - nx * 6, y0 - ny * 6);
    c.closePath();
  };
  castShadow(ctx, pole, 8, 10, 0.5);
  solid(ctx, pole, { x: x1 - 10, y: y1 - 10, w: x0 - x1 + 20, h: y0 - y1 + 20 }, 'wood', '#7a4a22', { line: 2, depth: 0 });
  const head: PathFn = (c) => {
    c.beginPath();
    c.moveTo(x1 + nx * 46, y1 + ny * 46);
    c.lineTo(x1 + nx * 46 + Math.cos(a) * 10, y1 + ny * 46 + Math.sin(a) * 10);
    c.lineTo(x1 - nx * 46 + Math.cos(a) * 10, y1 - ny * 46 + Math.sin(a) * 10);
    c.lineTo(x1 - nx * 46, y1 - ny * 46);
    c.closePath();
  };
  castShadow(ctx, head, 6, 8, 0.5);
  solid(ctx, head, { x: x1 - 50, y: y1 - 50, w: 100, h: 100 }, 'chrome', '#c89a3a', { line: 1.6, depth: 0 });
}

/** Every tip you own, in one heap seen from above: coins lying every which way, the middle piled highest (the top
 *  ones bigger, nearer the lamp, catching it). */
function heap(ctx: Ctx, r: R): void {
  ctx.save();
  ctx.fillStyle = rgba('#000000', 0.45);
  ctx.filter = 'blur(10px)';
  ctx.beginPath();
  ctx.ellipse(HEAP.x + 14, HEAP.y + 16, HEAP.r * 1.02, HEAP.r * 0.9, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  const pts: [number, number, number][] = [];
  for (let i = 0; i < 260; i++) {
    const a = r() * Math.PI * 2;
    const d = Math.sqrt(r()) * HEAP.r * (0.8 + r() * 0.25);
    pts.push([HEAP.x + Math.cos(a) * d, HEAP.y + Math.sin(a) * d * 0.9, 1 - d / HEAP.r]);
  }
  // lowest (the rim) first, the high middle last
  pts.sort((a, b) => a[2] - b[2]);
  for (const [x, y, h] of pts) coin(ctx, x, y - h * 26, 12 + h * 8, { turn: 0.15 + r() * 0.9, rot: r() * Math.PI * 2, glint: h > 0.5 ? 1 : 0.4 });
}

export const ALL_IN_CARD: CardSceneSpec = {
  id: 'allin',
  frame: 'full',
  motion: 'tilt',
  focus: { x: 276, y: 250, r: 150 },
  budget: 4.75 * 1048576,
  layers: [
    {
      id: 'baize',
      depth: 1,
      draw(ctx, r) {
        baize(ctx, r);
      },
    },
    {
      // the rake that pushed it all in (the price)
      id: 'rake',
      depth: 0.55,
      box: { x: HEAP.x + 30, y: HEAP.y + 20, w: W - HEAP.x, h: H - HEAP.y },
      draw(ctx) {
        rake(ctx);
      },
    },
    {
      id: 'heap',
      depth: 0.4,
      box: { x: HEAP.x - HEAP.r - 30, y: HEAP.y - HEAP.r - 50, w: HEAP.r * 2 + 70, h: HEAP.r * 2 + 80 },
      draw(ctx, r) {
        heap(ctx, r);
      },
    },
    {
      // the dice's shadows on the heap and felt below them
      id: 'shadows',
      depth: 0.38,
      box: { x: DICE.x - 160, y: DICE.y - 40, w: 320, h: 220 },
      draw(ctx) {
        ctx.save();
        ctx.fillStyle = rgba('#000000', 0.4);
        ctx.filter = 'blur(8px)';
        ctx.fillRect(DICE.x - 96, DICE.y + 70, 76, 70);
        ctx.fillRect(DICE.x + 34, DICE.y + 50, 70, 64);
        ctx.restore();
      },
    },
    {
      // the bet comes off: a gold burst between the dice (light: it flares)
      id: 'burst',
      depth: 0.2,
      motion: 'sprite',
      blend: 'lighter',
      box: { x: DICE.x - 110, y: DICE.y - 110, w: 220, h: 220 },
      draw(ctx, r) {
        strike(ctx, r, DICE.x, DICE.y, 46, { glow: '#ffd040', body: '#fff0a0', core: '#ffffff' });
      },
    },
    {
      // the dice, tumbling, both sixes (a sprite: they turn and bob)
      id: 'dice',
      depth: 0.1,
      motion: 'sprite',
      box: { x: DICE.x - 150, y: DICE.y - 110, w: 300, h: 220 },
      draw(ctx) {
        die(ctx, DICE.x - 66, DICE.y + 20, 76, -0.35, [2, 6, 4]);
        die(ctx, DICE.x + 66, DICE.y - 20, 70, 0.42, [6, 3, 5]);
      },
    },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'full' }, 0.03, '#ffe0b0', 0.08, SPLIT),
  shade: cardVignette({ frame: 'full' }, 0.5, '#020806', 0.45),
};

registerCardScene(ALL_IN_CARD, (k) => {
  const dice = k.sprite('dice');
  const burst = k.sprite('burst');
  dice.pivot = [DICE.x, DICE.y];
  burst.pivot = [DICE.x, DICE.y];
  const fx = liveAll(twinkles({ x: HEAP.x, y: HEAP.y - 20, rx: HEAP.r * 0.8, ry: HEAP.r * 0.7, every: [0.08, 0.2], size: [4, 9] }));
  return {
    update(dt, t) {
      dice.y = Math.sin(t * 1.7) * 6;
      dice.rotation = Math.sin(t * 1.1) * 0.07;
      const p = Math.sin(t * 3) * 0.5 + 0.5;
      burst.scaleX = 0.88 + p * 0.18;
      burst.scaleY = burst.scaleX;
      burst.alpha = 0.7 + p * 0.3;
      fx.update(dt, k.calm);
    },
    draw(ctx, t) {
      fx.draw(ctx, t);
    },
  };
});
