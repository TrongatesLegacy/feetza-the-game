// Head Chef's card (Legendary: full art, layered, tilting). The Trattoria's kitchen pass in a cloud of steam: the
// Head Chef's tall toque hangs in the air, haloed in gold, and every throw goes out double: two ripe tomatoes fly side
// by side from under it, the first bursting on Sunburnt Sue as the second follows it in (every throw fires 1 extra
// prop). Far to near: the kitchen (depth 1), the steam, the marble pass, Sue and the splat, the toque, the two
// tomatoes (sprites: they fly on, depth 0.1). The toque bobs, steam drifts, sparkles turn round the hat.

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { liveAll, twinkles } from '../../art/scene/cardLive';
import { splat, steam } from '../../art/scene/fx';
import { type R, SPLIT, castShadow, glowAt, groundShadow, rim, solid, within } from '../../art/scene/kit';
import { STANCES } from '../../art/style/figure';
import { type Ctx, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';
import { footIn, jolt, patch } from './cardBits';
import { toque } from './cardKitchen';
import { H, TOP, W, counter, room, wallGlow, warmSide } from './cardShop';

const HAT = { x: 156, y: 112, w: 84 };
const SUE = { x: 384, y: 198, w: 112 };
/** Where the first tomato bursts on Sue, and the two in flight (centre, radius). */
const HIT = { x: 346, y: 124 };
const TOMS: [number, number, number][] = [
  [270, 90, 17],
  [236, 130, 17],
];

/** A ripe tomato, (x, y) its middle, `rad` round: glossy red, a green calyx, the light's gloss, flying along `dir`. */
function tomato(ctx: Ctx, r: R, x: number, y: number, rad: number, dir: number): void {
  // a streak behind it, back along its flight
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const bx = x - Math.cos(dir) * rad * 5;
  const by = y - Math.sin(dir) * rad * 5;
  const g = ctx.createLinearGradient(x, y, bx, by);
  g.addColorStop(0, rgba('#ffe0a0', 0.5));
  g.addColorStop(1, rgba('#ffe0a0', 0));
  ctx.strokeStyle = g;
  ctx.lineWidth = rad * 1.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(bx, by);
  ctx.stroke();
  ctx.restore();
  const body = (c: Ctx) => {
    c.beginPath();
    c.ellipse(x, y, rad * 1.08, rad * 0.94, 0, 0, Math.PI * 2);
  };
  castShadow(ctx, body, 4, 6, 0.35);
  solid(ctx, body, { x: x - rad * 1.1, y: y - rad, w: rad * 2.2, h: rad * 2 }, 'plastic', '#d8281a', { line: 1.8, depth: 0 });
  within(ctx, body, () => {
    // its lobes: soft creases from the top
    ctx.strokeStyle = rgba('#7a0a04', 0.35);
    ctx.lineWidth = 1.2;
    for (const k of [-0.5, 0.5]) {
      ctx.beginPath();
      ctx.moveTo(x + k * rad * 0.3, y - rad * 0.8);
      ctx.quadraticCurveTo(x + k * rad * 0.9, y, x + k * rad * 0.4, y + rad * 0.8);
      ctx.stroke();
    }
  });
  rim(ctx, body, 0.5, 2);
  ctx.fillStyle = rgba('#ffffff', 0.8);
  ctx.beginPath();
  ctx.ellipse(x - rad * 0.4, y - rad * 0.42, rad * 0.26, rad * 0.14, -0.6, 0, Math.PI * 2);
  ctx.fill();
  // the calyx: a green star on top
  ctx.fillStyle = '#3f8a2a';
  ctx.strokeStyle = '#1a3a10';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5 + r() * 0.1;
    const rr = i % 2 ? rad * 0.16 : rad * 0.48;
    ctx.lineTo(x + Math.cos(a) * rr, y - rad * 0.78 + Math.sin(a) * rr * 0.45);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

export const HEAD_CHEF_CARD: CardSceneSpec = {
  id: 'headchef',
  frame: 'full',
  motion: 'tilt',
  focus: { x: 288, y: 124, r: 100 },
  budget: 4.5 * 1048576,
  layers: [
    {
      // the kitchen: its hanging pans and tiles, dark and out of focus
      id: 'room',
      depth: 1,
      draw(ctx, r) {
        room(ctx, 'kitchen', { x: 1200, y: 40, w: 640, h: 690 }, '#4a3a44');
        wallGlow(ctx, HAT.x, 100, 200, '#ffe0a0', 0.24);
        steam(ctx, r, 280, 160, 260, 160, 0.18, '#fff4e8', 6);
      },
    },
    {
      // the marble pass
      id: 'counter',
      depth: 0.4,
      box: { x: 0, y: TOP - 4, w: W, h: H - TOP + 4 },
      draw(ctx, r) {
        counter(ctx, r, 300);
      },
    },
    {
      // Sunburnt Sue, hit: the first tomato bursts on her
      id: 'sue',
      depth: 0.32,
      box: { x: SUE.x - 120, y: 0, w: 240, h: SUE.y + 14 },
      draw(ctx, r) {
        groundShadow(ctx, SUE.x + 8, SUE.y - 2, SUE.w * 0.46, 6, 0.55);
        footIn(ctx, 'sue', { ...STANCES.struck, tilt: 0.16 }, SUE.x, SUE.y, SUE.w, (c) => {
          warmSide(c, SUE.x - 50, SUE.y - 70, 80, 100, '#ffe6c0', 0.45);
          patch(c, HIT.x + 12, HIT.y + 6, 36, 30, '#c81e14', 0.35);
        }, { rim: { from: [-1, -0.4], col: '#fff0c8', a: 0.45 } });
        splat(ctx, r, HIT.x, HIT.y, 20, '#d8281a', Math.PI + 0.3);
        jolt(ctx, SUE.x + 74, SUE.y - 80, 16, -0.2, 3, '#fff4e0');
      },
    },
    {
      // the Head Chef's toque, haloed in gold (a sprite: it bobs)
      id: 'hat',
      depth: 0.2,
      motion: 'sprite',
      box: { x: HAT.x - 100, y: HAT.y - 150, w: 200, h: 170 },
      draw(ctx) {
        glowAt(ctx, HAT.x, HAT.y - 50, 90, '#ffd870', 0.4);
        ctx.save();
        ctx.translate(HAT.x, HAT.y);
        ctx.rotate(-0.12);
        toque(ctx, 0, 0, HAT.w);
        ctx.restore();
      },
    },
    {
      // the two tomatoes, side by side, flying on (sprites: they fly)
      id: 'tom1',
      depth: 0.12,
      motion: 'sprite',
      box: { x: TOMS[0][0] - 100, y: TOMS[0][1] - 40, w: 130, h: 80 },
      draw(ctx, r) {
        tomato(ctx, r, TOMS[0][0], TOMS[0][1], TOMS[0][2], 0.32);
      },
    },
    {
      id: 'tom2',
      depth: 0.1,
      motion: 'sprite',
      box: { x: TOMS[1][0] - 100, y: TOMS[1][1] - 40, w: 130, h: 80 },
      draw(ctx, r) {
        tomato(ctx, r, TOMS[1][0], TOMS[1][1], TOMS[1][2], 0.1);
      },
    },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'full' }, 0.02, '#ffd8b0', 0.1, SPLIT),
  shade: cardVignette({ frame: 'full' }, 0.55, '#0a0406', 0.42),
};

registerCardScene(HEAD_CHEF_CARD, (k) => {
  const hat = k.sprite('hat');
  const t1 = k.sprite('tom1');
  const t2 = k.sprite('tom2');
  hat.pivot = [HAT.x, HAT.y];
  const fx = liveAll(twinkles({ x: HAT.x, y: HAT.y - 60, rx: 60, ry: 60, every: [0.25, 0.6], size: [3, 6], follow: () => [hat.x, hat.y] }));
  return {
    update(dt, t) {
      hat.y = Math.sin(t * 1.3) * 5;
      hat.rotation = Math.sin(t * 0.9) * 0.04;
      // the tomatoes rushing on along their flight and easing back (a hovering loop, never quite landing)
      const a = Math.sin(t * 2.1);
      const b = Math.sin(t * 2.1 + 0.9);
      t1.x = a * 9;
      t1.y = a * 3;
      t2.x = b * 9;
      t2.y = b * 1;
      fx.update(dt, k.calm);
    },
    draw(ctx, t) {
      fx.draw(ctx, t);
    },
  };
});
