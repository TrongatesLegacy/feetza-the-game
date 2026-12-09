// Hand of Dough's card (Legendary: full art, layered, tilting). Nonna's pantry, its floured board: out of a cloud of
// flour in a shaft of light comes a great fist of dough, kneaded smooth and floured, and lands a punch on Crusty Foot,
// knocking him sideways in a burst of flour (every hit lands 60% harder). Far to near: the pantry (depth 1), the light,
// the floured worktop, Crusty, the burst, the fist (a sprite: it pounds, depth 0.1). Flour drifts in the light.

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { liveAll, motesLive } from '../../art/scene/cardLive';
import { puff, sparks, sting } from '../../art/scene/fx';
import { type R, SPLIT, castShadow, glowAt, groundShadow, rim, solid, within } from '../../art/scene/kit';
import { shaft } from '../../art/scene/light';
import { STANCES } from '../../art/style/figure';
import { texture } from '../../art/style/kit';
import { type Ctx, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';
import { footIn, jolt, patch } from './cardBits';
import { H, TOP, W, counter, room, warmSide } from './cardShop';

const DOUGH = '#f0d6a4';
/** The fist: its middle and size; the arm comes in from the top left. */
const FIST = { x: 206, y: 98, s: 70 };
const CRUSTY = { x: 372, y: 200, w: 128 };
const HIT = { x: 300, y: 118 };

/** Flour dusting over what was just painted (inside a clip): soft white speckles, thicker on the top. */
function flour(ctx: Ctx, r: R, x: number, y: number, w: number, h: number, a = 0.5): void {
  for (let i = 0; i < 90; i++) {
    const px = x + r() * w;
    const py = y + r() ** 1.6 * h;
    ctx.fillStyle = rgba('#ffffff', a * (0.3 + r() * 0.7));
    ctx.beginPath();
    ctx.arc(px, py, 0.6 + r() * 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** The dough arm and fist: the forearm from off the top left, the fist clenched, knuckles towards its target. */
function fist(ctx: Ctx, r: R): void {
  const { x, y, s } = FIST;
  // the arm: a thick soft tube from off the card to the wrist
  const arm = (c: Ctx) => {
    c.beginPath();
    c.moveTo(-40, -60);
    c.lineTo(40, -60);
    c.quadraticCurveTo(x - s * 0.5, y - s * 1.4, x - s * 0.2, y - s * 0.7);
    c.lineTo(x - s * 1.0, y + s * 0.1);
    c.quadraticCurveTo(x - s * 1.6, y - s * 0.6, -40, -60);
    c.closePath();
  };
  castShadow(ctx, arm, 8, 12, 0.35);
  solid(ctx, arm, { x: -40, y: -60, w: x + 40, h: y + 60 }, 'plush', DOUGH, { line: 2.2, depth: 0 });
  within(ctx, arm, () => {
    texture(ctx, 'grain', { x: -40, y: -60, w: x + 40, h: y + 60 }, 0.25, 1.2);
    flour(ctx, r, -40, -60, x + 40, y + 60, 0.35);
  });
  // the fist: the back of the hand, then four finger rolls curled under, knuckles leading down and right
  const back = (c: Ctx) => {
    c.beginPath();
    c.ellipse(x - s * 0.15, y - s * 0.15, s * 0.95, s * 0.78, -0.55, 0, Math.PI * 2);
  };
  castShadow(ctx, back, 8, 12, 0.4);
  solid(ctx, back, { x: x - s * 1.1, y: y - s, w: s * 1.9, h: s * 1.7 }, 'plush', DOUGH, { line: 2.2, depth: 0 });
  within(ctx, back, () => {
    texture(ctx, 'grain', { x: x - s * 1.1, y: y - s, w: s * 1.9, h: s * 1.7 }, 0.25, 1.2);
    flour(ctx, r, x - s * 1.1, y - s, s * 1.9, s * 1.7, 0.45);
  });
  rim(ctx, back, 0.5, 3);
  rim(ctx, arm, 0.4, 3);
  // the fingers, curled: four rolls along the fist's lower right, each its own soft sausage, its knuckle catching the
  // light, a deep crease between it and the next
  for (let i = 0; i < 4; i++) {
    const t = i / 3;
    const fx = x + s * (0.05 + t * 0.62);
    const fy = y + s * (0.55 - t * 0.68);
    const ang = -0.55 - 0.15 * t;
    const roll = (c: Ctx) => {
      c.beginPath();
      c.ellipse(fx, fy, s * 0.36, s * 0.24, ang, 0, Math.PI * 2);
    };
    castShadow(ctx, roll, 3, 5, 0.45);
    solid(ctx, roll, { x: fx - s * 0.4, y: fy - s * 0.3, w: s * 0.8, h: s * 0.6 }, 'plush', DOUGH, { line: 1.8, depth: 0 });
    within(ctx, roll, () => {
      flour(ctx, r, fx - s * 0.4, fy - s * 0.3, s * 0.8, s * 0.6, 0.4);
      // the knuckle: a rounded ridge at the roll's outer end, lit on its top
      const kx = fx + Math.cos(ang) * s * 0.2;
      const ky = fy + Math.sin(ang) * s * 0.2;
      const g = ctx.createRadialGradient(kx - s * 0.04, ky - s * 0.08, 0, kx, ky, s * 0.2);
      g.addColorStop(0, rgba('#fff8e8', 0.7));
      g.addColorStop(1, rgba('#fff8e8', 0));
      ctx.fillStyle = g;
      ctx.fillRect(kx - s * 0.2, ky - s * 0.2, s * 0.4, s * 0.4);
    });
  }
  // the thumb wrapped across the front of the fingers, its nail at its tip
  const thumb = (c: Ctx) => {
    c.beginPath();
    c.ellipse(x - s * 0.05, y + s * 0.12, s * 0.5, s * 0.2, -1.05, 0, Math.PI * 2);
  };
  castShadow(ctx, thumb, 3, 5, 0.45);
  solid(ctx, thumb, { x: x - s * 0.6, y: y - s * 0.4, w: s * 1.1, h: s * 1.1 }, 'plush', DOUGH, { line: 1.8, depth: 0 });
  const nx = x - s * 0.05 + Math.cos(-1.05) * s * 0.36;
  const ny = y + s * 0.12 + Math.sin(-1.05) * s * 0.36;
  ctx.fillStyle = rgba('#fff4dc', 0.85);
  ctx.strokeStyle = rgba('#8a6a40', 0.7);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.ellipse(nx, ny, s * 0.08, s * 0.11, -1.05, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
}

export const HAND_OF_DOUGH_CARD: CardSceneSpec = {
  id: 'handofdough',
  frame: 'full',
  motion: 'tilt',
  focus: { x: 288, y: 122, r: 100 },
  budget: 4.75 * 1048576,
  layers: [
    {
      // Nonna's pantry by her lamp, its board and shelves, dark and out of focus
      id: 'room',
      depth: 1,
      draw(ctx, r) {
        room(ctx, 'nonna', { x: 520, y: 220, w: 640, h: 690 }, '#5a3a3a');
        shaft(ctx, r, [120, -10, 260, -10], [180, 200, 440, 200], '#fff0d0', 0.22, { streaks: 5, motes: 0 });
      },
    },
    {
      // the floured marble worktop
      id: 'counter',
      depth: 0.4,
      box: { x: 0, y: TOP - 4, w: W, h: H - TOP + 4 },
      draw(ctx, r) {
        counter(ctx, r, 300);
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, TOP, W, 206 - TOP);
        ctx.clip();
        flour(ctx, r, 120, TOP, 360, 24, 0.5);
        glowAt(ctx, 300, TOP + 10, 120, '#ffffff', 0.18, 0.2);
        ctx.restore();
      },
    },
    {
      // Crusty Foot, knocked sideways by the punch
      id: 'crusty',
      depth: 0.32,
      box: { x: CRUSTY.x - 130, y: 0, w: 270, h: CRUSTY.y + 14 },
      draw(ctx) {
        groundShadow(ctx, CRUSTY.x + 8, CRUSTY.y - 2, CRUSTY.w * 0.44, 6, 0.55);
        footIn(ctx, 'crusty', { ...STANCES.struck, tilt: 0.24 }, CRUSTY.x, CRUSTY.y, CRUSTY.w, (c) => {
          warmSide(c, CRUSTY.x - 50, CRUSTY.y - 70, 80, 100, '#fff0d0', 0.5);
          patch(c, HIT.x + 20, HIT.y + 10, 40, 34, '#ff8a6a', 0.35);
        }, { rim: { from: [-1, -0.5], col: '#fff4d8', a: 0.5 } });
        jolt(ctx, CRUSTY.x + 78, CRUSTY.y - 90, 18, -0.2, 3, '#fff4e0');
      },
    },
    {
      // the burst where the punch lands: flour flying, a white-hot sting
      id: 'burst',
      depth: 0.2,
      box: { x: HIT.x - 90, y: HIT.y - 80, w: 180, h: 160 },
      draw(ctx, r) {
        puff(ctx, r, HIT.x + 16, HIT.y + 22, 90, 36, '#f4ece0', '#ffffff', 0.75);
        sting(ctx, r, HIT.x, HIT.y, 26, '#fff4c8');
        sparks(ctx, r, HIT.x, HIT.y, 10, 60, '#ffffff', 1.6);
      },
    },
    {
      // the fist of dough (a sprite: it pounds)
      id: 'fist',
      depth: 0.1,
      motion: 'sprite',
      box: { x: -40, y: -60, w: FIST.x + FIST.s * 1.4 + 40, h: FIST.y + FIST.s * 1.3 + 60 },
      draw(ctx, r) {
        fist(ctx, r);
      },
    },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'full' }, 0.02, '#ffd8b0', 0.1, SPLIT),
  shade: cardVignette({ frame: 'full' }, 0.55, '#0a0406', 0.42),
};

registerCardScene(HAND_OF_DOUGH_CARD, (k) => {
  const f = k.sprite('fist');
  const fx = liveAll(motesLive({ box: { x: 120, y: 0, w: 330, h: 200 }, n: 22, v: [3, 9], down: true, size: 1.4, col: '#ffffff', a: 0.5 }));
  return {
    update(dt, t) {
      // pounding: a quick drive in, a slow draw back
      const p = (t * 0.8) % 1;
      const d = p < 0.25 ? 1 - p / 0.25 : (p - 0.25) / 0.75;
      f.x = -d * 10;
      f.y = -d * 8;
      fx.update(dt, k.calm);
    },
    draw(ctx, t) {
      fx.draw(ctx, t);
    },
  };
});
