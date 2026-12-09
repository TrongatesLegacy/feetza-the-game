// Infinite Oven's card (Legendary: full art, layered, tilting). The Trattoria's wood-fired oven at full blast: its
// brick dome and arched mouth, the fire inside gone white-hot, and on the bricks beside it the oven's brass dial,
// its needle swung right past the red and pinned on ∞ (every topping that levels can go two levels higher). Crusty
// Foot flinches from the heat, sweating. Far to near: the kitchen (depth 1), the oven and its fire, the flare (a
// sprite of light: it flickers), the dial and its needle (a sprite: it shudders), the hearth's ledge, Crusty (depth
// 0.25). Embers rise out of the mouth.

import { CARD_LINE, type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { embersLive, liveAll } from '../../art/scene/cardLive';
import { fireMouth } from '../../art/scene/fx';
import { type R, SPLIT, castShadow, crevice, glowAt, rim, solid, within } from '../../art/scene/kit';
import { bricks } from '../../art/scene/materials';
import { surface } from '../../art/scene/paint';
import { flameShape } from '../../art/scene/props';
import { goldSolid } from '../../art/scene/treasure';
import { STANCES } from '../../art/style/figure';
import { spec as specular } from '../../art/style/kit';
import { type Ctx, rgba, shade } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';
import { footIn, sweatDrop } from './cardBits';
import { H, W, room } from './cardShop';

const LEDGE = 194;
const MOUTH = { x: 300, w: 196, h: 118 };
const DIAL = { x: 474, y: 70, r: 36 };
/** The needle's angle at rest in the picture (past the red, on ∞). */
const NEEDLE = 0.62;
const CRUSTY = { x: 158, y: 202, w: 112 };
const PAL = ['#a8462a', '#b85434', '#94402a', '#c0603a', '#8a3a24'];

const mouthPath = (c: Ctx, grow = 0) => {
  const x0 = MOUTH.x - MOUTH.w / 2 - grow;
  const x1 = MOUTH.x + MOUTH.w / 2 + grow;
  const top = LEDGE - MOUTH.h - grow;
  c.beginPath();
  c.moveTo(x0, LEDGE);
  c.lineTo(x0, LEDGE - MOUTH.h * 0.45);
  c.bezierCurveTo(x0, top, x1, top, x1, LEDGE - MOUTH.h * 0.45);
  c.lineTo(x1, LEDGE);
  c.closePath();
};

/** The oven's brass dial: a cream face with its scale, the red zone, ∞ past it, the bezel; no needle. */
function dial(ctx: Ctx, r: R): void {
  const { x, y, r: rr } = DIAL;
  const bez = (c: Ctx) => {
    c.beginPath();
    c.arc(x, y, rr, 0, Math.PI * 2);
  };
  castShadow(ctx, bez, 6, 8, 0.5);
  goldSolid(ctx, bez, { x: x - rr, y: y - rr, w: rr * 2, h: rr * 2 }, { base: '#c8963a', line: CARD_LINE, polish: 0.5 });
  const face = (c: Ctx) => {
    c.beginPath();
    c.arc(x, y, rr * 0.8, 0, Math.PI * 2);
  };
  solid(ctx, face, { x: x - rr, y: y - rr, w: rr * 2, h: rr * 2 }, 'plastic', '#f6ecd4', { line: 1.4, depth: 0, spec: false });
  within(ctx, face, () => {
    // the scale: from lower left round over the top to the right, ticks and the red zone at its end
    const a0 = Math.PI * 0.8;
    const a1 = Math.PI * 2.05;
    ctx.lineWidth = rr * 0.12;
    ctx.strokeStyle = '#d82a2a';
    ctx.beginPath();
    ctx.arc(x, y, rr * 0.62, a0 + (a1 - a0) * 0.72, a1);
    ctx.stroke();
    ctx.strokeStyle = '#3a2a1a';
    ctx.lineWidth = 1.2;
    for (let i = 0; i <= 10; i++) {
      const a = a0 + ((a1 - a0) * i) / 10;
      const l = i % 5 ? 0.12 : 0.2;
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(a) * rr * 0.72, y + Math.sin(a) * rr * 0.72);
      ctx.lineTo(x + Math.cos(a) * rr * (0.72 - l), y + Math.sin(a) * rr * (0.72 - l));
      ctx.stroke();
    }
    // ∞ past the end of the scale, where the needle is pinned
    ctx.font = `${Math.round(rr * 0.52)}px 'Lilita One', sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#b81e1e';
    ctx.fillText('∞', x + Math.cos(NEEDLE) * rr * 0.42, y + Math.sin(NEEDLE) * rr * 0.42 + 2);
    // the glass: a curved sheen
    ctx.fillStyle = rgba('#ffffff', 0.35);
    ctx.beginPath();
    ctx.ellipse(x - rr * 0.3, y - rr * 0.35, rr * 0.35, rr * 0.14, -0.6, 0, Math.PI * 2);
    ctx.fill();
  });
  rim(ctx, bez, 0.6, 3);
  void r;
}

/** The needle (pointing at angle a round the dial's centre) and its hub. */
function needle(ctx: Ctx, a: number): void {
  const { x, y, r: rr } = DIAL;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(a);
  ctx.fillStyle = '#1a1210';
  ctx.beginPath();
  ctx.moveTo(-rr * 0.18, -2.2);
  ctx.lineTo(rr * 0.7, 0);
  ctx.lineTo(-rr * 0.18, 2.2);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  goldSolid(ctx, (c) => {
    c.beginPath();
    c.arc(x, y, 4, 0, Math.PI * 2);
  }, { x: x - 4, y: y - 4, w: 8, h: 8 }, { base: '#c8963a', line: 1 });
}

export const INFINITE_OVEN_CARD: CardSceneSpec = {
  id: 'infiniteoven',
  frame: 'full',
  motion: 'tilt',
  focus: { x: 252, y: 118, r: 92 },
  budget: 3.75 * 1048576,
  layers: [
    {
      id: 'room',
      depth: 1,
      draw(ctx) {
        room(ctx, 'kitchen', { x: 960, y: 40, w: 640, h: 690 }, '#4a3040');
      },
    },
    {
      // the oven: its brick face, the arch of its mouth, the fire roaring inside it
      id: 'oven',
      depth: 0.6,
      box: { x: 0, y: 0, w: W, h: LEDGE + 6 },
      draw(ctx, r) {
        // the face, bricks lit warm by the fire from below, sooted over the mouth
        bricks(ctx, r, { x: 20, y: -10, w: W - 40, h: LEDGE + 10 }, PAL, '#5a4a40', 46, 18);
        const g = ctx.createLinearGradient(0, 0, 0, LEDGE);
        g.addColorStop(0, rgba('#1a0a08', 0.7));
        g.addColorStop(1, rgba('#1a0a08', 0.2));
        ctx.fillStyle = g;
        ctx.fillRect(20, -10, W - 40, LEDGE + 10);
        // its sides fall away into the dark (the dome's curve)
        for (const [x0, x1] of [
          [20, 110],
          [W - 20, W - 110],
        ] as const) {
          const sg = ctx.createLinearGradient(x0, 0, x1, 0);
          sg.addColorStop(0, rgba('#0a0404', 0.85));
          sg.addColorStop(1, rgba('#0a0404', 0));
          ctx.fillStyle = sg;
          ctx.fillRect(Math.min(x0, x1), -10, Math.abs(x1 - x0), LEDGE + 10);
        }
        // the soot above the mouth
        ctx.save();
        ctx.translate(MOUTH.x, LEDGE - MOUTH.h - 10);
        ctx.scale(1, 0.6);
        const sg = ctx.createRadialGradient(0, 0, 10, 0, 0, 110);
        sg.addColorStop(0, rgba('#0a0606', 0.75));
        sg.addColorStop(1, rgba('#0a0606', 0));
        ctx.fillStyle = sg;
        ctx.fillRect(-110, -110, 220, 220);
        ctx.restore();
        // the fire's light on the bricks round the mouth
        glowAt(ctx, MOUTH.x, LEDGE - 40, 190, '#ff8a2a', 0.45, 0.7);
        // the arch: brick voussoirs round the mouth
        for (let i = 0; i < 15; i++) {
          const t0 = i / 15;
          const t1 = (i + 1) / 15;
          const ang = (t: number) => Math.PI + t * Math.PI;
          const rx = MOUTH.w / 2;
          const ry = MOUTH.h * 0.55;
          const cy = LEDGE - MOUTH.h * 0.45;
          const p = (c: Ctx) => {
            c.beginPath();
            c.moveTo(MOUTH.x + Math.cos(ang(t0)) * rx, cy + Math.sin(ang(t0)) * ry);
            c.lineTo(MOUTH.x + Math.cos(ang(t0)) * (rx + 18), cy + Math.sin(ang(t0)) * (ry + 18));
            c.lineTo(MOUTH.x + Math.cos(ang(t1)) * (rx + 18), cy + Math.sin(ang(t1)) * (ry + 18));
            c.lineTo(MOUTH.x + Math.cos(ang(t1)) * rx, cy + Math.sin(ang(t1)) * ry);
            c.closePath();
          };
          solid(ctx, p, { x: MOUTH.x - rx - 20, y: cy - ry - 20, w: rx * 2 + 40, h: ry + 20 }, 'stone', shade('#b0583a', (r() - 0.5) * 0.18), { line: 1.4, depth: 0 });
          glowAt(ctx, MOUTH.x + Math.cos(ang((t0 + t1) / 2)) * rx, cy + Math.sin(ang((t0 + t1) / 2)) * ry, 14, '#ffb050', 0.25);
        }
        // inside: the dome's dark, the fire at its back, white-hot
        within(ctx, (c) => mouthPath(c), () => {
          const ig = ctx.createLinearGradient(0, LEDGE - MOUTH.h, 0, LEDGE);
          ig.addColorStop(0, '#2a0c06');
          ig.addColorStop(1, '#6a2008');
          ctx.fillStyle = ig;
          ctx.fillRect(MOUTH.x - MOUTH.w, LEDGE - MOUTH.h - 10, MOUTH.w * 2, MOUTH.h + 10);
          glowAt(ctx, MOUTH.x, LEDGE - 30, MOUTH.w * 0.6, '#ff6a1a', 0.6, 0.6);
          fireMouth(ctx, r, MOUTH.x, LEDGE - 8, MOUTH.w * 0.85, MOUTH.h * 0.95, 1.15);
        });
        ctx.strokeStyle = '#1a0804';
        ctx.lineWidth = CARD_LINE;
        mouthPath(ctx);
        ctx.stroke();
      },
    },
    {
      // the fire's flare: tall tongues of flame licking up out of the mouth (light: it adds, and flickers)
      id: 'flare',
      depth: 0.55,
      motion: 'sprite',
      blend: 'lighter',
      box: { x: MOUTH.x - MOUTH.w / 2, y: LEDGE - MOUTH.h - 30, w: MOUTH.w, h: MOUTH.h + 34 },
      draw(ctx, r) {
        ctx.save();
        mouthPath(ctx);
        ctx.clip();
        for (let i = 0; i < 5; i++) {
          const fx = MOUTH.x + (i - 2) * 30 + (r() - 0.5) * 10;
          flameShape(ctx, fx, LEDGE - 6, 34, 90 + r() * 30, ['#ff6a1a', '#ffb02a', '#fff6d0'], (r() - 0.5) * 0.3);
        }
        ctx.restore();
      },
    },
    {
      // the dial on the bricks
      id: 'dial',
      depth: 0.45,
      box: { x: DIAL.x - DIAL.r - 6, y: DIAL.y - DIAL.r - 6, w: DIAL.r * 2 + 22, h: DIAL.r * 2 + 22 },
      draw(ctx, r) {
        dial(ctx, r);
      },
    },
    {
      // its needle, pinned past the red (a sprite: it shudders)
      id: 'needle',
      depth: 0.44,
      motion: 'sprite',
      box: { x: DIAL.x - DIAL.r, y: DIAL.y - DIAL.r, w: DIAL.r * 2, h: DIAL.r * 2 },
      draw(ctx) {
        needle(ctx, NEEDLE);
      },
    },
    {
      // the hearth: a stone ledge in front of the mouth, its front face down into the dark
      id: 'ledge',
      depth: 0.35,
      box: { x: 0, y: LEDGE - 4, w: W, h: H - LEDGE + 4 },
      draw(ctx, r) {
        const top = { x: -10, y: LEDGE, w: W + 20, h: 20 };
        surface(ctx, r, top, '#8a7a6e', { vary: 0.4, cells: 5, grain: 0.3, grainKind: 'stone' });
        glowAt(ctx, MOUTH.x, LEDGE + 6, 160, '#ff9a3a', 0.5, 0.15);
        const front = { x: -10, y: LEDGE + 20, w: W + 20, h: H - LEDGE };
        bricks(ctx, r, front, PAL.map((c) => shade(c, -0.2)), '#3a2a24', 46, 18);
        const fg = ctx.createLinearGradient(0, LEDGE + 20, 0, H);
        fg.addColorStop(0, rgba('#0a0404', 0.5));
        fg.addColorStop(1, rgba('#0a0404', 0.9));
        ctx.fillStyle = fg;
        ctx.fillRect(front.x, front.y, front.w, front.h);
        crevice(ctx, -10, W + 10, LEDGE + 20, 16, 0.6);
        ctx.fillStyle = rgba('#ffd8b0', 0.35);
        ctx.fillRect(-10, LEDGE + 19, W + 20, 1.4);
      },
    },
    {
      // Crusty Foot, flinching from the heat, sweating
      id: 'crusty',
      depth: 0.25,
      box: { x: CRUSTY.x - 120, y: 0, w: 250, h: 222 },
      draw(ctx) {
        footIn(ctx, 'crusty', { ...STANCES.flinch, tilt: -0.16 }, CRUSTY.x, CRUSTY.y, CRUSTY.w, (c) => {
          const g = c.createRadialGradient(CRUSTY.x + 70, 150, 0, CRUSTY.x + 70, 150, 110);
          g.addColorStop(0, rgba('#ff7a2a', 0.45));
          g.addColorStop(1, rgba('#ff7a2a', 0));
          c.fillStyle = g;
          c.fillRect(CRUSTY.x - 60, 20, 240, 200);
        });
        sweatDrop(ctx, CRUSTY.x + 54, 84, 4.5, -0.5);
        sweatDrop(ctx, CRUSTY.x - 48, 100, 4, Math.PI + 0.5);
        sweatDrop(ctx, CRUSTY.x + 60, 124, 3.6, 0.1);
        specular(ctx, CRUSTY.x - 10, 120, 6, 3, 0.4);
      },
    },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'full' }, 0.02, '#ffc890', 0.1, SPLIT),
  shade: cardVignette({ frame: 'full' }, 0.6, '#0a0406', 0.42),
};

registerCardScene(INFINITE_OVEN_CARD, (k) => {
  const flare = k.sprite('flare');
  const nd = k.sprite('needle');
  flare.pivot = [MOUTH.x, LEDGE];
  nd.pivot = [DIAL.x, DIAL.y];
  const fx = liveAll(embersLive({ x: MOUTH.x, y: LEDGE - 30, w: MOUTH.w * 0.7, h: 190, n: 18, wind: 4 }));
  return {
    update(dt, t) {
      flare.scaleY = 1 + Math.sin(t * 7.3) * 0.06 + Math.sin(t * 11.1) * 0.04;
      flare.scaleX = 1 + Math.sin(t * 5.1) * 0.03;
      flare.alpha = 0.85 + Math.sin(t * 9.7) * 0.12;
      nd.rotation = Math.sin(t * 31) * 0.03 + Math.sin(t * 13) * 0.02;
      fx.update(dt, k.calm);
    },
    draw(ctx, t) {
      fx.draw(ctx, t);
    },
  };
});
