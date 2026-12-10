// Oblivion Peel's card (Legendary: full art, layered, tilting). The Devil's parlour (cardParlour.ts) under a dark moon:
// its great round window fills the top of the card, and in it the moon has gone black, ringed in violet fire; against
// it a baker's peel of black glass comes down and smacks Stinky Stan in a burst of violet, its shock rolling out
// across the floor in a wide ring and an echo after it (harder smacks, a wider reach); and what it costs, a pizza on
// the floor in front with a slice too many stomped out of it, crumbs scattered (a stomp may take an extra slice). Far
// to near: the wall, the window and its moon, the floor (depth 1), the corona (a sprite of light: it breathes), Stan
// (depth 0.32), the rings (a sprite of light: they roll out), the burst, the peel (a sprite: it presses down), the
// pizza (depth 0.12). Motes of violet drift up.

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { embersLive, liveAll } from '../../art/scene/cardLive';
import { shockRing, strike } from '../../art/scene/fx';
import { type PathFn, SPLIT, glowAt, groundShadow, solid, within } from '../../art/scene/kit';
import { eclipse } from '../../art/scene/space';
import { skyFill, stars } from '../../art/scene/sky';
import { STANCES } from '../../art/style/figure';
import { rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';
import { footIn, jolt, patch } from './cardBits';
import { peel, pizzaCut } from './cardKitchen';
import { BRASS, obsidian, parlour, parquet } from './cardParlour';
import { warmSide } from './cardShop';

const MOON = { x: 214, y: 160, r: 92 };
const WIN = 148;
const FLOOR = 296;
const STAN = { x: 396, y: 330, w: 168 };
const BLADE = { x: 292, y: 206, w: 132 };
const HANDLE = -2.55;
const LEN = 300;
const HIT: [number, number] = [344, 206];
const PIE = { x: 150, y: 420, w: 180 };
const VIOLET = '#a060ff';
const OBLIVION = { glow: '#7a3aff', body: '#c8a0ff', core: '#ffffff' };

const windowPath: PathFn = (c) => {
  c.beginPath();
  c.arc(MOON.x, MOON.y, WIN, 0, Math.PI * 2);
};

export const OBLIVION_CARD: CardSceneSpec = {
  id: 'oblivion',
  frame: 'full',
  motion: 'tilt',
  focus: { x: 300, y: 250, r: 150 },
  budget: 5 * 1048576,
  layers: [
    {
      // the wall, the great round window onto the black moon, the floor
      id: 'room',
      depth: 1,
      draw(ctx, r) {
        parlour(ctx, r, { lit: [MOON.x, MOON.y + 80], glow: VIOLET, glowA: 0.22, paper: '#1e1428', rail: null });
        within(ctx, windowPath, () => {
          skyFill(ctx, { x: MOON.x - WIN, y: MOON.y - WIN, w: WIN * 2, h: WIN * 2 }, [
            [0, '#06041a'],
            [1, '#1a0e34'],
          ]);
          stars(ctx, r, { x: MOON.x - WIN, y: MOON.y - WIN, w: WIN * 2, h: WIN * 2 }, 90);
          eclipse(ctx, r, MOON.x, MOON.y, MOON.r, { part: 'disc', bead: null });
        });
        // the window's frame: a ring of brass, its glazing bars a cross
        const ring: PathFn = (c) => {
          c.beginPath();
          c.arc(MOON.x, MOON.y, WIN + 12, 0, Math.PI * 2);
          c.arc(MOON.x, MOON.y, WIN, 0, Math.PI * 2, true);
        };
        solid(ctx, ring, { x: MOON.x - WIN - 12, y: MOON.y - WIN - 12, w: WIN * 2 + 24, h: WIN * 2 + 24 }, 'chrome', BRASS, { line: 1.6, depth: 0 });
        ctx.strokeStyle = rgba('#2a1a10', 0.9);
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(MOON.x - WIN, MOON.y);
        ctx.lineTo(MOON.x - MOON.r - 6, MOON.y);
        ctx.moveTo(MOON.x + MOON.r + 6, MOON.y);
        ctx.lineTo(MOON.x + WIN, MOON.y);
        ctx.moveTo(MOON.x, MOON.y - WIN);
        ctx.lineTo(MOON.x, MOON.y - MOON.r - 6);
        ctx.moveTo(MOON.x, MOON.y + MOON.r + 6);
        ctx.lineTo(MOON.x, MOON.y + WIN);
        ctx.stroke();
        parquet(ctx, r, FLOOR, STAN.x, '#1e1420');
        glowAt(ctx, STAN.x, STAN.y, 220, VIOLET, 0.2, 0.3);
      },
    },
    {
      // the black moon's violet fire (light: it breathes)
      id: 'corona',
      depth: 0.95,
      motion: 'sprite',
      blend: 'lighter',
      box: { x: MOON.x - WIN, y: MOON.y - WIN, w: WIN * 2, h: WIN * 2 },
      draw(ctx, r) {
        ctx.save();
        windowPath(ctx);
        ctx.clip();
        eclipse(ctx, r, MOON.x, MOON.y, MOON.r, { part: 'corona', corona: '#c890ff', streamers: 16 });
        // (not over the moon: its disc stays black under its fire)
        ctx.globalCompositeOperation = 'destination-out';
        ctx.beginPath();
        ctx.arc(MOON.x, MOON.y, MOON.r * 0.99, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      },
    },
    {
      // Stinky Stan, smacked, the violet's cold light on him
      id: 'stan',
      depth: 0.32,
      box: { x: STAN.x - 160, y: -24, w: 330, h: STAN.y + 30 },
      draw(ctx) {
        groundShadow(ctx, STAN.x + 8, STAN.y - 2, STAN.w * 0.46, 10, 0.6);
        footIn(ctx, 'stan', { ...STANCES.struck, tilt: 0.14 }, STAN.x, STAN.y, STAN.w, (c) => {
          patch(c, HIT[0] + 20, HIT[1] + 10, 90, 70, OBLIVION.body, 0.5);
          warmSide(c, STAN.x + 90, STAN.y - 70, 90, 150, '#06040c', 0.4);
        }, { leg: 300, rim: { from: [-0.8, -1], col: '#e0c8ff', a: 0.75, w: 6 } });
        jolt(ctx, STAN.x + 110, STAN.y - 110, 22, -0.2, 3, '#e0c8ff');
      },
    },
    {
      // the smack's shock across the floor: a wide ring and its echo (light: they roll out)
      id: 'rings',
      depth: 0.3,
      motion: 'sprite',
      blend: 'lighter',
      box: { x: STAN.x - 330, y: STAN.y - 60, w: 660, h: 120 },
      draw(ctx) {
        shockRing(ctx, STAN.x, STAN.y, 300, 46, VIOLET, 0.85);
        shockRing(ctx, STAN.x, STAN.y, 190, 30, '#d8b8ff', 0.6);
      },
    },
    {
      id: 'burst',
      depth: 0.22,
      motion: 'sprite',
      blend: 'lighter',
      box: { x: HIT[0] - 90, y: HIT[1] - 90, w: 180, h: 180 },
      draw(ctx, r) {
        strike(ctx, r, ...HIT, 36, OBLIVION);
      },
    },
    {
      // the peel of black glass, against the moon (a sprite: it presses down)
      id: 'peel',
      depth: 0.14,
      motion: 'sprite',
      box: { x: -24, y: -24, w: 420, h: 400 },
      draw(ctx, r) {
        glowAt(ctx, BLADE.x, BLADE.y, BLADE.w, OBLIVION.glow, 0.3, 0.7);
        obsidian(ctx, { x: -24, y: -24, w: 420, h: 400 }, (g) => peel(g, r, BLADE.x, BLADE.y, BLADE.w, HANDLE, LEN, 0.62), '#c890ff');
      },
    },
    {
      // and what it costs: the pizza with a slice too many stomped out of it, crumbs scattered
      id: 'pie',
      depth: 0.12,
      box: { x: PIE.x - PIE.w * 0.7, y: PIE.y - 70, w: PIE.w * 1.5, h: 130 },
      draw(ctx, r) {
        groundShadow(ctx, PIE.x + 6, PIE.y + 18, PIE.w * 0.5, 14, 0.55);
        pizzaCut(ctx, 'pepperoni', PIE.x, PIE.y, PIE.w, 0.34, [[-0.4, 0.75]]);
        ctx.fillStyle = '#c88a3a';
        for (let i = 0; i < 14; i++) {
          ctx.beginPath();
          ctx.ellipse(PIE.x + 80 + r() * 70, PIE.y + r() * 30, 2.5 + r() * 3, 1.8 + r() * 1.5, r(), 0, Math.PI * 2);
          ctx.fill();
        }
      },
    },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'full' }, 0.04, '#c8b0ff', 0.08, SPLIT),
  shade: cardVignette({ frame: 'full' }, 0.55, '#04020a', 0.45),
};

registerCardScene(OBLIVION_CARD, (k) => {
  const co = k.sprite('corona');
  const ri = k.sprite('rings');
  const bu = k.sprite('burst');
  const pl = k.sprite('peel');
  co.pivot = [MOON.x, MOON.y];
  ri.pivot = [STAN.x, STAN.y];
  bu.pivot = [...HIT];
  pl.pivot = [BLADE.x + Math.cos(HANDLE) * (BLADE.w * 0.5 + LEN), BLADE.y + Math.sin(HANDLE) * (BLADE.w * 0.3 + LEN)];
  const fx = liveAll(embersLive({ x: STAN.x, y: STAN.y, w: 320, h: 300, n: 16, col: VIOLET }));
  return {
    update(dt, t) {
      co.alpha = 0.8 + Math.sin(t * 1.7) * 0.2;
      co.rotation = t * 0.05;
      const u = (t * 0.45) % 1;
      ri.scaleX = 0.7 + u * 0.4;
      ri.scaleY = ri.scaleX;
      ri.alpha = Math.sin(u * Math.PI) * 0.9 + 0.1;
      const p = Math.sin(t * 2.4) * 0.5 + 0.5;
      bu.alpha = 0.7 + p * 0.3;
      pl.rotation = -p * 0.03;
      fx.update(dt, k.calm);
    },
    draw(ctx, t) {
      fx.draw(ctx, t);
    },
  };
});
