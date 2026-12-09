// Black Hole's card (Legendary: full art, layered, tilting). The roof terrace by night (cardSky.ts): a black hole has
// opened in the sky over the city, its accretion disc blazing orange round a shadow blacker than the night, the far
// side of the disc bent up over it. It drags the toughest feet up off the table towards it: Stinky Stan, near,
// stretched long and tipping into its pull, and Hairy Harold further off, lifted off the cloth (the three toughest
// feet take ten times the damage, every foot stunned). Far to near: the sky (depth 1), the hole (a sprite: its disc
// flickers), the city, the table and the pizza, Harold (a sprite: he's lifted and sinks), Stan (a sprite, depth
// 0.26). Motes spiral in to it, streaks of its pull, the feet bob in its grip.

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { liveAll, spiralLive } from '../../art/scene/cardLive';
import { SPLIT, glowAt, groundShadow } from '../../art/scene/kit';
import { blackHole } from '../../art/scene/space';
import { STANCES, type Stance } from '../../art/style/figure';
import { type Ctx, mix, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';
import { footIn, pizzaOnTable } from './cardBits';
import { CITY, H, TOP, W, nightSky, roofTable, skyline } from './cardSky';
import { warmSide } from './cardShop';

const HOLE = { x: 244, y: 78, r: 31 };
const STAN = { x: 374, y: 196, w: 124 };
const HAROLD = { x: 100, y: 186, w: 90 };
const PIE = { x: 248, y: 198, w: 140 };
const DISC = '#ffa040';

/** Pulled towards the hole (up and to the left): stretched long, tipped into it, toes flung open, off the cloth. */
const PULLED: Stance = { ...STANCES.thrown, tilt: -0.3, sx: 0.9, sy: 1.12, lift: 30 };

/** The streaks of its pull: thin lines of light from round a foot towards the hole. */
function pull(ctx: Ctx, x: number, y: number, n: number, spread: number): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const ox = x + (i / (n - 1) - 0.5) * spread;
    const oy = y + Math.sin(i * 2.1) * 12;
    const ex = ox + (HOLE.x - ox) * 0.38;
    const ey = oy + (HOLE.y - oy) * 0.38;
    const g = ctx.createLinearGradient(ox, oy, ex, ey);
    g.addColorStop(0, rgba('#ffd8a0', 0));
    g.addColorStop(1, rgba('#ffd8a0', 0.45));
    ctx.strokeStyle = g;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(ox, oy);
    ctx.lineTo(ex, ey);
    ctx.stroke();
  }
  ctx.restore();
}

export const BLACK_HOLE_CARD: CardSceneSpec = {
  id: 'blackhole',
  frame: 'full',
  motion: 'tilt',
  focus: { x: 310, y: 116, r: 102 },
  budget: 5.25 * 1048576,
  layers: [
    {
      id: 'sky',
      depth: 1,
      draw(ctx, r) {
        nightSky(ctx, r, {
          stops: [
            [0, '#040410'],
            [0.5, '#10122e'],
            [0.82, '#2a1e3a'],
            [1, '#5a3030'],
          ],
          stars: 160,
          glow: '#c86a3a',
        });
      },
    },
    {
      // the hole and its disc (a sprite: the disc flickers)
      id: 'hole',
      depth: 0.85,
      motion: 'sprite',
      box: { x: HOLE.x - HOLE.r * 4, y: HOLE.y - HOLE.r * 4, w: HOLE.r * 8, h: HOLE.r * 8 },
      draw(ctx, r) {
        blackHole(ctx, r, HOLE.x, HOLE.y, HOLE.r, { tilt: 0.22, spin: -0.14 });
      },
    },
    {
      // the city under it, the disc's light on its roofs
      id: 'city',
      depth: 0.7,
      box: CITY,
      draw(ctx, r) {
        skyline(ctx, r, { tint: '#120e22', lights: 0.6, lit: [HOLE.x, HOLE.y + 70, DISC, 0.3] });
      },
    },
    {
      id: 'table',
      depth: 0.4,
      box: { x: 0, y: TOP - 4, w: W, h: H - TOP + 4 },
      draw(ctx, r) {
        roofTable(ctx, r, HOLE.x, '#ffc890');
      },
    },
    {
      // the pizza, its toppings lifting towards the hole
      id: 'pie',
      depth: 0.36,
      box: { x: PIE.x - PIE.w * 0.6, y: PIE.y - 60, w: PIE.w * 1.2, h: 90 },
      draw(ctx) {
        pizzaOnTable(ctx, 'pepperoni', PIE.x, PIE.y, PIE.w, 0.3);
        for (const [dx, dy, s] of [
          [-20, -26, 7],
          [8, -40, 6],
          [-6, -54, 5],
        ] as const) {
          ctx.fillStyle = '#b8281a';
          ctx.beginPath();
          ctx.ellipse(PIE.x + dx, PIE.y + dy, s, s * 0.7, 0.4, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = rgba('#ffb0a0', 0.6);
          ctx.beginPath();
          ctx.arc(PIE.x + dx - s * 0.3, PIE.y + dy - s * 0.25, s * 0.3, 0, Math.PI * 2);
          ctx.fill();
        }
      },
    },
    {
      // Hairy Harold, further off, lifted off the cloth (a sprite: he bobs in its grip)
      id: 'harold',
      depth: 0.34,
      motion: 'sprite',
      box: { x: HAROLD.x - 90, y: 0, w: 190, h: HAROLD.y + 14 },
      draw(ctx) {
        footIn(ctx, 'harold', { ...PULLED, tilt: 0.22, lift: 24 }, HAROLD.x, HAROLD.y, HAROLD.w, (c) => {
          warmSide(c, HAROLD.x + 40, HAROLD.y - 80, 60, 80, '#ffc080', 0.4);
        }, { rim: { from: [1, -0.8], col: '#ffd0a0', a: 0.6 } });
        pull(ctx, HAROLD.x + 10, HAROLD.y - 60, 4, 60);
      },
    },
    {
      // the shadows where they stood
      id: 'shadows',
      depth: 0.3,
      box: { x: 40, y: TOP, w: 480, h: 30 },
      draw(ctx) {
        groundShadow(ctx, HAROLD.x + 4, HAROLD.y + 4, HAROLD.w * 0.36, 4, 0.35);
        groundShadow(ctx, STAN.x + 6, STAN.y + 2, STAN.w * 0.4, 5, 0.4);
      },
    },
    {
      // Stinky Stan, near, stretched and tipped into its pull, the disc's light on him (a sprite: he bobs in its grip)
      id: 'stan',
      depth: 0.26,
      motion: 'sprite',
      box: { x: STAN.x - 130, y: 0, w: 280, h: STAN.y + 14 },
      draw(ctx) {
        footIn(ctx, 'stan', PULLED, STAN.x, STAN.y, STAN.w, (c) => {
          warmSide(c, STAN.x - 60, STAN.y - 90, 90, 110, '#ffc080', 0.45);
          warmSide(c, STAN.x + 60, STAN.y - 40, 70, 110, '#120e22', 0.35);
        }, { rim: { from: [-1, -0.9], col: '#ffd8a0', a: 0.65 } });
        pull(ctx, STAN.x - 10, STAN.y - 70, 5, 110);
        glowAt(ctx, STAN.x - 40, STAN.y - 100, 60, DISC, 0.12);
      },
    },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'full' }, 0.04, '#ffc8a0', 0.08, { ...SPLIT, cool: mix(SPLIT.cool, '#3a2a6a', 0.4) }),
  shade: cardVignette({ frame: 'full' }, 0.64, '#04040a', 0.42),
};

registerCardScene(BLACK_HOLE_CARD, (k) => {
  const hole = k.sprite('hole');
  const stan = k.sprite('stan');
  const harold = k.sprite('harold');
  const fx = liveAll(spiralLive({ x: HOLE.x, y: HOLE.y, rx: 130, ry: 70, n: 26, life: [1.8, 3.4], turns: 1.2, col: DISC }));
  return {
    update(dt, t) {
      hole.alpha = 0.9 + Math.sin(t * 7.3) * 0.05 + Math.sin(t * 11.1) * 0.05;
      stan.y = -Math.abs(Math.sin(t * 1.1)) * 6;
      stan.x = -Math.abs(Math.sin(t * 1.1)) * 3;
      harold.y = -Math.abs(Math.sin(t * 1.3 + 1)) * 5;
      fx.update(dt, k.calm);
    },
    draw(ctx, t) {
      fx.draw(ctx, t);
    },
  };
});
