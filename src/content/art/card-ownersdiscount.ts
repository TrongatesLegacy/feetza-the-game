// Owner's Discount's card (Legendary: full art, layered, tilting). The Trattoria's counter by lamplight: the brass
// till, its drawer open on a tray of tips, and hanging from its corner on a string a big manila price tag, freshly
// stamped 25% OFF in red, the old price struck through; the owner's rubber stamp still hovers over it. Pedicure Patty,
// standing on the counter, can't believe her luck. Far to near: the room (depth 1), the counter, Patty, the till, the tag
// (a sprite: it swings), the stamp (depth 0.1). Sparkles on the brass.

import { CARD_LINE, type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { liveAll, twinkles } from '../../art/scene/cardLive';
import { type R, SPLIT, castShadow, groundShadow, rim, solid, within } from '../../art/scene/kit';
import { coin, goldSolid } from '../../art/scene/treasure';
import { STANCES } from '../../art/style/figure';
import { spec as specular, texture } from '../../art/style/kit';
import { type Ctx, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';
import { footIn } from './cardBits';
import { LIP, TOP, W, counter, room, wallGlow, warmSide } from './cardShop';

/** The till (its base on the counter), the tag (where its string ties on), the stamp, Patty. */
const TILL = { x: 458, y: LIP - 8, w: 150 };
const TAG = { x: 238, y: 70, w: 138, h: 82 };
const KNOT = { x: 414, y: 92 };
const STAMP = { x: 252, y: 50 };
const PATTY = { x: 160, y: 198, w: 124 };
const BRASS = '#c8963a';

/** A brass cash register: an ornate body on a plinth, a sloped bank of round keys, the sale flags in their glass
 *  window on top, the drawer pulled out on a tray of coins. (x, y): the middle of its base. */
function till(ctx: Ctx, r: R, x: number, y: number, w: number): void {
  const h = w * 0.82;
  const x0 = x - w / 2;
  groundShadow(ctx, x + 10, y + 2, w * 0.62, 9, 0.6);
  // the drawer, out at the front, coins in its tray
  const dr = (c: Ctx) => {
    c.beginPath();
    c.rect(x0 + 6, y - 22, w - 12, 22);
  };
  // the body: a plinth, then the keyboard's slope, then the tower with its window
  const body = (c: Ctx) => {
    c.beginPath();
    c.moveTo(x0, y - 18);
    c.lineTo(x0, y - h * 0.42);
    c.lineTo(x0 + w * 0.2, y - h * 0.62);
    c.lineTo(x0 + w * 0.2, y - h * 0.94);
    c.quadraticCurveTo(x, y - h * 1.06, x0 + w * 0.8, y - h * 0.94);
    c.lineTo(x0 + w * 0.8, y - h * 0.62);
    c.lineTo(x0 + w, y - h * 0.42);
    c.lineTo(x0 + w, y - 18);
    c.closePath();
  };
  castShadow(ctx, body, 8, 10, 0.5);
  goldSolid(ctx, body, { x: x0, y: y - h * 1.06, w, h: h * 1.06 }, { base: BRASS, line: CARD_LINE, polish: 0.4 });
  within(ctx, body, () => {
    // embossed scrollwork on the plinth and tower: raised curls lit top-left
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 5; i++) {
      const cx = x0 + w * (0.12 + i * 0.19);
      const cy = y - 30;
      ctx.strokeStyle = rgba('#5a3204', 0.55);
      ctx.beginPath();
      ctx.arc(cx + 0.6, cy + 0.6, 6, Math.PI * 0.2, Math.PI * 1.7);
      ctx.stroke();
      ctx.strokeStyle = rgba('#fff0b0', 0.6);
      ctx.beginPath();
      ctx.arc(cx, cy, 6, Math.PI * 0.2, Math.PI * 1.7);
      ctx.stroke();
    }
    texture(ctx, 'brushed', { x: x0, y: y - h, w, h }, 0.15, 1);
  });
  // the keys: rows of round white keys on the slope
  for (let row = 0; row < 3; row++)
    for (let i = 0; i < 6; i++) {
      const kx = x0 + w * 0.13 + i * w * 0.15 + row * 2;
      const ky = y - h * 0.46 + row * 11;
      const key = (c: Ctx) => {
        c.beginPath();
        c.ellipse(kx, ky, 5, 4, 0, 0, Math.PI * 2);
      };
      solid(ctx, key, { x: kx - 5, y: ky - 4, w: 10, h: 8 }, 'plastic', row === 0 && i === 5 ? '#e04a3a' : '#f4eedc', { line: 1, depth: 0, formSize: 3 });
    }
  // the window on top: the sale flags, -25% showing
  const win = (c: Ctx) => {
    c.beginPath();
    c.roundRect(x0 + w * 0.27, y - h * 0.9, w * 0.46, h * 0.22, 3);
  };
  solid(ctx, win, { x: x0 + w * 0.27, y: y - h * 0.9, w: w * 0.46, h: h * 0.22 }, 'plastic', '#1a1410', { line: 1.4, depth: 0 });
  ctx.save();
  ctx.font = `${Math.round(h * 0.16)}px 'Lilita One', sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fff4dc';
  ctx.fillText('-25%', x, y - h * 0.785);
  ctx.restore();
  within(ctx, win, () => {
    ctx.fillStyle = rgba('#ffffff', 0.22);
    ctx.beginPath();
    ctx.moveTo(x0 + w * 0.27, y - h * 0.9);
    ctx.lineTo(x0 + w * 0.45, y - h * 0.9);
    ctx.lineTo(x0 + w * 0.35, y - h * 0.68);
    ctx.lineTo(x0 + w * 0.27, y - h * 0.68);
    ctx.fill();
  });
  // the crank on its side
  ctx.strokeStyle = '#5a3204';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x0 + w, y - h * 0.34);
  ctx.lineTo(x0 + w + 12, y - h * 0.4);
  ctx.stroke();
  goldSolid(ctx, (c) => {
    c.beginPath();
    c.arc(x0 + w + 13, y - h * 0.41, 5, 0, Math.PI * 2);
  }, { x: x0 + w + 8, y: y - h * 0.46, w: 10, h: 10 }, { base: BRASS, line: 1.2 });
  // the drawer
  solid(ctx, dr, { x: x0 + 6, y: y - 22, w: w - 12, h: 22 }, 'wood', '#6a3a1c', { line: CARD_LINE, depth: 0 });
  for (let i = 0; i < 9; i++) coin(ctx, x0 + 18 + (i % 5) * 24 + (r() - 0.5) * 6, y - 14 - Math.floor(i / 5) * 5, 8, { turn: 1.15, glint: 0.8 });
  rim(ctx, body, 0.6, 3);
  specular(ctx, x0 + w * 0.3, y - h * 0.97, 10, 4, 0.7);
}

/** The manila tag: notched corners, a brass grommet, the old price struck through and the red 25% OFF stamped
 *  across it. (x, y): its top left; its hole on its right end (it hangs from there). */
function tag(ctx: Ctx, r: R, x: number, y: number, w: number, h: number): void {
  const n = 14;
  const path = (c: Ctx) => {
    c.beginPath();
    c.moveTo(x, y + 4);
    c.lineTo(x + w - n, y);
    c.lineTo(x + w, y + n);
    c.lineTo(x + w, y + h - n);
    c.lineTo(x + w - n, y + h);
    c.lineTo(x + 4, y + h - 2);
    c.closePath();
  };
  castShadow(ctx, path, 6, 8, 0.45);
  solid(ctx, path, { x, y, w, h }, 'canvas', '#e8cc94', { line: CARD_LINE, depth: 0, texA: 0.22 });
  within(ctx, path, () => {
    texture(ctx, 'grain', { x, y, w, h }, 0.25, 0.8);
    // a soft bend across it, the paper catching the light on its top
    const g = ctx.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, rgba('#fffbe8', 0.35));
    g.addColorStop(0.5, rgba('#fffbe8', 0));
    g.addColorStop(1, rgba('#5a3a10', 0.2));
    ctx.fillStyle = g;
    ctx.fillRect(x, y, w, h);
    ctx.font = "15px 'Lilita One', sans-serif";
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#4a3010';
    ctx.fillText('PRICE', x + 10, y + 18);
    ctx.font = "24px 'Lilita One', sans-serif";
    ctx.fillText('100', x + 10, y + 46);
    ctx.strokeStyle = '#c81e2e';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x + 6, y + 54);
    ctx.lineTo(x + 52, y + 38);
    ctx.stroke();
    // the stamp: red ink, a ring and the words, a little skewed and patchy
    ctx.save();
    ctx.translate(x + w * 0.6, y + h * 0.52);
    ctx.rotate(-0.24);
    ctx.globalAlpha = 0.88;
    ctx.strokeStyle = '#c81e2e';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.roundRect(-30, -21, 60, 42, 6);
    ctx.stroke();
    ctx.fillStyle = '#c81e2e';
    ctx.font = "20px 'Lilita One', sans-serif";
    ctx.textAlign = 'center';
    ctx.fillText('25%', 0, -5);
    ctx.font = "13px 'Lilita One', sans-serif";
    ctx.fillText('OFF', 0, 12);
    // (the ink's patchiness: paper showing through)
    ctx.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 26; i++) {
      ctx.fillStyle = rgba('#000000', 0.35 + r() * 0.4);
      ctx.beginPath();
      ctx.arc((r() - 0.5) * 60, (r() - 0.5) * 42, 0.6 + r() * 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  });
  // the grommet
  const hx = x + w - 13;
  const hy = y + h / 2;
  goldSolid(ctx, (c) => {
    c.beginPath();
    c.arc(hx, hy, 6, 0, Math.PI * 2);
  }, { x: hx - 6, y: hy - 6, w: 12, h: 12 }, { base: BRASS, line: 1.2, polish: 0.3 });
  ctx.fillStyle = '#2a1408';
  ctx.beginPath();
  ctx.arc(hx, hy, 2.6, 0, Math.PI * 2);
  ctx.fill();
  rim(ctx, path, 0.4, 2);
}

/** A rubber stamp, its wooden knob up, its red rubber face down, at (x, y) (the middle of its face). */
function stamp(ctx: Ctx, x: number, y: number): void {
  const knob = (c: Ctx) => {
    c.beginPath();
    c.ellipse(x, y - 40, 13, 11, 0, 0, Math.PI * 2);
  };
  const neck = (c: Ctx) => {
    c.beginPath();
    c.moveTo(x - 6, y - 32);
    c.lineTo(x + 6, y - 32);
    c.lineTo(x + 9, y - 14);
    c.lineTo(x - 9, y - 14);
    c.closePath();
  };
  const block = (c: Ctx) => {
    c.beginPath();
    c.roundRect(x - 24, y - 16, 48, 12, 2);
  };
  const face = (c: Ctx) => {
    c.beginPath();
    c.rect(x - 22, y - 5, 44, 5);
  };
  castShadow(ctx, block, 10, 14, 0.4);
  solid(ctx, neck, { x: x - 9, y: y - 32, w: 18, h: 18 }, 'wood', '#8a5a2c', { line: CARD_LINE, depth: 0 });
  solid(ctx, knob, { x: x - 13, y: y - 51, w: 26, h: 22 }, 'wood', '#9a6230', { line: CARD_LINE, depth: 0 });
  solid(ctx, block, { x: x - 24, y: y - 16, w: 48, h: 12 }, 'wood', '#7a4a22', { line: CARD_LINE, depth: 0 });
  solid(ctx, face, { x: x - 22, y: y - 5, w: 44, h: 5 }, 'rubber', '#c81e2e', { line: 1.2, depth: 0 });
  specular(ctx, x - 5, y - 45, 6, 3, 0.6);
}

export const OWNERS_DISCOUNT_CARD: CardSceneSpec = {
  id: 'ownersdiscount',
  frame: 'full',
  motion: 'tilt',
  focus: { x: 238, y: 124, r: 96 },
  budget: 4.5 * 1048576,
  layers: [
    {
      // the Trattoria's back wall by the counter, a wall lamp's light on it
      id: 'room',
      depth: 1,
      draw(ctx) {
        room(ctx, 'trattoria', { x: 40, y: 60, w: 650, h: 700 }, '#4a3444');
        wallGlow(ctx, 270, 80, 220, '#ffd890', 0.22);
      },
    },
    {
      id: 'counter',
      depth: 0.35,
      box: { x: 0, y: TOP - 4, w: W, h: 600 - TOP + 4 },
      draw(ctx, r) {
        counter(ctx, r, 300);
      },
    },
    {
      // Pedicure Patty on the counter's marble, her painted toes curled up in delight, the lamp's light on her
      id: 'patty',
      depth: 0.33,
      box: { x: PATTY.x - 110, y: 0, w: 220, h: PATTY.y + 14 },
      draw(ctx) {
        groundShadow(ctx, PATTY.x + 8, PATTY.y - 2, PATTY.w * 0.46, 6, 0.55);
        footIn(ctx, 'patty', { ...STANCES.awe, tilt: -0.1 }, PATTY.x, PATTY.y, PATTY.w, (c) => {
          warmSide(c, PATTY.x + 40, PATTY.y - 60, 80, 90, '#ffe6b8', 0.45);
        }, { rim: { from: [1, -0.6], col: '#ffe6b8', a: 0.45 } });
      },
    },
    {
      // the till, on the counter at the right
      id: 'till',
      depth: 0.3,
      box: { x: 360, y: 40, w: 200, h: 180 },
      draw(ctx, r) {
        till(ctx, r, TILL.x, TILL.y, TILL.w);
      },
    },
    {
      // the price tag on its string from the till's corner (a sprite: it swings)
      id: 'tag',
      depth: 0.2,
      motion: 'sprite',
      box: { x: TAG.x - 16, y: TAG.y - 16, w: KNOT.x - TAG.x + 30, h: TAG.h + 40 },
      draw(ctx, r) {
        ctx.strokeStyle = '#e8dcc0';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(KNOT.x, KNOT.y);
        ctx.quadraticCurveTo(KNOT.x + 4, KNOT.y + 14, TAG.x + TAG.w - 13, TAG.y + TAG.h / 2);
        ctx.stroke();
        ctx.translate(TAG.x + TAG.w - 13, TAG.y + TAG.h / 2);
        ctx.rotate(-0.12);
        ctx.translate(-(TAG.x + TAG.w - 13), -(TAG.y + TAG.h / 2));
        tag(ctx, r, TAG.x, TAG.y, TAG.w, TAG.h);
      },
    },
    {
      // the owner's stamp, just lifted (a sprite: it bobs)
      id: 'stamp',
      depth: 0.1,
      motion: 'sprite',
      box: { x: STAMP.x - 40, y: STAMP.y - 60, w: 80, h: 80 },
      draw(ctx) {
        ctx.translate(STAMP.x, STAMP.y);
        ctx.rotate(-0.35);
        ctx.translate(-STAMP.x, -STAMP.y);
        stamp(ctx, STAMP.x, STAMP.y);
      },
    },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'full' }, 0.02, '#ffd8a0', 0.1, SPLIT),
  shade: cardVignette({ frame: 'full' }, 0.55, '#0a0406', 0.42),
};

registerCardScene(OWNERS_DISCOUNT_CARD, (k) => {
  const t1 = k.sprite('tag');
  const st = k.sprite('stamp');
  t1.pivot = [KNOT.x, KNOT.y];
  st.pivot = [STAMP.x, STAMP.y];
  const fx = liveAll(twinkles({ x: TILL.x, y: TILL.y - 70, rx: 70, ry: 50, every: [0.35, 0.8], size: [3, 6] }));
  return {
    update(dt, t) {
      t1.rotation = Math.sin(t * 1.5) * 0.07;
      st.y = -Math.abs(Math.sin(t * 1.1)) * 8;
      st.rotation = Math.sin(t * 1.1) * 0.04;
      fx.update(dt, k.calm);
    },
    draw(ctx, t) {
      fx.draw(ctx, t);
    },
  };
});
