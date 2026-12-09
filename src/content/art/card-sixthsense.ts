// Sixth Sense's card (Legendary: full art, layered, tilting). The Trattoria by night, the tables cleared but one: a
// great violet eye has opened in the dark over it and sees what is coming. Sweaty Sock hangs poised over the pizza,
// about to stomp, and the eye has marked him: he glows red, and a red target rings the pizza under him (feet about to
// stomp glow red and take more damage). Far to near: the dark room (depth 1), the eye (a sprite: it looks and
// glows), its gaze, the table, the pizza and the target (a sprite: it throbs), the sock and its red glow (depth 0.2).
// Motes drift in the eye's light, the red glow throbs.

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { liveAll, motesLive } from '../../art/scene/cardLive';
import { seeingEye } from '../../art/scene/divine';
import { SPLIT, glowAt } from '../../art/scene/kit';
import { STANCES } from '../../art/style/figure';
import { type Ctx, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';
import { footIn, patch, pizzaOnTable } from './cardBits';
import { H, TOP, W, checkTable, room } from './cardShop';

const EYE = { x: 136, y: 76, w: 128 };
const PIE = { x: 318, y: 194, w: 172 };
const SOCK = { x: 330, y: 176, w: 120 };
const RED = '#ff2a3a';
const VIOLET = '#9a6af0';

/** The target ringing the pizza: two red rings in its perspective, ticks, a cross. */
function target(ctx: Ctx): void {
  const { x, y, w } = PIE;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = rgba(RED, 0.9);
  ctx.lineWidth = 3;
  for (const k of [0.6, 0.38]) {
    ctx.beginPath();
    ctx.ellipse(x, y, w * k, w * k * 0.3, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.lineWidth = 2.4;
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * w * 0.5, y + Math.sin(a) * w * 0.15);
    ctx.lineTo(x + Math.cos(a) * w * 0.72, y + Math.sin(a) * w * 0.216);
    ctx.stroke();
  }
  glowAt(ctx, x, y, w * 0.6, RED, 0.25, 0.3);
  ctx.restore();
}

export const SIXTH_SENSE_CARD: CardSceneSpec = {
  id: 'sixthsense',
  frame: 'full',
  motion: 'tilt',
  focus: { x: 270, y: 116, r: 108 },
  budget: 5 * 1048576,
  layers: [
    {
      // the dining room by night, cold and dark
      id: 'room',
      depth: 1,
      draw(ctx) {
        room(ctx, 'trattoria', { x: 1060, y: 280, w: 640, h: 690 }, '#2a2440');
        glowAt(ctx, EYE.x, EYE.y, 220, VIOLET, 0.2);
      },
    },
    {
      // the eye's gaze: a soft violet beam down onto the foot (light)
      id: 'gaze',
      depth: 0.75,
      box: { x: EYE.x - 40, y: EYE.y - 30, w: SOCK.x + 60 - EYE.x + 40, h: SOCK.y - EYE.y + 40 },
      draw(ctx) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const g = ctx.createLinearGradient(EYE.x, EYE.y, SOCK.x, SOCK.y - 60);
        g.addColorStop(0, rgba(VIOLET, 0.35));
        g.addColorStop(1, rgba(VIOLET, 0.04));
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(EYE.x + 10, EYE.y - 12);
        ctx.lineTo(SOCK.x + 50, SOCK.y - 120);
        ctx.lineTo(SOCK.x + 40, SOCK.y - 10);
        ctx.lineTo(EYE.x + 10, EYE.y + 14);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      },
    },
    {
      // the eye, opened in the dark (a sprite: it glows and looks)
      id: 'eye',
      depth: 0.7,
      motion: 'sprite',
      box: { x: EYE.x - EYE.w, y: EYE.y - EYE.w * 0.7, w: EYE.w * 2, h: EYE.w * 1.4 },
      draw(ctx) {
        seeingEye(ctx, EYE.x, EYE.y, EYE.w, VIOLET, { lookX: 0.6, lookY: 0.4 });
      },
    },
    {
      id: 'table',
      depth: 0.4,
      box: { x: 0, y: TOP - 4, w: W, h: H - TOP + 4 },
      draw(ctx, r) {
        checkTable(ctx, r, PIE.x, { a: '#a82838', b: '#e8dcd0' });
        glowAt(ctx, PIE.x, (TOP + 206) / 2, 160, RED, 0.22, 0.18);
      },
    },
    {
      // the pizza under him
      id: 'pie',
      depth: 0.36,
      box: { x: PIE.x - PIE.w * 0.62, y: PIE.y - 40, w: PIE.w * 1.24, h: 70 },
      draw(ctx) {
        pizzaOnTable(ctx, 'pepperoni', PIE.x, PIE.y, PIE.w, 0.3);
      },
    },
    {
      // the red target ringing it (light: it throbs)
      id: 'target',
      depth: 0.34,
      motion: 'sprite',
      blend: 'lighter',
      box: { x: PIE.x - PIE.w * 0.8, y: PIE.y - PIE.w * 0.3, w: PIE.w * 1.6, h: PIE.w * 0.6 },
      draw(ctx) {
        target(ctx);
      },
    },
    {
      // Sweaty Sock poised to stomp, marked: a red glow round him and on him
      id: 'sock',
      depth: 0.2,
      box: { x: SOCK.x - 130, y: 0, w: 260, h: SOCK.y + 30 },
      draw(ctx) {
        footIn(ctx, 'sock', STANCES.poised, SOCK.x, SOCK.y, SOCK.w, (c) => {
          patch(c, SOCK.x, SOCK.y - 50, 90, 80, RED, 0.35);
        }, { glow: { col: RED, a: 0.85, r: 16 }, rim: { from: [-1, -0.4], col: '#d8c0ff', a: 0.45 } });
      },
    },
    {
      // the red glow round him, throbbing (light, live only)
      id: 'redglow',
      depth: 0.2,
      motion: 'sprite',
      blend: 'lighter',
      box: { x: SOCK.x - 120, y: SOCK.y - 190, w: 240, h: 220 },
      draw(ctx) {
        glowAt(ctx, SOCK.x, SOCK.y - 60, 110, RED, 0.35, 1.2);
      },
    },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'full' }, 0.04, '#d8c8ff', 0.08, SPLIT),
  shade: cardVignette({ frame: 'full' }, 0.65, '#06040c', 0.4),
};

registerCardScene(SIXTH_SENSE_CARD, (k) => {
  const eye = k.sprite('eye');
  const tg = k.sprite('target');
  const glow = k.sprite('redglow');
  eye.pivot = [EYE.x, EYE.y];
  tg.pivot = [PIE.x, PIE.y];
  const fx = liveAll(motesLive({ box: { x: EYE.x - 40, y: EYE.y - 40, w: SOCK.x - EYE.x + 60, h: 160 }, n: 16, col: '#d8c0ff', lit: (x, y) => Math.max(0, 1 - Math.abs(y - (EYE.y + ((x - EYE.x) / (SOCK.x - EYE.x)) * (SOCK.y - 60 - EYE.y))) / 40) }));
  return {
    update(dt, t) {
      eye.scaleX = eye.scaleY = 1 + Math.sin(t * 1.6) * 0.03;
      eye.y = Math.sin(t * 1.1) * 3;
      tg.alpha = 0.75 + Math.sin(t * 4) * 0.25;
      tg.scaleX = tg.scaleY = 1 + Math.sin(t * 4) * 0.03;
      glow.alpha = 0.6 + Math.sin(t * 4) * 0.4;
      fx.update(dt, k.calm);
    },
    draw(ctx, t) {
      fx.draw(ctx, t);
    },
  };
});
