// Pizza Angel's card (Legendary: full art, layered, tilting). Nonna's back room by night: a pizza lies stomped flat on
// the checked table, and out of it, up a shaft of light from above, rises its angel: the same pizza whole again, cut
// in four, a halo over it and white wings spread (the next pizza destroyed rises again with 4 slices). Baby Toes, who
// stomped it, flinches back from the light. Far to near: the pantry (depth 1), the shaft of light, the table and the
// flattened pie, Baby Toes, the wings, the angel pizza, its halo (depth 0.1). The angel rises and sinks, its wings
// beat, the halo breathes, feathers drift down, motes turn in the light, sparkles round it.

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { fallingLive, liveAll, motesLive, twinkles } from '../../art/scene/cardLive';
import { feather, halo, wing, wingBox } from '../../art/scene/divine';
import { splat } from '../../art/scene/fx';
import { SPLIT, glowAt, groundShadow } from '../../art/scene/kit';
import { STANCES } from '../../art/style/figure';
import { type Ctx, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';
import { apart, footIn, jolt, pizzaDisc, pizzaOnTable } from './cardBits';
import { H, TOP, W, checkTable, room, spot, warmSide } from './cardShop';

const FLAT = { x: 240, y: 194, w: 190 };
const ANGEL = { x: 236, y: 108, w: 132 };
const BABY = { x: 392, y: 198, w: 112 };
/** The wings' shoulders (either side of the angel pie) and their span. */
const SHOULDER = 58;
const SPAN = 100;

/** The angel pie: the pizza seen tilted towards us, cut in four, glowing white-gold at its edge. */
function angelPie(ctx: Ctx): void {
  const { x, y, w } = ANGEL;
  glowAt(ctx, x, y, w * 1.1, '#fff0b0', 0.5);
  pizzaDisc(ctx, 'margherita', x, y, w, 0.5);
  // the four cuts
  ctx.save();
  ctx.strokeStyle = rgba('#5a2a10', 0.55);
  ctx.lineWidth = 1.8;
  for (const a of [0.3, 0.3 + Math.PI / 2]) {
    ctx.beginPath();
    ctx.moveTo(x - Math.cos(a) * w * 0.44, y - Math.sin(a) * w * 0.22);
    ctx.lineTo(x + Math.cos(a) * w * 0.44, y + Math.sin(a) * w * 0.22);
    ctx.stroke();
  }
  // made of light: a white-gold wash and a bright rim
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createRadialGradient(x - w * 0.15, y - w * 0.12, 0, x, y, w * 0.6);
  g.addColorStop(0, rgba('#fff8d8', 0.4));
  g.addColorStop(1, rgba('#ffd870', 0.05));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(x, y, w * 0.5, w * 0.25, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = rgba('#fff6d0', 0.7);
  ctx.lineWidth = 2.2;
  ctx.stroke();
  ctx.restore();
}

/** The pizza stomped flat: squashed wide and thin, its toppings smeared, sauce splatted out round it. */
function flatPie(ctx: Ctx, r: () => number): void {
  const { x, y, w } = FLAT;
  splat(ctx, r, x + 40, y + 4, 16, '#b8281a', 0.2);
  splat(ctx, r, x - 58, y + 6, 12, '#b8281a', Math.PI - 0.1);
  // the pie on a canvas of its own, pressed flatter and wider, a footprint pressed into it
  apart(ctx, (g) => {
    pizzaOnTable(g, 'margherita', x, y, w, 0.2);
    g.globalCompositeOperation = 'source-atop';
    g.fillStyle = rgba('#3a1008', 0.35);
    g.beginPath();
    g.ellipse(x + 4, y - 1, w * 0.2, w * 0.05, 0.05, 0, Math.PI * 2);
    g.fill();
    for (let i = 0; i < 5; i++) {
      g.beginPath();
      g.ellipse(x - w * 0.14 + i * w * 0.07, y - w * 0.06, w * 0.022, w * 0.012, 0, 0, Math.PI * 2);
      g.fill();
    }
  });
}

export const ANGEL_CARD: CardSceneSpec = {
  id: 'angel',
  frame: 'full',
  motion: 'tilt',
  focus: { x: 302, y: 122, r: 100 },
  budget: 5.25 * 1048576,
  layers: [
    {
      // Nonna's back room at night: the shelves, dark and cool, out of focus
      id: 'room',
      depth: 1,
      draw(ctx) {
        room(ctx, 'nonna', { x: 560, y: 120, w: 660, h: 700 }, '#3a3450');
      },
    },
    {
      // the shaft of light from above onto the table (light: it adds)
      id: 'shaft',
      depth: 0.7,
      motion: 'sprite',
      blend: 'lighter',
      box: { x: ANGEL.x - 190, y: 0, w: 380, h: 212 },
      draw(ctx, r) {
        spot(ctx, r, ANGEL.x, 204, 280, '#fff2c8', 0.42);
      },
    },
    {
      id: 'table',
      depth: 0.4,
      box: { x: 0, y: TOP - 4, w: W, h: H - TOP + 4 },
      draw(ctx, r) {
        checkTable(ctx, r, ANGEL.x);
        glowAt(ctx, ANGEL.x, (TOP + 206) / 2, 150, '#fff4d0', 0.35, 0.15);
      },
    },
    {
      // the pizza stomped flat where it lay
      id: 'flat',
      depth: 0.36,
      box: { x: FLAT.x - FLAT.w * 0.62 - 50, y: FLAT.y - 40, w: FLAT.w * 1.24 + 110, h: 70 },
      draw(ctx, r) {
        flatPie(ctx, r);
      },
    },
    {
      // Baby Toes flinching back from the light, a jolt beside them, the shaft's light on their near side
      id: 'baby',
      depth: 0.32,
      box: { x: BABY.x - 120, y: 0, w: 240, h: BABY.y + 14 },
      draw(ctx) {
        groundShadow(ctx, BABY.x + 6, BABY.y - 2, BABY.w * 0.4, 6, 0.55);
        footIn(ctx, 'baby', { ...STANCES.flinch, tilt: 0.14 }, BABY.x, BABY.y, BABY.w, (c) => {
          warmSide(c, BABY.x - 56, BABY.y - 70, 80, 100, '#fff0c8', 0.45);
          // (the far side in the room's cool dark, so the pale foot holds its shape)
          warmSide(c, BABY.x + 60, BABY.y - 60, 70, 110, '#3a3050', 0.35);
        }, { rim: { from: [-1, -0.4], col: '#fff4d0', a: 0.6 } });
        jolt(ctx, BABY.x - 70, BABY.y - 70, 18, Math.PI + 0.3, 3, '#f4ecd8');
      },
    },
    {
      // the left wing (a sprite: it beats)
      id: 'wingL',
      depth: 0.16,
      motion: 'sprite',
      box: wingBox(ANGEL.x - SHOULDER, ANGEL.y - 4, SPAN, -1, 0.4),
      draw(ctx, r) {
        wing(ctx, r, ANGEL.x - SHOULDER, ANGEL.y - 4, SPAN, -1, 0.4);
      },
    },
    {
      id: 'wingR',
      depth: 0.16,
      motion: 'sprite',
      box: wingBox(ANGEL.x + SHOULDER, ANGEL.y - 4, SPAN, 1, 0.4),
      draw(ctx, r) {
        wing(ctx, r, ANGEL.x + SHOULDER, ANGEL.y - 4, SPAN, 1, 0.4);
      },
    },
    {
      // the angel pie (a sprite: it rises and sinks)
      id: 'angel',
      depth: 0.12,
      motion: 'sprite',
      box: { x: ANGEL.x - 150, y: ANGEL.y - 150, w: 300, h: 300 },
      draw(ctx) {
        angelPie(ctx);
      },
    },
    {
      // its halo (a sprite of light: it rises with it and breathes)
      id: 'halo',
      depth: 0.1,
      motion: 'sprite',
      blend: 'lighter',
      box: { x: ANGEL.x - 80, y: ANGEL.y - 112, w: 160, h: 80 },
      draw(ctx) {
        halo(ctx, ANGEL.x, ANGEL.y - 72, 88, 0.3);
      },
    },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'full' }, 0.04, '#e8d8ff', 0.08, SPLIT),
  shade: cardVignette({ frame: 'full' }, 0.6, '#08060e', 0.42),
};

registerCardScene(ANGEL_CARD, (k) => {
  const pie = k.sprite('angel');
  const wl = k.sprite('wingL');
  const wr = k.sprite('wingR');
  const shaft = k.sprite('shaft');
  const hal = k.sprite('halo');
  wl.pivot = [ANGEL.x - SHOULDER, ANGEL.y - 4];
  wr.pivot = [ANGEL.x + SHOULDER, ANGEL.y - 4];
  const fx = liveAll(
    twinkles({ x: ANGEL.x, y: ANGEL.y - 20, rx: 120, ry: 70, every: [0.15, 0.4], size: [2.5, 6], follow: () => [pie.x, pie.y] }),
    motesLive({ box: { x: ANGEL.x - 130, y: 0, w: 260, h: 200 }, n: 18, lit: (x, y) => 1 - Math.min(1, Math.abs(x - ANGEL.x) / (40 + y * 0.6)) }),
    fallingLive({ box: { x: ANGEL.x - 150, y: 30, w: 300, h: 170 }, n: 5, v: [14, 26], size: [9, 14], fade: 0.25, draw: (c, s, spin) => feather(c, 0, 0, s, spin * 0.4 + 0.8) }),
  );
  return {
    update(dt, t) {
      const y = Math.sin(t * 1.2) * 6;
      const beat = Math.sin(t * 3.2) * 0.16;
      pie.y = y;
      hal.y = y;
      hal.alpha = 0.8 + Math.sin(t * 2.4) * 0.2;
      wl.y = y;
      wr.y = y;
      wl.rotation = beat;
      wr.rotation = -beat;
      shaft.alpha = 0.9 + Math.sin(t * 1.7) * 0.08;
      fx.update(dt, k.calm);
    },
    draw(ctx, t) {
      fx.draw(ctx, t);
    },
  };
});
