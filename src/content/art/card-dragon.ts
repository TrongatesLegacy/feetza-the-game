// Dragon's Breath's card (Legendary: full art, layered, tilting). The roof terrace by night (cardSky.ts): a dragon has
// come down on the parapet, and its head reaches in over the end of the table, jaws wide, breathing a long roaring jet
// of fire down the line of feet: Pedicure Patty in the middle is caught in it, and it lands on Baby Toes at the far
// end, flinching, toes curled (every few seconds the front feet are burned). Far to near: the sky (depth 1), the city
// lit red, the table and the pizza, Patty, Baby Toes, the jet (a sprite: it roars and flickers), the dragon's head (a
// sprite: it heaves with the breath, depth 0.12). Embers stream off the fire, smoke from its nostrils.

import { CARD_LINE, type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { embersLive, liveAll } from '../../art/scene/cardLive';
import { flameJet } from '../../art/scene/fx';
import { type R, SPLIT, glowAt, groundShadow, polyPath, rim, solid, within } from '../../art/scene/kit';
import { STANCES } from '../../art/style/figure';
import { type Ctx, mix, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';
import { footIn, jolt, pizzaOnTable } from './cardBits';
import { CITY, H, TOP, W, nightSky, roofTable, skyline } from './cardSky';
import { warmSide } from './cardShop';

/** The mouth (where the fire leaves it) and where the jet lands (Baby's instep, off the toes). */
const MOUTH: [number, number] = [180, 112];
const LAND: [number, number] = [358, 124];
const BABY = { x: 380, y: 200, w: 120 };
const PATTY = { x: 282, y: 190, w: 86 };
const PIE = { x: 196, y: 202, w: 120 };
const HIDE = '#7a1c24';
const BELLY = '#d0a050';

/** The dragon's head reaching in from the left, side-on, jaws wide: crimson scales lit from the top left, gold plates
 *  under its jaw, horns swept back, a burning eye, teeth, its mouth full of fire's light. */
function head(ctx: Ctx, r: R): void {
  // the neck, out of the frame to the left, spines along its back
  const neck = polyPath([
    [-40, 14],
    [40, 30],
    [70, 118],
    [40, 190],
    [-40, 200],
  ]);
  solid(ctx, neck, { x: -40, y: 14, w: 110, h: 186 }, 'scales', mix(HIDE, '#1a0608', 0.35), { line: CARD_LINE, depth: 0 });
  for (let i = 0; i < 4; i++) {
    const sx = -20 + i * 18;
    const sy = 20 + i * 3;
    solid(ctx, polyPath([[sx - 7, sy + 4], [sx - 2, sy - 22 + i * 3], [sx + 8, sy + 6]]), { x: sx - 8, y: sy - 24, w: 18, h: 32 }, 'stone', '#3a2a24', { line: 1.4, depth: 0 });
  }
  // the lower jaw, dropped open
  const jaw = polyPath([
    [56, 120],
    [110, 128],
    [168, 136],
    [176, 146],
    [140, 160],
    [80, 164],
    [44, 156],
  ]);
  // the mouth's inside, lit by the fire in it
  const mouth = polyPath([
    [62, 112],
    [184, 104],
    [168, 136],
    [110, 128],
    [56, 120],
  ]);
  ctx.fillStyle = '#3a0806';
  mouth(ctx);
  ctx.fill();
  within(ctx, mouth, () => glowAt(ctx, MOUTH[0] - 20, MOUTH[1] + 6, 70, '#ff8a1c', 0.8, 0.6));
  solid(ctx, jaw, { x: 44, y: 120, w: 132, h: 44 }, 'scales', HIDE, { line: CARD_LINE, depth: 0 });
  within(ctx, jaw, () => {
    // gold plates along its underside
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = rgba(mix(BELLY, '#ffe0a0', i * 0.05), 0.85);
      ctx.beginPath();
      ctx.ellipse(70 + i * 18, 158 - i * 2.4, 10, 5, -0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = rgba('#5a2a08', 0.6);
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  });
  // the teeth: down from the upper jaw, up from the lower
  ctx.fillStyle = '#f4ead0';
  ctx.strokeStyle = rgba('#4a2a18', 0.8);
  ctx.lineWidth = 0.8;
  for (let i = 0; i < 7; i++) {
    const tx = 80 + i * 15;
    const ty = 111 - i * 1.0;
    const l = 7 + (i === 5 ? 6 : 0) + r() * 3;
    ctx.beginPath();
    ctx.moveTo(tx - 3, ty);
    ctx.lineTo(tx, ty + l);
    ctx.lineTo(tx + 3, ty);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    const bx = 74 + i * 14;
    const by = 122 + i * 2;
    ctx.beginPath();
    ctx.moveTo(bx - 3, by);
    ctx.lineTo(bx, by - 6 - r() * 3);
    ctx.lineTo(bx + 3, by);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  // the head: skull, brow ridge, the long snout, the upper jaw
  const skull = polyPath([
    [-10, 26],
    [44, 22],
    [92, 36],
    [118, 54],
    [160, 74],
    [188, 88],
    [190, 100],
    [184, 106],
    [120, 110],
    [62, 114],
    [40, 120],
    [10, 112],
  ]);
  solid(ctx, skull, { x: -10, y: 22, w: 200, h: 98 }, 'scales', HIDE, { line: CARD_LINE * 1.1, depth: 0 });
  within(ctx, skull, () => {
    // the scales' rows, lit on their upper edges
    ctx.strokeStyle = rgba('#ffb0a0', 0.25);
    ctx.lineWidth = 1;
    for (let i = 0; i < 26; i++) {
      const sx = 10 + (i % 9) * 20 + (Math.floor(i / 9) % 2) * 10;
      const sy = 46 + Math.floor(i / 9) * 18 + sx * 0.22;
      ctx.beginPath();
      ctx.arc(sx, sy, 8, Math.PI * 1.1, Math.PI * 1.9);
      ctx.stroke();
    }
    // the fire's light from below along the jaw line, the night's on its top
    const g = ctx.createLinearGradient(0, 120, 0, 60);
    g.addColorStop(0, rgba('#ff8a2a', 0.45));
    g.addColorStop(1, rgba('#ff8a2a', 0));
    ctx.fillStyle = g;
    ctx.fillRect(-10, 60, 200, 60);
    // the brow ridge's shadow over the eye
    ctx.fillStyle = rgba('#1a0408', 0.5);
    ctx.beginPath();
    ctx.ellipse(84, 52, 26, 12, 0.3, 0, Math.PI * 2);
    ctx.fill();
  });
  rim(ctx, skull, 0.45, 2.4, '#c8b8ff');
  // the fire's light catching the snout and the jaw from below
  rim(ctx, polyPath([[120, 110], [160, 74], [188, 88], [190, 100], [184, 106]]), 0.7, 3, '#ffa040');
  rim(ctx, jaw, 0.7, 3, '#ffa040');
  // the horns, swept back
  for (const [hx, hy, k] of [
    [30, 30, 1],
    [52, 30, 0.8],
  ] as const) {
    const horn = (c: Ctx) => {
      c.beginPath();
      c.moveTo(hx - 8 * k, hy + 4);
      c.bezierCurveTo(hx - 20 * k, hy - 20 * k, hx - 46 * k, hy - 34 * k, hx - 70 * k, hy - 30 * k);
      c.bezierCurveTo(hx - 44 * k, hy - 24 * k, hx - 14 * k, hy - 10 * k, hx + 8 * k, hy + 2);
      c.closePath();
    };
    solid(ctx, horn, { x: hx - 72 * k, y: hy - 36 * k, w: 82 * k, h: 42 * k }, 'stone', '#d8c8a8', { line: 1.6, depth: 0 });
  }
  // the eye: burning amber, a slit pupil, glowing
  glowAt(ctx, 88, 58, 22, '#ffb020', 0.6);
  ctx.fillStyle = '#ffd040';
  ctx.beginPath();
  ctx.ellipse(88, 58, 10, 5.5, 0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1a0400';
  ctx.beginPath();
  ctx.ellipse(89, 58, 1.8, 5, 0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#2a0806';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.ellipse(88, 58, 10, 5.5, 0.25, 0, Math.PI * 2);
  ctx.stroke();
  glowAt(ctx, 85, 56, 3, '#ffffff', 0.9);
  // the nostril, smouldering
  ctx.fillStyle = '#1a0404';
  ctx.beginPath();
  ctx.ellipse(176, 86, 5, 2.6, 0.4, 0, Math.PI * 2);
  ctx.fill();
  glowAt(ctx, 176, 86, 9, '#ff6a1a', 0.5);
}

export const DRAGON_CARD: CardSceneSpec = {
  id: 'dragon',
  frame: 'full',
  motion: 'tilt',
  focus: { x: 310, y: 124, r: 104 },
  budget: 5.25 * 1048576,
  layers: [
    {
      id: 'sky',
      depth: 1,
      draw(ctx, r) {
        nightSky(ctx, r, {
          stops: [
            [0, '#06061a'],
            [0.5, '#1a1238'],
            [0.82, '#3a1e34'],
            [1, '#7a3028'],
          ],
          stars: 130,
          glow: '#ff7a40',
          glowA: 0.45,
        });
      },
    },
    {
      id: 'city',
      depth: 0.7,
      box: CITY,
      draw(ctx, r) {
        skyline(ctx, r, { tint: '#180c1c', lights: 0.6, lit: [LAND[0] - 60, TOP, '#ff7a2a', 0.4] });
      },
    },
    {
      id: 'table',
      depth: 0.4,
      box: { x: 0, y: TOP - 4, w: W, h: H - TOP + 4 },
      draw(ctx, r) {
        roofTable(ctx, r, LAND[0] - 60, '#ffb070');
      },
    },
    {
      id: 'pie',
      depth: 0.36,
      box: { x: PIE.x - PIE.w * 0.6, y: PIE.y - 40, w: PIE.w * 1.2, h: 70 },
      draw(ctx) {
        pizzaOnTable(ctx, 'margherita', PIE.x, PIE.y, PIE.w, 0.3);
      },
    },
    {
      // Pedicure Patty, in the middle, caught in it
      id: 'patty',
      depth: 0.34,
      box: { x: PATTY.x - 90, y: 0, w: 190, h: PATTY.y + 12 },
      draw(ctx) {
        groundShadow(ctx, PATTY.x + 6, PATTY.y - 2, PATTY.w * 0.42, 5, 0.5);
        footIn(ctx, 'patty', { ...STANCES.flinch, tilt: 0.12 }, PATTY.x, PATTY.y, PATTY.w, (c) => {
          warmSide(c, PATTY.x - 30, PATTY.y - 70, 80, 90, '#ffa050', 0.55);
        }, { rim: { from: [-0.5, -1], col: '#ffc070', a: 0.7 } });
      },
    },
    {
      // Baby Toes at the far end, where the fire lands, flinching, the fire's light on them (the night's dark on their
      // far side, so the pale foot holds its shape)
      id: 'baby',
      depth: 0.28,
      box: { x: BABY.x - 120, y: 0, w: 250, h: BABY.y + 14 },
      draw(ctx) {
        groundShadow(ctx, BABY.x + 8, BABY.y - 2, BABY.w * 0.44, 6, 0.55);
        footIn(ctx, 'baby', { ...STANCES.flinch, tilt: 0.16 }, BABY.x, BABY.y, BABY.w, (c) => {
          warmSide(c, BABY.x - 60, BABY.y - 80, 90, 110, '#ff9a50', 0.55);
          warmSide(c, BABY.x + 70, BABY.y - 50, 70, 110, '#180c1c', 0.45);
        }, { rim: { from: [-1, -0.5], col: '#ffc070', a: 0.75 } });
        jolt(ctx, BABY.x + 76, BABY.y - 70, 16, -0.2, 3, '#ffd8b0');
      },
    },
    {
      // the jet of fire (a sprite: it roars and flickers)
      id: 'jet',
      depth: 0.2,
      motion: 'sprite',
      box: { x: MOUTH[0] - 40, y: 20, w: LAND[0] - MOUTH[0] + 120, h: 170 },
      draw(ctx, r) {
        flameJet(ctx, r, ...MOUTH, ...LAND, 84, ['#c8201a', '#ff7a1c', '#ffd23f']);
      },
    },
    {
      // the dragon's head (a sprite: it heaves with the breath)
      id: 'head',
      depth: 0.12,
      motion: 'sprite',
      box: { x: -60, y: -30, w: 270, h: 240 },
      draw(ctx, r) {
        head(ctx, r);
      },
    },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'full' }, 0.02, '#ffb890', 0.1, { ...SPLIT, cool: mix(SPLIT.cool, '#4a2a5a', 0.4) }),
  shade: cardVignette({ frame: 'full' }, 0.6, '#08040a', 0.42),
};

registerCardScene(DRAGON_CARD, (k) => {
  const hd = k.sprite('head');
  const jet = k.sprite('jet');
  hd.pivot = [-20, 120];
  jet.pivot = [...MOUTH];
  const fx = liveAll(
    embersLive({ x: (MOUTH[0] + LAND[0]) / 2, y: 120, w: 200, h: 120, n: 20, wind: 14 }),
    embersLive({ x: 176, y: 84, w: 8, h: 50, n: 4, col: '#8a6a6a' }),
  );
  return {
    update(dt, t) {
      // heaving with the breath, the jet roaring
      hd.rotation = Math.sin(t * 1.6) * 0.025;
      hd.x = Math.sin(t * 1.6) * 2;
      jet.scaleX = 1 + Math.sin(t * 9) * 0.02 + Math.sin(t * 1.6) * 0.03;
      jet.scaleY = 1 + Math.sin(t * 13) * 0.04;
      jet.alpha = 0.9 + Math.sin(t * 17) * 0.06 + Math.sin(t * 7) * 0.04;
      fx.update(dt, k.calm);
    },
    draw(ctx, t) {
      fx.draw(ctx, t);
    },
  };
});
