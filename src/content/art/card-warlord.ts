// Warlord's card (Legendary: full art, layered, tilting). The Devil's parlour (cardParlour.ts) as a war room, seen from
// low down: a great black war banner hangs over everything on its pike, a gold crown over crossed peels blazoned on
// it, and the war is won hard, Gladiator Gus crushed under a smack in a red burst; and paid for, the war chest tipped
// over on the floor, its tips spilling out and away (much harder smacks, more against bosses; fewer tips, the feet a
// little tougher). Far to near: the wall and the floor (depth 1), the banner (a sprite: it stirs), the chest and its
// tips (depth 0.4), Gus (depth 0.3), the burst (a sprite of light). Coins keep tumbling out, embers drift.

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { embersLive, fallingLive, liveAll } from '../../art/scene/cardLive';
import { strike } from '../../art/scene/fx';
import { type PathFn, type R, SPLIT, castShadow, glowAt, groundShadow, rim, solid, within } from '../../art/scene/kit';
import { board } from '../../art/scene/materials';
import { drape } from '../../art/scene/props';
import { GOLD_COL, coin, goldSolid } from '../../art/scene/treasure';
import { STANCES } from '../../art/style/figure';
import { type Ctx, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';
import { footIn, jolt, patch } from './cardBits';
import { H, parlour, parquet, scaledAt } from './cardParlour';
import { warmSide } from './cardShop';

/** The banner in its own units (drawn 1.9 times as big, from the pike's head at (BAN.x, BAN.y)). */
const BAN = { x: 118, y: 0, k: 1.9 };
const POLE = { x: 118, top: 14, foot: 340 };
const FLAG = { x: 122, y: 26, w: 150, h: 132 };
const FLOOR = 300;
const GUS = { x: 392, y: 334, w: 180 };
const HIT: [number, number] = [366, 236];
const CHEST = { x: 104, y: 430, k: 1.5 };
const RED = { glow: '#ff3a1a', body: '#ffb090', core: '#ffffff' };

/** The banner: black cloth on a crossbar from the pike's head, ragged at its foot, a gold crown over a crossed peel. */
function banner(ctx: Ctx): void {
  // the pike, planted in the table
  const pole: PathFn = (c) => {
    c.beginPath();
    c.rect(POLE.x - 3.5, POLE.top, 7, POLE.foot - POLE.top);
  };
  castShadow(ctx, pole, 6, 8, 0.4);
  solid(ctx, pole, { x: POLE.x - 4, y: POLE.top, w: 8, h: POLE.foot - POLE.top }, 'wood', '#4a2a14', { line: 1.4, depth: 0 });
  const head: PathFn = (c) => {
    c.beginPath();
    c.moveTo(POLE.x, POLE.top - 30);
    c.lineTo(POLE.x + 7, POLE.top - 4);
    c.lineTo(POLE.x - 7, POLE.top - 4);
    c.closePath();
  };
  solid(ctx, head, { x: POLE.x - 7, y: POLE.top - 30, w: 14, h: 26 }, 'iron', '#8a8a90', { line: 1.4, depth: 0 });
  // the crossbar
  const bar: PathFn = (c) => {
    c.beginPath();
    c.rect(POLE.x - 6, FLAG.y - 4, FLAG.w + 14, 6);
  };
  goldSolid(ctx, bar, { x: POLE.x - 6, y: FLAG.y - 4, w: FLAG.w + 14, h: 6 }, { line: 1.2, polish: 0.4 });
  // the cloth, ragged at its foot (three tongues)
  const { x, y, w, h } = FLAG;
  const cloth: PathFn = (c) => {
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + w, y);
    c.lineTo(x + w + 2, y + h * 0.86);
    c.lineTo(x + w * 0.83, y + h);
    c.lineTo(x + w * 0.66, y + h * 0.82);
    c.lineTo(x + w * 0.5, y + h * 1.04);
    c.lineTo(x + w * 0.34, y + h * 0.82);
    c.lineTo(x + w * 0.17, y + h);
    c.lineTo(x - 2, y + h * 0.86);
    c.closePath();
  };
  castShadow(ctx, cloth, 8, 12, 0.5);
  drape(ctx, cloth, { x: x - 4, y, w: w + 8, h: h * 1.06 }, '#16121a', { fold: 30, depth: 0.9, phase: 0.8 });
  within(ctx, cloth, () => {
    // its gold border and the blazon: a crown over two crossed peels
    ctx.strokeStyle = rgba(GOLD_COL.body, 0.8);
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 6, y + 5, w - 12, h * 0.68);
    const cx = x + w / 2;
    const cy = y + h * 0.42;
    for (const s of [-1, 1]) {
      ctx.save();
      ctx.translate(cx, cy + 6);
      ctx.rotate(s * 0.7);
      ctx.fillStyle = GOLD_COL.body;
      ctx.fillRect(-1.8, -30, 3.6, 46);
      ctx.beginPath();
      ctx.ellipse(0, -32, 9, 12, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = GOLD_COL.ink;
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();
    }
    const crownP: PathFn = (c) => {
      c.beginPath();
      c.moveTo(cx - 18, cy - 14);
      c.lineTo(cx - 20, cy - 34);
      c.lineTo(cx - 9, cy - 24);
      c.lineTo(cx, cy - 38);
      c.lineTo(cx + 9, cy - 24);
      c.lineTo(cx + 20, cy - 34);
      c.lineTo(cx + 18, cy - 14);
      c.closePath();
    };
    goldSolid(ctx, crownP, { x: cx - 20, y: cy - 38, w: 40, h: 24 }, { line: 1.2, polish: 0.5 });
    // the candles' light on its near folds
    const g = ctx.createLinearGradient(x, 0, x + w, 0);
    g.addColorStop(0, rgba('#ff9a60', 0.16));
    g.addColorStop(1, rgba('#000000', 0.25));
    ctx.fillStyle = g;
    ctx.fillRect(x, y, w, h * 1.1);
  });
  rim(ctx, cloth, 0.35, 2, '#ff9a70');
}

/** The war chest tipped over on the table's edge, its lid thrown back, its tips spilling out and over. */
function chest(ctx: Ctx, r: R, x: number, y: number): void {
  groundShadow(ctx, x + 10, y + 2, 64, 7, 0.6);
  // the lid, thrown back behind it
  const lid: PathFn = (c) => {
    c.beginPath();
    c.moveTo(x - 44, y - 46);
    c.lineTo(x - 58, y - 82);
    c.lineTo(x + 14, y - 92);
    c.lineTo(x + 30, y - 52);
    c.closePath();
  };
  solid(ctx, lid, { x: x - 58, y: y - 92, w: 88, h: 46 }, 'wood', '#3a1a0a', { line: 1.6, depth: 0 });
  // the gold heaped inside, glinting over its rim
  ctx.fillStyle = '#c88a1a';
  ctx.beginPath();
  ctx.ellipse(x - 8, y - 50, 36, 8, -0.08, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 7; i++) coin(ctx, x - 34 + i * 10, y - 52 - (i % 2) * 4, 7, { turn: 1.1, rot: (r() - 0.5) * 0.6 });
  const box: PathFn = (c) => {
    c.beginPath();
    c.moveTo(x - 50, y);
    c.lineTo(x - 44, y - 46);
    c.lineTo(x + 30, y - 52);
    c.lineTo(x + 34, y - 6);
    c.closePath();
  };
  castShadow(ctx, box, 6, 8, 0.45);
  within(ctx, box, () => {
    for (let i = 0; i < 4; i++) board(ctx, r, x - 52, y - 54 + i * 14, 90, 14, '#5a2a12');
  });
  solid(ctx, box, { x: x - 50, y: y - 52, w: 84, h: 52 }, 'wood', '#5a2a12', { line: 1.6, depth: 0, texA: 0 });
  // iron straps
  ctx.strokeStyle = '#2a2420';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x - 30, y - 1);
  ctx.lineTo(x - 26, y - 48);
  ctx.moveTo(x + 14, y - 3);
  ctx.lineTo(x + 12, y - 50);
  ctx.stroke();
  // the coins pouring out of its mouth, over the lip
  const spill: [number, number, number][] = [
    [x + 38, y - 18, 10],
    [x + 50, y - 8, 11],
    [x + 62, y - 2, 10],
    [x + 46, y - 30, 9],
    [x + 70, y + 4, 11],
    [x + 80, y + 8, 10],
    [x + 58, y + 14, 9],
    [x + 90, y + 14, 10],
  ];
  for (const [cx, cy, rad] of spill) coin(ctx, cx, cy, rad, { turn: 0.6 + r() * 0.7, rot: (r() - 0.5) * 1.2 });
  glowAt(ctx, x + 60, y - 6, 60, '#ffe0a0', 0.18);
}

export const WARLORD_CARD: CardSceneSpec = {
  id: 'warlord',
  frame: 'full',
  motion: 'tilt',
  focus: { x: 300, y: 270, r: 150 },
  budget: 5.25 * 1048576,
  layers: [
    {
      id: 'room',
      depth: 1,
      draw(ctx, r) {
        parlour(ctx, r, { lit: [300, 200], glow: '#ff7a3a', glowA: 0.3, paper: '#301410', rail: 24 });
        parquet(ctx, r, FLOOR, GUS.x, '#2a140c');
      },
    },
    {
      // the war banner on its pike (a sprite: it stirs)
      id: 'banner',
      depth: 0.6,
      motion: 'sprite',
      box: { x: BAN.x - 30, y: -24, w: (FLAG.x - POLE.x + FLAG.w) * BAN.k + 60, h: H + 48 },
      draw(ctx) {
        scaledAt(ctx, BAN.x, BAN.y, BAN.k, () => banner(ctx));
      },
    },
    {
      // the war chest tipped over, its tips spilling out (the price)
      id: 'chest',
      depth: 0.4,
      box: { x: -24, y: CHEST.y - 170, w: 440, h: H + 24 - CHEST.y + 170 },
      draw(ctx, r) {
        scaledAt(ctx, CHEST.x, CHEST.y, CHEST.k, () => chest(ctx, r, CHEST.x, CHEST.y));
        for (let i = 0; i < 16; i++) coin(ctx, CHEST.x + 120 + r() * 160, CHEST.y + 10 + r() * 60, 12 + r() * 4, { turn: 0.7 + r() * 0.6, rot: (r() - 0.5) * 1.2 });
      },
    },
    {
      // Gladiator Gus, crushed under the smack
      id: 'gus',
      depth: 0.3,
      box: { x: GUS.x - 160, y: -24, w: 340, h: GUS.y + 34 },
      draw(ctx) {
        groundShadow(ctx, GUS.x + 10, GUS.y - 2, GUS.w * 0.46, 10, 0.6);
        footIn(ctx, 'gus', { ...STANCES.struck, tilt: 0.14, sx: 1.08, sy: 0.92 }, GUS.x, GUS.y, GUS.w, (c) => {
          patch(c, HIT[0] + 10, HIT[1] + 8, 90, 70, RED.body, 0.45);
          warmSide(c, GUS.x - 80, GUS.y - 140, 110, 130, '#ffb080', 0.35);
          warmSide(c, GUS.x + 96, GUS.y - 80, 90, 150, '#0a0406', 0.4);
        }, { leg: 300, rim: { from: [-1, -0.6], col: '#ffc090', a: 0.7, w: 6 } });
        jolt(ctx, GUS.x + 116, GUS.y - 120, 22, -0.2, 3, '#ffc090');
      },
    },
    {
      id: 'burst',
      depth: 0.22,
      motion: 'sprite',
      blend: 'lighter',
      box: { x: HIT[0] - 100, y: HIT[1] - 100, w: 200, h: 200 },
      draw(ctx, r) {
        strike(ctx, r, ...HIT, 42, RED);
      },
    },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'full' }, 0.03, '#ffc0a0', 0.1, SPLIT),
  shade: cardVignette({ frame: 'full' }, 0.55, '#08040a', 0.45),
};

registerCardScene(WARLORD_CARD, (k) => {
  const bn = k.sprite('banner');
  const bu = k.sprite('burst');
  bn.pivot = [BAN.x, 0];
  bu.pivot = [...HIT];
  const fx = liveAll(
    fallingLive({ box: { x: CHEST.x + 110, y: CHEST.y - 30, w: 180, h: H - CHEST.y + 50 }, n: 5, v: [50, 80], size: [9, 12], draw: (c, s, spin) => coin(c, 0, 0, s, { turn: Math.abs(Math.sin(spin)) * 1.3 + 0.1, rot: spin * 0.3 }) }),
    embersLive({ x: HIT[0], y: HIT[1] + 40, w: 160, h: 200, n: 12 }),
  );
  return {
    update(dt, t) {
      bn.rotation = Math.sin(t * 0.7) * 0.01;
      bn.scaleX = 1 + Math.sin(t * 1.1) * 0.008;
      const p = Math.sin(t * 2.6) * 0.5 + 0.5;
      bu.alpha = 0.7 + p * 0.3;
      bu.scaleX = 0.92 + p * 0.12;
      bu.scaleY = bu.scaleX;
      fx.update(dt, k.calm);
    },
    draw(ctx, t) {
      fx.draw(ctx, t);
    },
  };
});
