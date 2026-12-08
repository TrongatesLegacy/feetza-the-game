// Golden Touch's card (Legendary: full art, layered, tilting). The Trattoria's dining room floor: the golden crown
// hangs in the air, blazing, and the foot under it, Garlic Gary, is turning to gold from the toes up, the gold's edge
// creeping up him in a line of sparks, tips bursting off him as he goes (a golden foot pays five times). Far to near:
// the room (depth 1), the floor, the crown's rays, Gary, the coins (depth 0.2), the crown (depth 0.1). The crown bobs,
// the rays rock, coins pop off him and fall, sparkles run along the gold's edge.

import { CARD_LINE, type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { fallingLive, liveAll, twinkles } from '../../art/scene/cardLive';
import { sparks } from '../../art/scene/fx';
import { SPLIT, castShadow, glowAt, groundShadow, rim } from '../../art/scene/kit';
import { rays } from '../../art/scene/sky';
import { GOLD_COL, coin, gild, goldSolid } from '../../art/scene/treasure';
import { STANCES } from '../../art/style/figure';
import { type Ctx, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';
import { footIn } from './cardBits';
import { checkFloor, room, warmSide } from './cardShop';

const FLOOR = 186;
const GARY = { x: 282, y: 204, w: 132 };
/** Where the gold has reached on him (a line across the foot: gold below it). */
const EDGE = 128;
const CROWN = { x: 204, y: 92, w: 80 };

/** A king's crown: a band set with gems, five points each tipped with a pearl, a velvet cap inside, gold. (x, y): the
 *  middle of its band's bottom. */
export function crown(ctx: Ctx, x: number, y: number, w: number): void {
  const h = w * 0.62;
  const body = (c: Ctx) => {
    c.beginPath();
    c.moveTo(x - w / 2, y);
    c.lineTo(x - w / 2 - 3, y - h * 0.38);
    for (let i = 0; i < 5; i++) {
      const px = x - w / 2 + (w * (i + 0.5)) / 5;
      c.lineTo(px - w * 0.06, y - h * 0.42);
      c.lineTo(px, y - h);
      c.lineTo(px + w * 0.06, y - h * 0.42);
    }
    c.lineTo(x + w / 2 + 3, y - h * 0.38);
    c.lineTo(x + w / 2, y);
    c.closePath();
  };
  // the red velvet cap showing between the points
  ctx.fillStyle = '#8a1424';
  ctx.beginPath();
  ctx.ellipse(x, y - h * 0.45, w * 0.44, h * 0.38, 0, Math.PI, 0);
  ctx.fill();
  castShadow(ctx, body, 6, 8, 0.4);
  goldSolid(ctx, body, { x: x - w / 2 - 3, y: y - h, w: w + 6, h }, { line: CARD_LINE });
  // the band and its gems
  const band = (c: Ctx) => {
    c.beginPath();
    c.rect(x - w / 2 - 1, y - h * 0.3, w + 2, h * 0.3);
  };
  goldSolid(ctx, band, { x: x - w / 2, y: y - h * 0.3, w, h: h * 0.3 }, { line: 1.6, polish: 0.7 });
  for (let i = 0; i < 5; i++) {
    const gx = x - w / 2 + (w * (i + 0.5)) / 5;
    const col = i % 2 ? '#2a8ad8' : '#d82a4a';
    const gy = y - h * 0.15;
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.ellipse(gx, gy, 5, 4.4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = GOLD_COL.ink;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = rgba('#ffffff', 0.85);
    ctx.beginPath();
    ctx.arc(gx - 1.4, gy - 1.4, 1.3, 0, Math.PI * 2);
    ctx.fill();
  }
  // the pearls on the points
  for (let i = 0; i < 5; i++) {
    const px = x - w / 2 + (w * (i + 0.5)) / 5;
    const g = ctx.createRadialGradient(px - 1.5, y - h - 2.5, 0.5, px, y - h - 1, 5);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(1, '#c8c0b8');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(px, y - h - 1, 4.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = rgba('#5a4a40', 0.7);
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  rim(ctx, body, 0.6, 3);
}

export const MIDAS_CARD: CardSceneSpec = {
  id: 'midas',
  frame: 'full',
  motion: 'tilt',
  focus: { x: 262, y: 112, r: 72 },
  budget: 2.75 * 1048576,
  layers: [
    {
      // the Trattoria's dining room, dark, the floor of red and cream tiles
      id: 'room',
      depth: 1,
      draw(ctx, r) {
        room(ctx, 'kitchen', { x: 1180, y: 40, w: 640, h: 690 }, '#4a3040');
        checkFloor(ctx, r, FLOOR, GARY.x, { a: '#7a1a2a', b: '#b8aa94' });
      },
    },
    {
      // the crown's light: rays out of it (light: it adds)
      id: 'rays',
      depth: 0.6,
      motion: 'sprite',
      blend: 'lighter',
      box: { x: CROWN.x - 170, y: CROWN.y - 150, w: 340, h: 300 },
      draw(ctx, r) {
        rays(ctx, r, CROWN.x, CROWN.y - 20, 14, 150, '#ffd860', 0.45, Math.PI * 2, 0);
        glowAt(ctx, CROWN.x, CROWN.y - 20, 80, '#ffe090', 0.45);
      },
    },
    {
      // Garlic Gary, struck stiff, gold from the toes up, the gold's edge sparking
      id: 'gary',
      depth: 0.4,
      box: { x: GARY.x - 120, y: 0, w: 260, h: 230 },
      draw(ctx, r) {
        groundShadow(ctx, GARY.x + 14, GARY.y, 80, 10, 0.6);
        // the gold's reflection on the tiles under him
        glowAt(ctx, GARY.x, GARY.y + 10, 90, '#ffc040', 0.35, 0.25);
        footIn(ctx, 'garlicgary', STANCES.struck, GARY.x, GARY.y, GARY.w, (c) => {
          warmSide(c, GARY.x - 70, 70, 90, 90, '#ffe6a0', 0.45);
          gild(c, { x: GARY.x - 120, y: 0, w: 240, h: 230 }, { from: [GARY.x + 120, EDGE - 18, GARY.x - 120, EDGE + 18], feather: 10 });
        });
        // the line of sparks where the gold is spreading
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < 9; i++) {
          const t = i / 8;
          const sx = GARY.x - 64 + t * 128;
          const sy = EDGE + 18 - t * 36 + (r() - 0.5) * 6;
          glowAt(ctx, sx, sy, 10, '#ffe080', 0.5);
        }
        ctx.restore();
        sparks(ctx, r, GARY.x - 30, EDGE + 6, 10, 30, '#fff0a0', 1.2, { up: 0.3 });
        sparks(ctx, r, GARY.x + 36, EDGE - 8, 10, 30, '#fff0a0', 1.2, { up: 0.3 });
      },
    },
    {
      // tips bursting off him (a still: the live code adds more)
      id: 'coins',
      depth: 0.22,
      box: { x: 120, y: 70, w: 340, h: 140 },
      draw(ctx, r) {
        const at: [number, number, number, number][] = [
          [170, 150, 11, -0.4],
          [196, 112, 9, 0.6],
          [380, 104, 10, -0.8],
          [404, 150, 12, 0.3],
          [356, 176, 9, 1.1],
          [214, 184, 10, 0.2],
        ];
        for (const [x, y, rad, rot] of at) {
          glowAt(ctx, x, y, rad * 2.2, '#ffd060', 0.3);
          coin(ctx, x, y, rad, { turn: 0.5 + r() * 0.8, rot });
        }
      },
    },
    {
      // the crown, hanging in the air (a sprite: it bobs)
      id: 'crown',
      depth: 0.1,
      motion: 'sprite',
      box: { x: CROWN.x - CROWN.w / 2 - 14, y: CROWN.y - CROWN.w * 0.62 - 14, w: CROWN.w + 30, h: CROWN.w * 0.62 + 30 },
      draw(ctx) {
        ctx.translate(CROWN.x, CROWN.y);
        ctx.rotate(-0.14);
        ctx.translate(-CROWN.x, -CROWN.y);
        crown(ctx, CROWN.x, CROWN.y, CROWN.w);
      },
    },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'full' }, 0.02, '#ffd8a0', 0.1, SPLIT),
  shade: cardVignette({ frame: 'full' }, 0.55, '#0a0406', 0.42),
};

registerCardScene(MIDAS_CARD, (k) => {
  const cr = k.sprite('crown');
  const ry = k.sprite('rays');
  cr.pivot = [CROWN.x, CROWN.y];
  ry.pivot = [CROWN.x, CROWN.y - 20];
  // coins popping off him and tumbling down, and the gold's edge glittering
  const fx = liveAll(
    twinkles({ x: GARY.x, y: EDGE, rx: 70, ry: 26, every: [0.08, 0.2], size: [3, 6] }),
    twinkles({ x: CROWN.x, y: CROWN.y - 26, rx: 50, ry: 30, every: [0.3, 0.6], size: [3, 6], follow: () => [cr.x, cr.y] }),
    fallingLive({ box: { x: GARY.x - 130, y: 40, w: 260, h: 160 }, n: 6, v: [40, 70], size: [6, 9], draw: (c, s, spin) => coin(c, 0, 0, s, { turn: Math.abs(Math.sin(spin)) * 1.3 + 0.1, rot: spin * 0.3 }) }),
  );
  return {
    update(dt, t) {
      cr.y = Math.sin(t * 1.4) * 5;
      cr.rotation = Math.sin(t * 0.9) * 0.05;
      // (rocking, not turning: the rays above the crown are cut by the frame's top edge)
      ry.rotation = Math.sin(t * 0.6) * 0.06;
      ry.alpha = 0.85 + Math.sin(t * 2.1) * 0.1;
      fx.update(dt, k.calm);
    },
    draw(ctx, t) {
      fx.draw(ctx, t);
    },
  };
});
