// Legendary Pick's card (Legendary: full art, layered, tilting). The Trattoria's counter after closing, a spotlight
// down onto a velvet cushion where three cards stand fanned: two face down, the middle one risen out of the fan and
// turned to show its face, a gold medal on a red and white ribbon, glowing. Barefoot Bob, standing on the counter, rocks
// back in awe. Far to near: the room (depth 1), the beam, the counter, Bob, the cushion and the two cards, the risen
// card (depth 0.15). The risen card floats and turns, the beam breathes, sparkles turn round the medal.

import { CARD_LINE, type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { liveAll, motesLive, twinkles } from '../../art/scene/cardLive';
import { type R, SPLIT, castShadow, glowAt, groundShadow, rim, solid, within } from '../../art/scene/kit';
import { GOLD_COL, goldSolid, polish } from '../../art/scene/treasure';
import { STANCES } from '../../art/style/figure';
import { texture } from '../../art/style/kit';
import { type Ctx, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';
import { footIn } from './cardBits';
import { H, LIP, TOP, W, counter, cushion, pool, room, spot, wallGlow, warmSide } from './cardShop';

const X = 236;
/** The fan's cards: their size, and the risen one's centre. */
const CW = 62;
const CH = 88;
const RISEN = { x: X, y: 104 };
const BOB = { x: 386, y: 198, w: 124 };

/** A card's back: cream board, a gold border, a deep red lattice and a gold star in a medallion. */
function cardBack(ctx: Ctx, x: number, y: number, rot: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  const body = (c: Ctx) => {
    c.beginPath();
    c.roundRect(-CW / 2, -CH, CW, CH, 5);
  };
  castShadow(ctx, body, 5, 6, 0.45);
  solid(ctx, body, { x: -CW / 2, y: -CH, w: CW, h: CH }, 'canvas', '#f2e6cc', { line: CARD_LINE, depth: 0, texA: 0.15 });
  within(ctx, body, () => {
    // the red field inside a gold border, a diamond lattice over it
    ctx.fillStyle = '#7a1424';
    ctx.fillRect(-CW / 2 + 6, -CH + 6, CW - 12, CH - 12);
    ctx.strokeStyle = rgba('#c84a50', 0.55);
    ctx.lineWidth = 1;
    for (let i = -8; i <= 8; i++) {
      ctx.beginPath();
      ctx.moveTo(-CW / 2 + i * 9, -CH);
      ctx.lineTo(-CW / 2 + i * 9 + CH * 0.6, 0);
      ctx.moveTo(CW / 2 - i * 9, -CH);
      ctx.lineTo(CW / 2 - i * 9 - CH * 0.6, 0);
      ctx.stroke();
    }
    ctx.strokeStyle = GOLD_COL.body;
    ctx.lineWidth = 2;
    ctx.strokeRect(-CW / 2 + 6, -CH + 6, CW - 12, CH - 12);
    ctx.fillStyle = GOLD_COL.body;
    ctx.beginPath();
    ctx.arc(0, -CH / 2, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#7a1424';
    star(ctx, 0, -CH / 2, 7, 3);
    ctx.fill();
    texture(ctx, 'canvas', { x: -CW / 2, y: -CH, w: CW, h: CH }, 0.18, 0.8);
    const g = ctx.createLinearGradient(-CW / 2, -CH, CW / 2, 0);
    g.addColorStop(0, rgba('#fff4d8', 0.25));
    g.addColorStop(1, rgba('#1a0408', 0.35));
    ctx.fillStyle = g;
    ctx.fillRect(-CW / 2, -CH, CW, CH);
  });
  ctx.restore();
}

/** A five-point star path round (x, y). */
function star(ctx: Ctx, x: number, y: number, ro: number, ri: number): void {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 ? ri : ro;
    ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  ctx.closePath();
}

/** The risen card's face: gold foil, a sunburst, and the medal: a gold star on a red and white ribbon. Centred. */
function cardFace(ctx: Ctx, r: R): void {
  const w = CW * 1.12;
  const h = CH * 1.12;
  const body = (c: Ctx) => {
    c.beginPath();
    c.roundRect(-w / 2, -h / 2, w, h, 6);
  };
  glowAt(ctx, 0, 0, w * 1.4, '#ffd060', 0.55);
  goldSolid(ctx, body, { x: -w / 2, y: -h / 2, w, h }, { line: CARD_LINE, polish: 0.45 });
  within(ctx, body, () => {
    // the face's cream panel, a sunburst behind the medal
    ctx.fillStyle = '#fff4d6';
    ctx.beginPath();
    ctx.roundRect(-w / 2 + 6, -h / 2 + 6, w - 12, h - 12, 3);
    ctx.fill();
    ctx.save();
    ctx.translate(0, -2);
    for (let i = 0; i < 16; i++) {
      ctx.rotate((Math.PI * 2) / 16);
      ctx.fillStyle = rgba(i % 2 ? '#ffd870' : '#ffe9b0', 0.8);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-5, -h);
      ctx.lineTo(5, -h);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    // the ribbon: red and white stripes in a V from the top
    for (const s of [-1, 1]) {
      const rib = (c: Ctx) => {
        c.beginPath();
        c.moveTo(s * 3, -h / 2 + 4);
        c.lineTo(s * 17, -h / 2 + 4);
        c.lineTo(s * 9, 2);
        c.lineTo(s * -3, 0);
        c.closePath();
      };
      solid(ctx, rib, { x: Math.min(s * 3, s * 17) - 2, y: -h / 2 + 4, w: 18, h: h / 2 }, 'canvas', '#c81e2e', { line: 1.4, depth: 0, texA: 0.3 });
      within(ctx, rib, () => {
        ctx.strokeStyle = '#fff4ea';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(s * 10, -h / 2);
        ctx.lineTo(s * 3, 6);
        ctx.stroke();
      });
    }
    // the medal
    const md = (c: Ctx) => star(c, 0, 14, 19, 8.5);
    goldSolid(ctx, md, { x: -19, y: -5, w: 38, h: 38 }, { line: 1.6, polish: 0.7 });
    ctx.fillStyle = rgba(GOLD_COL.lo, 0.6);
    star(ctx, 0, 14, 9, 4);
    ctx.fill();
    ctx.fillStyle = GOLD_COL.hi;
    star(ctx, -0.6, 13.4, 7, 3);
    ctx.fill();
    // LEGENDARY along its foot
    ctx.font = `${Math.round(h * 0.1)}px 'Lilita One', sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#7a4a08';
    ctx.fillText('LEGENDARY', 0, h / 2 - 10);
  });
  polish(ctx, body, { x: -w / 2, y: -h / 2, w, h }, 0.25);
  rim(ctx, body, 0.6, 3);
  void r;
}

export const LEGENDARY_PICK_CARD: CardSceneSpec = {
  id: 'picklegendary',
  frame: 'full',
  motion: 'tilt',
  focus: { x: 312, y: 124, r: 92 },
  budget: 5 * 1048576,
  layers: [
    {
      // the Trattoria after hours: its chalkboard wall, dark and out of focus
      id: 'room',
      depth: 1,
      draw(ctx) {
        room(ctx, 'trattoria', { x: 1230, y: 30, w: 690, h: 740 }, '#4a3040');
        wallGlow(ctx, X, 120, 210, '#ffd890', 0.22);
      },
    },
    {
      // the spotlight down onto the cushion (light: it adds)
      id: 'beam',
      depth: 0.6,
      motion: 'sprite',
      blend: 'lighter',
      box: { x: X - 200, y: 0, w: 400, h: 220 },
      draw(ctx, r) {
        spot(ctx, r, X, 200, 240, '#ffe6b0', 0.36);
      },
    },
    {
      // the counter: marble top, brass rail, walnut front
      id: 'counter',
      depth: 0.35,
      box: { x: 0, y: TOP - 4, w: W, h: H - TOP + 4 },
      draw(ctx, r) {
        counter(ctx, r, X);
        pool(ctx, X, 260);
      },
    },
    {
      // Barefoot Bob on the counter's marble, rocked back at the sight of it, the spot's spill on his near side
      id: 'bob',
      depth: 0.33,
      box: { x: BOB.x - 110, y: 0, w: 220, h: BOB.y + 14 },
      draw(ctx) {
        groundShadow(ctx, BOB.x + 8, BOB.y - 2, BOB.w * 0.46, 6, 0.55);
        footIn(ctx, 'bob', { ...STANCES.awe, tilt: 0.1 }, BOB.x, BOB.y, BOB.w, (c) => {
          warmSide(c, BOB.x - 50, BOB.y - 60, 80, 90, '#ffe6b8', 0.45);
        }, { rim: { from: [-1, -0.4], col: '#ffe6b0', a: 0.5 } });
      },
    },
    {
      // the cushion, the two cards still face down on it
      id: 'fan',
      depth: 0.28,
      box: { x: X - 122, y: 60, w: 250, h: 150 },
      draw(ctx, r) {
        cushion(ctx, r, X, LIP - 4, 220);
        cardBack(ctx, X - 46, LIP - 32, -0.4);
        cardBack(ctx, X + 46, LIP - 32, 0.4);
      },
    },
    {
      // the risen card, turned to show its medal (a sprite: it floats)
      id: 'risen',
      depth: 0.15,
      motion: 'sprite',
      box: { x: RISEN.x - 76, y: RISEN.y - 86, w: 152, h: 172 },
      draw(ctx, r) {
        ctx.translate(RISEN.x, RISEN.y);
        cardFace(ctx, r);
      },
    },
    { id: 'sparkle', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'full' }, 0.02, '#ffd8a0', 0.1, SPLIT),
  shade: cardVignette({ frame: 'full' }, 0.55, '#0a0406', 0.42),
};

registerCardScene(LEGENDARY_PICK_CARD, (k) => {
  const card = k.sprite('risen');
  const beam = k.sprite('beam');
  beam.pivot = [X, 0];
  const fx = liveAll(
    twinkles({ x: RISEN.x, y: RISEN.y, rx: 62, ry: 70, every: [0.15, 0.4], size: [3, 7], follow: () => [card.x, card.y] }),
    motesLive({ box: { x: X - 120, y: 0, w: 240, h: 200 }, n: 20, lit: (x, y) => 1 - Math.min(1, Math.abs(x - X) / (28 + y * 0.45)) }),
  );
  return {
    update(dt, t) {
      card.y = Math.sin(t * 1.4) * 5;
      card.rotation = Math.sin(t * 0.9) * 0.05;
      beam.alpha = 0.92 + Math.sin(t * 2.3) * 0.06;
      beam.rotation = Math.sin(t * 0.5) * 0.02;
      fx.update(dt, k.calm);
    },
    draw(ctx, t) {
      fx.draw(ctx, t);
    },
  };
});
