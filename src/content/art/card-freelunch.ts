// Free Lunch's card (Legendary: full art, layered, tilting). A table by the Trattoria's window after closing, under a
// pendant lamp: the silver cloche lifts off a platter by itself, warm light spilling from under it, and there stands
// a towering club sandwich with a little paper flag on its pick that says FREE. Delivery Del, who carries cloches for
// a living, leans in to look. Far to near: the room (depth 1), the lamp, Del, the table, the platter and sandwich, the
// lifted cloche (depth 0.12). The cloche hovers and rocks, steam curls up, sparkles glint on the silver.

import { CARD_LINE, type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { liveAll, twinkles } from '../../art/scene/cardLive';
import { steam } from '../../art/scene/fx';
import { type R, SPLIT, castShadow, glowAt, groundShadow, rim, solid, within } from '../../art/scene/kit';
import { rays } from '../../art/scene/sky';
import { STANCES } from '../../art/style/figure';
import { spec as specular, texture } from '../../art/style/kit';
import { type Ctx, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';
import { crand } from '../../systems/cosmeticRandom';
import { footIn } from './cardBits';
import { LIP, TOP, W, checkTable, room, warmSide } from './cardShop';

const X = 300;
/** The platter's centre (on the table) and the cloche's rim (lifted over it). */
const PLATE_Y = LIP - 10;
const CLOCHE = { x: X + 118, y: 128, w: 122 };
const DEL = { x: 168, y: 200, w: 108 };

/** A towering sandwich seen side-on, sitting at (x, y) (the bottom of its lower slice), `w` long: toasted slices
 *  (a golden crust, a domed top), and between them frilled lettuce hanging over the edges, tomato slices, a cheese
 *  slice melting down in drips and folded ham, each layer lit from the top left. Returns the top of its crown. */
function sandwich(ctx: Ctx, r: R, x: number, y: number, w: number): number {
  const x0 = x - w / 2;
  let yy = y;
  const shadowPath = (c: Ctx) => {
    c.beginPath();
    c.roundRect(x0, y - w * 0.62, w, w * 0.62, 12);
  };
  castShadow(ctx, shadowPath, 6, 8, 0.45);
  const slice = (h: number, dome = 0) => {
    const top = yy - h;
    const path = (c: Ctx) => {
      c.beginPath();
      c.moveTo(x0 + 4, yy);
      c.quadraticCurveTo(x0 - 2, yy - h * 0.5, x0 + 6, top);
      c.quadraticCurveTo(x, top - dome, x0 + w - 6, top);
      c.quadraticCurveTo(x0 + w + 2, yy - h * 0.5, x0 + w - 4, yy);
      c.closePath();
    };
    const box = { x: x0 - 2, y: top - dome, w: w + 4, h: h + dome };
    solid(ctx, path, box, 'canvas', '#d8964a', { line: CARD_LINE, depth: 0, texA: 0.3 });
    within(ctx, path, () => {
      texture(ctx, 'pores', box, 0.4, 0.7);
      // the toasted crust darker at the ends, the crumb paler along the cut middle
      const g = ctx.createLinearGradient(0, top - dome, 0, yy);
      g.addColorStop(0, rgba('#fff0c0', 0.35));
      g.addColorStop(0.5, rgba('#fff0c0', 0));
      g.addColorStop(1, rgba('#5a2a08', 0.35));
      ctx.fillStyle = g;
      ctx.fillRect(box.x, box.y, box.w, box.h);
      if (dome) {
        // sesame seeds on the crown
        ctx.fillStyle = '#fff4dc';
        for (let i = 0; i < 9; i++) {
          const sx = x0 + 14 + r() * (w - 28);
          const sy = top - dome * (1 - ((sx - x) / (w / 2)) ** 2) + 4 + r() * 6;
          ctx.beginPath();
          ctx.ellipse(sx, sy, 2.2, 1.2, r() - 0.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    });
    yy = top;
    return path;
  };
  const lettuce = () => {
    const path = (c: Ctx) => {
      c.beginPath();
      c.moveTo(x0 - 8, yy + 2);
      const n = 12;
      for (let i = 0; i <= n; i++) {
        const px = x0 - 8 + ((w + 16) * i) / n;
        c.quadraticCurveTo(px - (w + 16) / n / 2, yy + (i % 2 ? 10 : 4), px, yy + (i % 2 ? 2 : 8) - (i === 0 || i === n ? -2 : 0));
      }
      c.lineTo(x0 + w - 4, yy - 8);
      c.lineTo(x0 + 4, yy - 8);
      c.closePath();
    };
    solid(ctx, path, { x: x0 - 8, y: yy - 8, w: w + 16, h: 20 }, 'slime', '#6cc23a', { line: CARD_LINE * 0.8, depth: 0, formSize: 5 });
    yy -= 8;
  };
  const cheese = () => {
    const path = (c: Ctx) => {
      c.beginPath();
      c.moveTo(x0 - 4, yy);
      c.lineTo(x0 + w + 4, yy);
      // drips down over the edge at the ends
      c.lineTo(x0 + w + 4, yy + 4);
      c.quadraticCurveTo(x0 + w + 2, yy + 14, x0 + w - 4, yy + 4);
      c.lineTo(x0 + 14, yy + 4);
      c.quadraticCurveTo(x0 + 8, yy + 16, x0 + 2, yy + 4);
      c.lineTo(x0 - 4, yy + 4);
      c.closePath();
      c.rect(x0 - 4, yy - 6, w + 8, 7);
    };
    solid(ctx, path, { x: x0 - 4, y: yy - 6, w: w + 8, h: 22 }, 'plastic', '#ffc23a', { line: CARD_LINE * 0.7, depth: 0, formSize: 4 });
    yy -= 6;
  };
  const tomato = () => {
    for (let i = 0; i < 3; i++) {
      const cx = x0 + w * (0.2 + i * 0.3);
      const path = (c: Ctx) => {
        c.beginPath();
        c.ellipse(cx, yy - 4, w * 0.17, 7, 0, 0, Math.PI * 2);
      };
      solid(ctx, path, { x: cx - w * 0.17, y: yy - 11, w: w * 0.34, h: 14 }, 'slime', '#e0302a', { line: CARD_LINE * 0.7, depth: 0, formSize: 4 });
      ctx.fillStyle = rgba('#ffc0a0', 0.7);
      ctx.beginPath();
      ctx.ellipse(cx - w * 0.05, yy - 6, 3, 1.4, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + w * 0.06, yy - 3, 3, 1.4, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    yy -= 9;
  };
  const ham = () => {
    const path = (c: Ctx) => {
      c.beginPath();
      c.moveTo(x0 - 2, yy);
      const n = 6;
      for (let i = 0; i <= n; i++) c.quadraticCurveTo(x0 + ((w + 4) * (i - 0.5)) / n, yy - (i % 2 ? 16 : 4), x0 - 2 + ((w + 4) * i) / n, yy - 10);
      c.lineTo(x0 + w + 2, yy);
      c.closePath();
    };
    solid(ctx, path, { x: x0 - 2, y: yy - 16, w: w + 4, h: 16 }, 'skin', '#ea8a92', { line: CARD_LINE * 0.7, depth: 0, formSize: 5 });
    yy -= 10;
  };
  slice(16);
  lettuce();
  tomato();
  cheese();
  ham();
  slice(12);
  lettuce();
  ham();
  cheese();
  const crown = slice(18, 14);
  rim(ctx, crown, 0.5, 3);
  return yy - 14;
}

/** The paper flag on the pick: FREE in red. (x, y): the top of the pick. */
function flag(ctx: Ctx, x: number, y: number): void {
  // (half as big again as the pick would carry: it has to read on a shop card)
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1.5, 1.5);
  ctx.translate(-x, -y);
  const f = (c: Ctx) => {
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + 44, y + 3);
    c.lineTo(x + 38, y + 11);
    c.lineTo(x + 44, y + 19);
    c.lineTo(x, y + 20);
    c.closePath();
  };
  castShadow(ctx, f, 3, 4, 0.35);
  solid(ctx, f, { x, y, w: 44, h: 20 }, 'canvas', '#fffaf0', { line: 1.4, depth: 0, texA: 0.15 });
  ctx.save();
  ctx.font = "13px 'Lilita One', sans-serif";
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#c81e2e';
  ctx.fillText('FREE', x + 3, y + 11);
  ctx.restore();
  ctx.restore();
}

/** A silver cloche, rim at (x, y), `w` across: a polished dome, its knob, the room in its curve, the light from under
 *  it on its inside lip. */
function cloche(ctx: Ctx, x: number, y: number, w: number): void {
  const h = w * 0.62;
  const dome = (c: Ctx) => {
    c.beginPath();
    c.moveTo(x - w / 2, y);
    c.bezierCurveTo(x - w / 2, y - h * 0.9, x - w * 0.2, y - h, x, y - h);
    c.bezierCurveTo(x + w * 0.2, y - h, x + w / 2, y - h * 0.9, x + w / 2, y);
    c.closePath();
  };
  castShadow(ctx, dome, 10, 12, 0.35);
  // the inside, seen under its rim: dark, lit warm by what's under it
  ctx.fillStyle = '#3a2a24';
  ctx.beginPath();
  ctx.ellipse(x, y, w / 2, w * 0.1, 0, 0, Math.PI * 2);
  ctx.fill();
  glowAt(ctx, x, y + 4, w * 0.45, '#ffcf7a', 0.55, 0.3);
  solid(ctx, dome, { x: x - w / 2, y: y - h, w, h }, 'chrome', '#c8ccd4', { line: CARD_LINE, depth: 0 });
  within(ctx, dome, () => {
    // the room in the silver: a dark band of the far wall, the lamp's warm streak, the table's red below
    const g = ctx.createLinearGradient(0, y - h, 0, y);
    g.addColorStop(0, rgba('#ffffff', 0.5));
    g.addColorStop(0.3, rgba('#a0a8b8', 0));
    g.addColorStop(0.55, rgba('#202430', 0.5));
    g.addColorStop(0.75, rgba('#202430', 0.05));
    g.addColorStop(1, rgba('#c8283a', 0.35));
    ctx.fillStyle = g;
    ctx.fillRect(x - w / 2, y - h, w, h);
    specular(ctx, x - w * 0.22, y - h * 0.62, w * 0.1, h * 0.2, 0.85, -0.4);
    const sg = ctx.createLinearGradient(x + w * 0.1, 0, x + w * 0.3, 0);
    sg.addColorStop(0, rgba('#fff0d0', 0));
    sg.addColorStop(0.5, rgba('#fff0d0', 0.4));
    sg.addColorStop(1, rgba('#fff0d0', 0));
    ctx.fillStyle = sg;
    ctx.fillRect(x + w * 0.1, y - h, w * 0.2, h);
  });
  // the rolled rim
  ctx.strokeStyle = '#8a909c';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(x, y, w / 2, w * 0.1, 0, 0, Math.PI);
  ctx.stroke();
  ctx.strokeStyle = rgba('#ffe8b8', 0.8);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.ellipse(x, y + 1, w / 2 - 2, w * 0.1 - 1, 0, 0.2, Math.PI - 0.2);
  ctx.stroke();
  // the knob
  const knob = (c: Ctx) => {
    c.beginPath();
    c.ellipse(x, y - h - 6, 10, 8, 0, 0, Math.PI * 2);
  };
  solid(ctx, knob, { x: x - 10, y: y - h - 14, w: 20, h: 16 }, 'chrome', '#d0d4dc', { line: CARD_LINE, depth: 0 });
  rim(ctx, dome, 0.6, 3);
}

/** The silver platter lying on the table, its rim catching the lamp. */
function platter(ctx: Ctx, x: number, y: number, w: number): void {
  groundShadow(ctx, x + 6, y + 4, w * 0.55, 8, 0.6);
  const plate = (c: Ctx) => {
    c.beginPath();
    c.ellipse(x, y, w / 2, w * 0.11, 0, 0, Math.PI * 2);
  };
  solid(ctx, plate, { x: x - w / 2, y: y - w * 0.11, w, h: w * 0.22 }, 'chrome', '#c0c4cc', { line: CARD_LINE, depth: 0, formSize: 8 });
  ctx.strokeStyle = rgba('#ffffff', 0.6);
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.ellipse(x, y - 1, w / 2 - 8, w * 0.11 - 4, 0, Math.PI + 0.3, Math.PI * 2 - 0.3);
  ctx.stroke();
}

export const FREE_LUNCH_CARD: CardSceneSpec = {
  id: 'freelunch',
  frame: 'full',
  motion: 'tilt',
  focus: { x: 262, y: 124, r: 90 },
  budget: 4.75 * 1048576,
  layers: [
    {
      // the Trattoria by its window, after closing
      id: 'room',
      depth: 1,
      draw(ctx) {
        room(ctx, 'kitchen', { x: 380, y: 30, w: 690, h: 740 }, '#4a3446');
        glowAt(ctx, X, 130, 230, '#ffd890', 0.2, 0.8);
      },
    },
    {
      // Delivery Del leaning in from the left for a look
      id: 'del',
      depth: 0.45,
      box: { x: DEL.x - 104, y: 0, w: 208, h: 216 },
      draw(ctx) {
        footIn(ctx, 'deliverywaiter', { ...STANCES.sneak, tilt: 0.22 }, DEL.x, DEL.y, DEL.w, (c) => {
          warmSide(c, DEL.x + 50, 150, 70, 100, '#ffe0a0', 0.4);
        });
      },
    },
    {
      // the table in its checked cloth
      id: 'table',
      depth: 0.35,
      box: { x: 0, y: TOP - 4, w: W, h: 600 - TOP + 4 },
      draw(ctx, r) {
        checkTable(ctx, r, X);
      },
    },
    {
      // the platter, the light pouring out from under the cloche, the sandwich standing in it
      id: 'lunch',
      depth: 0.28,
      box: { x: 130, y: 20, w: 330, h: 200 },
      draw(ctx, r) {
        platter(ctx, X, PLATE_Y, 170);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        rays(ctx, r, X, PLATE_Y - 20, 11, 130, '#ffd890', 0.4, Math.PI * 0.9, -Math.PI / 2);
        ctx.restore();
        glowAt(ctx, X, PLATE_Y - 30, 90, '#ffd890', 0.35);
        const top = sandwich(ctx, r, X, PLATE_Y - 4, 124);
        // the pick down through it, an olive on it, and its paper flag
        ctx.strokeStyle = '#d8b07a';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(X + 4, top + 40);
        ctx.lineTo(X + 2, top - 30);
        ctx.stroke();
        const olive = (c: Ctx) => {
          c.beginPath();
          c.ellipse(X + 3, top - 2, 7, 6, 0, 0, Math.PI * 2);
        };
        solid(ctx, olive, { x: X - 4, y: top - 8, w: 14, h: 12 }, 'slime', '#4a6a1a', { line: 1.4, depth: 0 });
        flag(ctx, X + 2, top - 32);
        steam(ctx, r, X - 10, top + 4, 60, 70, 0.3);
      },
    },
    {
      // the cloche, lifted clear (a sprite: it hovers)
      id: 'cloche',
      depth: 0.12,
      motion: 'sprite',
      box: { x: CLOCHE.x - 90, y: CLOCHE.y - 110, w: 190, h: 170 },
      draw(ctx) {
        ctx.translate(CLOCHE.x, CLOCHE.y);
        ctx.rotate(0.5);
        ctx.translate(-CLOCHE.x, -CLOCHE.y);
        cloche(ctx, CLOCHE.x, CLOCHE.y, CLOCHE.w);
      },
    },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'full' }, 0.02, '#ffd8a0', 0.1, SPLIT),
  shade: cardVignette({ frame: 'full' }, 0.55, '#0a0406', 0.42),
};

registerCardScene(FREE_LUNCH_CARD, (k) => {
  const lid = k.sprite('cloche');
  lid.pivot = [CLOCHE.x, CLOCHE.y];
  const fx = liveAll(twinkles({ x: CLOCHE.x + 10, y: CLOCHE.y - 40, rx: 60, ry: 40, every: [0.3, 0.7], size: [3, 6], follow: () => [lid.x, lid.y] }));
  // steam wisps rising off the sandwich
  const wisps = Array.from({ length: 5 }, (_, i) => ({ x: X - 40 + i * 18, t: crand() * 3, s: 0.8 + crand() * 0.4 }));
  return {
    update(dt, t) {
      lid.y = Math.sin(t * 1.3) * 5;
      lid.rotation = Math.sin(t * 0.9) * 0.06;
      for (const w of wisps) w.t = (w.t + dt * 0.35 * w.s) % 1;
      fx.update(dt, k.calm);
    },
    draw(ctx, t) {
      ctx.save();
      ctx.lineCap = 'round';
      for (const w of wisps) {
        const y = PLATE_Y - 130 - w.t * 70;
        const a = Math.sin(w.t * Math.PI) * 0.22;
        ctx.strokeStyle = rgba('#fff8ec', a);
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(w.x + Math.sin(t + w.x) * 6, y + 18);
        ctx.quadraticCurveTo(w.x + Math.sin(t * 1.3 + w.x) * 10, y + 8, w.x + Math.sin(t * 0.8 + w.x) * 6, y);
        ctx.stroke();
      }
      ctx.restore();
      fx.draw(ctx, t);
    },
  };
});
