// Phoenix Pact's card (Legendary: full art, layered, tilting; no foot: the pact is the picture). The Devil's parlour
// (cardParlour.ts) lit by a bird of fire: the phoenix fills the card, its wings of flame spread from edge to edge, its
// tail streaming down behind, and in its talons the pact hangs, signed with one of its own feathers, burning at the
// nib, the signature catching fire; on the wall beside it the brass SUPER gauge its price is paid from, its needle
// fallen to half, the rest of the dial gone dark (harder smacks and finishing off weak feet; the super charges half as
// fast). Far to near: the wall (depth 1), the gauge (depth 0.8), the phoenix (a sprite: its wings beat), the pact and
// its quill (a sprite: it floats). Embers stream up off the wings, the signature smoulders.

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { embersLive, liveAll } from '../../art/scene/cardLive';
import { fireWing } from '../../art/scene/divine';
import { type PathFn, SPLIT, castShadow, glowAt, solid } from '../../art/scene/kit';
import { flameShape } from '../../art/scene/props';
import { fireTail } from '../../art/scene/space';
import { GOLD_COL } from '../../art/scene/treasure';
import { type Ctx, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';
import { BRASS, H, W, contract, parlour, quill, CONTRACT_TEXTURES } from './cardParlour';

const BIRD = { x: 276, y: 156 };
const SPAN = 158;
const DEAL = { x: 262, y: 268, w: 124, h: 152, rot: -0.06 };
const GAUGE = { x: 474, y: 292, r: 50 };
const FIRE: [string, string, string] = ['#d8301a', '#ff8a1c', '#ffe27a'];

/** The super gauge on the wall: a brass dial, its arc lit green to halfway and dark past it, the needle fallen back to
 *  half. */
function gauge(ctx: Ctx, x: number, y: number, rad: number): void {
  const bezel: PathFn = (c) => {
    c.beginPath();
    c.arc(x, y, rad, 0, Math.PI * 2);
  };
  castShadow(ctx, bezel, 6, 10, 0.5);
  solid(ctx, bezel, { x: x - rad, y: y - rad, w: rad * 2, h: rad * 2 }, 'chrome', BRASS, { line: 1.8, depth: 0 });
  ctx.fillStyle = '#f2e6c8';
  ctx.beginPath();
  ctx.arc(x, y, rad * 0.82, 0, Math.PI * 2);
  ctx.fill();
  const a0 = Math.PI * 0.8;
  const a1 = Math.PI * 2.2;
  const mid = (a0 + a1) / 2;
  ctx.lineWidth = rad * 0.16;
  ctx.strokeStyle = '#2a8a3a';
  ctx.beginPath();
  ctx.arc(x, y, rad * 0.62, a0, mid);
  ctx.stroke();
  ctx.strokeStyle = rgba('#5a1a10', 0.55);
  ctx.beginPath();
  ctx.arc(x, y, rad * 0.62, mid, a1);
  ctx.stroke();
  ctx.font = `${Math.round(rad * 0.3)}px 'Lilita One', sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#5a1a0a';
  ctx.fillText('SUPER', x, y + rad * 0.52);
  // the needle, fallen back to half
  ctx.strokeStyle = '#a8101a';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + Math.cos(mid) * rad * 0.72, y + Math.sin(mid) * rad * 0.72);
  ctx.stroke();
  ctx.fillStyle = GOLD_COL.body;
  ctx.beginPath();
  ctx.arc(x, y, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = rgba('#ffffff', 0.5);
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(x, y, rad * 0.74, Math.PI * 1.1, Math.PI * 1.45);
  ctx.stroke();
}

/** The phoenix's head: a crest of flame, a hooked gold beak, a white-hot eye. (x, y): its throat. */
function head(ctx: Ctx, x: number, y: number): void {
  glowAt(ctx, x, y - 20, 70, FIRE[2], 0.45);
  for (const [dx, h, lean] of [
    [-14, 46, -0.5],
    [0, 60, -0.15],
    [14, 50, 0.3],
  ] as const)
    flameShape(ctx, x + dx, y - 22, 20, h, FIRE, lean);
  ctx.fillStyle = FIRE[1];
  ctx.beginPath();
  ctx.ellipse(x, y - 16, 18, 22, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e8a020';
  ctx.strokeStyle = '#6a2a04';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(x + 10, y - 22);
  ctx.quadraticCurveTo(x + 34, y - 16, x + 26, y - 2);
  ctx.lineTo(x + 12, y - 10);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  glowAt(ctx, x + 4, y - 24, 10, '#ffffff', 0.9);
  ctx.fillStyle = '#3a0a00';
  ctx.beginPath();
  ctx.arc(x + 5, y - 24, 2.4, 0, Math.PI * 2);
  ctx.fill();
}

export const PHOENIX_PACT_CARD: CardSceneSpec = {
  id: 'phoenixpact',
  frame: 'full',
  motion: 'tilt',
  focus: { x: 290, y: 250, r: 150 },
  budget: 4.75 * 1048576,
  textures: [...CONTRACT_TEXTURES],
  layers: [
    {
      id: 'wall',
      depth: 1,
      draw(ctx, r) {
        parlour(ctx, r, { lit: [BIRD.x, 220], glow: '#ff8a3a', glowA: 0.36, paper: '#3a1410', rail: null });
      },
    },
    {
      // the price on the wall: the SUPER gauge, fallen to half
      id: 'gauge',
      depth: 0.8,
      box: { x: GAUGE.x - GAUGE.r - 14, y: GAUGE.y - GAUGE.r - 14, w: GAUGE.r * 2 + 30, h: GAUGE.r * 2 + 30 },
      draw(ctx) {
        gauge(ctx, GAUGE.x, GAUGE.y, GAUGE.r);
      },
    },
    {
      // the phoenix: wings of flame from edge to edge, its tail streaming down behind (a sprite: it beats)
      id: 'bird',
      depth: 0.5,
      motion: 'sprite',
      box: { x: -24, y: -24, w: W + 48, h: H + 48 },
      draw(ctx, r) {
        fireTail(ctx, r, BIRD.x, BIRD.y + 20, 60, Math.PI / 2 + 0.1, 380, FIRE);
        fireWing(ctx, r, BIRD.x - 16, BIRD.y + 10, SPAN, -1, 0.6, FIRE);
        fireWing(ctx, r, BIRD.x + 16, BIRD.y + 10, SPAN, 1, 0.6, FIRE);
        glowAt(ctx, BIRD.x, BIRD.y + 30, 120, FIRE[1], 0.45);
        head(ctx, BIRD.x, BIRD.y);
      },
    },
    {
      // the pact in its talons, and the phoenix feather it's signed with, burning at the nib (a sprite: it floats)
      id: 'deal',
      depth: 0.22,
      motion: 'sprite',
      box: { x: DEAL.x - 130, y: DEAL.y - 130, w: 280, h: 270 },
      draw(ctx, r) {
        contract(ctx, r, DEAL.x, DEAL.y, DEAL.w, DEAL.h, DEAL.rot, { burn: 1, sig: '#ff6a1a', seal: '#d84a10' });
        const nx = DEAL.x + 18;
        const ny = DEAL.y + 56;
        quill(ctx, nx, ny, 100, -0.95, '#ffb040', '#ff6a1a');
        flameShape(ctx, nx - 2, ny + 6, 14, 30, FIRE);
        glowAt(ctx, nx, ny, 40, FIRE[2], 0.5);
      },
    },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'full' }, 0.03, '#ffc090', 0.1, SPLIT),
  shade: cardVignette({ frame: 'full' }, 0.55, '#08040a', 0.45),
};

registerCardScene(PHOENIX_PACT_CARD, (k) => {
  const bd = k.sprite('bird');
  const dl = k.sprite('deal');
  bd.pivot = [BIRD.x, BIRD.y + 40];
  dl.pivot = [DEAL.x, DEAL.y];
  const fx = liveAll(
    embersLive({ x: BIRD.x, y: BIRD.y + 120, w: 460, h: 260, n: 26, wind: 4 }),
    embersLive({ x: DEAL.x + 18, y: DEAL.y + 62, w: 20, h: 90, n: 6 }),
  );
  return {
    update(dt, t) {
      // the wings beating slowly, the bird rising and settling
      bd.scaleY = 1 + Math.sin(t * 1.8) * 0.035;
      bd.scaleX = 1 + Math.sin(t * 1.8 + 0.6) * 0.02;
      bd.y = Math.sin(t * 1.8) * -4;
      bd.alpha = 0.9 + Math.sin(t * 7) * 0.05;
      dl.y = Math.sin(t * 1.2) * 4;
      dl.rotation = Math.sin(t * 0.7) * 0.025;
      fx.update(dt, k.calm);
    },
    draw(ctx, t) {
      fx.draw(ctx, t);
    },
  };
});
