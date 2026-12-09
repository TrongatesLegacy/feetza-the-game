// Second Oven's card (Legendary: full art, layered, tilting). The Trattoria's kitchen: the spare oven, a black
// cast-iron range with a brass Nº 2 on its brow, kept cold for the worst night, has just roared alight; its door has
// dropped open and three fresh pizzas burst out of the blaze, flying back to the table (once a run, if your last pizza
// goes, all come back). Clumsy Clara, caught in front of it, is blown back off her toes. Far to near: the kitchen
// (depth 1), the floor, the range and its fire, the flare (a sprite of light: it flickers), the door, Clara, the
// flying pizzas (a sprite: they climb, swell and rock, depth 0.1). Embers stream out of the mouth.

import { CARD_LINE, type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { embersLive, liveAll } from '../../art/scene/cardLive';
import { fireMouth } from '../../art/scene/fx';
import { type R, SPLIT, castShadow, glowAt, groundShadow, rectPath, rim, rrPath, solid, within } from '../../art/scene/kit';
import { flameShape } from '../../art/scene/props';
import { goldSolid } from '../../art/scene/treasure';
import { STANCES } from '../../art/style/figure';
import { type Ctx, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';
import { footIn, jolt, pizzaDisc } from './cardBits';
import { H, W, checkFloor, room, warmSide } from './cardShop';

const FLOOR = 196;
/** The range: its middle, width, top; the oven's mouth inside it. */
const RANGE = { x: 352, w: 214, top: 44 };
const MOUTH = { x: 352, y0: 104, y1: 172, w: 156 };
const CLARA = { x: 204, y: 206, w: 112 };
/** The three pizzas in flight: centre, width, turn. */
const PIES: [number, number, number, number, string][] = [
  [292, 96, 62, -0.25, 'pepperoni'],
  [214, 62, 78, -0.4, 'margherita'],
  [404, 58, 66, 0.3, 'hawaiian'],
];
const IRON = '#221c1e';

const mouthPath = (c: Ctx) => {
  c.beginPath();
  c.roundRect(MOUTH.x - MOUTH.w / 2, MOUTH.y0, MOUTH.w, MOUTH.y1 - MOUTH.y0, 8);
};

/** The range: a black iron body on short legs, a hob rail on top, a brass Nº 2 badge, the open mouth blazing. */
function range(ctx: Ctx, r: R): void {
  const x0 = RANGE.x - RANGE.w / 2;
  const body = (c: Ctx) => {
    c.beginPath();
    c.roundRect(x0, RANGE.top, RANGE.w, FLOOR - 10 - RANGE.top, 6);
  };
  groundShadow(ctx, RANGE.x + 14, FLOOR, RANGE.w * 0.6, 10, 0.6);
  castShadow(ctx, body, 10, 14, 0.5);
  // legs
  for (const lx of [x0 + 14, x0 + RANGE.w - 14]) solid(ctx, rectPath(lx - 6, FLOOR - 14, 12, 14), { x: lx - 6, y: FLOOR - 14, w: 12, h: 14 }, 'iron', IRON, { line: 1.4, depth: 0 });
  solid(ctx, body, { x: x0, y: RANGE.top, w: RANGE.w, h: FLOOR - RANGE.top }, 'enamel', IRON, { line: CARD_LINE, depth: 0 });
  within(ctx, body, () => {
    // the fire's light up its face from the mouth, the panels' bevels, rivets
    glowAt(ctx, RANGE.x, MOUTH.y1, RANGE.w * 0.75, '#ff7a2a', 0.45, 0.6);
    ctx.strokeStyle = rgba('#8a8088', 0.45);
    ctx.lineWidth = 1.4;
    ctx.strokeRect(x0 + 8, RANGE.top + 8, RANGE.w - 16, 40);
    ctx.fillStyle = rgba('#c8c0c8', 0.55);
    for (let i = 0; i < 8; i++) {
      for (const ry of [RANGE.top + 4, FLOOR - 16]) {
        ctx.beginPath();
        ctx.arc(x0 + 10 + i * ((RANGE.w - 20) / 7), ry, 1.6, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    const g = ctx.createLinearGradient(x0, 0, x0 + RANGE.w, 0);
    g.addColorStop(0, rgba('#c8c0d0', 0.2));
    g.addColorStop(0.4, rgba('#000000', 0));
    g.addColorStop(1, rgba('#000000', 0.4));
    ctx.fillStyle = g;
    ctx.fillRect(x0, RANGE.top, RANGE.w, FLOOR);
  });
  rim(ctx, body, 0.4, 3);
  // the hob rail across its top, chrome
  solid(ctx, rrPath(x0 - 8, RANGE.top - 8, RANGE.w + 16, 10, 3), { x: x0 - 8, y: RANGE.top - 8, w: RANGE.w + 16, h: 10 }, 'chrome', '#b8b4b8', { line: 1.6, depth: 0 });
  // the badge: a brass oval, Nº 2
  const badge = (c: Ctx) => {
    c.beginPath();
    c.ellipse(RANGE.x, RANGE.top + 28, 30, 15, 0, 0, Math.PI * 2);
  };
  goldSolid(ctx, badge, { x: RANGE.x - 30, y: RANGE.top + 13, w: 60, h: 30 }, { line: 1.6, polish: 0.5 });
  ctx.font = "20px 'Lilita One', sans-serif";
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#5a2a04';
  ctx.fillText('Nº 2', RANGE.x, RANGE.top + 29);
  // the mouth: its iron frame, the oven's inside roaring
  within(ctx, mouthPath, () => {
    const ig = ctx.createLinearGradient(0, MOUTH.y0, 0, MOUTH.y1);
    ig.addColorStop(0, '#3a0c04');
    ig.addColorStop(1, '#8a2a08');
    ctx.fillStyle = ig;
    ctx.fillRect(MOUTH.x - MOUTH.w, MOUTH.y0, MOUTH.w * 2, MOUTH.y1 - MOUTH.y0);
    glowAt(ctx, MOUTH.x, MOUTH.y1 - 20, MOUTH.w * 0.7, '#ff7a1a', 0.7, 0.6);
    fireMouth(ctx, r, MOUTH.x, MOUTH.y1 - 4, MOUTH.w * 0.9, (MOUTH.y1 - MOUTH.y0) * 0.8, 1);
  });
  ctx.strokeStyle = '#a89ca8';
  ctx.lineWidth = 3;
  mouthPath(ctx);
  ctx.stroke();
  ctx.strokeStyle = '#0a0808';
  ctx.lineWidth = 1.4;
  ctx.stroke();
}

/** The door, dropped open on its bottom hinge towards us: its inside (iron, a sooty enamel panel), its handle. */
function door(ctx: Ctx): void {
  const x0 = MOUTH.x - MOUTH.w / 2;
  const x1 = MOUTH.x + MOUTH.w / 2;
  const y = MOUTH.y1 + 2;
  const p = (c: Ctx) => {
    c.beginPath();
    c.moveTo(x0, y);
    c.lineTo(x1, y);
    c.lineTo(x1 + 12, y + 30);
    c.lineTo(x0 - 12, y + 30);
    c.closePath();
  };
  castShadow(ctx, p, 6, 10, 0.5);
  solid(ctx, p, { x: x0 - 12, y, w: MOUTH.w + 24, h: 30 }, 'iron', '#3a3436', { line: 1.8, depth: 0 });
  within(ctx, p, () => {
    ctx.fillStyle = rgba('#1a1214', 0.6);
    ctx.beginPath();
    ctx.moveTo(x0 + 12, y + 4);
    ctx.lineTo(x1 - 12, y + 4);
    ctx.lineTo(x1 - 4, y + 24);
    ctx.lineTo(x0 + 4, y + 24);
    ctx.closePath();
    ctx.fill();
    glowAt(ctx, MOUTH.x, y, MOUTH.w * 0.6, '#ff8a2a', 0.5, 0.25);
  });
  // the handle along its far edge, now at its near end
  solid(ctx, rrPath(MOUTH.x - 40, y + 27, 80, 7, 3), { x: MOUTH.x - 40, y: y + 27, w: 80, h: 7 }, 'chrome', '#c8c4c8', { line: 1.4, depth: 0 });
}

export const SECOND_OVEN_CARD: CardSceneSpec = {
  id: 'secondoven',
  frame: 'full',
  motion: 'tilt',
  focus: { x: 296, y: 120, r: 104 },
  budget: 4.75 * 1048576,
  layers: [
    {
      // the kitchen: its tiled wall and pans, dark and out of focus
      id: 'room',
      depth: 1,
      draw(ctx) {
        room(ctx, 'kitchen', { x: 1180, y: 60, w: 640, h: 690 }, '#4a3040');
        glowAt(ctx, RANGE.x, 140, 240, '#ff8a3a', 0.25, 0.8);
      },
    },
    {
      id: 'floor',
      depth: 0.5,
      box: { x: 0, y: FLOOR - 4, w: W, h: H - FLOOR + 4 },
      draw(ctx, r) {
        checkFloor(ctx, r, FLOOR, RANGE.x, { a: '#8a3a2a', b: '#d8ccb4' });
        glowAt(ctx, RANGE.x, FLOOR + 30, 200, '#ff8a3a', 0.4, 0.3);
      },
    },
    {
      // the spare oven, roaring
      id: 'range',
      depth: 0.45,
      box: { x: RANGE.x - RANGE.w / 2 - 20, y: RANGE.top - 20, w: RANGE.w + 50, h: FLOOR - RANGE.top + 30 },
      draw(ctx, r) {
        range(ctx, r);
      },
    },
    {
      // the flare: flames licking out over the mouth's top (light: it flickers)
      id: 'flare',
      depth: 0.42,
      motion: 'sprite',
      blend: 'lighter',
      box: { x: MOUTH.x - MOUTH.w / 2 - 10, y: MOUTH.y0 - 50, w: MOUTH.w + 20, h: MOUTH.y1 - MOUTH.y0 + 54 },
      draw(ctx, r) {
        glowAt(ctx, MOUTH.x, MOUTH.y0 + 10, MOUTH.w * 0.55, '#ffb040', 0.4, 0.5);
        for (let i = 0; i < 5; i++) {
          const fx = MOUTH.x + (i - 2) * 28 + (r() - 0.5) * 10;
          flameShape(ctx, fx, MOUTH.y1 - 8, 26, 70 + r() * 20, ['#ff6a1a', '#ffb02a', '#fff6d0'], (r() - 0.5) * 0.3 - 0.1);
        }
      },
    },
    {
      id: 'door',
      depth: 0.38,
      box: { x: MOUTH.x - MOUTH.w / 2 - 20, y: MOUTH.y1 - 4, w: MOUTH.w + 40, h: 50 },
      draw(ctx) {
        door(ctx);
      },
    },
    {
      // Clumsy Clara, blown back off her toes by the blast, the fire's light on her
      id: 'clara',
      depth: 0.3,
      box: { x: CLARA.x - 150, y: 0, w: 280, h: CLARA.y + 14 },
      draw(ctx) {
        groundShadow(ctx, CLARA.x + 10, CLARA.y - 2, CLARA.w * 0.42, 6, 0.5);
        footIn(ctx, 'clara', { ...STANCES.thrown, tilt: -0.34 }, CLARA.x, CLARA.y, CLARA.w, (c) => {
          warmSide(c, CLARA.x + 60, CLARA.y - 70, 90, 110, '#ffa050', 0.55);
        }, { rim: { from: [1, -0.2], col: '#ffc070', a: 0.6 } });
        jolt(ctx, CLARA.x + 66, CLARA.y - 80, 18, 0.2, 3, '#f8e8d0');
      },
    },
    {
      // the three pizzas bursting out of the fire (a sprite: they climb, swell and rock)
      id: 'pies',
      depth: 0.1,
      motion: 'sprite',
      box: { x: 150, y: 10, w: 310, h: 140 },
      draw(ctx) {
        for (const [x, y, w, rot, id] of PIES) {
          // a streak of heat and light behind each, back towards the mouth
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          const dx = MOUTH.x - x;
          const dy = MOUTH.y0 + 20 - y;
          const d = Math.hypot(dx, dy);
          const g = ctx.createLinearGradient(x, y, x + (dx / d) * 70, y + (dy / d) * 70);
          g.addColorStop(0, rgba('#ffd070', 0.5));
          g.addColorStop(1, rgba('#ff8a2a', 0));
          ctx.strokeStyle = g;
          ctx.lineCap = 'round';
          ctx.lineWidth = w * 0.4;
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x + (dx / d) * 70, y + (dy / d) * 70);
          ctx.stroke();
          ctx.restore();
          pizzaDisc(ctx, id, x, y, w, 0.42, rot);
          glowAt(ctx, x - w * 0.2, y - w * 0.1, w * 0.4, '#fff0c0', 0.2);
        }
      },
    },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'full' }, 0.02, '#ffc890', 0.1, SPLIT),
  shade: cardVignette({ frame: 'full' }, 0.6, '#0a0406', 0.42),
};

registerCardScene(SECOND_OVEN_CARD, (k) => {
  const flare = k.sprite('flare');
  const pies = k.sprite('pies');
  flare.pivot = [MOUTH.x, MOUTH.y1];
  pies.pivot = [MOUTH.x, MOUTH.y0];
  const fx = liveAll(embersLive({ x: MOUTH.x, y: MOUTH.y0 + 10, w: MOUTH.w * 0.7, h: 150, n: 18, wind: -10 }));
  return {
    update(dt, t) {
      flare.scaleY = 1 + Math.sin(t * 7.3) * 0.07 + Math.sin(t * 11.1) * 0.04;
      flare.alpha = 0.85 + Math.sin(t * 9.7) * 0.12;
      // the pies climbing out of the fire and settling back, a little spin
      const s = Math.sin(t * 1.3);
      pies.y = -4 - s * 5;
      pies.scaleX = pies.scaleY = 1 + s * 0.025;
      pies.rotation = Math.sin(t * 0.8) * 0.02;
      fx.update(dt, k.calm);
    },
    draw(ctx, t) {
      fx.draw(ctx, t);
    },
  };
});
