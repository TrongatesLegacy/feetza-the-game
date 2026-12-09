// Bottomless Pizza's card (Legendary: full art, layered, tilting). The Trattoria's oven roaring behind the counter,
// and on the counter an open pizza box that never runs out: a tower of fresh pizzas rises out of it, one over another,
// up past the top of the card, glowing warmer the higher they go. Tattoo Tony rocks back at the sight. Far to near:
// the room and the oven's fire (depth 1), the counter, Tony, the box's lid, the tower (a sprite: it sways), the
// box's front (depth 0.2). Steam curls off the tower, sparkles glint on it, embers drift up from the oven.

import { CARD_LINE, type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { embersLive, liveAll, twinkles } from '../../art/scene/cardLive';
import { steam } from '../../art/scene/fx';
import { SPLIT, castShadow, glowAt, groundShadow, rim, solid, within } from '../../art/scene/kit';
import { STANCES } from '../../art/style/figure';
import { texture } from '../../art/style/kit';
import { type Ctx, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';
import { footIn, pizzaDisc } from './cardBits';
import { LIP, TOP, W, counter, room, warmSide } from './cardShop';

const BOX = { x: 214, y: LIP - 6, w: 150 };
/** The tower: pizzas every STEP up from the box, leaning a little left as it climbs. */
const STEP = 26;
const N = 9;
const TONY = { x: 384, y: 198, w: 124 };
const CARD = '#c89a62';
const PIZZAS = ['margherita', 'pepperoni', 'hawaiian'];

/** A cardboard box's face (a path), corrugated, printed in red, scuffed on its edges. */
function cardboard(ctx: Ctx, path: (c: Ctx) => void, box: { x: number; y: number; w: number; h: number }, base = CARD): void {
  solid(ctx, path, box, 'canvas', base, { line: CARD_LINE, depth: 0, texA: 0.15 });
  within(ctx, path, () => {
    texture(ctx, 'grain', box, 0.3, 0.9);
    ctx.strokeStyle = rgba('#7a5030', 0.18);
    ctx.lineWidth = 1;
    for (let x = box.x; x < box.x + box.w; x += 3) {
      ctx.beginPath();
      ctx.moveTo(x, box.y);
      ctx.lineTo(x, box.y + box.h);
      ctx.stroke();
    }
  });
}

/** Where pizza i of the tower sits (its centre). */
const at = (i: number): [number, number] => [BOX.x + (i % 2 ? 7 : -7) - i * 2.2 + Math.sin(i * 0.9) * 5, BOX.y - 22 - i * STEP];

export const BOTTOMLESS_CARD: CardSceneSpec = {
  id: 'bottomless',
  frame: 'full',
  motion: 'tilt',
  focus: { x: 300, y: 122, r: 96 },
  budget: 4.5 * 1048576,
  layers: [
    {
      // the Trattoria's wood-fired oven, roaring, out of focus behind the counter
      id: 'room',
      depth: 1,
      draw(ctx) {
        room(ctx, 'trattoria', { x: 0, y: 70, w: 620, h: 665 }, '#5a3a3a', 2);
        glowAt(ctx, 150, 170, 220, '#ff9a3a', 0.28, 0.8);
      },
    },
    {
      id: 'counter',
      depth: 0.35,
      box: { x: 0, y: TOP - 4, w: W, h: 600 - TOP + 4 },
      draw(ctx, r) {
        counter(ctx, r, BOX.x);
      },
    },
    {
      // Tattoo Tony on the counter's marble, rocked back at the sight, the oven's glow on his near side
      id: 'tony',
      depth: 0.33,
      box: { x: TONY.x - 110, y: 0, w: 220, h: TONY.y + 14 },
      draw(ctx) {
        groundShadow(ctx, TONY.x + 8, TONY.y - 2, TONY.w * 0.46, 6, 0.55);
        footIn(ctx, 'tony', { ...STANCES.awe, tilt: 0.12 }, TONY.x, TONY.y, TONY.w, (c) => {
          warmSide(c, TONY.x - 50, TONY.y - 60, 80, 100, '#ffd8a0', 0.5);
        }, { rim: { from: [-1, -0.3], col: '#ffc070', a: 0.5 } });
      },
    },
    {
      // the box's lid, standing open, and the box's floor (the tower rises from it)
      id: 'lid',
      depth: 0.3,
      box: { x: BOX.x - BOX.w / 2 - 20, y: 60, w: BOX.w + 40, h: 160 },
      draw(ctx, r) {
        const { x, y, w } = BOX;
        groundShadow(ctx, x + 10, y + 2, w * 0.62, 8, 0.6);
        // the lid, leaning back, its inside to us: plain board, a grease spot
        const lid = (c: Ctx) => {
          c.beginPath();
          c.moveTo(x - w / 2, y - 22);
          c.lineTo(x - w / 2 + 12, y - 22 - w * 0.62);
          c.lineTo(x + w / 2 - 12, y - 22 - w * 0.62);
          c.lineTo(x + w / 2, y - 22);
          c.closePath();
        };
        castShadow(ctx, lid, 6, 8, 0.35);
        cardboard(ctx, lid, { x: x - w / 2, y: y - 22 - w * 0.62, w, h: w * 0.62 }, '#d8b07a');
        within(ctx, lid, () => {
          ctx.fillStyle = rgba('#8a5a20', 0.25);
          ctx.beginPath();
          ctx.ellipse(x + 20, y - 60, 16, 9, 0.3, 0, Math.PI * 2);
          ctx.fill();
          // the oven's glow on it, and the dark of the box's inside at its foot
          glowAt(ctx, x - w / 2, y - 80, 90, '#ffb060', 0.25);
          const g = ctx.createLinearGradient(0, y - 40, 0, y - 22);
          g.addColorStop(0, rgba('#2a1408', 0));
          g.addColorStop(1, rgba('#2a1408', 0.45));
          ctx.fillStyle = g;
          ctx.fillRect(x - w / 2, y - 40, w, 18);
        });
        // the box's floor: dark inside, lit from above by the tower's glow
        ctx.fillStyle = '#5a3818';
        ctx.beginPath();
        ctx.moveTo(x - w / 2, y - 22);
        ctx.lineTo(x + w / 2, y - 22);
        ctx.lineTo(x + w / 2 + 4, y - 14);
        ctx.lineTo(x - w / 2 - 4, y - 14);
        ctx.closePath();
        ctx.fill();
        glowAt(ctx, x, y - 20, w * 0.5, '#ffd080', 0.5, 0.25);
        void r;
      },
    },
    {
      // the tower of pizzas rising out of it (a sprite: it sways)
      id: 'tower',
      depth: 0.24,
      motion: 'sprite',
      box: { x: BOX.x - 100, y: -10, w: 200, h: BOX.y - 2 + 10 },
      draw(ctx, r) {
        // the glow up the tower: warmer and brighter the higher it goes
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const g = ctx.createLinearGradient(0, BOX.y, 0, 0);
        g.addColorStop(0, rgba('#ffb050', 0.05));
        g.addColorStop(1, rgba('#ffe0a0', 0.4));
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.ellipse(BOX.x - 6, BOX.y / 2 - 10, 70, BOX.y / 2 + 10, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        for (let i = N - 1; i >= 0; i--) {
          const [px, py] = at(i);
          const w = 124 - i * 2;
          // each casts a soft shadow on the one under it
          ctx.fillStyle = rgba('#1a0804', 0.35);
          ctx.beginPath();
          ctx.ellipse(px + 4, py + 9, w * 0.48, 7, 0, 0, Math.PI * 2);
          ctx.fill();
          pizzaDisc(ctx, PIZZAS[i % 3], px, py, w, 0.28, (i % 2 ? 1 : -1) * 0.05 + (r() - 0.5) * 0.04);
        }
        // the light catching the edges of the crusts on the lit side
        for (let i = 0; i < N; i++) {
          const [px, py] = at(i);
          glowAt(ctx, px - 40, py - 2, 16, '#fff0c0', 0.18);
        }
        steam(ctx, r, BOX.x - 20, 40, 60, 50, 0.25);
      },
    },
    {
      // the box's front: corrugated board printed with the Trattoria's name
      id: 'front',
      depth: 0.2,
      box: { x: BOX.x - BOX.w / 2 - 10, y: BOX.y - 30, w: BOX.w + 20, h: 40 },
      draw(ctx) {
        const { x, y, w } = BOX;
        const front = (c: Ctx) => {
          c.beginPath();
          c.rect(x - w / 2 - 4, y - 16, w + 8, 18);
        };
        cardboard(ctx, front, { x: x - w / 2 - 4, y: y - 16, w: w + 8, h: 18 });
        ctx.save();
        ctx.font = "14px 'Lilita One', sans-serif";
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#b81e2a';
        ctx.fillText('FEETZA', x, y - 6);
        ctx.restore();
        rim(ctx, front, 0.4, 2);
      },
    },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'full' }, 0.02, '#ffd8a0', 0.1, SPLIT),
  shade: cardVignette({ frame: 'full' }, 0.55, '#0a0406', 0.42),
};

registerCardScene(BOTTOMLESS_CARD, (k) => {
  const tower = k.sprite('tower');
  tower.pivot = [BOX.x, BOX.y - 20];
  const fx = liveAll(
    twinkles({ x: BOX.x - 10, y: 90, rx: 70, ry: 80, every: [0.25, 0.6], size: [3, 6], follow: () => [tower.x, tower.y] }),
    embersLive({ x: 140, y: 200, w: 160, h: 200, n: 12, wind: 6 }),
  );
  return {
    update(dt, t) {
      tower.rotation = Math.sin(t * 0.9) * 0.025;
      tower.y = Math.sin(t * 1.8) * 2;
      fx.update(dt, k.calm);
    },
    draw(ctx, t) {
      fx.draw(ctx, t);
    },
  };
});
