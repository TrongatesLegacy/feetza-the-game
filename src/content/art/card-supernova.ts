// Supernova's card (Legendary: full art, layered, tilting). The roof terrace by night (cardSky.ts): over the city a
// star has blown itself apart, a white-hot heart with long gold spikes inside a ragged shell of fire, and its blast
// wave comes down on the table as a gold ring rolling out, throwing the feet back off their feet: Sunburnt Sue near,
// Clumsy Clara further off (a foot dying can burst like a star, knocking the feet round it far back). Far to near:
// the sky (depth 1), the nova (a sprite: it pulses), its rays, the city lit gold, the table and the pizza, the ring (a
// sprite: it rolls out), Clara, Sue (depth 0.26). Twinkles round the star, motes in its light.

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { liveAll, motesLive, twinkles } from '../../art/scene/cardLive';
import { shockRing } from '../../art/scene/fx';
import { SPLIT, glowAt, groundShadow } from '../../art/scene/kit';
import { rays } from '../../art/scene/sky';
import { nova } from '../../art/scene/space';
import { STANCES } from '../../art/style/figure';
import { mix } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';
import { footIn, jolt, pizzaOnTable } from './cardBits';
import { CITY, H, TOP, W, nightSky, roofTable, skyline } from './cardSky';
import { warmSide } from './cardShop';

const STAR = { x: 250, y: 76, r: 50 };
const SUE = { x: 374, y: 196, w: 126 };
const CLARA = { x: 96, y: 190, w: 90 };
const PIE = { x: 240, y: 198, w: 140 };
const GOLD = '#ffd040';

export const SUPERNOVA_CARD: CardSceneSpec = {
  id: 'supernova',
  frame: 'full',
  motion: 'tilt',
  focus: { x: 312, y: 118, r: 100 },
  budget: 6 * 1048576,
  layers: [
    {
      id: 'sky',
      depth: 1,
      draw(ctx, r) {
        nightSky(ctx, r, {
          stops: [
            [0, '#06061a'],
            [0.5, '#1a1640'],
            [0.82, '#3a2a50'],
            [1, '#7a4a48'],
          ],
          stars: 150,
          glow: '#e0a050',
        });
      },
    },
    {
      // the star's rays fanning over the sky (light: they turn a little)
      id: 'rays',
      depth: 0.9,
      motion: 'sprite',
      blend: 'lighter',
      box: { x: STAR.x - 230, y: STAR.y - 230, w: 460, h: 460 },
      draw(ctx, r) {
        rays(ctx, r, STAR.x, STAR.y, 18, 226, '#ffe08a', 0.32, Math.PI * 2, 0);
      },
    },
    {
      // the nova (a sprite of light: it pulses)
      id: 'nova',
      depth: 0.85,
      motion: 'sprite',
      blend: 'lighter',
      box: { x: STAR.x - STAR.r * 2.5, y: STAR.y - STAR.r * 2.5, w: STAR.r * 5, h: STAR.r * 5 },
      draw(ctx, r) {
        nova(ctx, r, STAR.x, STAR.y, STAR.r);
      },
    },
    {
      id: 'city',
      depth: 0.7,
      box: CITY,
      draw(ctx, r) {
        skyline(ctx, r, { tint: '#16102a', lights: 0.6, lit: [STAR.x, STAR.y + 60, GOLD, 0.35] });
      },
    },
    {
      id: 'table',
      depth: 0.4,
      box: { x: 0, y: TOP - 4, w: W, h: H - TOP + 4 },
      draw(ctx, r) {
        roofTable(ctx, r, STAR.x, '#ffe0a0');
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
      // the blast wave on the table (light: it rolls out)
      id: 'ring',
      depth: 0.34,
      motion: 'sprite',
      blend: 'lighter',
      box: { x: PIE.x - 300, y: PIE.y - 60, w: 600, h: 110 },
      draw(ctx) {
        shockRing(ctx, PIE.x, PIE.y, 260, 42, GOLD, 0.85);
        shockRing(ctx, PIE.x, PIE.y, 160, 26, mix(GOLD, '#ffffff', 0.4), 0.45);
        glowAt(ctx, PIE.x, PIE.y, 140, GOLD, 0.2, 0.25);
      },
    },
    {
      // Clumsy Clara, further off, thrown back the other way
      id: 'clara',
      depth: 0.34,
      box: { x: CLARA.x - 100, y: 0, w: 200, h: CLARA.y + 12 },
      draw(ctx) {
        groundShadow(ctx, CLARA.x + 10, CLARA.y + 2, CLARA.w * 0.36, 4, 0.4);
        footIn(ctx, 'clara', { ...STANCES.thrown, tilt: -0.34, lift: 26 }, CLARA.x, CLARA.y, CLARA.w, (c) => {
          warmSide(c, CLARA.x + 40, CLARA.y - 70, 60, 90, '#ffe0a0', 0.45);
        }, { rim: { from: [1, -0.6], col: '#fff0c0', a: 0.6 } });
        jolt(ctx, CLARA.x + 56, CLARA.y - 60, 14, -0.3, 3, '#fff0c0');
      },
    },
    {
      // Sunburnt Sue, near, thrown back off the cloth, the star's gold light on her near side
      id: 'sue',
      depth: 0.26,
      box: { x: SUE.x - 120, y: 0, w: 270, h: SUE.y + 14 },
      draw(ctx) {
        groundShadow(ctx, SUE.x - 4, SUE.y + 2, SUE.w * 0.4, 5, 0.45);
        footIn(ctx, 'sue', { ...STANCES.thrown, tilt: 0.32, lift: 28 }, SUE.x, SUE.y, SUE.w, (c) => {
          warmSide(c, SUE.x - 60, SUE.y - 80, 90, 100, '#ffe8b0', 0.45);
          warmSide(c, SUE.x + 70, SUE.y - 50, 70, 110, '#16102a', 0.35);
        }, { rim: { from: [-1, -0.6], col: '#fff0c0', a: 0.7 } });
        jolt(ctx, SUE.x - 84, SUE.y - 76, 18, Math.PI + 0.25, 3, '#fff0c0');
      },
    },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'full' }, 0.03, '#ffe0b0', 0.08, SPLIT),
  shade: cardVignette({ frame: 'full' }, 0.62, '#06040a', 0.42),
};

registerCardScene(SUPERNOVA_CARD, (k) => {
  const nv = k.sprite('nova');
  const ray = k.sprite('rays');
  const ring = k.sprite('ring');
  nv.pivot = [STAR.x, STAR.y];
  ray.pivot = [STAR.x, STAR.y];
  ring.pivot = [PIE.x, PIE.y];
  const fx = liveAll(
    twinkles({ x: STAR.x, y: STAR.y, rx: 70, ry: 70, every: [0.12, 0.3], size: [3, 7] }),
    motesLive({ box: { x: 0, y: 0, w: W, h: TOP }, n: 16, col: '#ffe8b0', lit: (x, y) => Math.max(0, 1 - Math.hypot(x - STAR.x, y - STAR.y) / 260) }),
  );
  return {
    update(dt, t) {
      const p = Math.sin(t * 2.6) * 0.5 + 0.5;
      nv.scaleX = 0.95 + p * 0.08;
      nv.scaleY = 0.95 + p * 0.08;
      nv.alpha = 0.85 + p * 0.15;
      ray.rotation = Math.sin(t * 0.3) * 0.08;
      const u = (t * 0.5) % 1;
      ring.scaleX = 0.7 + u * 0.4;
      ring.scaleY = 0.7 + u * 0.4;
      ring.alpha = Math.sin(u * Math.PI) * 0.9 + 0.1;
      fx.update(dt, k.calm);
    },
    draw(ctx, t) {
      fx.draw(ctx, t);
    },
  };
});
