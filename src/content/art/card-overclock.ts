// Overclock's card (Legendary: full art, layered, tilting). The Devil's parlour (cardParlour.ts) with a machine on the
// table: a brass tesla coil driven past its limit, its dial pinned in the red, its windings glowing, smoking, and its
// lightning leaping from foot to foot down the table, Baby Toes to Pedicure Patty to Sunburnt Sue (smacks chain
// lightning to more feet, harder). Far to near: the wall (depth 1), the coil (its crown sparking), the table, the three
// feet (Patty at depth 0.3), the chain (a sprite of light: it crackles and flares). Sparks fly at each strike, smoke
// curls off the coil.

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { liveAll, sparkBursts } from '../../art/scene/cardLive';
import { BOLT, bolt, strike } from '../../art/scene/fx';
import { type PathFn, type R, SPLIT, castShadow, glowAt, groundShadow, rim, solid, within } from '../../art/scene/kit';
import { STANCES } from '../../art/style/figure';
import { type Ctx, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';
import { footIn, jolt, patch } from './cardBits';
import { BRASS, H, TOP, W, dealTable, parlour, wisps } from './cardParlour';
import { warmSide } from './cardShop';

const COIL = { x: 92, y: 200, h: 150 };
const BALL: [number, number] = [COIL.x, COIL.y - COIL.h + 8];
const BABY = { x: 196, y: 196, w: 92 };
const PATTY = { x: 318, y: 198, w: 124 };
const SUE = { x: 460, y: 194, w: 100 };
const H1: [number, number] = [196, 140];
const H2: [number, number] = [310, 126];
const H3: [number, number] = [454, 140];

/** The tesla coil: a turned walnut base with its dial pinned in the red, a column of copper windings glowing hot, a
 *  brass crown ring and its sphere. */
function coil(ctx: Ctx, r: R): void {
  const { x, y, h } = COIL;
  groundShadow(ctx, x + 6, y + 1, 44, 6, 0.6);
  const base: PathFn = (c) => {
    c.beginPath();
    c.roundRect(x - 40, y - 30, 80, 30, 4);
  };
  castShadow(ctx, base, 6, 8, 0.45);
  solid(ctx, base, { x: x - 40, y: y - 30, w: 80, h: 30 }, 'wood', '#5a2a14', { line: 1.6, depth: 0 });
  // the dial on its front, pinned
  ctx.fillStyle = '#f2e6c8';
  ctx.beginPath();
  ctx.arc(x, y - 14, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = BRASS;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.strokeStyle = '#d0201a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(x, y - 14, 7, -0.6, 0.2);
  ctx.stroke();
  ctx.strokeStyle = '#1a0a04';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(x, y - 14);
  ctx.lineTo(x + 8, y - 12);
  ctx.stroke();
  // the column of windings
  const col: PathFn = (c) => {
    c.beginPath();
    c.rect(x - 14, y - h + 30, 28, h - 60);
  };
  solid(ctx, col, { x: x - 14, y: y - h + 30, w: 28, h: h - 60 }, 'chrome', '#b8642a', { line: 1.6, depth: 0 });
  within(ctx, col, () => {
    for (let wy = y - h + 32; wy < y - 30; wy += 3.2) {
      ctx.strokeStyle = rgba('#5a2408', 0.7);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x - 14, wy);
      ctx.lineTo(x + 14, wy + 1.4);
      ctx.stroke();
    }
    // glowing hot from the middle up
    const g = ctx.createLinearGradient(0, y - 30, 0, y - h + 30);
    g.addColorStop(0, rgba('#ff5a1a', 0));
    g.addColorStop(1, rgba('#ff7a2a', 0.55));
    ctx.fillStyle = g;
    ctx.fillRect(x - 14, y - h + 30, 28, h - 60);
  });
  rim(ctx, col, 0.4, 2, '#ffd8a0');
  // the crown ring (a torus seen edge on) and the sphere on top
  const ring: PathFn = (c) => {
    c.beginPath();
    c.ellipse(x, y - h + 28, 34, 10, 0, 0, Math.PI * 2);
    c.ellipse(x, y - h + 28, 20, 5, 0, 0, Math.PI * 2, true);
  };
  solid(ctx, ring, { x: x - 34, y: y - h + 18, w: 68, h: 20 }, 'chrome', BRASS, { line: 1.4, depth: 0 });
  const ball: PathFn = (c) => {
    c.beginPath();
    c.arc(...BALL, 16, 0, Math.PI * 2);
  };
  solid(ctx, ball, { x: BALL[0] - 16, y: BALL[1] - 16, w: 32, h: 32 }, 'chrome', '#d8d4cc', { line: 1.4, depth: 0 });
  glowAt(ctx, ...BALL, 40, BOLT.glow, 0.4);
  wisps(ctx, r, x, y - 70, 12, 70, '#8a8090', 3, 0.3);
}

export const OVERCLOCK_CARD: CardSceneSpec = {
  id: 'overclock',
  frame: 'full',
  motion: 'tilt',
  focus: { x: 300, y: 124, r: 104 },
  budget: 5 * 1048576,
  layers: [
    {
      id: 'wall',
      depth: 1,
      draw(ctx, r) {
        parlour(ctx, r, { lit: [PATTY.x, 110], glow: '#7ac8ff', glowA: 0.24, paper: '#1e1a2a' });
      },
    },
    {
      id: 'table',
      depth: 0.4,
      box: { x: 0, y: TOP - 4, w: W, h: H - TOP + 4 },
      draw(ctx, r) {
        dealTable(ctx, r, PATTY.x, { cloth: '#14243a', glow: '#bfe8ff' });
      },
    },
    {
      // the coil, overdriven
      id: 'coil',
      depth: 0.36,
      box: { x: COIL.x - 60, y: 0, w: 120, h: COIL.y + 12 },
      draw(ctx, r) {
        coil(ctx, r);
      },
    },
    {
      // Baby Toes and Sunburnt Sue, the chain's first and last
      id: 'ends',
      depth: 0.34,
      box: { x: BABY.x - 90, y: 0, w: SUE.x - BABY.x + 200, h: SUE.y + 14 },
      draw(ctx) {
        for (const [id, f, hit, tilt] of [
          ['baby', BABY, H1, -0.12],
          ['sue', SUE, H3, 0.14],
        ] as const) {
          groundShadow(ctx, f.x + 6, f.y - 2, f.w * 0.42, 5, 0.55);
          footIn(ctx, id, { ...STANCES.struck, tilt }, f.x, f.y, f.w, (c) => {
            patch(c, hit[0], hit[1] + 4, 40, 34, BOLT.body, 0.45);
            warmSide(c, f.x + 50, f.y - 40, 60, 100, '#0a0a1a', 0.4);
          }, { rim: { from: [-0.5, -1], col: '#d8f0ff', a: 0.65 } });
        }
      },
    },
    {
      // Pedicure Patty in the middle of it, struck rigid
      id: 'patty',
      depth: 0.3,
      box: { x: PATTY.x - 130, y: 0, w: 270, h: PATTY.y + 14 },
      draw(ctx) {
        groundShadow(ctx, PATTY.x + 8, PATTY.y - 2, PATTY.w * 0.46, 7, 0.6);
        footIn(ctx, 'patty', { ...STANCES.struck, tilt: 0.1 }, PATTY.x, PATTY.y, PATTY.w, (c) => {
          patch(c, H2[0], H2[1] + 4, 56, 44, BOLT.body, 0.5);
          warmSide(c, PATTY.x + 66, PATTY.y - 40, 70, 110, '#0a0a1a', 0.35);
        }, { rim: { from: [-0.6, -1], col: '#e0f4ff', a: 0.7 } });
        jolt(ctx, PATTY.x + 76, PATTY.y - 64, 18, -0.2, 3, '#e0f4ff');
      },
    },
    {
      // the chain: coil to Baby to Patty to Sue (light: it crackles)
      id: 'chain',
      depth: 0.22,
      motion: 'sprite',
      blend: 'lighter',
      box: { x: 40, y: 20, w: 480, h: 160 },
      draw(ctx, r) {
        bolt(ctx, r, BALL[0] + 10, BALL[1] + 4, ...H1, { w: 3, forks: 2, amp: 18, glow: 0.9 });
        bolt(ctx, r, H1[0] + 6, H1[1] - 4, ...H2, { w: 3, forks: 2, amp: 16, glow: 0.9 });
        bolt(ctx, r, H2[0] + 10, H2[1] + 4, ...H3, { w: 2.6, forks: 2, amp: 16, glow: 0.85 });
        strike(ctx, r, ...H1, 14);
        strike(ctx, r, ...H2, 20);
        strike(ctx, r, ...H3, 14);
      },
    },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'full' }, 0.03, '#d0e4ff', 0.08, SPLIT),
  shade: cardVignette({ frame: 'full' }, 0.62, '#04060c', 0.42),
};

registerCardScene(OVERCLOCK_CARD, (k) => {
  const ch = k.sprite('chain');
  const sp = sparkBursts();
  let next = 0;
  const fx = liveAll(sp);
  return {
    update(dt, t) {
      // it crackles, and every so often flares and throws sparks at each foot
      const flick = Math.sin(t * 23) * 0.5 + 0.5;
      next -= dt;
      let flare = 0;
      if (next <= 0) {
        next = 1.4 + Math.sin(t) * 0.4;
        if (!k.calm) for (const h of [H1, H2, H3]) sp.fire(h[0], h[1], 6);
      }
      if (next > 1.1) flare = 1;
      ch.alpha = k.calm ? 1 : 0.6 + flick * 0.3 + flare * 0.1;
      fx.update(dt, k.calm);
    },
    draw(ctx, t) {
      fx.draw(ctx, t);
    },
  };
});
