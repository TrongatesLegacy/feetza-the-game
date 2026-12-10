// Phoenix Pact's card (Legendary: full art, layered, tilting; no foot: the pact is the picture). The Devil's parlour
// (cardParlour.ts) by firelight: a phoenix's spirit rises over the table, wings of flame spread wide behind the pact
// hanging in the air, its tail of fire trailing down, and the pact is signed with one of its feathers, burning at the
// nib, the signature catching fire; beside it the brass super gauge its price is paid from, its needle fallen to half
// (harder smacks and finishing off weak feet; the super charges half as fast). Far to near: the wall (depth 1), the wings (a
// sprite: they beat), the candle, the table, the gauge, the pact and its feather quill (a sprite: it floats).
// Embers stream up off the wings, the signature smoulders.

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { embersLive, liveAll } from '../../art/scene/cardLive';
import { fireWing, wingBox } from '../../art/scene/divine';
import { type PathFn, SPLIT, castShadow, glowAt, groundShadow, solid } from '../../art/scene/kit';
import { flameShape } from '../../art/scene/props';
import { fireTail } from '../../art/scene/space';
import { GOLD_COL } from '../../art/scene/treasure';
import { type Ctx, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';
import { BRASS, H, TOP, W, candleBox, candlestick, contract, dealTable, parlour, quill } from './cardParlour';

const BIRD = { x: 274, y: 92 };
const SPAN = 110;
const DEAL = { x: 274, y: 124, w: 84, h: 108, rot: -0.06 };
const GAUGE = { x: 448, y: 150, r: 34 };
const FIRE: [string, string, string] = ['#d8301a', '#ff8a1c', '#ffe27a'];

/** The super gauge: a brass dial on a stand, its arc green to gold, the needle fallen back to half. */
function gauge(ctx: Ctx, x: number, y: number, rad: number): void {
  groundShadow(ctx, x + 4, TOP + 16, rad * 0.8, 4, 0.55);
  const stand: PathFn = (c) => {
    c.beginPath();
    c.moveTo(x - 6, y + rad * 0.8);
    c.lineTo(x - 18, TOP + 16);
    c.lineTo(x + 18, TOP + 16);
    c.lineTo(x + 6, y + rad * 0.8);
    c.closePath();
  };
  solid(ctx, stand, { x: x - 18, y, w: 36, h: TOP + 16 - y }, 'chrome', BRASS, { line: 1.4, depth: 0 });
  const bezel: PathFn = (c) => {
    c.beginPath();
    c.arc(x, y, rad, 0, Math.PI * 2);
  };
  castShadow(ctx, bezel, 4, 6, 0.4);
  solid(ctx, bezel, { x: x - rad, y: y - rad, w: rad * 2, h: rad * 2 }, 'chrome', BRASS, { line: 1.6, depth: 0 });
  ctx.fillStyle = '#f2e6c8';
  ctx.beginPath();
  ctx.arc(x, y, rad * 0.82, 0, Math.PI * 2);
  ctx.fill();
  // the arc: half lit (what's left), half dark (what the pact took)
  const a0 = Math.PI * 0.8;
  const a1 = Math.PI * 2.2;
  const mid = (a0 + a1) / 2;
  ctx.lineWidth = rad * 0.16;
  ctx.strokeStyle = '#2a8a3a';
  ctx.beginPath();
  ctx.arc(x, y, rad * 0.62, a0, mid);
  ctx.stroke();
  ctx.strokeStyle = rgba('#3a2a20', 0.5);
  ctx.beginPath();
  ctx.arc(x, y, rad * 0.62, mid, a1);
  ctx.stroke();
  ctx.font = `${Math.round(rad * 0.34)}px 'Lilita One', sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#5a1a0a';
  ctx.fillText('SUPER', x, y + rad * 0.5);
  // the needle, at half
  ctx.strokeStyle = '#a8101a';
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + Math.cos(mid) * rad * 0.7, y + Math.sin(mid) * rad * 0.7);
  ctx.stroke();
  ctx.fillStyle = GOLD_COL.body;
  ctx.beginPath();
  ctx.arc(x, y, 3.4, 0, Math.PI * 2);
  ctx.fill();
  // the glass's glint
  ctx.strokeStyle = rgba('#ffffff', 0.5);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, rad * 0.74, Math.PI * 1.1, Math.PI * 1.45);
  ctx.stroke();
}

const wingsBox = (() => {
  const a = wingBox(BIRD.x - 12, BIRD.y, SPAN, -1);
  const b = wingBox(BIRD.x + 12, BIRD.y, SPAN, 1);
  const x = Math.min(a.x, b.x) - 20;
  const y = Math.min(a.y, b.y) - 20;
  return { x, y, w: Math.max(a.x + a.w, b.x + b.w) + 20 - x, h: TOP + 10 - y };
})();

export const PHOENIX_PACT_CARD: CardSceneSpec = {
  id: 'phoenixpact',
  frame: 'full',
  motion: 'tilt',
  focus: { x: 300, y: 120, r: 100 },
  budget: 4.75 * 1048576,
  layers: [
    {
      id: 'wall',
      depth: 1,
      draw(ctx, r) {
        parlour(ctx, r, { lit: [BIRD.x, 110], glow: '#ff8a3a', glowA: 0.32, paper: '#3a1410' });
      },
    },
    {
      // the phoenix's spirit rising over the table: wings of flame and a tail of fire trailing down (a sprite: it
      // beats)
      id: 'wings',
      depth: 0.75,
      motion: 'sprite',
      box: wingsBox,
      draw(ctx, r) {
        fireTail(ctx, r, BIRD.x, BIRD.y + 4, 34, Math.PI / 2, TOP - BIRD.y - 30, FIRE);
        fireWing(ctx, r, BIRD.x - 12, BIRD.y, SPAN, -1, 0.55, FIRE);
        fireWing(ctx, r, BIRD.x + 12, BIRD.y, SPAN, 1, 0.55, FIRE);
        glowAt(ctx, BIRD.x, BIRD.y, 90, FIRE[1], 0.45);
      },
    },
    {
      id: 'candle',
      depth: 0.5,
      box: candleBox(76, 196, 54),
      draw(ctx) {
        candlestick(ctx, 76, 196, 54);
      },
    },
    {
      id: 'table',
      depth: 0.4,
      box: { x: 0, y: TOP - 4, w: W, h: H - TOP + 4 },
      draw(ctx, r) {
        dealTable(ctx, r, BIRD.x, { cloth: '#3a1010', glow: '#ffa060' });
      },
    },
    {
      // the super gauge, fallen to half: the price
      id: 'gauge',
      depth: 0.32,
      box: { x: GAUGE.x - 50, y: GAUGE.y - 50, w: 100, h: TOP + 30 - GAUGE.y + 50 },
      draw(ctx) {
        gauge(ctx, GAUGE.x, GAUGE.y, GAUGE.r);
      },
    },
    {
      // the pact in the air, and the phoenix feather it's signed with, burning at the nib (a sprite: it floats)
      id: 'deal',
      depth: 0.22,
      motion: 'sprite',
      box: { x: DEAL.x - 80, y: DEAL.y - 80, w: 200, h: 180 },
      draw(ctx, r) {
        contract(ctx, r, DEAL.x, DEAL.y, DEAL.w, DEAL.h, DEAL.rot, { burn: 1, sig: '#ff6a1a', seal: '#d84a10' });
        const nx = DEAL.x + 14;
        const ny = DEAL.y + 40;
        quill(ctx, nx, ny, 74, -0.95, '#ffb040', '#ff6a1a');
        flameShape(ctx, nx - 2, ny + 4, 9, 20, FIRE);
        glowAt(ctx, nx, ny, 28, FIRE[2], 0.5);
      },
    },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'full' }, 0.03, '#ffc090', 0.1, SPLIT),
  shade: cardVignette({ frame: 'full' }, 0.6, '#08040a', 0.42),
};

registerCardScene(PHOENIX_PACT_CARD, (k) => {
  const wg = k.sprite('wings');
  const dl = k.sprite('deal');
  wg.pivot = [BIRD.x, TOP];
  dl.pivot = [DEAL.x, DEAL.y];
  const fx = liveAll(
    embersLive({ x: BIRD.x, y: BIRD.y + 30, w: 220, h: 140, n: 22, wind: 4 }),
    embersLive({ x: DEAL.x + 12, y: DEAL.y + 44, w: 16, h: 60, n: 5 }),
  );
  return {
    update(dt, t) {
      // the wings beating slowly, the spirit rising and settling
      wg.scaleY = 1 + Math.sin(t * 1.8) * 0.05;
      wg.scaleX = 1 + Math.sin(t * 1.8 + 0.6) * 0.03;
      wg.alpha = 0.88 + Math.sin(t * 7) * 0.06;
      dl.y = Math.sin(t * 1.2) * 4;
      dl.rotation = Math.sin(t * 0.7) * 0.025;
      fx.update(dt, k.calm);
    },
    draw(ctx, t) {
      fx.draw(ctx, t);
    },
  };
});
