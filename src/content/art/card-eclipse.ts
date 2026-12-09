// Total Eclipse's card (Legendary: full art, layered, tilting). The roof terrace by night (cardSky.ts): the moon has
// slid over the sun, and in the sudden dark its corona blazes violet-white over the city, the diamond ring's last bead
// of sun on its edge. The eclipse slams down on everything at once: a violet shock ring rolls out across the table
// from under it, and both feet on the terrace, Toe-Sock Tina near and Sunburnt Sue further off, are struck and stunned,
// stars circling over them (every foot hurt and stunned). Far to near: the sky and the city (depth 1), the corona (a
// sprite: it breathes), the moon, the table, the pizza, the ring (a sprite: it pulses out), Sue, Tina (depth 0.28).
// The stars circle, the corona breathes and turns, twinkles round the bead.

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { liveAll, twinkles } from '../../art/scene/cardLive';
import { dizzy, shockRing } from '../../art/scene/fx';
import { SPLIT, glowAt, groundShadow } from '../../art/scene/kit';
import { eclipse } from '../../art/scene/space';
import { STANCES } from '../../art/style/figure';
import { mix } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';
import { footIn, jolt, pizzaOnTable } from './cardBits';
import { CITY, H, TOP, W, nightSky, roofTable, skyline } from './cardSky';
import { warmSide } from './cardShop';

const SUN = { x: 250, y: 74, r: 34 };
const BEAD = -2.25;
const TINA = { x: 372, y: 200, w: 124 };
const SUE = { x: 104, y: 194, w: 92 };
const PIE = { x: 244, y: 196, w: 150 };
const VIOLET = '#a87aff';

export const ECLIPSE_CARD: CardSceneSpec = {
  id: 'eclipse',
  frame: 'full',
  motion: 'tilt',
  focus: { x: 312, y: 118, r: 100 },
  budget: 5.5 * 1048576,
  layers: [
    {
      // the sky gone dark at midday's eclipse, violet at the horizon, the city's lights coming on under it
      id: 'sky',
      depth: 1,
      draw(ctx, r) {
        nightSky(ctx, r, {
          stops: [
            [0, '#06041a'],
            [0.5, '#1a1240'],
            [0.82, '#3a2a6a'],
            [1, '#6a4a7a'],
          ],
          stars: 110,
          glow: '#b07ac8',
        });
      },
    },
    {
      // the corona (light: it breathes and turns)
      id: 'corona',
      depth: 0.8,
      motion: 'sprite',
      blend: 'lighter',
      box: { x: SUN.x - SUN.r * 5, y: SUN.y - SUN.r * 5, w: SUN.r * 10, h: SUN.r * 10 },
      draw(ctx, r) {
        eclipse(ctx, r, SUN.x, SUN.y, SUN.r, { corona: '#ece4ff', part: 'corona' });
      },
    },
    {
      // the moon's black disc over it, the last bead of sun on its edge
      id: 'moon',
      depth: 0.8,
      box: { x: SUN.x - SUN.r * 2, y: SUN.y - SUN.r * 2, w: SUN.r * 4, h: SUN.r * 4 },
      draw(ctx, r) {
        eclipse(ctx, r, SUN.x, SUN.y, SUN.r, { bead: BEAD, part: 'disc' });
      },
    },
    {
      // the city under it, its lights coming on, the corona's light on its roofs
      id: 'city',
      depth: 0.7,
      box: CITY,
      draw(ctx, r) {
        skyline(ctx, r, { tint: '#140e30', lights: 0.7, lit: [SUN.x, SUN.y + 60, VIOLET, 0.3] });
      },
    },
    {
      id: 'table',
      depth: 0.4,
      box: { x: 0, y: TOP - 4, w: W, h: H - TOP + 4 },
      draw(ctx, r) {
        roofTable(ctx, r, PIE.x, '#d8c8ff');
      },
    },
    {
      id: 'pie',
      depth: 0.36,
      box: { x: PIE.x - PIE.w * 0.6, y: PIE.y - 40, w: PIE.w * 1.2, h: 70 },
      draw(ctx) {
        pizzaOnTable(ctx, 'pepperoni', PIE.x, PIE.y, PIE.w, 0.3);
      },
    },
    {
      // the eclipse's slam: a violet shock ring rolling out across the table (light: it pulses out)
      id: 'ring',
      depth: 0.34,
      motion: 'sprite',
      blend: 'lighter',
      box: { x: PIE.x - 290, y: PIE.y - 60, w: 580, h: 110 },
      draw(ctx) {
        shockRing(ctx, PIE.x, PIE.y, 250, 40, VIOLET, 0.85);
        shockRing(ctx, PIE.x, PIE.y, 150, 24, mix(VIOLET, '#ffffff', 0.4), 0.5);
        glowAt(ctx, PIE.x, PIE.y, 120, VIOLET, 0.25, 0.25);
      },
    },
    {
      // Sunburnt Sue, further off, struck and stunned
      id: 'sue',
      depth: 0.34,
      box: { x: SUE.x - 90, y: 0, w: 180, h: SUE.y + 12 },
      draw(ctx) {
        groundShadow(ctx, SUE.x + 6, SUE.y - 2, SUE.w * 0.42, 5, 0.55);
        footIn(ctx, 'sue', { ...STANCES.struck, tilt: -0.12 }, SUE.x, SUE.y, SUE.w, (c) => {
          warmSide(c, SUE.x + 40, SUE.y - 50, 60, 80, '#d8c0ff', 0.35);
        }, { rim: { from: [1, -0.6], col: '#e0d0ff', a: 0.55 } });
      },
    },
    {
      // Toe-Sock Tina, near, struck by the slam and stunned, the corona's light on her near side
      id: 'tina',
      depth: 0.28,
      box: { x: TINA.x - 120, y: 0, w: 240, h: TINA.y + 14 },
      draw(ctx) {
        groundShadow(ctx, TINA.x + 8, TINA.y - 2, TINA.w * 0.45, 6, 0.6);
        footIn(ctx, 'tina', { ...STANCES.struck, tilt: 0.12 }, TINA.x, TINA.y, TINA.w, (c) => {
          warmSide(c, TINA.x - 50, TINA.y - 60, 80, 100, '#e8dcff', 0.4);
          warmSide(c, TINA.x + 60, TINA.y - 50, 70, 110, '#140e30', 0.35);
        }, { rim: { from: [-1, -0.7], col: '#efe4ff', a: 0.6 } });
        jolt(ctx, TINA.x + 72, TINA.y - 64, 16, -0.2, 3, '#e8dcff');
      },
    },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'full' }, 0.04, '#c8b0ff', 0.1, { ...SPLIT, warm: mix(SPLIT.warm, '#e0c8ff', 0.6) }),
  shade: cardVignette({ frame: 'full' }, 0.62, '#06040e', 0.42),
};

registerCardScene(ECLIPSE_CARD, (k) => {
  const cor = k.sprite('corona');
  const ring = k.sprite('ring');
  cor.pivot = [SUN.x, SUN.y];
  ring.pivot = [PIE.x, PIE.y];
  const bx = SUN.x + Math.cos(BEAD) * SUN.r;
  const by = SUN.y + Math.sin(BEAD) * SUN.r;
  const fx = liveAll(twinkles({ x: bx, y: by, rx: 14, ry: 14, every: [0.3, 0.6], size: [4, 9], col: '#fff6e0' }));
  return {
    update(dt, t) {
      cor.rotation = t * 0.05;
      cor.alpha = 0.85 + Math.sin(t * 1.6) * 0.15;
      // the ring rolls out and fades, again and again
      const u = (t * 0.45) % 1;
      ring.scaleX = 0.7 + u * 0.4;
      ring.scaleY = 0.7 + u * 0.4;
      ring.alpha = Math.sin(u * Math.PI) * 0.9 + 0.1;
      fx.update(dt, k.calm);
    },
    draw(ctx, t) {
      dizzy(ctx, TINA.x + 6, TINA.y - 118, 30, 3, t * 2.4);
      dizzy(ctx, SUE.x + 2, SUE.y - 92, 22, 3, -t * 2.1 + 1);
      fx.draw(ctx, t);
    },
  };
});
