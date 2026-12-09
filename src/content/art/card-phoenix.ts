// Phoenix Oven's card (Legendary: full art, layered, tilting). The roof terrace by night (cardSky.ts): the terrace's
// little wood-fired oven stands at the end of the table, and out of its roaring mouth a phoenix bursts up into the
// dark, a bird of fire with wings of flame, its tail streaming back into the oven; its fire falls on Flip-Flop Phil,
// flinching, his toes alight (a foot killed can burst into flame over the feet round it). Far to near: the sky (depth
// 1), the city lit orange, the table, the oven and its fire, Phil, the phoenix's wings (sprites: they beat), its
// body (a sprite: it rises and sinks, depth 0.18). Embers stream up, the oven's fire flickers.

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { embersLive, liveAll } from '../../art/scene/cardLive';
import { wing, wingBox } from '../../art/scene/divine';
import { fireMouth } from '../../art/scene/fx';
import { type R, SPLIT, castShadow, glowAt, groundShadow, rim, solid, within } from '../../art/scene/kit';
import { bricks } from '../../art/scene/materials';
import { flameShape } from '../../art/scene/props';
import { fireTail } from '../../art/scene/space';
import { STANCES } from '../../art/style/figure';
import { type Ctx, mix, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';
import { apart, footIn, jolt } from './cardBits';
import { CITY, H, TOP, W, nightSky, roofTable, skyline } from './cardSky';
import { warmSide } from './cardShop';

const OVEN = { x: 112, y: 198, w: 190, h: 150 };
/** The oven's mouth (its centre and size). */
const MOUTH = { x: 128, y: 168, w: 74, h: 50 };
const BIRD = { x: 268, y: 86 };
const SPAN = 104;
const PHIL = { x: 384, y: 198, w: 124 };
const FIRE = { edge: '#d8301a', body: '#ff8a1c', heart: '#ffe27a' };

/** The terrace's oven: a brick dome on its base, its arched mouth, the fire's light on its face. */
function oven(ctx: Ctx, r: R): void {
  const { x, y, w, h } = OVEN;
  const dome = (c: Ctx) => {
    c.beginPath();
    c.moveTo(x - w / 2, y);
    c.lineTo(x - w / 2, y - h * 0.42);
    c.bezierCurveTo(x - w / 2, y - h * 1.05, x + w / 2, y - h * 1.05, x + w / 2, y - h * 0.42);
    c.lineTo(x + w / 2, y);
    c.closePath();
  };
  castShadow(ctx, dome, 6, 10, 0.45);
  const box = { x: x - w / 2, y: y - h, w, h };
  solid(ctx, dome, box, 'stone', '#9a4a2a', { line: 2.2, depth: 0 });
  within(ctx, dome, () => {
    bricks(ctx, r, box, ['#8a3a22', '#a04a2a', '#7a3020', '#9a5232'], '#3a2018', 26, 11);
    // the form: lit from the fire's side and the top left, falling off to the right
    const g = ctx.createLinearGradient(x - w / 2, 0, x + w / 2, 0);
    g.addColorStop(0, rgba('#ffd8a0', 0.12));
    g.addColorStop(0.6, rgba('#000000', 0));
    g.addColorStop(1, rgba('#0a0410', 0.55));
    ctx.fillStyle = g;
    ctx.fillRect(box.x, box.y, box.w, box.h);
    glowAt(ctx, MOUTH.x, MOUTH.y - 6, w * 0.6, '#ff8a2a', 0.45, 0.8);
  });
  rim(ctx, dome, 0.35, 2);
  // the mouth: an arch of soot round the fire
  const mouth = (c: Ctx) => {
    c.beginPath();
    c.moveTo(MOUTH.x - MOUTH.w / 2, MOUTH.y + MOUTH.h / 2);
    c.lineTo(MOUTH.x - MOUTH.w / 2, MOUTH.y);
    c.arc(MOUTH.x, MOUTH.y, MOUTH.w / 2, Math.PI, 0);
    c.lineTo(MOUTH.x + MOUTH.w / 2, MOUTH.y + MOUTH.h / 2);
    c.closePath();
  };
  ctx.fillStyle = '#1a0804';
  mouth(ctx);
  ctx.fill();
  within(ctx, mouth, () => fireMouth(ctx, r, MOUTH.x, MOUTH.y + MOUTH.h / 2, MOUTH.w * 1.05, MOUTH.h * 1.2, 1.3));
  ctx.strokeStyle = '#2a1208';
  ctx.lineWidth = 2;
  mouth(ctx);
  ctx.stroke();
  // the flue on top, smoking
  const flue = (c: Ctx) => {
    c.beginPath();
    c.rect(x + w * 0.12, y - h * 0.98 - 22, 22, 30);
  };
  solid(ctx, flue, { x: x + w * 0.12, y: y - h * 0.98 - 22, w: 22, h: 30 }, 'iron', '#3a3a40', { line: 1.6, depth: 0 });
}

/** The phoenix's body: a bird of flame rising, its head turned up and to the right, a hooked beak, a bright eye, its
 *  tail streaming back down into the oven's mouth. */
function bird(ctx: Ctx, r: R): void {
  const { x, y } = BIRD;
  fireTail(ctx, r, x - 10, y + 22, 40, Math.atan2(MOUTH.y - y - 22, MOUTH.x - x + 10), Math.hypot(MOUTH.x - x, MOUTH.y - y) * 0.95, [FIRE.edge, FIRE.body, FIRE.heart]);
  glowAt(ctx, x, y, 90, FIRE.body, 0.5);
  // (the body drawn a third bigger round its middle)
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1.35, 1.35);
  ctx.translate(-x, -y);
  const body = (c: Ctx) => {
    c.beginPath();
    c.moveTo(x - 24, y + 30);
    c.bezierCurveTo(x - 30, y + 6, x - 18, y - 22, x + 4, y - 30);
    // the neck and head, up and to the right
    c.bezierCurveTo(x + 10, y - 46, x + 26, y - 56, x + 38, y - 50);
    c.lineTo(x + 52, y - 46);
    c.lineTo(x + 38, y - 40);
    c.bezierCurveTo(x + 30, y - 32, x + 22, y - 18, x + 22, y);
    c.bezierCurveTo(x + 22, y + 18, x + 8, y + 30, x - 24, y + 30);
    c.closePath();
  };
  const g = ctx.createLinearGradient(x - 20, y + 30, x + 30, y - 50);
  g.addColorStop(0, FIRE.edge);
  g.addColorStop(0.45, FIRE.body);
  g.addColorStop(1, FIRE.heart);
  ctx.fillStyle = g;
  body(ctx);
  ctx.fill();
  within(ctx, body, () => {
    // feathers of flame along its breast
    for (let i = 0; i < 8; i++) flameShape(ctx, x - 16 + i * 5, y + 28 - i * 6, 10, 22, [FIRE.edge, FIRE.body, FIRE.heart], -0.4);
    glowAt(ctx, x + 6, y - 14, 26, '#fff6d0', 0.55);
  });
  ctx.strokeStyle = rgba('#7a1a04', 0.7);
  ctx.lineWidth = 1.6;
  body(ctx);
  ctx.stroke();
  // the crest: three plumes of flame off the back of its head
  for (let i = 0; i < 3; i++) {
    ctx.save();
    ctx.translate(x + 26 - i * 4, y - 52 + i * 2);
    ctx.rotate(-0.9 - i * 0.35);
    flameShape(ctx, 0, 0, 9, 26 - i * 4, [FIRE.edge, FIRE.body, FIRE.heart], 0);
    ctx.restore();
  }
  // the beak and the eye
  ctx.fillStyle = '#ffe8a0';
  ctx.beginPath();
  ctx.moveTo(x + 44, y - 50);
  ctx.quadraticCurveTo(x + 58, y - 50, x + 56, y - 42);
  ctx.lineTo(x + 44, y - 43);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#7a3a04';
  ctx.lineWidth = 1;
  ctx.stroke();
  glowAt(ctx, x + 36, y - 48, 6, '#ffffff', 0.9);
  ctx.fillStyle = '#3a0a00';
  ctx.beginPath();
  ctx.arc(x + 37, y - 48, 1.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** A wing of flame: the kit's feathered wing in gold falling to red, a fire's glow on it. */
function fireWing(ctx: Ctx, r: R, side: 1 | -1): void {
  const sx = BIRD.x + side * 12;
  const sy = BIRD.y - 10;
  glowAt(ctx, sx + side * SPAN * 0.6, sy - SPAN * 0.4, SPAN * 0.9, FIRE.body, 0.3);
  apart(ctx, (g) => {
    wing(g, r, sx, sy, SPAN, side, 0.55, '#ffd060', { shade: '#d8301a', ink: '#7a1a04' });
    // burning: white-gold at the shoulder through orange to red at the tips
    g.globalCompositeOperation = 'source-atop';
    const f = g.createRadialGradient(sx, sy, 0, sx, sy, SPAN * 1.7);
    f.addColorStop(0, rgba(FIRE.heart, 0.55));
    f.addColorStop(0.45, rgba(FIRE.body, 0.55));
    f.addColorStop(1, rgba(FIRE.edge, 0.7));
    g.fillStyle = f;
    g.fillRect(sx - SPAN * 1.8, sy - SPAN * 1.8, SPAN * 3.6, SPAN * 3.6);
  });
}

export const PHOENIX_CARD: CardSceneSpec = {
  id: 'phoenix',
  frame: 'full',
  motion: 'tilt',
  focus: { x: 316, y: 118, r: 104 },
  budget: 5.5 * 1048576,
  layers: [
    {
      id: 'sky',
      depth: 1,
      draw(ctx, r) {
        nightSky(ctx, r, {
          stops: [
            [0, '#08061a'],
            [0.5, '#1c1236'],
            [0.82, '#3e2236'],
            [1, '#8a4030'],
          ],
          stars: 120,
          glow: '#ff8a40',
          glowA: 0.4,
        });
      },
    },
    {
      id: 'city',
      depth: 0.7,
      box: CITY,
      draw(ctx, r) {
        skyline(ctx, r, { tint: '#1a0e20', lights: 0.6, lit: [BIRD.x, BIRD.y + 60, FIRE.body, 0.35] });
      },
    },
    {
      id: 'table',
      depth: 0.4,
      box: { x: 0, y: TOP - 4, w: W, h: H - TOP + 4 },
      draw(ctx, r) {
        roofTable(ctx, r, MOUTH.x + 60, '#ffb070');
      },
    },
    {
      // the oven at the end of the table, roaring
      id: 'oven',
      depth: 0.36,
      box: { x: OVEN.x - OVEN.w / 2 - 20, y: OVEN.y - OVEN.h - 40, w: OVEN.w + 50, h: OVEN.h + 54 },
      draw(ctx, r) {
        oven(ctx, r);
      },
    },
    {
      // Flip-Flop Phil flinching from its fire, his toes alight, its light on his near side
      id: 'phil',
      depth: 0.24,
      box: { x: PHIL.x - 120, y: 0, w: 250, h: PHIL.y + 14 },
      draw(ctx, r) {
        groundShadow(ctx, PHIL.x + 8, PHIL.y - 2, PHIL.w * 0.44, 6, 0.55);
        footIn(ctx, 'flipflop', { ...STANCES.flinch, tilt: 0.16 }, PHIL.x, PHIL.y, PHIL.w, (c) => {
          warmSide(c, PHIL.x - 60, PHIL.y - 80, 90, 110, '#ffb060', 0.5);
          warmSide(c, PHIL.x + 70, PHIL.y - 50, 70, 110, '#1a0e20', 0.35);
        }, { rim: { from: [-1, -0.7], col: '#ffc880', a: 0.7 } });
        for (let i = 0; i < 4; i++) flameShape(ctx, PHIL.x - 44 + i * 18, PHIL.y - 16 - Math.abs(i - 1.5) * 4 - 18, 13, 20 + r() * 10, ['#ff5a10', '#ffa024', '#fff2b0'], -0.1);
        jolt(ctx, PHIL.x + 76, PHIL.y - 70, 16, -0.2, 3, '#ffd8b0');
      },
    },
    {
      // the wings of flame (sprites: they beat)
      id: 'wingL',
      depth: 0.2,
      motion: 'sprite',
      box: wingBox(BIRD.x - 12, BIRD.y - 10, SPAN, -1, 0.55),
      draw(ctx, r) {
        fireWing(ctx, r, -1);
      },
    },
    {
      id: 'wingR',
      depth: 0.2,
      motion: 'sprite',
      box: wingBox(BIRD.x + 12, BIRD.y - 10, SPAN, 1, 0.55),
      draw(ctx, r) {
        fireWing(ctx, r, 1);
      },
    },
    {
      // the phoenix itself (a sprite: it rises and sinks)
      id: 'bird',
      depth: 0.18,
      motion: 'sprite',
      box: { x: MOUTH.x - 40, y: BIRD.y - 90, w: BIRD.x + 90 - MOUTH.x + 40, h: MOUTH.y - BIRD.y + 120 },
      draw(ctx, r) {
        bird(ctx, r);
      },
    },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'full' }, 0.02, '#ffc090', 0.1, { ...SPLIT, cool: mix(SPLIT.cool, '#4a2a5a', 0.4) }),
  shade: cardVignette({ frame: 'full' }, 0.6, '#08040a', 0.42),
};

registerCardScene(PHOENIX_CARD, (k) => {
  const b = k.sprite('bird');
  const wl = k.sprite('wingL');
  const wr = k.sprite('wingR');
  wl.pivot = [BIRD.x - 12, BIRD.y - 10];
  wr.pivot = [BIRD.x + 12, BIRD.y - 10];
  const fx = liveAll(
    embersLive({ x: BIRD.x, y: BIRD.y + 30, w: 140, h: 120, n: 16, col: FIRE.body }),
    embersLive({ x: MOUTH.x, y: MOUTH.y - 10, w: 60, h: 90, n: 8 }),
    embersLive({ x: PHIL.x - 20, y: PHIL.y - 30, w: 60, h: 70, n: 6 }),
  );
  return {
    update(dt, t) {
      const y = Math.sin(t * 1.5) * 5;
      const beat = Math.sin(t * 3.4) * 0.2;
      b.y = y;
      wl.y = y;
      wr.y = y;
      wl.rotation = beat;
      wr.rotation = -beat;
      b.alpha = 0.92 + Math.sin(t * 11) * 0.08;
      fx.update(dt, k.calm);
    },
    draw(ctx, t) {
      fx.draw(ctx, t);
    },
  };
});
