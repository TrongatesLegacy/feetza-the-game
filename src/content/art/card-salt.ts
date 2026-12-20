// Sea Salt's card (Common: a still, a pop when bought). On the Beach's deck, Surf's Up Sully comes down on a Margherita
// and a shaker of sea salt rains on his bare foot: it stings, his toes curl and he jerks back up. The salt shaker is
// glass and chrome, lit by the beach's low afternoon sun from the top left; the shack's deck and the sea behind are the
// Beach's own (kitCrop), softened and warmed into the evening so the foot and the white salt read against it.

import { CARD_LINE, type CardSceneSpec, cardGrade, cardVignette, kitCrop } from '../../art/scene/card';
import { SPLIT, castShadow, glassStreak, glowAt, groundShadow, rim, rrPath, solid, within } from '../../art/scene/kit';
import { kitSpec } from '../../art/scene/layers';
import { sparks, sting } from '../../art/scene/fx';
import { STANCES } from '../../art/style/figure';
import { LIGHT } from '../../art/style/kit';
import { type Ctx, mix, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';
import { crystal, footIn, jolt, patch, pizzaOnTable, pour, sweatDrop } from './cardBits';
// (the beach's scene, whose corner the card paints: the backdrops' scenes load an act at a time, src/game/sceneLoad.ts)
import './scene-beach';

/** Where things are (card units: the window is 720 × 200). */
const FOOT = { x: 322, y: 190, w: 128 };
const CAP: [number, number] = [404, 52];

/** The shaker: a faceted glass body and a chrome cap, its cap end at (0, 0), its body up the −y axis (it's drawn
 * turned, cap down towards the foot). */
function shaker(ctx: Ctx): void {
  const bw = 34;
  const bh = 64;
  const body = rrPath(-bw / 2, -bh - 14, bw, bh, 7);
  // the glass: pale, cool, light through it
  ctx.save();
  within(ctx, body, () => {
    const g = ctx.createLinearGradient(-bw / 2, 0, bw / 2, 0);
    g.addColorStop(0, '#9cc0cc');
    g.addColorStop(0.2, '#f2fbff');
    g.addColorStop(0.45, '#cde6ee');
    g.addColorStop(0.8, '#88aebc');
    g.addColorStop(1, '#b8d8e2');
    ctx.fillStyle = g;
    ctx.fillRect(-bw, -bh - 20, bw * 2, bh + 10);
    // the salt inside, slumped towards the cap (it's tipped): grainy white, a shaded far side
    ctx.fillStyle = '#f4f2ec';
    ctx.beginPath();
    ctx.moveTo(-bw, -14);
    ctx.lineTo(-bw, -bh * 0.52);
    ctx.quadraticCurveTo(0, -bh * 0.62, bw, -bh * 0.46);
    ctx.lineTo(bw, -14);
    ctx.closePath();
    ctx.fill();
    for (let i = 0; i < 60; i++) {
      const x = -bw / 2 + ((i * 37) % bw);
      const y = -16 - ((i * 53) % Math.round(bh * 0.44));
      ctx.fillStyle = i % 3 ? 'rgba(160,176,196,0.35)' : 'rgba(255,255,255,0.9)';
      ctx.fillRect(x, y, 1.6, 1.6);
    }
    const sg = ctx.createLinearGradient(-bw / 2, 0, bw / 2, 0);
    sg.addColorStop(0, 'rgba(255,255,255,0)');
    sg.addColorStop(1, 'rgba(70,90,120,0.35)');
    ctx.fillStyle = sg;
    ctx.fillRect(-bw, -bh, bw * 2, bh);
    // the facets: vertical flutes catching the light
    for (let i = 1; i < 5; i++) {
      const x = -bw / 2 + (bw * i) / 5;
      ctx.strokeStyle = rgba(i < 3 ? '#ffffff' : '#5a7a88', 0.45);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(x, -bh - 12);
      ctx.lineTo(x, -16);
      ctx.stroke();
    }
  });
  glassStreak(ctx, -bw / 2 + 7, -bh - 4, -bw / 2 + 7, -24, 2.4, 0.85);
  rim(ctx, body, 0.6, 3);
  ctx.strokeStyle = '#2a3a44';
  ctx.lineWidth = CARD_LINE;
  ctx.lineJoin = 'round';
  body(ctx);
  ctx.stroke();
  // the chrome cap: a domed band, polished, its holes dark
  const cap = (c: Ctx) => {
    c.beginPath();
    c.moveTo(-bw / 2 - 3, -14);
    c.lineTo(-bw / 2 - 2, 2);
    c.quadraticCurveTo(0, 12, bw / 2 + 2, 2);
    c.lineTo(bw / 2 + 3, -14);
    c.closePath();
  };
  solid(ctx, cap, { x: -bw / 2 - 3, y: -14, w: bw + 6, h: 26 }, 'chrome', '#c9d2dc', { line: CARD_LINE, depth: 0 });
  within(ctx, cap, () => {
    // chrome bands: the sky above, the deck below
    ctx.fillStyle = rgba('#ffffff', 0.75);
    ctx.fillRect(-bw / 2 - 4, -12, bw + 8, 3);
    ctx.fillStyle = rgba('#6a5030', 0.35);
    ctx.fillRect(-bw / 2 - 4, -3, bw + 8, 4);
  });
  for (const [hx, hy] of [
    [-8, 6],
    [0, 8],
    [8, 6],
    [-4, 3],
    [4, 3],
  ] as const) {
    ctx.fillStyle = '#20262e';
    ctx.beginPath();
    ctx.ellipse(hx, hy, 1.6, 1.1, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

export const SALT_CARD: CardSceneSpec = {
  id: 'salt',
  frame: 'window',
  motion: 'still',
  // (laid out for the first, wider window: drawn 1.5 times as big into the taller one, round its subject)
  view: { x: -270, y: 0, k: 1.5 },
  focus: { x: 230, y: 128, r: 84 },
  budget: 1.5 * 1048576,
  layers: [
    {
      // the Beach (the shack's deck, the sand, the sea and its sun), softened: the window looks past the foot
      id: 'place',
      draw(ctx) {
        kitCrop(ctx, kitSpec('beach'), { x: 200, y: 372, w: 1500, h: 417 }, { x: 0, y: 0, w: 720, h: 200 }, { blur: 1.6 });
        // the low sun: the beach warmed and darkened into the evening (multiplied), so the white salt reads on it
        ctx.save();
        ctx.globalCompositeOperation = 'multiply';
        const m = ctx.createLinearGradient(0, 0, 720, 200);
        m.addColorStop(0, '#f0c890');
        m.addColorStop(0.55, '#c88a62');
        m.addColorStop(1, '#7a5a6a');
        ctx.fillStyle = m;
        ctx.fillRect(0, 0, 720, 200);
        ctx.restore();
        // air between: a warm haze over the far beach, the deck darker near
        const g = ctx.createLinearGradient(0, 0, 0, 200);
        g.addColorStop(0, rgba('#ffd9a0', 0.18));
        g.addColorStop(0.55, rgba('#ffc890', 0.06));
        g.addColorStop(1, rgba('#2a140a', 0.3));
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, 720, 200);
        // the subject's pool of light: the sun on the foot and the pizza
        glowAt(ctx, FOOT.x + 10, 120, 170, '#ffd9a0', 0.16, 0.7);
      },
    },
    {
      // the pizza she's coming down on, and her shadow on it (darker where she'll land)
      id: 'pizza',
      box: { x: 180, y: 150, w: 300, h: 50 },
      draw(ctx) {
        pizzaOnTable(ctx, 'margherita', FOOT.x + 4, 186, 168, 0.3);
        groundShadow(ctx, FOOT.x + 14, 182, 58, 8, 0.5);
      },
    },
    {
      // Sandy Sandra, stung: toes curled, the top of her foot reddening where the salt lands
      id: 'foot',
      draw(ctx) {
        footIn(ctx, 'surfsully', STANCES.flinch, FOOT.x, FOOT.y, FOOT.w, (c) => {
          patch(c, 350, 84, 36, 28, '#ff4a3a', 0.42);
          patch(c, 322, 110, 24, 16, '#ff4a3a', 0.3);
          // the sun on her from the top left, warm
          patch(c, 290, 60, 80, 80, LIGHT.key, 0.3, 'source-atop');
        });
      },
    },
    {
      // the shaker, tipped and shaken over her; its shadow falls on the foot below it
      id: 'shaker',
      box: { x: 356, y: 0, w: 210, h: 130 },
      draw(ctx) {
        ctx.save();
        ctx.translate(CAP[0], CAP[1]);
        ctx.rotate(0.82);
        ctx.scale(1.25, 1.25);
        castShadow(ctx, rrPath(-17, -78, 34, 80, 8), 10, 8, 0.25);
        shaker(ctx);
        ctx.restore();
        // the shake: quick strokes round it
        jolt(ctx, 520, 14, 18, -0.4, 3, '#fff4dc');
        jolt(ctx, 528, 86, 16, 0.5, 2, '#fff4dc');
      },
    },
    {
      // the salt: a stream from the holes, spreading as it falls, bouncing off her foot
      id: 'salt',
      draw(ctx, r) {
        // (out of the holes and falling: down and a little left, onto the top of his foot)
        pour(ctx, r, CAP[0] - 12, CAP[1] + 10, 352, 82, 110, 3.2, -0.18);
        for (let i = 0; i < 16; i++) {
          const a = -Math.PI / 2 + (r() - 0.5) * 2.4;
          const d = 10 + r() * 26;
          crystal(ctx, 352 + Math.cos(a) * d, 78 + Math.sin(a) * d * 0.7, 2.2 + r() * 1.6, r() * 3, '#ffffff');
        }
        // where it lands on her foot: grains stuck to the skin
        for (let i = 0; i < 14; i++) crystal(ctx, 334 + r() * 44, 82 + r() * 30, 1.8 + r() * 1.2, r() * 3, '#ffffff');
      },
    },
    {
      // the sting: white-hot stars where the salt bites, a few sparks of pain
      id: 'sting',
      draw(ctx, r) {
        sting(ctx, r, 356, 84, 24);
        sting(ctx, r, 318, 108, 13, '#ffd0a0');
        sparks(ctx, r, 356, 84, 6, 30, '#fff0b0', 1.4);
      },
    },
    {
      // the flinch: sweat flung off and the jolt either side of her foot
      id: 'flinch',
      draw(ctx) {
        sweatDrop(ctx, 236, 58, 5.5, Math.PI + 0.5);
        sweatDrop(ctx, 224, 96, 4.2, Math.PI + 0.1);
        sweatDrop(ctx, 404, 46, 4.6, -0.6);
        jolt(ctx, 246, 132, 16, Math.PI + 0.2, 3);
        jolt(ctx, 398, 130, 16, -0.25, 3);
        glowAt(ctx, 356, 84, 60, mix('#ffd27a', '#ffffff', 0.3), 0.12);
      },
    },
  ],
  grade: cardGrade({ frame: 'window' }, 0.04, '#ffd9a0', 0.1, SPLIT),
  shade: cardVignette({ frame: 'window' }, 0.5),
};

registerCardScene(SALT_CARD);
