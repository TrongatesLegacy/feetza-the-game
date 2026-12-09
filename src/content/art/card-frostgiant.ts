// Frost Giant's card (Legendary: full art, layered, tilting). The roof terrace on a winter night (cardSky.ts): a frost
// giant looms in the clouds over the city, only his two burning blue eyes and his rimed brow showing, and his breath
// pours down over the terrace as a blizzard. Everything on the table is frozen where it stood (every few seconds every
// foot frozen, and hurt): Tattoo Tony, near, locked in a block of clear ice, Barefoot Bob further off the same, frost
// spreading across the cloth and the pizza. Far to near: the sky and the giant's eyes (depth 1; the eyes a sprite: they
// glow and narrow), the city under snow, the table and the frost, Bob in his ice, Tony in his, his breath sweeping
// over them all (a sprite: it billows, depth 0.2). Snow falls, the breath's flakes stream down.

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { fallingLive, liveAll } from '../../art/scene/cardLive';
import { ICE, frost, iceBlock } from '../../art/scene/fx';
import { type R, SPLIT, glowAt, groundShadow } from '../../art/scene/kit';
import { softly } from '../../art/scene/paint';
import { STANCES } from '../../art/style/figure';
import { type Ctx, mix, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';
import { footIn, pizzaOnTable } from './cardBits';
import { CITY, H, TOP, W, nightSky, roofTable, skyline, stormBank } from './cardSky';
import { warmSide } from './cardShop';

const EYES = { x: 240, y: 54, gap: 84 };
const TONY = { x: 374, y: 198, w: 120 };
const BOB = { x: 104, y: 190, w: 88 };
const PIE = { x: 244, y: 198, w: 140 };

/** The giant's eyes in the cloud: burning cold almonds under a rimed brow, a glow round each. */
function eyes(ctx: Ctx): void {
  // (drawn a half again as big round the middle between them)
  ctx.save();
  ctx.translate(EYES.x, EYES.y);
  ctx.scale(1.5, 1.5);
  ctx.translate(-EYES.x, -EYES.y);
  for (const s of [-1, 1]) {
    const x = EYES.x + (s * EYES.gap) / 3;
    const y = EYES.y;
    glowAt(ctx, x, y, 60, '#5ac8ff', 0.7, 0.6);
    glowAt(ctx, x, y, 24, '#c8f4ff', 0.6, 0.6);
    // the brow: a heavy ridge of frost over it, angled down to the middle (a scowl)
    ctx.fillStyle = rgba('#e8f6ff', 0.75);
    ctx.beginPath();
    ctx.moveTo(x - s * 26, y - 16);
    ctx.quadraticCurveTo(x, y - 22 + s * 2, x + s * 22, y - 8);
    ctx.lineTo(x + s * 20, y - 4);
    ctx.quadraticCurveTo(x, y - 14, x - s * 24, y - 10);
    ctx.closePath();
    ctx.fill();
    // the eye: an almond, white-hot to blue at its corners, narrowed
    const g = ctx.createRadialGradient(x, y, 0, x, y, 18);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.4, '#c8f4ff');
    g.addColorStop(1, '#3aa8e8');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x - 18, y + 1);
    ctx.quadraticCurveTo(x - s * 4, y - 9, x + 18, y - 1 + s * 2);
    ctx.quadraticCurveTo(x + s * 2, y + 7, x - 18, y + 1);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

/** His breath: a cone of blizzard pouring down from between his eyes over the terrace, soft and cold, streaked. */
function breath(ctx: Ctx, r: R): void {
  const x0 = EYES.x;
  const y0 = EYES.y + 40;
  softly(ctx, { x: -40, y: 0, w: W + 80, h: TOP + 40 }, (c) => {
    for (let i = 0; i < 18; i++) {
      const t = r();
      const ang = 0.35 + (r() - 0.5) * 1.3;
      const len = 180 + r() * 220;
      const g = c.createLinearGradient(x0, y0, x0 + Math.cos(ang) * len, y0 + Math.sin(ang) * len);
      g.addColorStop(0, rgba('#e8f8ff', 0.05 + t * 0.07));
      g.addColorStop(1, rgba('#bfe8ff', 0));
      c.strokeStyle = g;
      c.lineWidth = 10 + r() * 20;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(x0, y0);
      c.quadraticCurveTo(x0 + Math.cos(ang - 0.2) * len * 0.5, y0 + Math.sin(ang - 0.2) * len * 0.5, x0 + Math.cos(ang) * len, y0 + Math.sin(ang) * len);
      c.stroke();
    }
  }, 0.35, 'lighter');
  // the snow in it, driven along
  ctx.fillStyle = rgba('#ffffff', 0.55);
  for (let i = 0; i < 70; i++) {
    const ang = 0.35 + (r() - 0.5) * 1.2;
    const d = 40 + r() * 340;
    ctx.beginPath();
    ctx.arc(x0 + Math.cos(ang) * d, y0 + Math.sin(ang) * d, 0.8 + r() * 1.4, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** A foot frozen where it stood: the foot, chilled blue, in its block of ice. */
function frozen(ctx: Ctx, r: R, id: string, x: number, y: number, w: number, near: boolean): void {
  groundShadow(ctx, x + 6, y - 2, w * 0.46, near ? 7 : 5, 0.5);
  footIn(ctx, id, { ...STANCES.struck, tilt: 0.06 }, x, y, w, (c) => {
    // chilled: a cold blue over it, deeper on its far side
    c.globalCompositeOperation = 'source-atop';
    c.fillStyle = rgba('#3a78c8', 0.22);
    c.fillRect(x - w, y - w * 2, w * 2, w * 2.2);
    warmSide(c, x + w * 0.5, y - w * 0.4, w * 0.6, w * 0.9, '#0e1a30', 0.4);
  }, { rim: { from: [-0.6, -1], col: '#e8f8ff', a: 0.75, w: 6 } });
  iceBlock(ctx, r, x + 2, y + 2, w * 1.12, w * 1.08);
}

export const FROST_GIANT_CARD: CardSceneSpec = {
  id: 'frostgiant',
  frame: 'full',
  motion: 'tilt',
  focus: { x: 310, y: 120, r: 100 },
  budget: 5.5 * 1048576,
  layers: [
    {
      // a winter night: snow cloud low over the city, the giant in it
      id: 'sky',
      depth: 1,
      draw(ctx, r) {
        nightSky(ctx, r, {
          stops: [
            [0, '#060c1e'],
            [0.5, '#142a4a'],
            [0.82, '#2a4a6a'],
            [1, '#6a8aa8'],
          ],
          stars: 50,
          glow: '#a8d0f0',
          glowA: 0.35,
        });
        stormBank(ctx, r, 34, EYES.x, EYES.y, { lit: '#4a6a90', body: '#141e36', shadow: '#060a18', n: 8, h: 54 });
        stormBank(ctx, r, 84, EYES.x, EYES.y, { lit: '#5a7898', body: '#1a2640', shadow: '#080e1c', n: 6, a: 0.7, h: 36 });
      },
    },
    {
      // the giant's eyes in the cloud (a sprite: they glow and narrow)
      id: 'eyes',
      depth: 0.95,
      motion: 'sprite',
      box: { x: EYES.x - EYES.gap / 2 - 90, y: EYES.y - 70, w: EYES.gap + 180, h: 140 },
      draw(ctx) {
        eyes(ctx);
      },
    },
    {
      id: 'city',
      depth: 0.7,
      box: CITY,
      draw(ctx, r) {
        skyline(ctx, r, { tint: '#0e1a30', lights: 0.6, lit: [EYES.x, TOP - 40, '#bfe8ff', 0.3] });
      },
    },
    {
      // the table, frost spreading over the cloth from the pizza
      id: 'table',
      depth: 0.4,
      box: { x: 0, y: TOP - 4, w: W, h: H - TOP + 4 },
      draw(ctx, r) {
        roofTable(ctx, r, EYES.x, '#e0f4ff');
        frost(ctx, r, PIE.x, TOP + 14, 260, 20, 0.7);
      },
    },
    {
      // the pizza, frosted over
      id: 'pie',
      depth: 0.36,
      box: { x: PIE.x - PIE.w * 0.6, y: PIE.y - 40, w: PIE.w * 1.2, h: 70 },
      draw(ctx, r) {
        pizzaOnTable(ctx, 'pepperoni', PIE.x, PIE.y, PIE.w, 0.3);
        ctx.fillStyle = rgba(ICE.face, 0.35);
        ctx.beginPath();
        ctx.ellipse(PIE.x, PIE.y, PIE.w * 0.48, PIE.w * 0.14, 0, 0, Math.PI * 2);
        ctx.fill();
        frost(ctx, r, PIE.x, PIE.y, PIE.w * 0.4, PIE.w * 0.12, 0.6);
      },
    },
    {
      // Barefoot Bob, further off, frozen in his ice
      id: 'bob',
      depth: 0.34,
      box: { x: BOB.x - 90, y: 0, w: 190, h: BOB.y + 14 },
      draw(ctx, r) {
        frozen(ctx, r, 'bob', BOB.x, BOB.y, BOB.w, false);
      },
    },
    {
      // Tattoo Tony, near, frozen in his
      id: 'tony',
      depth: 0.26,
      box: { x: TONY.x - 120, y: 0, w: 250, h: TONY.y + 16 },
      draw(ctx, r) {
        frozen(ctx, r, 'tony', TONY.x, TONY.y, TONY.w, true);
      },
    },
    {
      // his breath, pouring down over the terrace (a sprite of light: it billows)
      id: 'breath',
      depth: 0.2,
      motion: 'sprite',
      blend: 'lighter',
      box: { x: 0, y: 0, w: W, h: TOP + 40 },
      draw(ctx, r) {
        breath(ctx, r);
      },
    },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'full' }, 0.06, '#c0e0ff', 0.12, { ...SPLIT, warm: mix(SPLIT.warm, '#e0f0ff', 0.7) }),
  shade: cardVignette({ frame: 'full' }, 0.58, '#040a14', 0.42),
};

registerCardScene(FROST_GIANT_CARD, (k) => {
  const ey = k.sprite('eyes');
  const br = k.sprite('breath');
  ey.pivot = [EYES.x, EYES.y];
  br.pivot = [EYES.x, EYES.y + 40];
  const flake = (c: CanvasRenderingContext2D, s: number) => {
    c.fillStyle = 'rgba(255,255,255,0.85)';
    c.beginPath();
    c.arc(0, 0, s * 0.3, 0, Math.PI * 2);
    c.fill();
  };
  const fx = liveAll(fallingLive({ box: { x: 0, y: 0, w: W, h: TOP + 20 }, n: 40, v: [18, 40], size: [3, 7], draw: flake }));
  return {
    update(dt, t) {
      // the eyes burn and narrow, now and then
      const blink = Math.max(0, Math.sin(t * 0.9)) ** 8;
      ey.scaleY = 1 - blink * 0.5;
      ey.alpha = 0.85 + Math.sin(t * 2.3) * 0.15;
      br.alpha = 0.75 + Math.sin(t * 1.4) * 0.2;
      br.scaleX = 1 + Math.sin(t * 1.4) * 0.03;
      br.scaleY = 1 + Math.sin(t * 1.4) * 0.03;
      fx.update(dt, k.calm);
    },
    draw(ctx, t) {
      fx.draw(ctx, t);
    },
  };
});
