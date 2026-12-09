// Endless Feast's card (Legendary: full art, layered, tilting). A feast laid in Nonna's back room by candlelight: a
// great pizza on its board, a slice already gone, and in its place the slice growing back in gold light (every pizza
// regrows after each wave). Fry Cook Fran stomps down on the table beside it, and the feast doesn't care. Far to near:
// the pantry (depth 1), the table, the bottle and candles, the pizza, the slice regrowing (a sprite of light: it
// pulses), Fran (depth 0.2). Sparkles gather on the new slice, the candles flicker.

import { CARD_LINE, type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { liveAll, twinkles } from '../../art/scene/cardLive';
import { SPLIT, castShadow, glowAt, groundShadow, solid } from '../../art/scene/kit';
import { bottle, candle, flameShape } from '../../art/scene/props';
import { STANCES } from '../../art/style/figure';
import { type Ctx, makeCanvas, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';
import { crand } from '../../systems/cosmeticRandom';
import { footIn, jolt, pizzaDisc } from './cardBits';
import { TOP, W, checkTable, room, warmSide } from './cardShop';

const PIE = { x: 226, y: 176, w: 210 };
const SQ = 0.34;
/** The missing slice: its angles round the pie (on the squashed ellipse), facing the light. */
const A0 = -1.25;
const A1 = -0.38;
const FRAN = { x: 408, y: 202, w: 110 };
const CANDLES: [number, number, number][] = [
  [62, 192, 46],
  [494, 172, 34],
];

const wedge = (c: Ctx, grow = 0) => {
  const rx = PIE.w * 0.5 + grow;
  const ry = PIE.w * SQ * 0.5 + grow * SQ;
  c.beginPath();
  c.moveTo(PIE.x, PIE.y);
  c.ellipse(PIE.x, PIE.y, rx, ry, 0, A0, A1);
  c.closePath();
};

/** The pizza on its board, the slice cut out. */
function pie(ctx: Ctx): void {
  // the board: a round of olive wood, its handle to the left
  const board = (c: Ctx) => {
    c.beginPath();
    c.ellipse(PIE.x, PIE.y + 5, PIE.w * 0.56, PIE.w * SQ * 0.56, 0, 0, Math.PI * 2);
    c.roundRect(PIE.x - PIE.w * 0.56 - 50, PIE.y - 2, 60, 14, 6);
  };
  groundShadow(ctx, PIE.x + 12, PIE.y + 14, PIE.w * 0.6, 12, 0.6);
  castShadow(ctx, board, 4, 6, 0.4);
  solid(ctx, board, { x: PIE.x - PIE.w * 0.56 - 50, y: PIE.y - PIE.w * SQ * 0.56 + 5, w: PIE.w * 1.12 + 50, h: PIE.w * SQ * 1.12 }, 'wood', '#a06a3a', { line: CARD_LINE, depth: 0 });
  // the pie on a canvas of its own, the slice cut out of it
  const m = ctx.getTransform();
  const [c, g] = makeCanvas(ctx.canvas.width, ctx.canvas.height);
  g.setTransform(m);
  pizzaDisc(g, 'pepperoni', PIE.x, PIE.y, PIE.w, SQ);
  g.globalCompositeOperation = 'destination-out';
  wedge(g, 6);
  g.fill();
  // (the board shows in the gap) crumbs on it
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(c, 0, 0);
  ctx.restore();
  ctx.fillStyle = rgba('#d8a050', 0.8);
  for (let i = 0; i < 6; i++) {
    const a = A0 + ((A1 - A0) * (i + 0.5)) / 6;
    ctx.beginPath();
    ctx.arc(PIE.x + Math.cos(a) * PIE.w * 0.3, PIE.y + Math.sin(a) * PIE.w * SQ * 0.3, 1.4, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** The slice growing back: the pie's own slice, pale and glowing, gold light along its cut edges. */
function ghostSlice(ctx: Ctx): void {
  const m = ctx.getTransform();
  const [c, g] = makeCanvas(ctx.canvas.width, ctx.canvas.height);
  g.setTransform(m);
  pizzaDisc(g, 'pepperoni', PIE.x, PIE.y, PIE.w, SQ);
  g.globalCompositeOperation = 'destination-in';
  wedge(g, 4);
  g.fill();
  // warmed to gold, as if made of light
  g.globalCompositeOperation = 'source-atop';
  g.fillStyle = rgba('#ffd870', 0.45);
  g.fillRect(PIE.x - PIE.w, PIE.y - PIE.w, PIE.w * 2, PIE.w * 2);
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 0.85;
  ctx.drawImage(c, 0, 0);
  ctx.restore();
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = rgba('#ffe090', 0.8);
  ctx.lineWidth = 3;
  wedge(ctx, 4);
  ctx.stroke();
  ctx.strokeStyle = rgba('#ffffff', 0.7);
  ctx.lineWidth = 1;
  ctx.stroke();
  const mx = PIE.x + Math.cos((A0 + A1) / 2) * PIE.w * 0.3;
  const my = PIE.y + Math.sin((A0 + A1) / 2) * PIE.w * SQ * 0.3;
  glowAt(ctx, mx, my, 60, '#ffd060', 0.5);
  ctx.restore();
}

export const FEAST_CARD: CardSceneSpec = {
  id: 'feast',
  frame: 'full',
  motion: 'tilt',
  focus: { x: 300, y: 136, r: 90 },
  budget: 3.5 * 1048576,
  layers: [
    {
      // Nonna's back room: shelves of jars and hams, warm and dim
      id: 'room',
      depth: 1,
      draw(ctx) {
        room(ctx, 'nonna', { x: 1080, y: 140, w: 640, h: 690 }, '#5a3a3a');
        glowAt(ctx, 200, 120, 220, '#ffc070', 0.22, 0.8);
      },
    },
    {
      id: 'table',
      depth: 0.4,
      box: { x: 0, y: TOP - 4, w: W, h: 600 - TOP + 4 },
      draw(ctx, r) {
        checkTable(ctx, r, PIE.x);
      },
    },
    {
      // a bottle of red and the candles, their light pooled on the cloth
      id: 'candles',
      depth: 0.36,
      box: { x: 20, y: 30, w: 530, h: 190 },
      draw(ctx) {
        bottle(ctx, 120, 172, 104, '#3a1018', { kind: 'wine', label: '#efe2c4' });
        for (const [x, y, h] of CANDLES) {
          const holder = (c: Ctx) => {
            c.beginPath();
            c.ellipse(x, y, 14, 5, 0, 0, Math.PI * 2);
          };
          solid(ctx, holder, { x: x - 14, y: y - 5, w: 28, h: 10 }, 'chrome', '#c8963a', { line: 1.4, depth: 0 });
          candle(ctx, x, y - 2, h);
        }
      },
    },
    {
      // the pizza on its board, a slice gone
      id: 'pie',
      depth: 0.3,
      box: { x: PIE.x - PIE.w * 0.56 - 60, y: PIE.y - 60, w: PIE.w * 1.12 + 80, h: 110 },
      draw(ctx) {
        pie(ctx);
      },
    },
    {
      // the slice growing back (a sprite: it pulses)
      id: 'ghost',
      depth: 0.28,
      motion: 'sprite',
      box: { x: PIE.x - 20, y: PIE.y - 80, w: PIE.w * 0.62 + 40, h: 110 },
      draw(ctx) {
        ghostSlice(ctx);
      },
    },
    {
      // Fry Cook Fran, stomping down on the table beside it
      id: 'fran',
      depth: 0.2,
      box: { x: FRAN.x - 110, y: 0, w: 220, h: 222 },
      draw(ctx) {
        groundShadow(ctx, FRAN.x + 8, FRAN.y - 2, 56, 8, 0.6);
        footIn(ctx, 'frycook', STANCES.stomp, FRAN.x, FRAN.y, FRAN.w, (c) => {
          warmSide(c, FRAN.x - 60, 150, 70, 90, '#ffc880', 0.4);
        });
        jolt(ctx, FRAN.x - 62, 176, 18, Math.PI + 0.2, 3, '#f4e0c8');
      },
    },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'full' }, 0.02, '#ffc890', 0.12, SPLIT),
  shade: cardVignette({ frame: 'full' }, 0.58, '#0a0406', 0.42),
};

registerCardScene(FEAST_CARD, (k) => {
  const ghost = k.sprite('ghost');
  const mx = PIE.x + Math.cos((A0 + A1) / 2) * PIE.w * 0.3;
  const my = PIE.y + Math.sin((A0 + A1) / 2) * PIE.w * SQ * 0.3;
  const fx = liveAll(twinkles({ x: mx, y: my - 4, rx: 40, ry: 18, every: [0.1, 0.25], size: [2.5, 5.5] }));
  const ph = CANDLES.map(() => crand() * 6);
  return {
    update(dt, t) {
      ghost.alpha = 0.7 + Math.sin(t * 2.2) * 0.3;
      fx.update(dt, k.calm);
    },
    draw(ctx, t) {
      // the candles' flames flickering over their painted ones
      CANDLES.forEach(([x, y, h], i) => {
        const f = Math.sin(t * 9 + ph[i]) * 0.5 + Math.sin(t * 13.7 + ph[i]) * 0.5;
        glowAt(ctx, x, y - h - 14, 26 + f * 4, '#ffb04a', 0.18 + f * 0.06);
        flameShape(ctx, x + f * 0.8, y - h - 5, 9, 22 + f * 3, ['#ff7a1a', '#ffc23a', '#fff6d0'], f * 0.08);
      });
      fx.draw(ctx, t);
    },
  };
});
