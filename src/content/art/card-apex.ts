// Apex Predator's card (Legendary: full art, layered, tilting). The Devil's parlour (cardParlour.ts) keeps a shark: the
// great tank set in its wall glows blue behind the table, and the shark has burst up out of it over the baize, jaws
// wide, rows of teeth, water flying, going for the healthiest foot in the room, Toe-Sock Tina, who rears back (much
// more damage to healthy feet and to bosses; the feet are a quarter tougher). Far to near: the wall and the tank
// (depth 1), the table, Tina (depth 0.32), the spray (a sprite), the shark (a sprite: it lunges and snaps). Bubbles
// rise in the tank, drops fly.

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { liveAll, motesLive } from '../../art/scene/cardLive';
import { type PathFn, type R, SPLIT, glowAt, groundShadow, rim, solid, within } from '../../art/scene/kit';
import { glassPane } from '../../art/scene/props';
import { STANCES } from '../../art/style/figure';
import { type Ctx, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';
import { footIn, jolt, sweatDrop } from './cardBits';
import { BRASS, H, TOP, W, dealTable, parlour } from './cardParlour';
import { warmSide } from './cardShop';

const TANK = { x: 20, y: 40, w: 300, h: 150 };
const TINA = { x: 416, y: 198, w: 132 };
/** The shark's snout tip, and how big it is. */
const SHARK = { x: 300, y: 96, s: 1 };
const WATER = '#2a8ac8';

/** The shark's head and shoulders lunging right out of the water, jaws gaping: grey-blue back, white belly, black eye,
 *  pink gums, rows of white teeth. (x, y): the tip of its snout. */
function shark(ctx: Ctx, r: R, x: number, y: number): void {
  const P = (dx: number, dy: number): [number, number] => [x + dx, y + dy];
  // the body: from off the left (out of the tank) to the snout, the upper jaw
  const upper: PathFn = (c) => {
    c.beginPath();
    c.moveTo(...P(-300, 40));
    c.bezierCurveTo(...P(-250, -40), ...P(-120, -64), ...P(-40, -40));
    c.bezierCurveTo(...P(-14, -32), ...P(2, -16), ...P(0, -4));
    c.quadraticCurveTo(...P(-6, 6), ...P(-30, 10));
    // the gape's corner
    c.lineTo(...P(-96, 30));
    c.bezierCurveTo(...P(-150, 60), ...P(-230, 90), ...P(-300, 100));
    c.closePath();
  };
  const lower: PathFn = (c) => {
    c.beginPath();
    c.moveTo(...P(-96, 30));
    c.lineTo(...P(-30, 66));
    c.quadraticCurveTo(...P(-20, 80), ...P(-40, 86));
    c.bezierCurveTo(...P(-120, 96), ...P(-220, 110), ...P(-300, 120));
    c.lineTo(...P(-300, 100));
    c.closePath();
  };
  const mouth: PathFn = (c) => {
    c.beginPath();
    c.moveTo(...P(-26, 8));
    c.lineTo(...P(-100, 30));
    c.lineTo(...P(-34, 66));
    c.quadraticCurveTo(...P(-20, 40), ...P(-26, 8));
    c.closePath();
  };
  // the mouth's dark inside and pink gums
  ctx.fillStyle = '#3a0a14';
  mouth(ctx);
  ctx.fill();
  within(ctx, mouth, () => {
    glowAt(ctx, ...P(-40, 40), 40, '#ff6a8a', 0.25);
  });
  solid(ctx, lower, { x: x - 300, y: y + 30, w: 300, h: 90 }, 'rubber', '#e8e4dc', { line: 2, depth: 0, ink: '#1a2430' });
  solid(ctx, upper, { x: x - 300, y: y - 64, w: 300, h: 164 }, 'rubber', '#6a7e90', { line: 2, depth: 0, ink: '#1a2430' });
  within(ctx, upper, () => {
    // the white belly line along the jaw, countershaded
    ctx.fillStyle = '#e8e4dc';
    ctx.beginPath();
    ctx.moveTo(...P(-300, 70));
    ctx.bezierCurveTo(...P(-220, 60), ...P(-150, 44), ...P(-96, 28));
    ctx.lineTo(...P(-300, 110));
    ctx.closePath();
    ctx.fill();
    // the back darker, lit along its top
    const g = ctx.createLinearGradient(0, y - 64, 0, y + 40);
    g.addColorStop(0, rgba('#aac8e0', 0.35));
    g.addColorStop(0.3, rgba('#000000', 0));
    g.addColorStop(1, rgba('#0a1420', 0.25));
    ctx.fillStyle = g;
    ctx.fillRect(x - 300, y - 64, 310, 180);
    // the gill slits
    ctx.strokeStyle = rgba('#1a2430', 0.6);
    ctx.lineWidth = 2;
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(...P(-200 - i * 14, -10 + i * 2));
      ctx.quadraticCurveTo(...P(-206 - i * 14, 20), ...P(-198 - i * 14, 46));
      ctx.stroke();
    }
  });
  rim(ctx, upper, 0.45, 2.5, '#c8e8ff');
  // the eye: black, a glint
  ctx.fillStyle = '#05080c';
  ctx.beginPath();
  ctx.ellipse(...P(-70, -18), 7, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = rgba('#ffffff', 0.9);
  ctx.beginPath();
  ctx.arc(...P(-72, -20), 1.8, 0, Math.PI * 2);
  ctx.fill();
  // the teeth: rows of white triangles along both jaws
  const teeth = (x0: number, y0: number, x1: number, y1: number, n: number, dir: 1 | -1, s: number) => {
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n;
      const tx = x0 + (x1 - x0) * t;
      const ty = y0 + (y1 - y0) * t;
      const sz = s * (0.7 + 0.3 * Math.sin(t * Math.PI));
      ctx.fillStyle = '#fbf6ea';
      ctx.strokeStyle = rgba('#5a4a40', 0.8);
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(tx - sz * 0.45, ty);
      ctx.lineTo(tx + (r() - 0.5) * 2, ty + dir * sz);
      ctx.lineTo(tx + sz * 0.45, ty);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  };
  teeth(x - 28, y + 9, x - 96, y + 30, 7, 1, 12);
  teeth(x - 34, y + 64, x - 96, y + 32, 6, -1, 11);
}

export const APEX_CARD: CardSceneSpec = {
  id: 'apex',
  frame: 'full',
  motion: 'tilt',
  focus: { x: 316, y: 122, r: 104 },
  budget: 5 * 1048576,
  layers: [
    {
      // the wall and the great tank set in it, lit blue from inside
      id: 'wall',
      depth: 1,
      draw(ctx, r) {
        parlour(ctx, r, { lit: [TINA.x, 120], glow: '#ffb070', glowA: 0.22, paper: '#221820' });
        const { x, y, w, h } = TANK;
        const win: PathFn = (c) => {
          c.beginPath();
          c.rect(x, y, w, h);
        };
        within(ctx, win, () => {
          const g = ctx.createLinearGradient(0, y, 0, y + h);
          g.addColorStop(0, '#5ab8e8');
          g.addColorStop(0.12, WATER);
          g.addColorStop(1, '#0a2a4a');
          ctx.fillStyle = g;
          ctx.fillRect(x, y, w, h);
          // light rippling down through the water
          ctx.globalCompositeOperation = 'lighter';
          for (let i = 0; i < 8; i++) {
            const sx = x + r() * w;
            ctx.fillStyle = rgba('#8ad8ff', 0.08);
            ctx.beginPath();
            ctx.moveTo(sx, y);
            ctx.lineTo(sx + 14, y);
            ctx.lineTo(sx + 40, y + h);
            ctx.lineTo(sx + 10, y + h);
            ctx.closePath();
            ctx.fill();
          }
          ctx.globalCompositeOperation = 'source-over';
          // weed and stones at its foot
          for (let i = 0; i < 9; i++) {
            const sx = x + 10 + r() * (w - 20);
            ctx.strokeStyle = rgba('#1a5a3a', 0.8);
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.moveTo(sx, y + h);
            ctx.quadraticCurveTo(sx + 10, y + h - 30, sx - 4, y + h - 50 - r() * 30);
            ctx.stroke();
          }
        });
        glassPane(ctx, win, TANK, { sheen: 0.12 });
        // the tank's brass frame
        ctx.strokeStyle = BRASS;
        ctx.lineWidth = 6;
        ctx.strokeRect(x, y, w, h);
        ctx.strokeStyle = rgba('#2a1a08', 0.8);
        ctx.lineWidth = 1.4;
        ctx.strokeRect(x - 3, y - 3, w + 6, h + 6);
        // its blue light on the wall round it
        glowAt(ctx, x + w / 2, y + h / 2, 240, '#3a9ad8', 0.22, 0.6);
      },
    },
    {
      id: 'table',
      depth: 0.4,
      box: { x: 0, y: TOP - 4, w: W, h: H - TOP + 4 },
      draw(ctx, r) {
        dealTable(ctx, r, 300, { cloth: '#163a3a', glow: '#a8dcff' });
      },
    },
    {
      // Toe-Sock Tina, the healthiest foot in the room, rearing back
      id: 'tina',
      depth: 0.32,
      box: { x: TINA.x - 150, y: 0, w: 290, h: TINA.y + 14 },
      draw(ctx) {
        groundShadow(ctx, TINA.x + 8, TINA.y - 2, TINA.w * 0.46, 7, 0.6);
        footIn(ctx, 'tina', { ...STANCES.flinch, tilt: 0.12, lift: 10 }, TINA.x, TINA.y, TINA.w, (c) => {
          warmSide(c, TINA.x - 60, TINA.y - 70, 90, 100, '#a8dcff', 0.35);
          warmSide(c, TINA.x + 70, TINA.y - 50, 70, 110, '#0a0a10', 0.4);
        }, { rim: { from: [-1, -0.4], col: '#c8ecff', a: 0.7 } });
        jolt(ctx, TINA.x + 92, TINA.y - 80, 18, -0.2, 3, '#e0f4ff');
        sweatDrop(ctx, TINA.x + 80, TINA.y - 120, 4, -0.6);
      },
    },
    {
      // the water flying off it (a sprite: it bursts)
      id: 'spray',
      depth: 0.2,
      motion: 'sprite',
      box: { x: 0, y: 0, w: 380, h: 200 },
      draw(ctx, r) {
        for (let i = 0; i < 40; i++) {
          const a = -Math.PI * (0.1 + r() * 0.8);
          const d = 30 + r() * 120;
          const px = 170 + Math.cos(a) * d * 1.4;
          const py = 120 + Math.sin(a) * d * 0.8;
          const s = 1.5 + r() * 3;
          ctx.fillStyle = rgba('#d8f0ff', 0.5 + r() * 0.4);
          ctx.beginPath();
          ctx.ellipse(px, py, s, s * 1.4, a, 0, Math.PI * 2);
          ctx.fill();
        }
        glowAt(ctx, 160, 140, 120, '#8ad0ff', 0.15);
      },
    },
    {
      // the shark, lunging (a sprite: it lunges and snaps)
      id: 'shark',
      depth: 0.15,
      motion: 'sprite',
      box: { x: -20, y: 0, w: SHARK.x + 40, h: 230 },
      draw(ctx, r) {
        // (lunging up out of the water, nose high)
        ctx.translate(SHARK.x - 200, SHARK.y + 60);
        ctx.rotate(-0.1);
        ctx.translate(-(SHARK.x - 200), -(SHARK.y + 60));
        shark(ctx, r, SHARK.x, SHARK.y);
      },
    },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'full' }, 0.03, '#d0e8ff', 0.06, SPLIT),
  shade: cardVignette({ frame: 'full' }, 0.6, '#04060a', 0.42),
};

registerCardScene(APEX_CARD, (k) => {
  const sh = k.sprite('shark');
  const sp = k.sprite('spray');
  sh.pivot = [SHARK.x - 200, SHARK.y + 60];
  sp.pivot = [170, 140];
  const fx = liveAll(motesLive({ box: { x: TANK.x + 6, y: TANK.y + 10, w: TANK.w - 12, h: TANK.h - 14 }, n: 18, v: [12, 26], size: 1.6, col: '#d8f4ff', a: 0.6 }));
  return {
    update(dt, t) {
      // lunging forward and back, the jaw snapping a little
      const l = Math.sin(t * 1.5);
      sh.x = l * 8;
      sh.rotation = l * 0.03;
      sp.alpha = 0.7 + l * 0.3;
      sp.scaleX = 1 + l * 0.05;
      sp.scaleY = sp.scaleX;
      fx.update(dt, k.calm);
    },
    draw(ctx, t) {
      fx.draw(ctx, t);
    },
  };
});

