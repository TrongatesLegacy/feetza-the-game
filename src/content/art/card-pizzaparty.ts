// Pizza Party's card (Legendary: full art, layered, tilting). A party in the Trattoria under its neon sign: bunting
// strung across, three pizzas in a row on the checked table in paper party hats, and Toe-Sock Tina stomping down on
// the middle one. The stomp is shared: its gold shock ring bursts round the middle pie and rolls on to the pies either
// side, a smaller ring round each (half on the pizza, a quarter on each neighbour). Far to near: the dining room
// (depth 1), the bunting (a sprite: it sways), the table, the pies and their hats, the rings (light), Tina (depth
// 0.25). Confetti falls, the rings pulse.

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { fallingLive, liveAll } from '../../art/scene/cardLive';
import { shockRing, sparks } from '../../art/scene/fx';
import { SPLIT, glowAt, groundShadow } from '../../art/scene/kit';
import { STANCES } from '../../art/style/figure';
import { type Ctx, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';
import { crand } from '../../systems/cosmeticRandom';
import { footIn, jolt, pizzaOnTable } from './cardBits';
import { bunting, partyHat } from './cardKitchen';
import { H, TOP, W, checkTable, room, wallGlow, warmSide } from './cardShop';

/** The three pies along the table (centre x, y, width), the middle one under Tina's foot. */
const PIES: [number, number, number][] = [
  [128, 190, 118],
  [282, 196, 140],
  [436, 190, 118],
];
const MID = PIES[1];
const TINA = { x: 282, y: 194, w: 132 };
const PARTY = ['#e8344a', '#ffc83a', '#3ab0e8', '#58c85a', '#b85ae8', '#ff8a2a'];

/** Its rings: the middle pie's big and bright, the neighbours' half as strong. */
function rings(ctx: Ctx, r: () => number): void {
  const [mx, my, mw] = MID;
  shockRing(ctx, mx, my + 4, mw * 0.72, mw * 0.17, '#ffd23f', 0.9);
  shockRing(ctx, mx, my + 4, mw * 0.98, mw * 0.24, '#ffd23f', 0.45);
  for (const [x, y, w] of [PIES[0], PIES[2]]) {
    shockRing(ctx, x, y + 3, w * 0.6, w * 0.14, '#ffe27a', 0.55);
    sparks(ctx, r, x, y - 4, 7, 30, '#ffe27a', 1.4, { spread: 2.2 });
  }
  sparks(ctx, r, mx, my - 2, 14, 60, '#fff0a0', 1.8, { spread: 2.6 });
  // the wave rolling on from the middle to each neighbour: a bright arc along the cloth
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const s of [-1, 1]) {
    const g = ctx.createLinearGradient(mx, 0, mx + s * 150, 0);
    g.addColorStop(0, rgba('#ffe27a', 0.55));
    g.addColorStop(1, rgba('#ffe27a', 0.05));
    ctx.strokeStyle = g;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(mx + s * mw * 0.7, my + 10);
    ctx.quadraticCurveTo(mx + s * 120, my + 20, mx + s * 150, my + 8);
    ctx.stroke();
  }
  ctx.restore();
}

export const PIZZA_PARTY_CARD: CardSceneSpec = {
  id: 'pizzaparty',
  frame: 'full',
  motion: 'tilt',
  focus: { x: 282, y: 142, r: 96 },
  budget: 5 * 1048576,
  // (its light tablecloth behind the text: a slightly stronger scrim)
  scrim: 1.15,
  layers: [
    {
      // the dining room under the neon sign, dark and out of focus, its pink glow on the wall
      id: 'room',
      depth: 1,
      draw(ctx) {
        room(ctx, 'trattoria', { x: 700, y: 140, w: 700, h: 750 }, '#5a3a5a');
        wallGlow(ctx, 280, 60, 260, '#ff6ac8', 0.16);
        wallGlow(ctx, 280, 130, 200, '#ffd890', 0.2);
      },
    },
    {
      // the bunting across the room (a sprite: it sways)
      id: 'bunting',
      depth: 0.7,
      motion: 'sprite',
      box: { x: -20, y: 0, w: W + 40, h: 90 },
      draw(ctx, r) {
        bunting(ctx, r, -20, 14, W + 20, 8, 30, PARTY, 22);
      },
    },
    {
      id: 'table',
      depth: 0.4,
      box: { x: 0, y: TOP - 4, w: W, h: H - TOP + 4 },
      draw(ctx, r) {
        checkTable(ctx, r, MID[0]);
      },
    },
    {
      // the pies in their hats (the middle one's knocked askew under the stomp)
      id: 'pies',
      depth: 0.36,
      box: { x: 40, y: 100, w: 480, h: 130 },
      draw(ctx) {
        for (const [x, y, w] of PIES) pizzaOnTable(ctx, x === MID[0] ? 'pepperoni' : 'margherita', x, y, w, 0.3);
        partyHat(ctx, PIES[0][0] + 10, PIES[0][1] - 4, 50, '#3ab0e8', '#fff4d8', -0.12);
        partyHat(ctx, PIES[2][0] - 8, PIES[2][1] - 4, 50, '#58c85a', '#fff4d8', 0.14);
        partyHat(ctx, MID[0] - 64, MID[1] - 2, 40, '#e8344a', '#ffe27a', -0.7);
      },
    },
    {
      // the shared stomp's rings and sparks (light: they pulse)
      id: 'rings',
      depth: 0.33,
      motion: 'sprite',
      blend: 'lighter',
      box: { x: 0, y: 120, w: W, h: 110 },
      draw(ctx, r) {
        glowAt(ctx, MID[0], MID[1], 120, '#ffc040', 0.35, 0.35);
        rings(ctx, r);
      },
    },
    {
      // Toe-Sock Tina, stomping down on the middle pie
      id: 'tina',
      depth: 0.25,
      box: { x: TINA.x - 110, y: 0, w: 220, h: TINA.y + 14 },
      draw(ctx) {
        groundShadow(ctx, TINA.x + 6, TINA.y - 2, TINA.w * 0.5, 6, 0.55);
        footIn(ctx, 'tina', STANCES.stomp, TINA.x, TINA.y, TINA.w, (c) => {
          warmSide(c, TINA.x - 40, TINA.y - 50, 80, 80, '#ffe2a0', 0.4);
        }, { rim: { from: [-1, -0.5], col: '#fff0c8', a: 0.45 } });
        jolt(ctx, TINA.x - 74, TINA.y - 40, 16, Math.PI + 0.25, 3, '#fff4d8');
        jolt(ctx, TINA.x + 74, TINA.y - 40, 16, -0.25, 3, '#fff4d8');
      },
    },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'full' }, 0.02, '#ffd8b0', 0.08, SPLIT),
  shade: cardVignette({ frame: 'full' }, 0.55, '#0a0406', 0.42),
};

registerCardScene(PIZZA_PARTY_CARD, (k) => {
  const bunt = k.sprite('bunting');
  const ring = k.sprite('rings');
  bunt.pivot = [W / 2, 0];
  ring.pivot = [MID[0], MID[1]];
  const fx = liveAll(
    fallingLive({
      box: { x: 30, y: -10, w: 500, h: 210 },
      n: 26,
      v: [30, 60],
      size: [3, 6],
      draw: (c, s, spin) => {
        // a paper square turning (its colour by its size: the same piece keeps it), its height shrinking as it flips
        c.rotate(spin);
        c.fillStyle = PARTY[Math.floor(s * 97) % PARTY.length];
        c.fillRect(-s / 2, (-s / 2) * Math.abs(Math.cos(spin * 1.7)), s, s * Math.abs(Math.cos(spin * 1.7)));
      },
    }),
  );
  const ph = crand() * 6;
  return {
    update(dt, t) {
      bunt.rotation = Math.sin(t * 0.9 + ph) * 0.008;
      bunt.y = Math.sin(t * 1.3) * 1.5;
      // the rings pulse out from the stomp
      const p = (t * 0.9) % 1;
      ring.scaleX = ring.scaleY = 0.92 + p * 0.14;
      ring.alpha = 1 - p;
      fx.update(dt, k.calm);
    },
    draw(ctx, t) {
      fx.draw(ctx, t);
    },
  };
});
